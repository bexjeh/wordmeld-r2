// blends.js — the book of real blends this market trades in.
//
// Every entry is a genuine English portmanteau: two parents, the single
// word they melt into, and a one-line clue for the player. The game never
// prints the answer — the parents and the clue are all the help a trader
// gets before buying letters. Length bands keep each round honest: short
// fusions early, long ones late. New blends can be added here freely; the
// market, the hints and the sale price all read from this one list.

(function (global) {
  'use strict';

  var BLENDS = [
    // ---- 4 letters: the first round ----
    { word: 'SMOG', a: 'SMOKE', b: 'FOG', clue: 'dirty haze over a city' },
    { word: 'VLOG', a: 'VIDEO', b: 'BLOG', clue: 'a diary you watch, not read' },
    { word: 'BLOG', a: 'WEB', b: 'LOG', clue: 'an online diary' },
    // ---- 5 letters: round two ----
    { word: 'MOTEL', a: 'MOTOR', b: 'HOTEL', clue: 'a hotel for drivers' },
    { word: 'SPORK', a: 'SPOON', b: 'FORK', clue: 'one tool that scoops and stabs' },
    { word: 'SMIZE', a: 'SMILE', b: 'EYES', clue: 'smiling with your eyes' },
    { word: 'LIGER', a: 'LION', b: 'TIGER', clue: 'a lion-tiger cross' },
    { word: 'TIGON', a: 'TIGER', b: 'LION', clue: 'a tiger-lion cross' },
    // ---- 6 letters: rounds two and three ----
    { word: 'BRUNCH', a: 'BREAKFAST', b: 'LUNCH', clue: 'the late-morning meal' },
    { word: 'SITCOM', a: 'SITUATION', b: 'COMEDY', clue: 'a funny show about everyday life' },
    { word: 'ROMCOM', a: 'ROMANCE', b: 'COMEDY', clue: 'a love story that makes you laugh' },
    { word: 'BIOPIC', a: 'BIOGRAPHY', b: 'PICTURE', clue: 'a film about a real person' },
    { word: 'HANGRY', a: 'HUNGRY', b: 'ANGRY', clue: 'grumpy because you need food' },
    { word: 'ZONKEY', a: 'ZEBRA', b: 'DONKEY', clue: 'a striped horse-donkey cross' },
    // ---- 7 letters: rounds three and four ----
    { word: 'CHORTLE', a: 'CHUCKLE', b: 'SNORT', clue: 'a laugh that snorts' },
    { word: 'PODCAST', a: 'IPOD', b: 'BROADCAST', clue: 'a radio show you download' },
    { word: 'WEBINAR', a: 'WEB', b: 'SEMINAR', clue: 'a seminar held online' },
    { word: 'FRENEMY', a: 'FRIEND', b: 'ENEMY', clue: 'a friend who acts like a rival' },
    { word: 'CHILLAX', a: 'CHILL', b: 'RELAX', clue: 'to relax completely' },
    { word: 'PHABLET', a: 'PHONE', b: 'TABLET', clue: 'a phone too big for one hand' },
    { word: 'DRAMEDY', a: 'DRAMA', b: 'COMEDY', clue: 'a story that is sad and funny' },
    { word: 'WEBCAST', a: 'WEB', b: 'BROADCAST', clue: 'a show streamed live online' },
    { word: 'FANZINE', a: 'FAN', b: 'MAGAZINE', clue: 'a small magazine made by fans' },
    { word: 'MALWARE', a: 'MALICIOUS', b: 'SOFTWARE', clue: 'software that means harm' },
    // ---- 8 letters: rounds four and five ----
    { word: 'EMOTICON', a: 'EMOTION', b: 'ICON', clue: 'a smiley made of punctuation' },
    { word: 'GLAMPING', a: 'GLAMOUR', b: 'CAMPING', clue: 'camping with soft beds' },
    { word: 'BROMANCE', a: 'BRO', b: 'ROMANCE', clue: 'a very close male friendship' },
    { word: 'TELETHON', a: 'TELEPHONE', b: 'MARATHON', clue: 'a long charity broadcast' },
    { word: 'NEWSCAST', a: 'NEWS', b: 'BROADCAST', clue: 'the news read on television' },
    { word: 'TELECAST', a: 'TELEVISION', b: 'BROADCAST', clue: 'a broadcast sent over the air' },
    { word: 'HELIPORT', a: 'HELICOPTER', b: 'AIRPORT', clue: 'where helicopters land' },
    // ---- 9 letters: the last round ----
    { word: 'GINORMOUS', a: 'GIANT', b: 'ENORMOUS', clue: 'bigger than big' },
    { word: 'DOCUDRAMA', a: 'DOCUMENTARY', b: 'DRAMA', clue: 'a true story filmed like fiction' },
    { word: 'STAYCATION', a: 'STAY', b: 'VACATION', clue: 'a holiday spent at home' },
    { word: 'CAMCORDER', a: 'CAMERA', b: 'RECORDER', clue: 'a camera that films too' },
    { word: 'TRAVELOGUE', a: 'TRAVEL', b: 'LOG', clue: 'a film about a journey' },
    { word: 'TELETEXT', a: 'TELEVISION', b: 'TEXT', clue: 'words broadcast on a TV screen' },
    { word: 'AUDIOBOOK', a: 'AUDIO', b: 'BOOK', clue: 'a book you listen to' },
    { word: 'FLASHMOB', a: 'FLASH', b: 'MOB', clue: 'a crowd that appears from nowhere' },
  ];

  // How long a round's blend may be: [shortest, longest] per round.
  var ROUND_BANDS = [
    [4, 4],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
  ];

  function byLength(shortest, longest) {
    var fitting = [];
    var i;
    for (i = 0; i < BLENDS.length; i++) {
      var n = BLENDS[i].word.length;
      if (n >= shortest && n <= longest) fitting.push(BLENDS[i]);
    }
    return fitting;
  }

  // Deal the blend for a round (counting from 1) from a seeded source.
  // A blend already sold this game never comes back.
  function pickForRound(round, rand, usedWords) {
    var band = ROUND_BANDS[round - 1] || [4, 9];
    var pool = byLength(band[0], band[1]).filter(function (entry) {
      return usedWords.indexOf(entry.word) === -1;
    });
    if (pool.length === 0) pool = byLength(band[0], band[1]);
    return pool[Math.floor(rand() * pool.length)];
  }

  global.WordmeldBlends = {
    all: BLENDS,
    bands: ROUND_BANDS,
    byLength: byLength,
    pickForRound: pickForRound,
  };
})(typeof window !== 'undefined' ? window : globalThis);
