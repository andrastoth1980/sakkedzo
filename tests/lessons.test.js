// Rövid leckék: a korábbi parti, a jelölés és a válasz egyezzen.
'use strict';
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), L = require('../src/lessons.js');
const V = require('../src/save.js').makeSave({ ...E, today: () => '2026-12-27' });
const today = '2026-12-27';
function game(startFen, moves, extra = {}) {
  return { id: 12, mode: 'free', profile: 'school', date: today, result: 'loss', kid: 'w',
    startFen, moves: moves.split(' '), ...extra };
}
function lesson(g) {
  const snapshot = JSON.stringify(g);
  const c = L.lessonCandidates(g)[0];
  assert.ok(c, snapshot);
  const r = L.proveLesson(c, { timeMs: 5000 });
  assert.equal(r.status, 'proved', snapshot);
  const l = r.lesson;
  assert.equal(JSON.stringify(g), snapshot);
  assert.ok(V.lessonOk(l));
  assert.ok(l.actual.length + l.better.length <= 4);
  assert.equal(l.actual[0], g.moves[l.ply]);
  assert.equal(L.checkTry(l, l.better[0]), 'correct');
  for (const u of l.rejected) assert.equal(L.checkTry(l, u), 'incorrect');
  assert.equal(L.checkTry(l, 'a1a1'), 'unknown');
  assert.equal(L.checkTry({ ...l, version: 0 }, l.better[0]), 'unknown');
  return l;
}

const rank = game('6k1/5ppp/8/8/8/8/5PPP/RR4K1 w - - 0 1', 'a1a2');
const mate = lesson(rank);
assert.equal(mate.type, 'mate1');
assert.deepEqual(mate.accepted.sort(), ['a1a8', 'b1b8']);
assert.equal(L.lessonPracticeTheme(mate), 'alapsor');
assert.equal(L.lessonPracticeTheme({ ...mate, backRank: false }), 'matt1');
assert.equal(L.checkTry(mate, 'a1a2'), 'incorrect');
const black = lesson(game('r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', 'a8a7', { mode: 'tournament', kid: 'b' }));
assert.equal(black.better[0], 'a8a1');
assert.equal(black.targetSq, E.sqIndex('g1'));
for (const mode of ['train', 'tournament', 'free']) {
  assert.equal(L.lessonCandidates({ ...rank, mode, records: [{ ply: 0, kind: 'good' }] })[0].type, 'mate1');
}
for (const extra of [{ mode: 'endgame' }, { mode: 'develop' }, { mode: 'pawn' }, { mode: 'kinder' },
  { autoKind: 'kinder' }, { profile: 'kinder' }, { kinder: true }, { trap: { id: 'legal' } },
  { kid: 'x' }, { startFen: 'x' }, { date: '2026-02-31' }, { moves: ['a1a2', 'a8a2'] }]) {
  assert.deepEqual(L.lessonCandidates({ ...rank, ...extra }), []);
}
assert.equal(L.lessonKey(rank.startFen), L.lessonKey(rank.startFen.replace('0 1', '20 40')));
assert.equal(L.lessonCandidates(rank, { excludeKeys: [L.lessonKey(rank.startFen)] }).length, 0);
assert.deepEqual(L.lessonCandidates(rank, { timeMs: 0 }), []);
const fool = game(E.START_FEN, 'f2f3 e7e5 g2g4 b8c6', { mode: 'train', kid: 'b' });
assert.deepEqual(L.lessonCandidates(fool), []);   // a trükköt régi mentésből is felismeri
const forced = '7k/5B2/5K2/8/8/8/8/R7 b - - 0 1';
assert.equal(new E.Position(forced).legalMoves().length, 1);
assert.deepEqual(L.lessonCandidates(game(forced, 'h8h7', { kid: 'b' })), []);
const checked = '6k1/5ppp/8/8/8/8/5PrP/R5K1 w - - 0 1';
assert.ok(new E.Position(checked).inCheck() && new E.Position(checked).moveFromUci('g1h1'));
assert.deepEqual(L.lessonCandidates(game(checked, 'g1h1')), []);
assert.deepEqual(L.lessonCandidates(game('6k1/5ppp/8/8/8/1qq5/5PPP/R5K1 w - - 0 1', 'a1a2')), []);

