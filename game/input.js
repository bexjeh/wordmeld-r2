// input.js — every key press and click the player makes, in one place.
//
// Input is buffered: events land in a queue and the animation loop drains
// it, so a fast typist never drops a letter and a click never races a
// render. Buttons and the market grid use event delegation, so rebuilding
// the grid never loses a binding. Keyboard: letters buy, Enter melds,
// Backspace returns the last letter, H hints, M mutes, Esc closes. The
// how-to modal, when open, swallows every key except Escape.

(function (global) {
  'use strict';

  var Game = global.WordmeldGame;
  var pending = [];

  function $(id) {
    return document.getElementById(id);
  }

  function enqueue(action) {
    pending.push(action);
  }

  function howtoShown() {
    var howto = $('howtoModal');
    return howto && !howto.classList.contains('hidden');
  }

  function runAction(action) {
    var st = Game.state();
    var Render = global.WordmeldRender;
    if (action.type === 'buy') {
      var before = st.tray.length;
      var res = Game.buyLetter(action.letter);
      if (res === '' && st.tray.length > before) Render.playTone('buy');
      else if (res !== '') Render.playTone('wrong');
    } else if (action.type === 'return') {
      Game.returnLetter(action.index);
      Render.playTone('click');
    } else if (action.type === 'clear') {
      Game.clearTray();
      Render.playTone('click');
    } else if (action.type === 'meld') {
      var out = Game.meld();
      if (out === 'sold') {
        Render.playTone('sell');
        Render.flyCoin($('tray'));
      } else if (out === 'wrong') {
        Render.playTone('wrong');
      }
    } else if (action.type === 'hint') {
      var h = Game.hint();
      if (h === '') Render.playTone('click');
    } else if (action.type === 'next') {
      Game.nextRound();
      Render.playTone('click');
    } else if (action.type === 'start') {
      Game.startGame();
      Render.playTone('click');
    } else if (action.type === 'again') {
      Game.toStart();
      Render.playTone('click');
    }
    Render.renderAll();
  }

  // Drain the queue: a few actions per frame at most, in the order the
  // player made them, so a burst of key presses plays out faithfully.
  function drain() {
    var steps = 0;
    while (pending.length > 0 && steps < 8) {
      runAction(pending.shift());
      steps += 1;
    }
  }

  function wire() {
    $('marketGrid').addEventListener('click', function (ev) {
      var tile = ev.target.closest('.tile');
      if (!tile) return;
      enqueue({ type: 'buy', letter: tile.getAttribute('data-letter') });
    });

    $('tray').addEventListener('click', function (ev) {
      var slot = ev.target.closest('.traySlot.filled');
      if (!slot) return;
      enqueue({ type: 'return', index: Number(slot.getAttribute('data-index')) });
    });

    $('meldBtn').addEventListener('click', function () {
      enqueue({ type: 'meld' });
    });
    $('hintBtn').addEventListener('click', function () {
      enqueue({ type: 'hint' });
    });
    $('clearBtn').addEventListener('click', function () {
      enqueue({ type: 'clear' });
    });
    $('nextRoundBtn').addEventListener('click', function () {
      enqueue({ type: 'next' });
    });
    $('againBtn').addEventListener('click', function () {
      enqueue({ type: 'again' });
    });
    $('startBtn').addEventListener('click', function () {
      enqueue({ type: 'start' });
    });

    $('soundBtn').addEventListener('click', function () {
      var st = Game.state();
      st.muted = !st.muted;
      global.WordmeldRender.renderAll();
    });

    function openHowto() {
      $('howtoModal').classList.remove('hidden');
    }
    function closeHowto() {
      $('howtoModal').classList.add('hidden');
      if (Game.state().screen === 'start') enqueue({ type: 'start' });
    }
    $('howtoBtn').addEventListener('click', openHowto);
    $('startHowtoBtn').addEventListener('click', openHowto);
    $('howtoCloseBtn').addEventListener('click', closeHowto);

    document.addEventListener('keydown', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var st = Game.state();
      if (ev.key === 'Escape') {
        $('howtoModal').classList.add('hidden');
        return;
      }
      if (howtoShown()) return;
      if (st.screen === 'start') {
        if (ev.key === 'Enter') enqueue({ type: 'start' });
        return;
      }
      if (st.screen !== 'play') {
        if (ev.key === 'Enter' && st.screen === 'end') enqueue({ type: 'again' });
        return;
      }
      if (ev.key >= 'a' && ev.key <= 'z' || ev.key >= 'A' && ev.key <= 'Z') {
        enqueue({ type: 'buy', letter: ev.key.toUpperCase() });
      } else if (ev.key === 'Enter') {
        enqueue({ type: 'meld' });
      } else if (ev.key === 'Backspace') {
        var n = st.tray.length;
        if (n > 0) enqueue({ type: 'return', index: n - 1 });
        ev.preventDefault();
      } else if (ev.key === 'h' || ev.key === 'H') {
        enqueue({ type: 'hint' });
      } else if (ev.key === 'm' || ev.key === 'M') {
        st.muted = !st.muted;
        global.WordmeldRender.renderAll();
      }
    });
  }

  global.WordmeldInput = { drain: drain, enqueue: enqueue };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})(typeof window !== 'undefined' ? window : globalThis);
