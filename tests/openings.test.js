// Megnyitási vonalak: szabályosak-e, van-e magyarázat a gyerek lépéseihez, és nem ad-e el bábut a repertoár.
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const O = require('../src/openings.js');

let fail = 0;
const ids = new Set();
for (const l of O.OPENING_LINES) {
  if (ids.has(l.id)) { fail++; console.log('HIBA: dupla azonosító ' + l.id); }
  ids.add(l.id);
  const pos = new E.Position();
  const kidParity = l.side === 'w' ? 0 : 1;
  const sans = [];
  let bad = false;
  l.list.forEach((u, i) => {
    if (bad) return;
    const m = pos.moveFromUci(u);
    if (!m) { fail++; bad = true; console.log(`HIBA ${l.id}: szabálytalan lépés #${i} ${u} (${pos.fen()})`); return; }
    if (i % 2 === kidParity) {
      if (!l.notes[i]) { fail++; console.log(`HIBA ${l.id}: nincs magyarázat a gyerek lépéséhez #${i} ${u}`); }
      const an = C.analyzeTurn(pos);
      const cls = C.classifyMove(pos, m, an);
      if (cls.kind === 'blunder') { fail++; console.log(`HIBA ${l.id}: a repertoár lépése bábut veszít #${i} ${u} (${cls.value} vs ${an.best})`); }
    }
    sans.push(pos.san(m, 'hu'));
    pos.make(m);
  });
  if (!bad) console.log(`OK   ${l.id}: ${sans.join(' ')}`);
}
const bw = O.buildBook(E, 'w'), bb = O.buildBook(E, 'b');
console.log(`könyv: világos-repertoár ${bw.size} állás, sötét-repertoár ${bb.size} állás`);
console.log(fail ? `\n${fail} HIBA` : '\nMinden megnyitási vonal rendben.');
process.exit(fail ? 1 : 0);
