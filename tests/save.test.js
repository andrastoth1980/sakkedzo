// Mentés: hibás, sérült vagy rosszindulatú mentésfájl se tudja elrontani a programot.
const E = require('../src/engine.js');
const { makeSave } = require('../src/save.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const V = makeSave({ Position: E.Position, START_FEN: E.START_FEN, today: () => '2026-11-29' });
const load = o => V.tidy(V.merge(V.defaultState(), V.sanitize(JSON.parse(JSON.stringify(o)))));
const goodGame = { id: 1, mode: 'train', kid: 'w', bot: 2, phase: 'A', startFen: E.START_FEN, moves: ['e2e4'], records: [{ ply: 0, kind: 'tip' }] };

ok(V.validSave(V.defaultState()), 'az alapállapot érvényes mentés');
ok(V.validSave(Object.assign(V.defaultState(), { currentGame: goodGame })), 'a rendes félbehagyott játszma érvényes');
for (const mode of ['train', 'tournament', 'endgame', 'pawn', 'develop']) ok(V.gameOk(Object.assign({}, goodGame, { mode })), `a(z) ${mode} módú játszma érvényes`);

/* hibás részek: a program akkor is elinduljon, és a jó rész megmaradjon */
let s = load({ v: 1, xp: 120, school: 'x', kinder: 5, phase: 'X', rec: { bot: 99, w: 1, l: 0 }, settings: { clock: 'rossz', childName: 'Bence' } });
ok(s.xp === 120 && s.settings.childName === 'Bence', 'a jó adatok (xp, név) megmaradnak');
ok(V.isObj(s.school) && V.isObj(s.kinder) && V.isObj(s.kinder.moves), 'a hibás school/kinder helyére objektum kerül');
ok(s.phase === 'A', 'ismeretlen fokozat helyett A');
ok(s.rec.bot === 5, 'a túl nagy ellenfél-szám 5-re korlátozódik');
ok(s.settings.clock === '15+5', 'hibás óra-beállítás helyett az alap');
s = load({ v: 1, xp: 1, rec: { bot: 0.5 }, settings: { clock: '10+5' } });
ok(s.rec.bot === 1 && s.settings.clock === '10+5', 'tört ellenfél-szám 1; érvényes óra megmarad');
s = load({ v: 1, xp: 1, kinder: { stars: -5, moves: { 1: true, 2: 'x', 3: [] } } });
ok(s.kinder.stars === 0 && s.kinder.moves[1] === true && !('2' in s.kinder.moves) && !('3' in s.kinder.moves), 'negatív csillag 0; hibás lépésiskola-bejegyzések törlődnek');
s = load({ v: 1, xp: 1, kinder: { stars: 'x' } });
ok(s.kinder.stars === 0, 'szöveges csillagszám 0');
s = load({ v: 1, xp: 1, school: { s1: { done: true }, s2: 'x', s3: 7 } });
ok(s.school.s1 && s.school.s1.done && !('s2' in s.school) && !('s3' in s.school), 'a Megnyitás-iskola hibás bejegyzései törlődnek');

/* játszmák és előzmények */
const bad = [
  ['ismeretlen mód', { mode: 'x' }], ['ismeretlen fokozat', { phase: 'Z' }], ['hibás lépés', { moves: [1, 2] }], ['hibás bejegyzés', { records: [{ ply: -1 }] }],
  ['tört ply', { records: [{ ply: 1.5 }] }], ['ismeretlen ellenfél', { bot: 99 }], ['hibás kezdőállás', { startFen: 'nem fen' }], ['hibás szín', { kid: 'x' }]
];
for (const [name, patch] of bad) ok(!V.gameOk(Object.assign({}, goodGame, patch)), `elutasított félbehagyott játszma: ${name}`);
s = load({ v: 1, xp: 1, currentGame: Object.assign({}, goodGame, { mode: 'x' }) });
ok(s.currentGame === null, 'a hibás félbehagyott játszmát eldobja (a többi mentés marad)');
const h = { id: 5, blunders: 1, startFen: E.START_FEN, moves: ['e2e4'], records: [] };
s = load({ v: 1, xp: 1, history: [h, Object.assign({}, h, { moves: [1] }), Object.assign({}, h, { records: [{ ply: 'x' }] }), 'x', null] });
ok(s.history.length === 1, 'az előzményekből csak az érvényes marad: ' + s.history.length);

/* rosszindulatú kulcsok */
const raw = JSON.parse('{"v":1,"xp":3,"__proto__":{"polluted":1},"settings":{"__proto__":{"evil":1},"childName":"A"},"constructor":{"x":1}}');
const out = V.tidy(V.merge(V.defaultState(), V.sanitize(raw)));
ok(({}).polluted === undefined && ({}).evil === undefined, 'az Object.prototype nem módosul');
ok(out.polluted === undefined && out.settings.evil === undefined && Object.getPrototypeOf(out) === Object.prototype, 'a __proto__ kulcs nem kerül át a mentésbe');
ok(out.settings.childName === 'A', 'a rendes beállítás átjön');

/* en passant mező a FEN-ben */
const p1 = new E.Position('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq x9 0 1');
ok(p1.ep === -1, 'hibás en passant mező figyelmen kívül marad');
const p2 = new E.Position('rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq e6 0 2');
ok(p2.ep === (5 * 16 + 4), 'érvényes en passant mező megmarad');

console.log(fail ? `\n${fail} HIBA` : '\nMinden mentés-teszt rendben.');
process.exit(fail ? 1 : 0);
