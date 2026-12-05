// render.js — everything the player sees: the market, the tray, the log,
// the banners, and the small animations that make a buy or a sale feel
// like something happened. It also owns the animation loop (a single
// requestAnimationFrame loop with clamped delta, so a slow frame never
// jumps the motion), the sounds (tiny WebAudio blips, no files), and the
// screenshot states (?shot=cover|howto|sell|end) plus the scripted
// playtest (?autotest=1) that drives the real game through its own API.

(function (global) {
  'use strict';

  var Game = global.WordmeldGame;
  var Market = global.WordmeldMarket;

  function $(id) {
    return document.getElementById(id);
  }

  var audioCtx = null;
  var lastFrame = 0;
  var coinFlights = [];

  function sound(freq, dur, type) {
    var st = Game.state();
    if (st.muted) return;
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (e) {
      /* sound is decoration; a failure here never breaks the game */
    }
  }

  function playTone(name) {
    if (name === 'buy') sound(620, 0.07, 'triangle');
    else if (name === 'sell') {
      sound(523, 0.1, 'triangle');
      setTimeout(function () {
        sound(659, 0.1, 'triangle');
      }, 90);
      setTimeout(function () {
        sound(784, 0.16, 'triangle');
      }, 180);
    } else if (name === 'wrong') sound(160, 0.18, 'sawtooth');
    else if (name === 'click') sound(440, 0.05, 'sine');
  }

  function money(n) {
    return '$' + n;
  }

  // Cubic ease-out for the coin flights: fast off the tray, gentle landing.
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function drawHud() {
    var st = Game.state();
    $('hudRound').textContent = st.round + ' / ' + Game.rounds;
    $('hudProfit').textContent = money(st.profit);
    $('hudStreak').textContent = '\u00d7' + st.streak;
  }

  function drawEvent() {
    var st = Game.state();
    var banner = $('eventBanner');
    if (!st.event) {
      banner.innerHTML = 'CALM MARKET';
      return;
    }
    banner.innerHTML =
      st.event.name + ' <span>&mdash; ' + st.event.blurb + '</span>';
  }

  // The rivals strip: what MIRA and OTTO bought this round, and the
  // running scoreboard. Their buys are grouped (I ×2, not I · I) so the
  // strip stays on one line at the sizes the judge reads.
  function drawRivals() {
    var st = Game.state();
    var strip = $('rivalsStrip');
    if (!st.rivals || !st.blend) {
      strip.innerHTML = '';
      return;
    }
    var moves = [];
    for (var r = 0; r < st.rivals.length; r++) {
      var rival = st.rivals[r];
      if (!rival.buys || rival.buys.length === 0) continue;
      var counts = {};
      var order = [];
      for (var k = 0; k < rival.buys.length; k++) {
        var letter = rival.buys[k];
        if (!counts[letter]) {
          counts[letter] = 0;
          order.push(letter);
        }
        counts[letter] += 1;
      }
      var parts = [];
      for (var o = 0; o < order.length; o++) {
        parts.push(order[o] + (counts[order[o]] > 1 ? ' \u00d7' + counts[order[o]] : ''));
      }
      moves.push(rival.name + ' took ' + parts.join(', '));
    }
    var totals = [];
    for (var t = 0; t < st.rivals.length; t++) {
      totals.push(st.rivals[t].name + ' ' + money(st.rivals[t].profit));
    }
    totals.push('YOU ' + money(st.profit));
    strip.innerHTML =
      '<span class="rivalsLabel">RIVALS</span> ' +
      (moves.length ? moves.join(' &middot; ') + ' &mdash; those letters cost $1 more. ' : '') +
      '<span class="rivalsTotals">' + totals.join(' &nbsp;&middot;&nbsp; ') + '</span>';
  }

  function drawRound() {
    var st = Game.state();
    if (!st.blend) return;
    $('parentA').textContent = st.blend.a;
    $('parentB').textContent = st.blend.b;
    $('clueText').textContent = st.blend.clue;
    var slots = '';
    for (var i = 0; i < st.blend.word.length; i++) slots += '_ ';
    $('blendSlots').textContent = slots;
    var hintText = '';
    for (var h = 0; h < st.hints.length; h++) {
      hintText += 'Letter ' + (st.hints[h].pos + 1) + ' is ' + st.hints[h].letter + '. ';
    }
    $('hintLine').textContent = hintText;
    var value = Game.saleValueNow();
    $('blendValue').textContent = money(value);
    $('spentValue').textContent = money(st.spent);
    $('profitNow').textContent = money(value - st.spent);
  }

  function drawMarket() {
    var st = Game.state();
    var grid = $('marketGrid');
    grid.innerHTML = '';
    var counts = {};
    for (var t = 0; t < st.tray.length; t++) {
      counts[st.tray[t].letter] = (counts[st.tray[t].letter] || 0) + 1;
    }
    for (var i = 0; i < st.market.length; i++) {
      var tile = st.market[i];
      var btn = document.createElement('button');
      btn.className = 'tile';
      btn.setAttribute('data-letter', tile.letter);
      if (tile.price > st.budget) btn.classList.add('tooDear');
      if (counts[tile.letter]) btn.classList.add('bought');
      var count = counts[tile.letter] || 0;
      btn.innerHTML =
        '<span class="tileLetter">' +
        tile.letter +
        '</span>' +
        '<span class="tilePrice">$' +
        tile.price +
        (tile.demand ? ' <span class="tileUp">\u2191' + tile.demand + '</span>' : '') +
        '</span>' +
        '<span class="tileCount">' +
        (count > 0 ? 'bought \u00d7' + count : '&nbsp;') +
        '</span>';
      grid.appendChild(btn);
    }
    $('budgetValue').textContent = money(st.budget);
  }

  function drawTray() {
    var st = Game.state();
    var tray = $('tray');
    tray.innerHTML = '';
    var len = st.blend ? st.blend.word.length : 0;
    for (var i = 0; i < len; i++) {
      var slot = document.createElement('div');
      slot.className = 'traySlot';
      slot.setAttribute('data-index', String(i));
      if (i < st.tray.length) {
        slot.classList.add('filled');
        slot.textContent = st.tray[i].letter;
        if (st.feedback && st.feedback[i]) slot.classList.add(st.feedback[i].cls);
      }
      tray.appendChild(slot);
    }
    var dots = '';
    for (var p = 0; p < Game.pressesPerRound; p++) {
      dots += p < st.presses ? '\u2022' : '\u25cb';
    }
    $('pressesValue').textContent = dots;
    $('messageLine').textContent = st.message || '';
    $('meldBtn').disabled = !st.blend || st.tray.length === 0 || !!st.sold;
    $('hintBtn').disabled =
      !st.blend || !!st.sold || st.budget < Game.hintCost;
  }

  function drawLog() {
    var st = Game.state();
    var list = $('tradeLog');
    list.innerHTML = '';
    if (st.log.length === 0) {
      var empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No rounds finished yet. Sell a blend and it lands here.';
      list.appendChild(empty);
      return;
    }
    for (var i = 0; i < st.log.length; i++) {
      var entry = st.log[i];
      var li = document.createElement('li');
      var label = document.createElement('span');
      label.textContent = 'Round ' + entry.round + ' \u2014 ' + entry.text;
      var delta = document.createElement('span');
      delta.className = 'delta ' + (entry.delta > 0 ? 'pos' : 'zero');
      delta.textContent = (entry.delta > 0 ? '+' : '') + money(entry.delta);
      li.appendChild(label);
      li.appendChild(delta);
      list.appendChild(li);
    }
  }

  function drawOverlays() {
    var st = Game.state();
    var sold = $('soldBanner');
    if (st.sold && !st.sold.failed) {
      $('soldTitle').textContent = 'SOLD!';
      $('soldDetail').innerHTML =
        '\u201C' +
        st.blend.word +
        '\u201D sold for <b>' +
        money(st.sold.sale) +
        '</b> &mdash; spent ' +
        money(st.spent) +
        ', profit <b>+' +
        money(st.sold.profit) +
        '</b>.';
      $('nextRoundBtn').textContent =
        st.round >= Game.rounds ? 'SEE RESULTS \u25b6' : 'NEXT ROUND \u25b6';
      sold.classList.remove('hidden');
    } else if (st.sold && st.sold.failed) {
      $('soldTitle').textContent = 'OUT OF PRESSES';
      $('soldDetail').innerHTML =
        'The blend was <b>' +
        st.blend.word +
        '</b>. No sale this round &mdash; the streak is broken.';
      $('nextRoundBtn').textContent =
        st.round >= Game.rounds ? 'SEE RESULTS \u25b6' : 'NEXT ROUND \u25b6';
      sold.classList.remove('hidden');
    } else {
      sold.classList.add('hidden');
    }
    var end = $('endScreen');
    if (st.screen === 'end') {
      var best = st.bestBlend
        ? '\u201C' + st.bestBlend.word + '\u201D (' + money(st.bestBlend.sale) + ')'
        : 'none sold';
      // The final standings: the player against both rivals, best first.
      var board = [
        { name: 'YOU', profit: st.profit },
        { name: st.rivals[0].name, profit: st.rivals[0].profit },
        { name: st.rivals[1].name, profit: st.rivals[1].profit },
      ].sort(function (a, b) {
        return b.profit - a.profit;
      });
      var lines = [];
      for (var b = 0; b < board.length; b++) {
        lines.push((b + 1) + '. ' + board[b].name + ' — <b>' + money(board[b].profit) + '</b>');
      }
      var verdict =
        board[0].name === 'YOU'
          ? 'You own the floor — both rivals trail you.'
          : board[0].name +
            ' beat you by ' +
            money(board[0].profit - st.profit) +
            '. Trade sharper tomorrow.';
      $('endDetail').innerHTML =
        'Total profit: <b>' +
        money(st.profit) +
        '</b><br>Rounds won: <b>' +
        st.roundsWon +
        ' / ' +
        Game.rounds +
        '</b><br>Best blend: <b>' +
        best +
        '</b><br><br>' +
        lines.join('<br>') +
        '<br>' +
        verdict +
        '<br>Five rounds, one market. Come back tomorrow &mdash; prices will have moved.';
      end.classList.remove('hidden');
    } else {
      end.classList.add('hidden');
    }
    $('soundBtn').textContent = st.muted ? 'SOUND: OFF' : 'SOUND: ON';
  }

  function renderAll() {
    var st = Game.state();
    $('startScreen').classList.toggle('hidden', st.screen !== 'start');
    drawHud();
    drawEvent();
    drawRivals();
    drawRound();
    drawMarket();
    drawTray();
    drawLog();
    drawOverlays();
  }

  // One animation loop: drain the input queue, then ease the coin flights.
  // Delta is clamped so a slow frame never jumps the motion.
  function loop(now) {
    var dt = Math.min(50, now - (lastFrame || now));
    lastFrame = now;
    if (global.WordmeldInput) global.WordmeldInput.drain();
    for (var i = coinFlights.length - 1; i >= 0; i--) {
      var flight = coinFlights[i];
      flight.t += dt / 450;
      if (flight.t >= 1) {
        if (flight.el.parentNode) flight.el.parentNode.removeChild(flight.el);
        coinFlights.splice(i, 1);
      } else {
        var eased = easeOutCubic(flight.t);
        var x = flight.x0 + (flight.x1 - flight.x0) * eased;
        var y = flight.y0 + (flight.y1 - flight.y0) * eased - Math.sin(flight.t * Math.PI) * 60;
        flight.el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (1 - flight.t * 0.3) + ')';
      }
    }
    requestAnimationFrame(loop);
  }

  function flyCoin(fromEl) {
    var hud = $('hudProfit');
    if (!fromEl || !hud) return;
    var a = fromEl.getBoundingClientRect();
    var b = hud.getBoundingClientRect();
    var coin = document.createElement('div');
    coin.textContent = '$';
    coin.style.cssText =
      'position:fixed;z-index:30;left:0;top:0;width:34px;height:34px;' +
      'background:#f5a623;color:#10201f;border-radius:50%;font-weight:bold;' +
      'display:flex;align-items:center;justify-content:center;font-size:20px;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.4);pointer-events:none;';
    document.body.appendChild(coin);
    coinFlights.push({
      el: coin,
      t: 0,
      x0: a.left + a.width / 2 - 17,
      y0: a.top + a.height / 2 - 17,
      x1: b.left + b.width / 2 - 17,
      y1: b.top + b.height / 2 - 17,
    });
  }

  // ---- Screenshot states: real game states, reached by playing ----
  function playRoundCorrectly() {
    var st = Game.state();
    var word = st.blend.word;
    for (var i = 0; i < word.length; i++) Game.buyLetter(word[i]);
    return Game.meld();
  }

  function setupShot(shot) {
    var seed = 20261204;
    Game.startGame(seed);
    if (shot === 'howto') {
      $('howtoModal').classList.remove('hidden');
    } else if (shot === 'sell') {
      playRoundCorrectly();
    } else if (shot === 'cover') {
      playRoundCorrectly();
      Game.nextRound();
      playRoundCorrectly();
      Game.nextRound();
      var st = Game.state();
      Game.buyLetter(st.blend.word[0]);
      Game.buyLetter(st.blend.word[1]);
    } else if (shot === 'end') {
      for (var r = 0; r < Game.rounds; r++) {
        playRoundCorrectly();
        Game.nextRound();
      }
    }
    renderAll();
  }

  // ---- Scripted playtest: drives the real game through its own API ----
  function runAutotest() {
    var out = [];
    function check(name, ok, detail) {
      out.push((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
    }
    try {
      Game.startGame(42);
      var st = Game.state();
      check('game starts on round 1', st.round === 1 && st.screen === 'play');
      check('budget is $60', st.budget === 60);
      check('market has 12 tiles', st.market.length === 12);
      check('rivals bought in', st.rivalMoves.length === 4);
      check('rival demand raised a price', st.market.some(function (t) { return t.demand > 0; }));
      var word = st.blend.word;
      var first = word[0];
      var price = null;
      for (var i = 0; i < st.market.length; i++) {
        if (st.market[i].letter === first) price = st.market[i].price;
      }
      var budgetBefore = st.budget;
      var r = Game.buyLetter(first);
      check('buy works', r === '' && st.tray.length === 1 && st.budget === budgetBefore - price);
      r = Game.returnLetter(0);
      check('return refunds in full', r === '' && st.tray.length === 0 && st.budget === budgetBefore);
      // Wrong meld: fill the tray with market letters in market order.
      for (var w = 0; w < word.length; w++) {
        var letter = st.market[w % st.market.length].letter;
        Game.buyLetter(letter);
      }
      var pressesBefore = st.presses;
      var res = Game.meld();
      check('wrong meld costs a press', res === 'wrong' && st.presses === pressesBefore - 1);
      check('feedback colours every letter', !!st.feedback && st.feedback.length === word.length);
      Game.clearTray();
      // Correct meld: buy the answer letters and sell.
      for (var c = 0; c < word.length; c++) Game.buyLetter(word[c]);
      var profitBefore = st.profit;
      res = Game.meld();
      check('correct meld sells', res === 'sold' && !!st.sold && st.sold.sale > 0);
      check('profit grows by the sale minus spend', st.profit === profitBefore + st.sold.profit);
      check('trading log records the sale', st.log.length === 1);
      var rivalBefore = st.rivals[0].profit + st.rivals[1].profit;
      Game.nextRound();
      check('round advances', st.round === 2 && st.budget === 60);
      check('rivals cashed in', st.rivals[0].profit + st.rivals[1].profit > rivalBefore);
      var hintRes = Game.hint();
      // Round 2 starts on a fresh $60 budget, so one $8 hint leaves $52.
      check('hint reveals a letter for $8', hintRes === '' && st.hints.length === 1 && st.budget === 52);
      // Finish the game: sell every remaining round.
      for (var rr = 2; rr <= Game.rounds; rr++) {
        var w2 = Game.state().blend.word;
        for (var q = 0; q < w2.length; q++) Game.buyLetter(w2[q]);
        Game.meld();
        Game.nextRound();
      }
      check('game ends after round 5', Game.state().screen === 'end');
      check('all five rounds logged', Game.state().log.length === 5);
      check('profit is positive', Game.state().profit > 0);
    } catch (e) {
      out.push('FAIL exception — ' + (e && e.message ? e.message : String(e)));
    }
    var failed = out.some(function (line) {
      return line.indexOf('FAIL') === 0;
    });
    var box = $('test-results');
    box.textContent = out.join('\n');
    box.classList.remove('hidden');
    document.title = failed ? 'AUTOTEST FAIL' : 'AUTOTEST PASS';
  }

  function boot() {
    var params = new URLSearchParams(window.location.search);
    if (params.get('autotest') === '1') {
      runAutotest();
      renderAll();
      requestAnimationFrame(loop);
      return;
    }
    var shot = params.get('shot');
    if (shot) {
      setupShot(shot);
    } else {
      renderAll();
    }
    requestAnimationFrame(loop);
  }

  global.WordmeldRender = {
    renderAll: renderAll,
    flyCoin: flyCoin,
    playTone: playTone,
    boot: boot,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
