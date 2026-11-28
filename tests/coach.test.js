// Edző logika tesztjei: lógó bábu, kihagyott lehetőség, matt, villa, megnyitási tippek.
const E = require('../src/engine.js');
const C = require('../src/coach.js');

let fail = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'HIBA ') + msg); if (!cond) fail++; };

function judge(fen, uci) {
  const pos = new E.Position(fen);
  const an = C.analyzeTurn(pos);
  const m = pos.moveFromUci(uci);
  const cls = C.classifyMove(pos, m, an);
  const ex = cls.kind === 'blunder' ? C.explainBlunder(pos, m) : null;
  return { an, cls, ex, pos, m };
}

// 1. A futó olyan mezőre lép, ahol a gyalog leüti
let r = judge('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'f1a6');
ok(r.cls.kind === 'blunder' && r.ex.kind === 'moved-hanging', `Fa6?? lógó futó (${r.cls.kind}/${r.ex && r.ex.kind}) – ${r.ex && C.explainText(r.ex, r.m)}`);
r = judge('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'g1f3');
ok(r.cls.kind === 'ok', `Hf3 rendben (${r.cls.kind})`);

// 2. A megtámadott huszárt otthagyja
r = judge('rnbqkbnr/p1pppppp/8/8/1p2P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3', 'g1f3');
ok(r.cls.kind === 'blunder' && r.ex.kind === 'hanging' && E.sqName(r.ex.sq) === 'c3', `megtámadott huszár otthagyva (${r.ex && r.ex.kind} ${r.ex && E.sqName(r.ex.sq)}) – ${r.ex && C.explainText(r.ex, r.m)}`);
r = judge('rnbqkbnr/p1pppppp/8/8/1p2P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3', 'c3d5');
ok(r.cls.kind === 'ok', `huszár elmenekül (${r.cls.kind})`);

// 3. Kihagyott ingyen vezér
r = judge('rnb1kbnr/pppp1ppp/8/4p3/3qP3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'a2a3');
ok(r.cls.kind === 'missed', `kihagyott vezér (${r.cls.kind}) – ${C.missedText(r.an)}`);
r = judge('rnb1kbnr/pppp1ppp/8/4p3/3qP3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'f3d4');
ok(r.cls.kind === 'ok', `vezér leütve (${r.cls.kind})`);

// 4. Kihagyott matt egy lépésben
r = judge('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'g1f1');
ok(r.cls.kind === 'missedMate', `kihagyott alapsori matt (${r.cls.kind}) – ${C.missedText(r.an)}`);

// 5. Villát enged
r = judge('4k3/8/8/8/1n6/8/8/R2QK3 w - - 0 1', 'd1g4');
ok(r.cls.kind === 'blunder' && r.ex.kind === 'fork', `villát enged (${r.cls.kind}/${r.ex && r.ex.kind}) – ${r.ex && C.explainText(r.ex, r.m)}`);

// 6. Mattot enged
r = judge('3r2k1/5ppp/8/8/8/R7/5PPP/6K1 w - - 0 1', 'a3a4');
ok(r.cls.kind === 'blunder' && r.ex.kind === 'backrank', `alapsori mattot enged (${r.cls.kind}/${r.ex && r.ex.kind}) – ${r.ex && C.explainText(r.ex, r.m)}`);

// 7. Megnyitási tippek
{
  const pos = new E.Position();
  const ctx = C.newOpeningCtx();
  const play = u => { const m = pos.moveFromUci(u); const fb = C.openingFeedback(ctx, pos, m, false); pos.make(m); return fb; };
  let fb = play('e2e4'); ok(fb.praise && fb.praise.id === 'center', 'e4 dicséret');
  pos.make(pos.moveFromUci('e7e5'));
  fb = play('d1h5'); ok(fb.tip && fb.tip.id === 'queen-early', 'korai vezér tipp');
  pos.make(pos.moveFromUci('b8c6'));
  fb = play('h2h4'); ok(fb.tip && fb.tip.id === 'edge-pawn', 'szélső gyalog tipp');
}

// 7b. A spanyolban a ...a6 (futó megkérdezése) nem kap „szélső gyalog” tippet
{
  const pos = new E.Position();
  const ctx = C.newOpeningCtx();
  ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'].forEach((u, i) => {
    const m = pos.moveFromUci(u);
    if (i % 2 === 1) C.openingFeedback(ctx, pos, m, false);
    pos.make(m);
  });
  const fb = C.openingFeedback(ctx, pos, pos.moveFromUci('a7a6'), false);
  ok(!fb.tip, `...a6 a b5 futó ellen nem kap tippet (${fb.tip && fb.tip.id})`);
}

// 7c. Matt helyett patt -> 'stalemate'
{
  const pos = new E.Position('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1');
  const an = C.analyzeTurn(pos);
  const cls = C.classifyMove(pos, pos.moveFromUci('g1g6'), an);
  ok(cls.kind === 'stalemate', `patt felismerve (${cls.kind})`);
}

// Biztonságos fejlődés és sáncolás mint lehetőség.
{
  const pos = new E.Position('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
  const dev = { center: 0, minors: [], castled: false };
  ok(!C.developmentStar(dev, pos, pos.moveFromUci('f1a6')) && !dev.minors.length, 'a lógó futóért nem jár fejlődési csillag');
  ok(C.developmentStar(dev, pos, pos.moveFromUci('g1f3')) === 'develop' && dev.minors.length === 1, 'a biztonságosan fejlődő huszárért jár csillag');
  ok(!C.developmentStar(dev, pos, pos.moveFromUci('g1f3')) && dev.minors.length === 1, 'ugyanazért a kihozott bábuért csak egyszer jár csillag');
  const ep = new E.Position('4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1');
  ok(!C.developmentStar(dev, ep, ep.moveFromUci('e2e4')) && !dev.center, 'a középre lépő gyalog en passant is elveszhet');
  const castle = new E.Position('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
  ok(C.castleOption(castle, C.analyzeTurn(castle)), 'nyugodt állásban a sáncolás jó lehetőség');
  const danger = new E.Position('4k3/8/8/8/4p3/3N4/8/4K2R w K - 0 1');
  ok(!C.castleOption(danger, C.analyzeTurn(danger)), 'előbb a megtámadott huszárra figyeljünk');
}

// Átnézés és a szülői összesítő ugyanazt a közvetlen veszélyt ismeri fel.
{
  const before = new E.Position('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
  const mark = C.reviewDanger(before, before.moveFromUci('f1a6'));
  ok(mark.type === 'capture' && E.sqName(mark.sq) === 'f1', 'újrapróbáláskor a futó eredeti mezője a válasz');
  const mate = new E.Position('3r2k1/5ppp/8/8/8/R7/5PPP/6K1 w - - 0 1');
  const markMate = C.reviewDanger(mate, mate.moveFromUci('a3a4'));
  ok(markMate.type === 'backrank' && E.sqName(markMate.sq) === 'g1', 'engedett alapsori matt: a királyt keressük');

  const game = { startFen: before.fen(), kid: 'w', moves: ['f1a6'], records: [{ ply: 0, kind: 'blunder' }] };
  ok(C.openingMistakes(game).capture === 1 && C.openingMistakes(game).mate === 0, 'régi mentésből is felismeri a közvetlen bábuvesztést');
  ok(!C.openingMistakes({ ...game, kid: 'b' }).capture, 'csak a gyerek hibája számít');
  const line = Array.from({ length: 10 }, () => ['a3b3', 'g8f8', 'b3a3', 'f8g8']).flat();
  const later = { ...game, startFen: mate.fen(), moves: line.concat('a3a4'), records: [{ ply: line.length, kind: 'blunder' }] };
  ok(!C.openingMistakes(later).mate, 'a 10. saját lépés utáni hibát kihagyja');
  ok(C.openingMistakes({ ...game, startFen: mate.fen(), moves: ['a3a4'] }).mate === 1, 'engedett matt külön oszlopba kerül');
}

{
  const a = { phase: 'A', records: [] };
  const b = { phase: 'B', records: [{ kind: 'saved' }] };
  ok(C.selfCheckDue('A', 0, 0) && !C.selfCheckDue('A', 1, 0) && !C.selfCheckDue('A', 3, 1), 'az előzetes kérdés ritkul');
  ok(C.selfCheckDue('B', 1, 0) && !C.selfCheckDue('C', 1, 0), 'önálló játékban nincs előzetes kérdés');
  ok(C.cleanGameBonus(a, 10, 0, true) && !C.cleanGameBonus({ ...a, warned: 1 }, 10, 0, true), 'a 50 XP-hez figyelmeztetés nélküli játszma kell');
  ok(!C.cleanGameBonus(b, 10, 0, true) && !C.cleanGameBonus(a, 10, 0, false), 'a megfogadott figyelmeztetés és a félbeszakadt játszma sem ad jutalmat');
  ok(C.isUnassisted({ mode: 'tournament', phase: 'A' }) && C.isUnassisted({ phase: 'C' }) && !C.isUnassisted(b), 'a szülői grafikon a játszma saját módját nézi');
}

// 8. Sebesség
for (const fen of [E.START_FEN, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7']) {
  const pos = new E.Position(fen);
  const t0 = Date.now();
  const an = C.analyzeTurn(pos);
  const t1 = Date.now();
  for (const m of pos.legalMoves().slice(0, 5)) C.classifyMove(pos, m, an);
  const t2 = Date.now();
  console.log(`idő: analyzeTurn ${t1 - t0} ms, classify átlag ${((t2 - t1) / 5).toFixed(0)} ms  (${fen.slice(0, 30)}…)`);
  const t3 = Date.now();
  const th = E.think(pos, { depth: 5, timeMs: 1500 });
  console.log(`      think(5) ${Date.now() - t3} ms -> ${pos.san(th.move)} (${th.score}, mélység ${th.depth})`);
}

console.log(fail ? `\n${fail} HIBA` : '\nMinden edző-teszt rendben.');
process.exit(fail ? 1 : 0);
