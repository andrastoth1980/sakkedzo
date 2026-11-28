// Gyalogvégjáték-tábla (KPK) tesztjei: ismert elméleti állások, sebesség, és hogy a gép hibátlanul nyer / véd.
const E = require('../src/engine.js');
const K = require('../src/kpk.js').KPK;

let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fail++; };

const t0 = Date.now();
K.build();
const ms = Date.now() - t0;
ok(ms < 8000, `tábla felépítése: ${ms} ms`);

const KNOWN = [
  ['4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', 'win', 'király a 6. soron a gyalog előtt (világos lép)'],
  ['4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', 'win', 'király a 6. soron a gyalog előtt (sötét lép)'],
  ['8/4k3/8/4K3/4P3/8/8/8 w - - 0 1', 'draw', 'sötétnél a szembenállás -> döntetlen'],
  ['8/4k3/8/4K3/4P3/8/8/8 b - - 0 1', 'win', 'világosnál a szembenállás -> nyer'],
  ['k7/8/8/8/8/8/P7/1K6 w - - 0 1', 'draw', 'szélső gyalog, védő a sarokban'],
  ['8/8/8/4k3/P7/8/8/7K b - - 0 1', 'draw', 'négyzetszabály: a király belép a négyzetbe'],
  ['8/8/8/8/7k/8/P7/K7 w - - 0 1', 'win', 'négyzetszabály: a király kívül van'],
  ['8/8/8/8/7k/8/P7/K7 b - - 0 1', 'win', 'négyzetszabály: sötét lép, de így is kívül van'],
  ['4K3/8/8/8/8/8/4pk2/8 b - - 0 1', 'win', 'sötét gyalog is működik (tükrözés)'],
  ['8/8/8/8/8/2k5/2p5/2K5 w - - 0 1', 'draw', 'sötét gyalog, világos király előtte'],
];
for (const [fen, want, name] of KNOWN) {
  const r = K.probe(new E.Position(fen));
  ok(r && r.result === want, `${name}: ${r && r.result} (várt ${want})`);
}

// A gép önmaga ellen: nyerő állásból a támadó tényleg bejut, döntetlenből a védő tart.
function selfPlay(fen, maxPly) {
  const pos = new E.Position(fen);
  for (let i = 0; i < maxPly; i++) {
    const st = pos.status(1);
    if (st.over) return { end: st.reason, winner: st.winner };
    const p = K.probe(pos);
    if (!p) return { end: 'promoted-or-captured', fen: pos.fen() };
    const m = K.bestMove(pos);
    pos.make(m);
  }
  return { end: 'maxply', fen: pos.fen() };
}
let r = selfPlay('8/4k3/8/4K3/4P3/8/8/8 b - - 0 1', 80);
const qpos = r.fen ? new E.Position(r.fen) : null;
const hasQ = qpos && /Q/.test(r.fen.split(' ')[0]);
ok(r.end === 'promoted-or-captured' && hasQ, `nyerő állásból vezér lesz: ${JSON.stringify(r)}`);
r = selfPlay('8/4k3/8/4K3/4P3/8/8/8 w - - 0 1', 80);
ok(r.end !== 'promoted-or-captured' || !/Q/.test(r.fen.split(' ')[0]), `döntetlen állásban nem jut be: ${JSON.stringify(r)}`);

// judge: elrontott nyerés felismerése
{
  const pos = new E.Position('4k3/8/4K3/4P3/8/8/8/8 w - - 0 1');
  const j = K.judge(pos, pos.moveFromUci('e6d5'));
  ok(j && j.bad && j.good.length > 0, `Kd5? elrontja a nyerést (rossz=${j && j.bad}, jó lépések: ${j && j.good.length})`);
  const j2 = K.judge(pos, pos.moveFromUci('e6d6'));
  ok(j2 && !j2.bad, `Kd6 tartja a nyerést`);
}

// Bástyává változás: ha a vezér patt lenne, a bástya nyer
{
  const pos = new E.Position('8/1P6/k7/8/K7/8/8/8 w - - 0 1');
  const b = K.bestMove(pos);
  ok(b && b.promo && E.typeOf(b.promo) === E.ROOK, `csak a bástyává változás nyer, a gép azt lépi (${b && pos.san(b)})`);
  ok(!K.judge(pos, pos.moveFromUci('b7b8r')).bad, 'a b8=B (bástya) nem hiba');
  ok(K.judge(pos, pos.moveFromUci('b7b8q')).bad, 'a b8=V (vezér, patt) hiba');
  const p2 = new E.Position('8/1P6/8/8/8/K7/8/k7 w - - 0 1');
  const r2 = K.probe(p2);
  ok(r2.result === 'win' && r2.depth === 3, `ha minden átváltozás patt, előbb királylépés kell (mélység ${r2.depth})`);
}

// A leckék célja elérhető-e a kiinduló állásból?
const { PAWN_LESSONS } = require('../src/kpk.js');
for (const l of PAWN_LESSONS) {
  const pos = new E.Position(l.fen);
  const r = K.probe(pos);
  const kid = l.kid === 'w' ? E.WHITE : E.BLACK;
  const okGoal = r && (l.goal === 'win' ? (r.result === 'win' && r.attacker === kid) : (r.result === 'draw' && r.attacker !== kid));
  ok(okGoal, `lecke ${l.id}: ${r && r.result} (cél: ${l.goal})`);
}

console.log(fail ? `\n${fail} HIBA` : '\nMinden gyalogvégjáték-teszt rendben.');
process.exit(fail ? 1 : 0);
