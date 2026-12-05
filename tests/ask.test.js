// „Koppints, mit támad!”: a gyerek válaszának kiértékelése.
const C = require('../src/coach.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };

ok(C.askCheck([36], { tap: 36 }) === 'found', 'a veszélyben lévő bábura koppint: megtalálta');
ok(C.askCheck([36, 52], { tap: 52 }) === 'found', 'több veszélyes bábu közül bármelyik jó');
ok(C.askCheck([36], { tap: 20 }) === 'miss', 'másik bábura koppint: nem talált');
ok(C.askCheck([], { ok: true }) === 'ok-right', 'nincs veszély, 👍: jól látja');
ok(C.askCheck([36], { ok: true }) === 'ok-wrong', 'van veszély, de 👍: nem jó');
ok(C.askCheck([], { tap: 20 }) === 'tap-nodanger', 'nincs veszély, mégis koppint: nem jó');

console.log(fail ? `\n${fail} HIBA` : '\nMinden koppintás-teszt rendben.');
process.exit(fail ? 1 : 0);
