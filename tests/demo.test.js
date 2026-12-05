// Veszély-bemutató: az ellenfél melyik lépéssel ütné le a bábunkat (ezt animálja a program olvasás helyett).
const E = require('../src/engine.js');
const C = require('../src/coach.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };

// világos huszár e5-ön, fekete gyalog d6 üti
let pos = new E.Position('4k3/8/3p4/4N3/8/8/8/4K3 w - - 0 1');
let tm = C.threatMove(pos, E.sqIndex('e5'));
ok(tm && tm.from === E.sqIndex('d6') && tm.to === E.sqIndex('e5') && tm.captured, 'a gyalog d6xe5 – ezt mutatjuk meg');
ok(pos.turn === 0 && pos.fen && pos.fen() === '4k3/8/3p4/4N3/8/8/8/4K3 w - - 0 1', 'a vizsgálat után az állás változatlan (a „null lépés” visszavonódik)');

// több támadó: a legkisebb értékűt választja (gyalog a vezér előtt)
pos = new E.Position('3k4/4r3/3p4/4N3/8/8/8/4K3 w - - 0 1');
tm = C.threatMove(pos, E.sqIndex('e5'));
ok(tm && (tm.piece & 7) === 1, 'több támadó közül a gyalogot választja');

// nem támadott bábu: nincs lépés
pos = new E.Position('4k3/8/8/4N3/8/8/8/4K3 w - - 0 1');
ok(C.threatMove(pos, E.sqIndex('e5')) === null, 'ha senki nem támadja a bábut: nincs lépés');

// sakkban a világos király: nem vizsgálunk (null lépés sakkban nem érvényes)
pos = new E.Position('4k3/8/8/4N3/8/8/4r3/4K3 w - - 0 1');
ok(C.threatMove(pos, E.sqIndex('e5')) === null, 'sakkban nincs bemutató (null)');

console.log(fail ? `\n${fail} HIBA` : '\nMinden bemutató-teszt rendben.');
process.exit(fail ? 1 : 0);
