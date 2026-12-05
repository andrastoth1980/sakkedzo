// Automatikus nehézség: a 0–100 erősség folytonos átmenet a szintek között.
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const { makeSave } = require('../src/save.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const lo = () => 0, hi = () => 0.999;   // determinisztikus „sorsolás”: lo = a felső mélység jön ki (a sorsolt szám kisebb a törtnél), hi = az alsó

/* kulcspontok: a régi szintek értékei */
let c10 = C.skillCfg(10, lo), c30 = C.skillCfg(30, lo), c50 = C.skillCfg(50, lo), c70 = C.skillCfg(70, lo), c90 = C.skillCfg(90, lo);
ok(c10.depth === 1 && c10.noise === 120 && c10.randomChance === 0.2 && c10.useQ === false, 'Kázmér (10): mélység 1, zaj 120, 20% véletlen lépés');
ok(c30.depth === 2 && c30.noise === 70, 'Olga (30): mélység 2, zaj 70');
ok(c50.depth === 3 && c50.noise === 30 && c50.timeMs === 2500, 'Ottó (50): mélység 3, zaj 30');
ok(c70.depth === 4 && c70.noise === 0, 'Rita (70): mélység 4, zaj nélkül');
ok(c90.depth === 6 && c90.noise === 0, 'Miklós (90): mélység 6');

/* köztes értékek: a zaj folyamatosan csökken, a mélység valószínűséggel lép */
let prev = Infinity, mono = true;
for (let s = 0; s <= 100; s += 5) { const n = C.skillCfg(s, lo).noise; if (n > prev) mono = false; prev = n; }
ok(mono, 'a zaj az erősséggel soha nem nő (0→100)');
ok(C.skillCfg(40, hi).depth === 2 && C.skillCfg(40, lo).depth === 3, '40-nél a mélység 2 vagy 3 (valószínűséggel)');
ok(C.skillCfg(40, lo).noise === 50, '40-nél a zaj a két szint közepe (50)');
ok(C.skillCfg(20, lo).noise === 95 && C.skillCfg(20, hi).depth === 1, '20-nál a zaj 95 (Kázmér és Olga között), a mélység 1 vagy 2');
ok(C.skillCfg(-5, lo).noise === 160 && C.skillCfg(500, hi).depth === 6, 'a határokon túli értékek levágódnak');
ok(C.skillCfg('x', lo).depth === 1, 'értelmetlen bemenet: a leggyengébb');
let allOk = true; for (let s = 0; s <= 100; s++) { const g = C.skillCfg(s, Math.random); if (!(g.depth >= 1 && g.depth <= 6 && g.noise >= 0 && g.timeMs > 0)) allOk = false; }
ok(allOk, 'minden egész erősségre érvényes beállítás');

/* anyagi különbség */
const start = new E.Position(E.START_FEN);
ok(C.materialBalance(start, 0) === 0 && C.materialBalance(start, 1) === 0, 'a kezdőállásban egyenlő az anyag');
const up = new E.Position('4k3/8/8/8/8/8/8/4KQ2 w - - 0 1');
ok(C.materialBalance(up, 0) === 9 && C.materialBalance(up, 1) === -9, 'vezérelőny: +9 / −9');
const mix = new E.Position('4k3/p7/8/8/8/8/PP6/3RK3 w - - 0 1');
ok(C.materialBalance(mix, 0) === 5 + 2 - 1, 'bástya + 2 gyalog – 1 gyalog = 6');

/* mentés: régi mentésből a szint az ajánlott botból indul; a határok */
const V = makeSave({ Position: E.Position, START_FEN: E.START_FEN, today: () => '2026-12-05' });
const load = o => V.tidy(V.merge(V.defaultState(), V.sanitize(JSON.parse(JSON.stringify(o)))));
ok(load({ v: 1, xp: 1, rec: { bot: 3, w: 0, l: 0 } }).rec.skill === 50, 'régi mentés, ajánlott: Ottó (3) → 50-es erősség');
ok(load({ v: 1, xp: 1 }).rec.skill === 10, 'új mentés: 10-es erősség');
ok(load({ v: 1, xp: 1, rec: { bot: 2, skill: 999 } }).rec.skill === 100, 'túl nagy érték 100-ra vágva');
ok(load({ v: 1, xp: 1, rec: { bot: 2, skill: 37.5 } }).rec.skill === 37.5, 'tört érték megmarad');
ok(load({ v: 1, xp: 1, kinder: { skill: 80 } }).kinder.skill === 45, 'óvodás mód: legfeljebb 45');
ok(V.gameOk({ id: 1, mode: 'train', kid: 'w', bot: 2, startFen: E.START_FEN, moves: [], auto: true, autoKind: 'rec' }), 'automatikus játszma érvényes');
ok(!V.gameOk({ id: 1, mode: 'train', kid: 'w', bot: 2, startFen: E.START_FEN, moves: [], autoKind: 'x' }), 'ismeretlen autoKind elutasítva');

console.log(fail ? `\n${fail} HIBA` : '\nMinden nehézség-teszt rendben.');
process.exit(fail ? 1 : 0);
