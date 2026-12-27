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

/* A normál, az iskolás szabad és az óvodás szabad játszma külön él. */
const F = require('../src/free.js');
const fg = { id: 21, mode: 'free', profile: 'school', created: '2026-12-27', kid: 'b', level: 37.5,
  startFen: E.START_FEN, moves: ['e2e4', 'c7c5'] };
const kg = { ...fg, id: 22, profile: 'kinder', kid: 'w', level: 5 };
const state = V.defaultState();
state.rec.skill = 10;   // az egyszeri -1 → 10 átváltás után hasonlítjuk össze
state.currentGame = { ...goodGame, warnedPlies: [0], undonePlies: [] };
state.freeGame = fg;
state.kinder.freeGame = kg;
state.free.rating = 837.5;
state.kinder.free.rating = F.freeStart(5, true);
ok(V.validSave(state) && !V.gameOk(fg) && V.freeGameOk(fg), 'mindhárom mentési hely működik, nem keverhetők össze');
ok(JSON.stringify(load(state)) === JSON.stringify(state), 'mentés és betöltés azonos állapotot ad');
ok(load({ v: 1, xp: 2 }).free.rating === null, 'a régi mentés nem kap rögtön új szintet');
ok(!V.validSave({ ...state, freeGame: kg }) && !V.validSave({ ...state, kinder: { freeGame: fg } }), 'profilcsere tiltva');
ok(!V.freeGameOk({ ...kg, kid: 'b' }, 'kinder') && !V.freeGameOk({ ...kg, level: 99 }, 'kinder'), 'óvodás szín és szintkorlát');
for (const patch of [{ moves: ['e2e5'] }, { moves: ['e2e4q'] }, { moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4', 'b2b3'] },
  { moves: [...Array(3)].flatMap(() => ['g1f3', 'g8f6', 'f3g1', 'f6g8']) }, { level: -1 }, { id: -1 }, { created: '2026-02-31' }]) {
  const badFree = { ...state, freeGame: { ...fg, ...patch } };
  const recovered = load(badFree);
  ok(!V.validSave(badFree) && !recovered.freeGame && recovered.kinder.freeGame.id === 22 && recovered.currentGame.id === 1,
    'sérült szabad parti elkülönítve: ' + JSON.stringify(patch));
}
const broken = { ...state, free: { ...state.free, rating: '999', history: {}, day: { rewarded: 42 } } };
ok(!V.validSave(broken) && load(broken).free.rating === null && load(broken).free.day.rewarded === 0, 'hibás szabad állapot javítása');
const position = new E.Position();
for (const u of ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6']) position.make(position.moveFromUci(u));
const lesson = { id: '32-6', gameId: 32, date: fg.created, version: 1, type: 'mate1', kid: 'w', sourceResult: 'loss',
  fen: position.fen(), ply: 6, actual: ['a2a3', 'f6h5'], better: ['h5f7'], accepted: ['h5f7'], rejected: ['a2a3'],
  targetSq: E.sqIndex('e8'), backRank: false, hypothetical: false, priority: 100, attempts: 0, done: false, rewarded: false, shownAt: null };
state.lessons = [lesson];
state.lessonDay = { date: fg.created, done: 2, rewarded: 1 };
const entry = { ...fg, id: 31, date: fg.created, result: 'loss', reason: 'resign', kidMoves: 1, topics: ['save'] };
state.free.history = [entry, { ...entry, id: 32 }];
state.lessonScan = { version: 1, completed: [31], pending: { gameId: 32, candidateIndex: 2 } };
ok(V.validSave(state) && JSON.stringify(load(state)) === JSON.stringify(state), 'lecke, napi keret és félbemaradt elemzés visszatöltése');
for (const patch of [{ fen: 'x' }, { better: ['e1e8'] }, { actual: ['a2a3', 'f6h5', 'b2b3'] }, { accepted: ['a2a3'] },
  { rejected: ['h5f7'] }, { targetSq: 8 }, { type: 'x' }, { attempts: 3 }]) {
  const b = { ...state, lessons: [lesson, { ...lesson, id: 'hibas', ...patch }] };
  ok(!V.validSave(b) && load(b).lessons.length === 1, 'hibás lecke kiszűrése: ' + JSON.stringify(patch));
}
const excess = { ...state, free: { ...state.free, history: Array.from({ length: 22 }, (_, i) => ({ ...entry, id: i + 100 })) },
  lessons: Array.from({ length: 14 }, (_, i) => ({ ...lesson, id: String(i) })),
  lessonDay: { date: fg.created, done: 4, rewarded: 4 },
  lessonScan: { version: 1, completed: [99, 101, 105, 105], pending: { gameId: 101, candidateIndex: 9 } } };
const limited = load(excess);
ok(!V.validSave(excess) && limited.free.history.length === 20 && limited.lessons.length === 12 &&
  limited.lessonDay.done === 0 && limited.lessonScan.completed.join() === '105' && !limited.lessonScan.pending &&
  V.validSave(limited), 'méretkorlátok, duplikáció és árva elemzések takarítása');

console.log(fail ? `\n${fail} HIBA` : '\nMinden mentés-teszt rendben.');
process.exit(fail ? 1 : 0);
