// Alapsori matt feladványok és a bagoly alapsori figyelmeztetésének tesztjei.
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const { PUZZLES } = require('../src/puzzles-backrank.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } };
const cnt = {};
for (const p of PUZZLES) {
  const key = p.t + (p.n || '');
  cnt[key] = (cnt[key] || 0) + 1;
  const pos = new E.Position(p.fen);
  ok(!pos.isAttacked(pos.kings[pos.turn ^ 1], pos.turn), `${p.id}: szabálytalan állás`);
  ok(p.sol.length > 0, `${p.id}: nincs megoldás`);
  for (const u of p.sol) {
    const m = pos.moveFromUci(u);
    ok(!!m, `${p.id}: szabálytalan megoldás ${u}`);
    if (!m) continue;
    if (p.t === 'alapsor' && p.n === 1) ok(C.isMateMove(pos, m) && C.backRankMate(pos, m), `${p.id}: ${u} nem alapsori matt`);
    if (p.t === 'alapsor' && p.n === 2) {
      pos.make(m);
      const replies = pos.legalMoves();
      ok(replies.length > 0, `${p.id}: ${u} után nincs válasz`);
      for (const r of replies) {
        pos.make(r);
        ok(!!C.mateInOne(pos), `${p.id}: ${u} ${pos.uci(r)} után nincs matt`);
        pos.undo();
      }
      pos.undo();
    }
    if (p.t === 'ablak') {
      pos.make(m);
      ok(!C.mateInOne(pos), `${p.id}: ${u} után is matt jön`);
      pos.undo();
      const v = C.exactValue(pos, m, 4);
      ok(v >= E.evalMaterial(pos) - 150, `${p.id}: ${u} anyagot veszít vagy később mattot kap (${v - E.evalMaterial(pos)})`);
    }
  }
  if (p.t === 'ablak') {
    const kf = pos.kings[pos.turn] & 7, sr = pos.turn === E.WHITE ? 1 : 6;
    ok(p.sol.some(u => { const m = pos.moveFromUci(u); return m && E.typeOf(m.piece) === E.PAWN && Math.abs((m.from & 7) - kf) <= 1 && (m.from >> 4) === sr; }), `${p.id}: az ablaknyitás nem megoldás`);
    pos.makeNull();
    const threat = pos.legalMoves().find(x => C.backRankMate(pos, x));
    pos.undoNull();
    ok(!!threat, `${p.id}: nincs alapsori fenyegetés`);
  }
}
console.log('feladványok:', cnt);

// A bagoly felismeri az alapsori mattot a játszmában
{
  const pos = new E.Position('3r2k1/5ppp/8/8/8/R7/5PPP/6K1 w - - 0 1');
  const m = pos.moveFromUci('a3a4');
  const ex = C.explainBlunder(pos, m);
  ok(ex.kind === 'backrank', `alapsori matt magyarázat (${ex.kind})`);
  console.log('  ' + C.explainText(ex, m));
  const h = C.hintFor(pos);
  ok(h.lines.some(l => /alapsori/i.test(l)), 'a „Segíts!” szól az alapsori fenyegetésről');
  console.log('  ' + h.lines.join(' | '));
}
{
  const pos = new E.Position('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
  const an = C.analyzeTurn(pos);
  ok(/alapsori/i.test(C.missedText(an)), 'kihagyott alapsori matt szövege');
  console.log('  ' + C.missedText(an));
}

// Pontos felismerés: létramatt nem alapsori, felfedett alapsori matt igen, két fenyegetésből az alapsorit jelzi
{
  const t = (f, u) => { const p = new E.Position(f); return C.backRankMate(p, p.moveFromUci(u)); };
  ok(t('7k/1R6/R7/8/8/8/8/6K1 w - - 0 1', 'a6a8') === false, 'létramatt nem alapsori');
  ok(t('R2N2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'd8c6') === true, 'felfedett alapsori matt');
  const th = C.mateThreat(new E.Position('6k1/1pp2ppp/6N1/R7/8/1Q6/8/5RK1 b - - 0 1'));
  ok(th && th.backRank, 'két mattfenyegetésből az alapsorit jelzi');
}

console.log(fail ? `\n${fail} HIBA` : '\nMinden alapsori teszt rendben.');
process.exit(fail ? 1 : 0);
