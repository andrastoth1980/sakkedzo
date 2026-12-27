// Az automatikus fokozás szabályai a felülettől függetlenül.
const assert = require('node:assert/strict');
const { phaseErrors, phaseUpdate } = require('../src/coach.js');

const empty = { games: 0, good: 0, bad: 0 };
function play(phase, ...errors) {
  return errors.reduce((s, n) => phaseUpdate(s.phase, s.phaseStats, n), { phase, phaseStats: empty });
}
assert.deepEqual(play('A', 3, 0, 3), { phase: 'B', phaseStats: empty });
assert.equal(play('B', 1, 0, 1).phase, 'C');
assert.equal(play('B', 0, 2, 0, 1).phase, 'B');
assert.equal(play('B', 4, 2, 3, 4).phase, 'B');
assert.equal(play('C', 4, 3, 4).phase, 'C');
assert.equal(play('C', 4, 4).phase, 'B');
assert.equal(play('B', 5, 6).phase, 'A');
assert.equal(play('A', 4, 4).phase, 'A');
assert.equal(play('C', 0, 0, 0).phase, 'C');
assert.deepEqual(play('D', 0, 4, 4), { phase: 'D', phaseStats: empty });
assert.deepEqual(empty, { games: 0, good: 0, bad: 0 });

const game = { mode: 'train', phase: 'B', kidMoves: 8, warned: 1, undone: 1,
  warnedPlies: [6], undonePlies: [6], records: [{ ply: 6, kind: 'blunder' }] };
assert.equal(phaseErrors(game), 1);
assert.equal(phaseErrors({ ...game, warned: 2, undone: 2, warnedPlies: [6, 6], undonePlies: [6, 6] }), 1);
assert.equal(phaseErrors({ ...game, records: [], warnedPlies: [6, 8], undonePlies: [6, 10] }), 3);
assert.equal(phaseErrors({ ...game, phase: 'C', records: [] }), 0);
assert.equal(phaseErrors({ phase: 'A', warned: 2, undone: 1, records: [] }), 2);
for (const patch of [{ reason: 'resign' }, { kidMoves: 7 }, { trap: {} }, { mode: 'free' }, { mode: 'tournament' }]) {
  const n = phaseErrors({ ...game, ...patch });
  assert.equal(n, null);
  assert.deepEqual(play('A', 1, 1, n), play('A', 1, 1));
}
console.log('OK   Fokozatváltás, sorozatok és egyszeri hibaszámítás.');
