// market.js — the letter market: what letters cost, what a blend sells for.
//
// A letter's price starts from how rare it is, drifts a little every round,
// and bends with the round's event. A blend sells for a flat fee plus a
// per-letter rate plus a streak bonus, so a long blend sold on a hot streak
// pays far more than a short one. Rival buys push prices up on top of all
// of this (see game.js). Nothing in this file knows the answer; the market
// only prices letters and pays for blends.

(function (global) {
  'use strict';

  var COMMON = 'EAIONRTLSU';
  var RARE = 'KJXQZ';

  var EVENTS = [
    {
      id: 'calm',
      name: 'CALM MARKET',
      blurb: 'Steady prices. No surprises today.',
      buyMult: 1,
      saleMult: 1,
    },
    {
      id: 'buyers',
      name: "BUYER'S MARKET",
      blurb: 'Every letter 20% off. Stock up.',
      buyMult: 0.8,
      saleMult: 1,
    },
    {
      id: 'sellers',
      name: "SELLER'S MARKET",
      blurb: 'Blends sell for 25% more. Cash in.',
      buyMult: 1,
      saleMult: 1.25,
    },
    {
      id: 'rare',
      name: 'RARE LETTER SPIKE',
      blurb: 'Rare letters cost double. Common ones are cheap.',
      buyMult: 1,
      saleMult: 1,
      rareMult: 2,
    },
    {
      id: 'vowels',
      name: 'BARGAIN VOWELS',
      blurb: 'Every vowel costs $1. Fill the gaps.',
      buyMult: 1,
      saleMult: 1,
      vowelPrice: 1,
    },
  ];

  function basePrice(letter) {
    if (COMMON.indexOf(letter) !== -1) return 2;
    if (RARE.indexOf(letter) !== -1) return 8;
    return 4;
  }

  function isVowel(letter) {
    return 'AEIOU'.indexOf(letter) !== -1;
  }

  // The price of one letter tile this round, after drift and the event.
  // A vowel on bargain day is always $1, whatever the drift says.
  function quoteFor(letter, event, rand) {
    var price = basePrice(letter);
    price = price * (0.8 + rand() * 0.4);
    if (event) {
      if (event.vowelPrice && isVowel(letter)) return event.vowelPrice;
      if (event.rareMult && RARE.indexOf(letter) !== -1) price *= event.rareMult;
      price *= event.buyMult || 1;
    }
    return Math.max(1, Math.round(price));
  }

  // The first round is always a buyer's market so the first lesson is
  // gentle; later rounds draw any event.
  function eventForRound(round, rand) {
    if (round === 1) return EVENTS[1];
    return EVENTS[Math.floor(rand() * EVENTS.length)];
  }

  // What the current blend sells for: a flat fee, a per-letter rate,
  // and a bonus for every round already sold in a row.
  function saleValue(blendWord, streak, event) {
    var value = 10 + blendWord.length * 6 + streak * 4;
    if (event && event.saleMult) value = value * event.saleMult;
    return Math.round(value);
  }

  // The twelve tiles on the market stall: the blend's distinct letters
  // plus decoys, shuffled, each priced for this round.
  function stockStall(blendWord, event, rand) {
    var letters = [];
    var seen = {};
    var i, ch;
    for (i = 0; i < blendWord.length; i++) {
      ch = blendWord[i];
      if (!seen[ch]) {
        seen[ch] = true;
        letters.push(ch);
      }
    }
    var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    while (letters.length < 12) {
      ch = alphabet[Math.floor(rand() * 26)];
      if (!seen[ch]) {
        seen[ch] = true;
        letters.push(ch);
      }
    }
    // Fisher-Yates shuffle, so the blend letters never sit in one row.
    for (i = letters.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = letters[i];
      letters[i] = letters[j];
      letters[j] = tmp;
    }
    return letters.map(function (letter) {
      return { letter: letter, price: quoteFor(letter, event, rand), demand: 0 };
    });
  }

  global.WordmeldMarket = {
    events: EVENTS,
    basePrice: basePrice,
    priceFor: quoteFor,
    eventForRound: eventForRound,
    saleValue: saleValue,
    buildMarket: stockStall,
  };
})(typeof window !== 'undefined' ? window : globalThis);
