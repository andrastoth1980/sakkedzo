// Figyelmetlenség és a közvetlen nagy veszteség kerülése.
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const { freeCfg } = require('../src/free.js');
const pos = new E.Position();
const values = pos.legalMoves().map(move => {
  pos.make(move);
  const score = -E.evaluate(pos);
  pos.undo();
  return { uci: pos.uci(move), score };
}).sort((a, b) => b.score - a.score);
const chosen = new Set();
for (const n of [0, 0.21, 0.42, 0.55, 0.77, 0.99]) {
  const r = E.think(pos, { slip: 1, rng: () => n });
  chosen.add(pos.uci(r.move));
  assert.ok(values.slice(0, 6).some(v => v.uci === pos.uci(r.move) && v.score >= values[0].score - 180));
}
assert.ok(chosen.size >= 4);
assert.equal(E.think(pos, { randomChance: 1, rng: () => 0 }).random, true);
const oldCfg = { depth: 2, noise: 30, rng: () => 0.2 };
assert.deepEqual(E.think(pos, oldCfg), E.think(pos, { ...oldCfg, slip: 0, queenGuard: false }));

// A huszár ütése után a b2-gyalog leütné a vezért és átváltozna.
const loose = new E.Position('4k3/8/7n/8/8/8/1p6/Q3K2R w - - 0 1');
for (const slip of [0, 1]) {
  const cfg = { depth: 1, useQ: false, slip, rng: () => 0 };
  assert.equal(loose.uci(E.think(loose, cfg).move), 'h1h6');
  assert.equal(loose.uci(E.think(loose, { ...cfg, queenGuard: true }).move), 'a1b2');
  assert.equal(loose.stack.length, 0);
}
const mate = new E.Position('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4');
assert.equal(mate.uci(E.think(mate, { slip: 1, queenGuard: true, rng: () => 0.99 }).move), 'h5f7');
const promo = new E.Position('8/P3k3/8/8/8/8/8/4K3 w - - 0 1');
assert.equal(promo.uci(E.think(promo, { slip: 1, queenGuard: true, rng: () => 0 }).move), 'a7a8q');
const forced = new E.Position('7k/8/6K1/8/8/8/8/7R b - - 0 1');
assert.equal(forced.legalMoves().length, 1);
assert.equal(forced.uci(E.think(forced, { slip: 1, queenGuard: true }).move), 'h8g8');
assert.equal(forced.stack.length, 0);
const mated = new E.Position('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
assert.equal(E.think(mated, { slip: 1, queenGuard: true }), null);
let seed = 120;
const rng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
for (let i = 0; i < 80 && !pos.status().over; i++) {
  const fen = pos.fen(), cfg = freeCfg(i % 30, rng);
  const m = E.think(pos, { ...cfg, rng }).move;
  assert.equal(pos.fen(), fen);
  assert.equal(pos.stack.length, i);
  assert.ok(pos.moveFromUci(pos.uci(m)));
  pos.make(m);
}
console.log('OK   Figyelmetlen lépés, vezérvédelem, matt, kényszer, előléptetés és állásmegőrzés.');

// Nyerő állásban a figyelmetlen gép se adjon szándékosan pattot (Helium észrevétele): itt Vb6 patt lenne.
const won = new E.Position('k7/8/8/4K3/8/8/8/1Q6 w - - 0 1');
for (let i = 0; i < 40; i++) {
  const r = E.think(won, { slip: 1, queenGuard: true, rng: () => (i + 0.5) / 40 });
  won.make(r.move);
  assert.ok(won.legalMoves().length > 0, 'patt');
  won.undo();
}
console.log('OK   Nyerő állásban nem választ pattot.');
