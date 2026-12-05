// Óvodás mód: a Lépésiskola minden lépése szabályos, a csillagok elérhetők, és a gyalogot is le lehet ütni.
const E = require('../src/engine.js');
const K = require('../src/kinder.js');
const tools = require('../tools/i18n.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const NAME = { 1: 'gyalog', 2: 'huszár', 3: 'futó', 4: 'bástya', 5: 'vezér', 6: 'király' };

ok(K.MOVE_ORDER.slice().sort().join() === '1,2,3,4,5,6', 'mind a hat bábu szerepel a Lépésiskolában');
for (const type of K.MOVE_ORDER) {
  const steps = K.lessonSteps(type);
  ok(steps.length === 4 && steps[3].capture && !steps[0].capture, `${NAME[type]}: 3 csillag + 1 leütés`);
  steps.forEach((s, i) => {
    let pos;
    try { pos = new E.Position(s.fen); } catch (e) { ok(false, `${NAME[type]} ${i + 1}. lépés: a FEN nem tölthető be (${e.message})`); return; }
    const from = E.sqIndex(s.from), to = E.sqIndex(s.goal);
    const piece = pos.board[from];
    const legal = pos.legalMoves();
    const mv = legal.find(m => m.from === from && m.to === to);
    ok(piece && (piece & 7) === type && piece >> 3 === 0, `${NAME[type]} ${i + 1}. lépés: a ${s.from} mezőn világos ${NAME[type]} áll`);
    ok(!!mv, `${NAME[type]} ${i + 1}. lépés: ${s.from}→${s.goal} szabályos lépés`);
    if (s.capture) {
      const tp = pos.board[to];
      ok(mv && mv.captured && (tp & 7) === 1 && tp >> 3 === 1, `${NAME[type]}: a ${s.goal} mezőn lévő fekete gyalog leüthető`);
    }
    ok(!mv || !mv.promo, `${NAME[type]} ${i + 1}. lépés: nincs átváltozás`);
    const fenKings = (s.fen.match(/K/g) || []).length + '/' + (s.fen.match(/k/g) || []).length;
    ok(fenKings === '1/1', `${NAME[type]} ${i + 1}. lépés: pontosan egy-egy király van (${fenKings})`);
    const bs = new E.Position(s.fen.replace(' w ', ' b '));
    ok(!bs.inCheck(), `${NAME[type]} ${i + 1}. lépés: a fekete király nincs sakkban az indulóállásban`);
    const wk = pos.kings[0], bk = pos.kings[1];
    ok(Math.max(Math.abs((wk >> 4) - (bk >> 4)), Math.abs((wk & 7) - (bk & 7))) > 1, `${NAME[type]} ${i + 1}. lépés: a két király nem szomszédos`);
    if (!s.capture) ok(!pos.board[to], `${NAME[type]} ${i + 1}. lépés: a csillag (${s.goal}) üres mező`);
    // csak a gyakorolt bábu lépjen jól: a másik világos bábu (király) ne akadályozza az útvonalat
    if (i > 0) ok(s.from === steps[i - 1].goal, `${NAME[type]} ${i + 1}. lépés: az előző csillagról indul`);
  });
}
/* Testőr-lecke: a „védetlen” mezőn nincs visszaütés, a „védett” mezőn van (és a testőr a megadott mezőn áll) */
K.GUARD.forEach((g, i) => {
  const pos = new E.Position(g.fen), from = E.sqIndex(g.from), legal = pos.legalMoves();
  ok(((pos.board[from] & 7) === 2) && pos.board[from] >> 3 === 0, `Testőr ${i + 1}. állás: a ${g.from} mezőn világos huszár áll`);
  for (const [t, kind] of Object.entries(g.targets)) {
    const m = legal.find(x => x.from === from && x.to === E.sqIndex(t));
    ok(!!m && m.captured, `Testőr ${i + 1}. állás: a huszár leüthet a(z) ${t} mezőn`);
    pos.make(m);
    const back = pos.legalMoves().some(r => r.to === E.sqIndex(t) && r.captured);
    ok(kind === 'guarded' ? back : !back, `Testőr ${i + 1}. állás: ${t} – ${kind === 'guarded' ? 'a testőr visszaüt' : 'nincs visszaütés (ingyen)'}`);
    if (kind === 'guarded') ok(pos.legalMoves().some(r => r.from === E.sqIndex(g.guard) && r.to === E.sqIndex(t)), `Testőr ${i + 1}. állás: a ${g.guard} gyalog a visszaütő`);
    pos.undo();
  }
});

/* Óvodás módban a gombokon csak az első „szó” (az emoji) látszik: minden nyelven emoji + szóköz + szöveg alakúnak kell lennie. */
const LABELS = ['💡 Tipp', '⏭ Másikat kérek', '🆘 Segíts!', '↩️ Visszalépés', '🏳️ Feladom', '⏸️ Szünet'];
for (const code of ['en', 'de', 'fr', 'es', 'it', 'pl']) {
  const d = tools.loadLang(code);
  const bad = LABELS.filter(k => !d[k] || /\p{L}/u.test(d[k].split(' ')[0]) || !d[k].includes(' '));
  ok(bad.length === 0, `${code}: a gombfeliratok emojival kezdődnek` + (bad.length ? ` – hibás: ${bad.join(', ')}` : ''));
}
console.log(fail ? `\n${fail} HIBA` : '\nMinden óvodás-mód teszt rendben.');
process.exit(fail ? 1 : 0);
