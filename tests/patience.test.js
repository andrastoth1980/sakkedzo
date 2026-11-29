// Türelem-csillag: mikor jár, és mikor nem.
const C = require('../src/coach.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const base = { mode: 'train', phase: 'A', kind: 'good', assistedPly: undefined, ply: 6, turnStart: 1000, now: 6000, ms: 4000 };
const p = o => C.patientMove(Object.assign({}, base, o));

ok(p({}) === true, 'lassú (5 mp), jó lépés: jár');
ok(p({ now: 5000 }) === true, 'pontosan 4 mp: jár');
ok(p({ now: 4999 }) === false, '3,999 mp: nem jár');
ok(p({ kind: 'blunder' }) === false, 'lógó bábu (hiba): nem jár');
ok(p({ kind: 'stalemate' }) === false, 'patt: nem jár');
ok(p({ kind: 'missed' }) === true, 'kihagyott lehetőség nem hiba: jár');
ok(p({ assistedPly: 6 }) === false, 'ha a bagoly közbeszólt ebben a körben: nem jár');
ok(p({ assistedPly: 4 }) === true, 'korábbi körben szólt a bagoly: most jár');
ok(p({ phase: 'D' }) === false, 'verseny fokozatban (óra): nem jár');
ok(p({ mode: 'tournament' }) === false, 'verseny-próba: nem jár');
ok(p({ mode: 'endgame' }) === false && p({ mode: 'pawn' }) === false, 'végjáték-gyakorlat: nem jár');
ok(p({ mode: 'develop' }) === true, 'Fejlődési verseny: jár');
ok(p({ turnStart: 0 }) === false && p({ turnStart: undefined }) === false, 'ha nincs körkezdet: nem jár');

console.log(fail ? `\n${fail} HIBA` : '\nMinden türelem-teszt rendben.');
process.exit(fail ? 1 : 0);
