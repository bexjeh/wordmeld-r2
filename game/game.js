// game.js — the rules of Rival Traders: rounds, buying, melding, selling.
//
// One game is five rounds. Each round hands the player two parent words
// and a clue, a market of priced letters, and a budget — plus two rival
// traders, MIRA and OTTO, who buy letters off the same stall before the
// player does, pushing prices up, and sell blends of their own. The player
// buys letters into the tray, melds them into a word, and sells the blend
// for a profit. A wrong meld costs one of three presses and shows
// Wordle-style colour feedback on every letter, so the next guess is
// smarter. The score is total profit, not points: spend less, sell more.
// Rules live here only; rendering lives in render.js, input in input.js.

(function (global) {
  'use strict';

  var ROUNDS = 5;
  var ROUND_BUDGET = 60;
  var PRESSES_PER_ROUND = 3;
  var HINT_COST = 8;

  var board;
  var rand = Math.random;

  function freshBoard() {
    return {
      screen: 'start',
      round: 1,
      blend: null,
      event: null,
      market: [],
      budget: ROUND_BUDGET,
      spent: 0,
      profit: 0,
      streak: 0,
      presses: PRESSES_PER_ROUND,
      tray: [], // {letter, price} in the order bought
      feedback: null, // [{letter, cls}] from the last meld, or null
      hints: [], // {pos, letter} revealed by hints this round
      log: [], // {round, text, delta} trading log
      bestBlend: null, // {word, sale}
      roundsWon: 0,
      muted: false,
      message: '',
      sold: null, // {sale, profit} shown on the sold banner, or null
      seed: 0,
      usedWords: [],
      rivals: [
        // Two rival traders on the same floor. They buy letters every
        // round (pushing prices up) and sell blends of their own, so the
        // end of the game is a head-to-head, not just a score.
        { name: 'MIRA', profit: 0, buys: [] },
        { name: 'OTTO', profit: 0, buys: [] },
      ],
      rivalMoves: [], // {name, letter} — this round's rival buys, for the strip
    };
  }

  var board = freshBoard();
  var rand = Math.random;

  function saleValueNow() {
    if (!board.blend) return 0;
    return global.WordmeldMarket.saleValue(
      board.blend.word,
      board.streak,
      board.event
    );
  }

  // The rivals trade before the player does. Each rival buys two letters
  // off the stall; every buy pushes that letter's price up $1 (demand),
  // so a letter both rivals want costs real money by the time the player
  // reaches it. Rivals favour letters in the player's blend — they are
  // hunting the same word — but stock is never removed, so a round can
  // never become unsolvable; it just gets more expensive.
  function cornerLetters() {
    board.rivalMoves = [];
    var blendLetters = {};
    var i, r, k;
    for (i = 0; i < board.blend.word.length; i++) {
      blendLetters[board.blend.word[i]] = true;
    }
    for (r = 0; r < board.rivals.length; r++) {
      var rival = board.rivals[r];
      rival.buys = [];
      for (k = 0; k < 2; k++) {
        var pool = board.market.filter(function (tile) {
          return blendLetters[tile.letter] ? rand() < 0.6 : rand() < 0.25;
        });
        if (pool.length === 0) pool = board.market;
        var tile = pool[Math.floor(rand() * pool.length)];
        tile.price += 1;
        tile.demand = (tile.demand || 0) + 1;
        rival.buys.push(tile.letter);
        board.rivalMoves.push({ name: rival.name, letter: tile.letter });
      }
    }
  }

  // At the end of a round the rivals sell a blend of their own (a seeded,
  // plausible sale: a 4–8 letter blend on a streak like the player's).
  // Their profits are the scoreboard the player is racing. Rivals pay for
  // their letters too, so a clean player who wastes nothing out-earns
  // them, and a sloppy one falls behind. A perfect run should win.
  function rivalsCashIn() {
    for (var r = 0; r < board.rivals.length; r++) {
      var fakeLen = 4 + Math.floor(rand() * 5);
      var sale = global.WordmeldMarket.saleValue(
        new Array(fakeLen + 1).join('X'),
        Math.min(3, board.round - 1),
        board.event
      );
      board.rivals[r].profit += Math.max(
        8,
        Math.round(sale * (0.55 + rand() * 0.3) - (4 + rand() * 8))
      );
    }
  }

  function dealRound() {
    var blends = global.WordmeldBlends;
    var market = global.WordmeldMarket;
    board.blend = blends.pickForRound(board.round, rand, board.usedWords);
    board.usedWords.push(board.blend.word);
    board.event = market.eventForRound(board.round, rand);
    board.market = market.buildMarket(board.blend.word, board.event, rand);
    cornerLetters();
    board.budget = ROUND_BUDGET;
    board.spent = 0;
    board.presses = PRESSES_PER_ROUND;
    board.tray = [];
    board.feedback = null;
    board.hints = [];
    board.sold = null;
    board.message = '';
  }

  function startGame(seed) {
    board = freshBoard();
    board.seed = seed || (Date.now() % 2147483647);
    rand = mulberry32(board.seed);
    board.screen = 'play';
    dealRound();
    return board;
  }

  function marketPrice(letter) {
    for (var i = 0; i < board.market.length; i++) {
      if (board.market[i].letter === letter) return board.market[i].price;
    }
    return null;
  }

  // Buy one letter into the tray. Returns a short reason when refused,
  // or '' when the buy went through.
  function buyLetter(letter) {
    if (board.screen !== 'play' || board.sold) return 'round over';
    if (board.tray.length >= board.blend.word.length) return 'tray full';
    var price = marketPrice(letter);
    if (price === null) return 'not on the market';
    if (price > board.budget) return 'not enough budget';
    board.tray.push({ letter: letter, price: price });
    board.budget -= price;
    board.spent += price;
    board.feedback = null;
    board.message = '';
    return '';
  }

  // Return one tray letter for a full refund.
  function returnLetter(index) {
    if (board.screen !== 'play' || board.sold) return 'round over';
    if (index < 0 || index >= board.tray.length) return 'no such letter';
    var entry = board.tray.splice(index, 1)[0];
    board.budget += entry.price;
    board.spent -= entry.price;
    board.feedback = null;
    return '';
  }

  function clearTray() {
    if (board.screen !== 'play' || board.sold) return 'round over';
    for (var n = board.tray.length; n > 0; n--) returnLetter(n - 1);
    return '';
  }

  // Wordle-style feedback, two passes so repeated letters are honest:
  // greens first, then ambers only while the answer still has that
  // letter unclaimed, everything else grey.
  function judgeWord(guess, answer) {
    var result = [];
    var remaining = {};
    var i;
    for (i = 0; i < answer.length; i++) {
      result.push({ letter: guess[i], cls: 'grey' });
      remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
    }
    for (i = 0; i < guess.length; i++) {
      if (guess[i] === answer[i]) {
        result[i].cls = 'green';
        remaining[guess[i]] -= 1;
      }
    }
    for (i = 0; i < guess.length; i++) {
      if (result[i].cls !== 'green' && (remaining[guess[i]] || 0) > 0) {
        result[i].cls = 'amber';
        remaining[guess[i]] -= 1;
      }
    }
    return result;
  }

  // A wrong meld costs a press; the tray stays put so the player can
  // fix the word instead of starting over. Losing the last press ends
  // the round with no sale and breaks the streak.
  function meld() {
    if (board.screen !== 'play' || board.sold) return 'round over';
    if (board.tray.length !== board.blend.word.length) {
      board.message =
        'The tray must hold ' + board.blend.word.length + ' letters to meld.';
      return 'tray not full';
    }
    var guess = board.tray.map(function (e) {
      return e.letter;
    }).join('');
    var answer = board.blend.word;
    board.feedback = judgeWord(guess, answer);
    if (guess === answer) {
      var sale = saleValueNow();
      var roundProfit = sale - board.spent;
      board.profit += roundProfit;
      board.streak += 1;
      board.roundsWon += 1;
      if (!board.bestBlend || sale > board.bestBlend.sale) {
        board.bestBlend = { word: answer, sale: sale };
      }
      board.sold = { sale: sale, profit: roundProfit };
      board.log.push({
        round: board.round,
        text: '\u201C' + answer + '\u201D sold',
        delta: roundProfit,
      });
      board.message = '';
      return 'sold';
    }
    board.presses -= 1;
    if (board.presses <= 0) {
      board.streak = 0;
      board.log.push({
        round: board.round,
        text: '\u201C' + answer + '\u201D never melded',
        delta: 0,
      });
      board.sold = { sale: 0, profit: 0, failed: true };
      return 'wrong';
    }
    board.message = 'Not the blend. ' + board.presses + ' press(es) left.';
    return 'wrong';
  }

  // Reveal one letter of the answer, in the clue line, for HINT_COST.
  function hint() {
    if (board.screen !== 'play' || board.sold) return 'round over';
    if (board.budget < HINT_COST) return 'not enough budget';
    var answer = board.blend.word;
    for (var pos = 0; pos < answer.length; pos++) {
      var known = false;
      for (var i = 0; i < board.hints.length; i++) {
        if (board.hints[i].pos === pos) known = true;
      }
      if (!known) {
        board.hints.push({ pos: pos, letter: answer[pos] });
        board.budget -= HINT_COST;
        board.spent += HINT_COST;
        board.message = '';
        return '';
      }
    }
    return 'nothing left to reveal';
  }

  function nextRound() {
    rivalsCashIn();
    if (board.round >= ROUNDS) {
      board.screen = 'end';
      return 'end';
    }
    board.round += 1;
    dealRound();
    return 'play';
  }

  function toStart() {
    board = freshBoard();
    return board;
  }

  // mulberry32: a small seeded random source, so a game can be replayed
  // exactly from its seed (screenshots and the final's fresh instances).
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.WordmeldGame = {
    rounds: ROUNDS,
    roundBudget: ROUND_BUDGET,
    pressesPerRound: PRESSES_PER_ROUND,
    hintCost: HINT_COST,
    state: function () {
      return board;
    },
    saleValueNow: saleValueNow,
    startGame: startGame,
    buyLetter: buyLetter,
    returnLetter: returnLetter,
    clearTray: clearTray,
    meld: meld,
    hint: hint,
    nextRound: nextRound,
    toStart: toStart,
    judgeWord: judgeWord,
  };
})(typeof window !== 'undefined' ? window : globalThis);
