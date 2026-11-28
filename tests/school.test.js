// Megnyitás-iskola: a leckék állásai és a kérdések helyessége.
// - minden lépés szabályos, pontosan 1 jó válasz van
// - a jó válasz nem ad el bábut (az edző szerint)
// - ahol a magyarázat mattot / villát / ingyen bábut ígér, az tényleg így van
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const { SCHOOL } = require('../src/school.js');

let fail = 0, n = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } };
const posOf = (moves, fen) => {
  const p = new E.Position(fen);
  for (const u of moves || []) { const m = p.moveFromUci(u); if (!m) return null; p.make(m); }
  return p;
};

for (const st of SCHOOL.STEPS) {
  for (const [i, pg] of (st.pages || []).entries()) {
    const p = posOf(pg.moves, pg.fen);
    ok(!!p, `${st.id} ${i + 1}. oldal: szabálytalan lépéssor`);
    for (const [a, b] of pg.arrows || []) ok(/^[a-h][1-8]$/.test(a) && /^[a-h][1-8]$/.test(b), `${st.id} oldal ${i + 1}: rossz nyíl ${a}-${b}`);
  }
  for (const [i, q] of (st.quiz || []).entries()) {
    n++;
    const tag = `${st.id} ${i + 1}. kérdés`;
    const p = posOf(q.moves);
    ok(!!p, `${tag}: szabálytalan lépéssor`);
    if (!p) continue;
    ok(q.opts.length === 3 && q.opts.filter(o => o.good).length === 1, `${tag}: pontosan 1 jó és 3 lehetőség kell`);
    for (const o of q.opts) {
      const m = p.moveFromUci(o.u);
      ok(!!m, `${tag}: szabálytalan lehetőség ${o.u}`);
      if (!m) continue;
      const san = p.san(m, 'hu');
      if (o.good) {
        const an = C.analyzeTurn(p);
        const cls = C.classifyMove(p, m, an);
        ok(cls.kind !== 'blunder', `${tag}: a jó válasz (${san}) bábut veszít`);
      }
      if (/matt/.test(o.t) && !o.good) {
        p.make(m);
        const mate = C.mateInOne(p);
        p.undo();
        ok(!!mate, `${tag}: „${san}” után a szöveg mattot ígér, de nincs`);
      }
      if (/villa|Vxe5\+/.test(o.t) && !o.good) {
        p.make(m);
        const q5 = p.legalMoves().find(x => p.uci(x) === 'h5e5');
        let fork = false;
        if (q5) { p.make(q5); fork = p.inCheck() && C.forkTargets(p, q5.to).length >= 2; p.undo(); }
        p.undo();
        ok(fork, `${tag}: „${san}” után nincs Vxe5+ villa`);
      }
      if (/ingyen/i.test(o.t) && o.good) {
        ok(!!m.captured && C.see(p, m.to) === E.MV[E.typeOf(m.captured)] || C.see(p, m.to) >= 0, `${tag}: „${san}” nem ingyen ütés`);
      }
    }
  }
}
console.log(`${SCHOOL.STEPS.length} lépcső, ${n} kérdés ellenőrizve.`);
console.log(fail ? `\n${fail} HIBA` : 'Minden iskolai teszt rendben.');
process.exit(fail ? 1 : 0);