const moved = game('6k1/8/8/8/8/r7/8/1R4K1 w - - 0 1', 'b1b3 a3b3');
const save = lesson(moved);
assert.equal(save.type, 'save');
assert.equal(save.targetSq, E.sqIndex('b1'));
assert.equal(save.hypothetical, false);
assert.deepEqual(save.actual, moved.moves);
assert.equal(save.better[0].slice(0, 2), 'b1');
assert.equal(L.lessonPracticeTheme(save), null);   // a bástya a lépés előtt még biztonságban volt
const missed = lesson(game('6k1/8/8/8/8/rR6/8/6K1 w - - 0 1', 'g1h1 a3a4'));
assert.equal(missed.targetSq, E.sqIndex('b3'));
assert.equal(L.lessonPracticeTheme(missed), 'mentsd');
assert.equal(missed.better[0], 'b3a3');   // a támadó leütése
assert.equal(missed.hypothetical, true);
assert.equal(missed.actual[1], 'a3b3');
const capture = lesson(game('6k1/5p2/8/5r2/3N4/8/5P2/6K1 w - - 0 1', 'g1h1'));
assert.equal(capture.type, 'capture');
assert.equal(capture.better[0], 'd4f5');
assert.equal(L.lessonPracticeTheme(capture), 'ingyen');
const prevent = lesson(game('3r2k1/5ppp/8/8/8/N7/5PPP/6K1 w - - 0 1', 'a3b5 d8d1'));
assert.equal(prevent.type, 'preventMate');
assert.equal(prevent.hypothetical, false);
assert.equal(L.lessonPracticeTheme(prevent), 'ablak');
assert.equal(L.lessonPracticeTheme({ ...prevent, backRank: false }), null);
assert.equal(L.checkTry(prevent, 'a3b5'), 'incorrect');
assert.equal(L.checkTry(prevent, 'h2h3'), 'correct');
assert.ok(['f', 'g', 'h'].includes(prevent.better[0][0]));

const promotion = lesson(game('7k/5P2/6K1/8/8/8/8/8 w - - 0 1', 'g6f6'));
assert.deepEqual(promotion.accepted.sort(), ['f7f8q', 'f7f8r']);
assert.equal(L.checkTry(promotion, 'f7f8n'), 'incorrect');
assert.equal(lesson(game('6k1/5ppp/8/8/8/8/5PPP/R3K2R w K - 0 1', 'e1g1')).actual[0], 'e1g1');
assert.equal(lesson(game('6k1/5ppp/8/3Pp3/8/8/5PPP/R5K1 w - e6 0 2', 'd5e6')).actual[0], 'd5e6');

const c = L.lessonCandidates(moved)[0];
for (const opts of [{ timeMs: 0 }, { maxNodes: 1 }]) {
  assert.deepEqual(L.proveLesson(c, opts), { status: 'timeout', lesson: null });
}
for (const patch of [{ fen: 'x' }, { type: 'capture' }, { targetSq: 7 }, { actualReply: 'a1a4' },
  { kid: 'b' }, { played: 'b1b3q' }, { twice: [L.lessonKey(c.fen)] }]) {
  assert.deepEqual(L.proveLesson({ ...c, ...patch }), { status: 'rejected', lesson: null });
}
const quiet = { ...save, sourceResult: 'win', priority: 1 };
const list = [mate, quiet];
assert.equal(L.pickLesson(list, today), quiet);
assert.equal(L.pickLesson(list, '2026-12-28'), mate);
assert.equal(list[0], mate);
assert.equal(L.pickLesson([{ ...quiet, done: true }, mate], today), mate);
assert.equal(L.pickLesson([{ ...quiet, done: true }], today), null);
console.log('OK   Saját leckék: négy téma, trükkök, célmező, időkorlát, különleges lépések és kiválasztás.');

// Igaz-e, hogy „megmentetted” / „kivédted”? Csak ha a veszély már a hibás lépés előtt is ott volt (Helium észrevétele).
const at = (fen, type, targetSq) => L.lessonThreatened({ fen, type, targetSq });
const sq = u => (+u[1] - 1) * 16 + 'abcdefgh'.indexOf(u[0]);
assert.equal(at('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'save', sq('d8')), false);
assert.equal(at('6k1/8/8/8/8/r7/8/1R4K1 w - - 0 1', 'save', sq('b1')), false);
assert.equal(at('6k1/8/8/8/8/8/r7/N5K1 w - - 0 1', 'save', sq('a1')), true);
assert.equal(at('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'preventMate', sq('e1')), false);
assert.equal(L.lessonPracticeTheme({ fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', type: 'preventMate', backRank: true, targetSq: sq('e1') }), null);
assert.equal(at('3r2k1/5ppp/8/8/8/N7/5PPP/6K1 w - - 0 1', 'preventMate', sq('g1')), true);
assert.equal(L.lessonPracticeTheme({ fen: '6k1/8/8/8/8/r7/8/1R4K1 w - - 0 1', type: 'save', targetSq: sq('b1') }), null);
console.log('OK   A „megmentetted / kivédted” szöveg csak valódi, már fennálló veszélynél jár.');
