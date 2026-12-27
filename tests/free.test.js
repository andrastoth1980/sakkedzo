// A szabad játék szintje, profiljai, eredménysorai és korlátai.
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), F = require('../src/free.js');
const { freeDefault, freeCfg, freeStart, freeOpponent, freeUpdate, freeSummary } = F;
const near = (x, y) => assert.ok(Math.abs(x - y) < 0.005, x + ' ≈ ' + y);
const lo = () => 0, hi = () => 0.999999;
assert.deepEqual(freeCfg(-90, lo), freeCfg(0, lo));
assert.deepEqual(freeCfg(120, hi), freeCfg(100, hi));
assert.deepEqual(freeCfg('x', lo), freeCfg(0, lo));
assert.deepEqual(freeCfg(15.1, lo), freeCfg(17, lo));
assert.deepEqual(freeCfg(15.1, hi), freeCfg(7, hi));
for (let s = 0; s <= 100; s += 0.25) {
  for (const rng of [lo, hi]) {
    const c = freeCfg(s, rng);
    assert.ok(c.depth >= 1 && c.depth <= 6 && c.noise >= 0);
    assert.ok(c.slip >= 0 && c.slip <= 1 && !c.randomChance && c.queenGuard === (c.depth < 3));
    assert.ok(c.timeMs > 0 && c.timeMs <= (s < 30 ? 200 : 900) && c.maxNodes > 0);
    assert.equal(typeof c.useQ, 'boolean');
    assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
  }
  assert.ok(freeStart(s) >= freeStart(s - 0.25 < 0 ? 0 : s - 0.25));
  assert.ok(freeOpponent({ rating: freeStart(s, true) }) <= F.FREE_KINDER_MAX);
}
assert.equal(freeStart(-1), freeStart(10));
assert.equal(freeStart(100), freeStart(65));
for (const [old, level] of [[0, 0], [10, 0], [19, 6], [20, 42], [30, 64], [40, 73], [45, 77.5], [65, 96]]) {
  assert.equal(freeOpponent({ rating: freeStart(old) }), level);
}
assert.equal(freeSummary(freeDefault()).level, null);
assert.equal(freeOpponent({ rating: 10000 }), 100);
assert.equal(freeOpponent({ rating: -1 }), 0);
assert.equal(freeOpponent({ rating: 10000 }, true), F.FREE_KINDER_MAX);

const start = games => ({ ...freeDefault(), games, rating: 890 });
let id = 100;
function play(s, result, patch = {}) {
  const g = { id: ++id, date: '2026-12-27', profile: 'school', kid: s.nextColor, mode: 'free', level: freeOpponent(s),
    startFen: E.START_FEN, moves: [], reason: 'mate', kidMoves: 16, result, finished: true, weight: 1, ...patch };
  const copy = JSON.stringify([s, g]);
  const next = freeUpdate(s, g);
  assert.equal(JSON.stringify([s, g]), copy);
  return next;
}
for (const [games, levels] of [[5, [37.55, 34.01, 35.85, 35.54]], [0, [36.46, 32.92, 35.58, 35.14]]]) {
  let s = start(games);
  ['loss', 'loss', 'win', 'draw'].forEach((r, i) => {
    s = play(s, r);
    near(freeOpponent(s), levels[i]);
    assert.equal(s.nextColor, i % 2 ? 'w' : 'b');
  });
  assert.equal(s.day.rewarded, 3);
  assert.equal(s.lossRun, 0);
  assert.equal(play(s, 'draw', { date: '2026-12-28' }).day.rewarded, 1);
}
const base = start(5);
assert.deepEqual(play(base, 'loss', { finished: false }), base);
const early = play(base, 'loss', { reason: 'resign', kidMoves: 3, finished: false });
assert.equal(early.rating, base.rating);
assert.equal(early.games, base.games);
assert.equal(early.history.length, base.history.length);   // a rögtön abbahagyott játszma nem kerül az előzményekbe
assert.equal(early.day.rewarded, 0);
near(play(base, 'loss', { reason: 'resign' }).rating, 869.43);
const quick = { kidMoves: 2, moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'], kid: 'w' };
const lost = play(base, 'loss', quick);
near(lost.rating, 838.57);
assert.deepEqual(play(lost, 'loss', { ...quick, id: lost.history[0].id }), lost);
near(play(lost, 'loss', quick).rating, lost.rating - 18.57);
assert.equal(play(start(0), 'loss', { weight: 10 }).rating, 810);
// A sötét bástyáját világos előléptetéssel leüti és megtartja.
const lasting = { weight: undefined, moves: ['e2e4', 'f7f5', 'e4f5', 'g7g6', 'f5g6', 'h7h6', 'g6g7', 'd7d6', 'g7h8q', 'a7a6', 'a2a3', 'b7b6', 'a3a4', 'b6b5', 'c2c3', 'c7c6'] };
near(play(base, 'win', lasting).rating, 890 + 1.15 * 38.5683);
near(play(base, 'loss', { ...lasting, kid: 'b', reason: 'resign' }).rating, 890 - 0.75 * 51.43168);
near(play(base, 'win', { weight: undefined, kidMoves: 20, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'] }).rating,
  890 + 0.85 * 38.5683);
assert.equal(play({ ...base, rating: 50 }, 'loss').rating, 50);
assert.equal(play({ ...base, rating: 2150 }, 'win').rating, 2150);
const k = play({ ...base, rating: freeStart(65, true) }, 'win', { profile: 'kinder' });
assert.equal(freeOpponent(k), F.FREE_KINDER_MAX);
assert.equal(k.nextColor, 'w');
assert.equal(k.history[0].profile, 'kinder');
let s = start(5);
for (let i = 0; i < 24; i++) s = play(s, 'draw');
assert.equal(s.history.length, 20);
assert.equal(freeSummary(s).recent.length, 10);
assert.equal(freeSummary(s).levels.length, 20);
assert.equal(freeSummary(s).frequentTopic, null);
for (const h of s.history.slice(-3)) h.topics = ['save'];
assert.equal(freeSummary(s).frequentTopic, 'save');
console.log('OK   Játszótárs: létra, átszámítás, eredménysorok, feladás, profilok, napi keret és előzmények.');
