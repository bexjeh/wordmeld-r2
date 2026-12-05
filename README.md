# wordmeld-r2

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/bexjeh/wordmeld-r2/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/bexjeh/wordmeld-r2/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

WORDMELD: Rival Traders — a word game where you buy letters on a shifting market, meld two parent words into one real blend, and sell it for profit, while two rival traders buy the same letters and bid the prices up. Five rounds, moving prices, a market event every round, Wordle-style colour feedback on every meld, and a three-way standings board at the end. Profit, not points, is the score: spend less, sell more, out-earn them both.

## Run it

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000/index.html in desktop Chrome
```

## How to play

Each round shows two parent words and a clue. Buy their blend's letters on the market (click a tile or press its letter key), then press MELD to sell. Green means the right letter in the right spot, amber means in the blend but misplaced, grey means not in the blend. A wrong meld costs one of 3 presses. MIRA and OTTO buy letters first every round — each of their buys raises that letter's price by $1, so a letter they both want costs real money. Prices move every round and each round brings a market event — a buyer's market, a seller's market, a rare-letter spike, or bargain vowels. After five rounds the market closes and the standings decide who owns the floor.

## The rivals

MIRA and OTTO are not decoration: they buy two letters each before you move, and every buy pushes that letter's price up $1 (marked with a red ↑ on the tile). They also sell a blend of their own every round, so the end screen is a three-way standings board — beat both of them to win the floor. A clean run (no wasted presses, no hints you didn't need) out-earns them; a sloppy one doesn't.

---

<sub>Entered on [make.fun](https://make.fun/?ref=feheg61h&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
