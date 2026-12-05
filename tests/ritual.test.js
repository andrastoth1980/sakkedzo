// „Kéz az ölbe, szem a táblán” rutin: mikor fut, és mikor nem.
const C = require('../src/coach.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const base = { on: true, mode: 'train', phase: 'A', kidMoves: 0, assisted: false };
const r = o => C.ritualDue(Object.assign({}, base, o));

ok(r({}) === true, 'A fokozat, első lépés: fut');
ok(r({ kidMoves: 7 }) === true && r({ kidMoves: 8 }) === false, 'A fokozatban az első 8 saját lépésnél fut');
ok(r({ phase: 'B', kidMoves: 3 }) === true && r({ phase: 'B', kidMoves: 4 }) === false, 'B fokozatban az első 4 saját lépésnél fut');
ok(r({ phase: 'C' }) === false && r({ phase: 'D' }) === false, 'C és D fokozatban nem fut');
ok(r({ on: false }) === false, 'kikapcsolva (szülői beállítás) nem fut');
ok(r({ assisted: true }) === false, 'ha a bagoly már közbeszólt ebben a körben: nem duplázzuk');
ok(r({ mode: 'tournament' }) === false && r({ mode: 'endgame' }) === false && r({ mode: 'pawn' }) === false, 'verseny-próbán és végjátékban nem fut');
ok(r({ mode: 'develop' }) === true, 'Fejlődési versenyen fut');

console.log(fail ? `\n${fail} HIBA` : '\nMinden rutin-teszt rendben.');
process.exit(fail ? 1 : 0);
