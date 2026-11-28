// Feladványok ellenőrzése: szabályos állás, szabályos és helyes megoldások.
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const { PUZZLES } = require('../src/puzzles.js');

let fail = 0;
const count = {};
const ids = new Set();
for (const p of PUZZLES) {
  count[p.t] = (count[p.t] || 0) + 1;
  if (ids.has(p.id)) { fail++; console.log('HIBA dupla id ' + p.id); }
  ids.add(p.id);
  let pos;
  try { pos = new E.Position(p.fen); } catch (e) { fail++; console.log(`HIBA ${p.id}: rossz FEN`); continue; }
  // a nem lépő fél nem lehet sakkban
  if (pos.isAttacked(pos.kings[pos.turn ^ 1], pos.turn)) { fail++; console.log(`HIBA ${p.id}: szabálytalan állás`); }
  if (!p.sol.length) { fail++; console.log(`HIBA ${p.id}: nincs megoldás`); }
  const base = E.evalMaterial(pos);
  for (const u of p.sol) {
    const m = pos.moveFromUci(u);
    if (!m) { fail++; console.log(`HIBA ${p.id}: szabálytalan megoldás ${u}`); continue; }
    if (p.t === 'matt1' && !C.isMateMove(pos, m)) { fail++; console.log(`HIBA ${p.id}: ${u} nem matt`); }
    if (p.t === 'ingyen' || p.t === 'villa') {
      const v = C.exactValue(pos, m, p.t === 'villa' ? 4 : 3);
      if (v - base < 200) { fail++; console.log(`HIBA ${p.id}: ${u} nem nyer anyagot (${v - base})`); }
    }
    if (p.t === 'mentsd') {
      const v = C.exactValue(pos, m, 3);
      if (v < base - 50) { fail++; console.log(`HIBA ${p.id}: ${u} nem menti meg a bábut (${v - base})`); }
      pos.make(m);
      if (C.threats(pos).some(x => x.gain >= 200)) { fail++; console.log(`HIBA ${p.id}: ${u} után is leüthető bábu marad`); }
      pos.undo();
    }
  }
}
console.log('témák:', count);
for (const t of Object.keys(count)) {
  const p = PUZZLES.find(x => x.t === t);
  const pos = new E.Position(p.fen);
  console.log(`minta ${p.id}: ${p.fen}  megoldás: ${p.sol.map(u => pos.san(pos.moveFromUci(u))).join(', ')}`);
}
{
  const { MIXED_PUZZLES, mixedPosition, gradeMixedMove } = C;
  const examples = {
    'te-01': [['g1f3', 'f1c4'], 'f1a6'],
    'te-02': [['c3d5', 'c3a4'], 'g1f3'],
    'te-03': [['d1f3', 'g2f3'], 'a2a3'],
    'te-04': [['a3a1', 'g2g3'], 'a3a4'],
    'te-05': [['g8f6', 'b8c6'], 'c8h3'],
    'te-06': [['c6b4', 'c6e5'], 'a7a6'],
    'te-07': [['h7g6', 'f7g6'], 'a7a6'],
    'te-08': [['a6a8', 'g7g6'], 'a6a5'],
    'te-09': [['g2g3', 'g1h3'], 'g1f3'],
    'te-10': [['g7g6', 'g8h6'], 'c6d4']
  };

  const keys = new Set();
  assert.equal(MIXED_PUZZLES.length, Object.keys(examples).length);
  for (const p of MIXED_PUZZLES) {
    const { pos, last } = mixedPosition(p);
    const fen = pos.fen();
    assert(!keys.has(pos.key()), p.id);
    keys.add(pos.key());
    assert.equal(pos.uci(last), p.line.split(' ').at(-1), p.id);
    assert.notEqual(E.colorOf(last.piece), pos.turn, p.id);
    assert(!pos.status(0).over, p.id);
    const an = C.analyzeTurn(pos);
    const threat = C.mateThreat(pos);
    if (p.goal === 'calm') assert(!an.free.length && !an.danger.length && !threat, p.id);
    if (p.goal === 'save') assert(an.danger.some(d => E.sqName(d.sq) === p.sq), p.id);
    if (p.goal === 'capture') assert(an.free.length && !threat, p.id);
    if (p.goal === 'mate') assert(threat && threat.backRank === !!p.backRank, p.id);
    const grade = u => {
      const m = pos.moveFromUci(u);
      assert(m, p.id + ' ' + u);
      return gradeMixedMove(p, pos, m, an);
    };
    const [good, bad] = examples[p.id];
    for (const u of good) assert(grade(u), p.id + ' ' + u);
    assert(!grade(bad), p.id + ' ' + bad);
    assert.equal(pos.fen(), fen, p.id);
  }
  console.log('Te jössz! – 10 állás, az utolsó lépések és az értékelés rendben.');
}
console.log(fail ? `\n${fail} HIBA` : '\nMinden feladvány rendben.');
process.exit(fail ? 1 : 0);
