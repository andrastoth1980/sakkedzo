// Az ellenfél zsákja: csak az ingyen elvitt bábuk számítanak, a cserék nem.
const E = require('../src/engine.js');
const C = require('../src/coach.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const W = 0, B = 1, S = E.START_FEN;
const loss = (moves, kid) => C.freeLosses(S, moves.split(' '), kid);

// 1.e4 d5 2.Ba6?? bxa6 – a futó ingyen elvész
let bag = loss('e2e4 d7d5 f1a6 b7a6', W);
ok(bag.length === 1 && (bag[0] & 7) === 3 && bag[0] >> 3 === 0, 'ingyen elvitt futó a zsákban: ' + bag.length);

// 1.e4 d5 2.exd5 Qxd5 – a gyalog cseréje: visszaütés, nem ingyen
bag = loss('e2e4 d7d5 e4d5 d8d5', W);
ok(bag.length === 0, 'a gyalog visszaütése csere, nem kerül a zsákba');

// 1.e4 e5 2.Nf3 Nc6 3.Bb5 Nf6 4.O-O Nxe4 – a védtelen e4 gyalog ingyen elvész
bag = loss('e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4', W);
ok(bag.length === 1 && (bag[0] & 7) === 1, 'védtelen gyalog elvész: ' + bag.length);

// 1.e4 d5 2.exd5 c6 3.dxc6 Nxc6 – a c6 mezőn a gyerek ütött, a gép visszaüt: csere
bag = loss('e2e4 d7d5 e4d5 c7c6 d5c6 b8c6', W);
ok(bag.length === 0, 'visszaütés ugyanazon a mezőn: csere, nem ingyen');

// sötéttel játszó gyerek: a világos gép ingyen visz el
bag = C.freeLosses(S, ['e2e4', 'g8f6', 'e4e5', 'f6e4', 'd2d3', 'e4f2', 'e1f2'], B);
ok(bag.length === 0, 'a gyerek lova gyalogért cserélődik: nem ingyen ' + bag.length);

// a gép saját bábuját nem számoljuk
bag = loss('e2e4 d7d5 e4d5', W);
ok(bag.length === 0, 'a gyerek ütése nem kerül a zsákba');

// hibás lépéslista: nem omlik össze
ok(C.freeLosses(S, ['e2e4', 'zz'], W).length === 0, 'hibás lépés a listában: csendben megáll');

console.log(fail ? `\n${fail} HIBA` : '\nMinden zsák-teszt rendben.');
process.exit(fail ? 1 : 0);
