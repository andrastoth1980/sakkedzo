// Rövid ellenőrzés: node tests/lessons-proof.test.js
// Teljes mérés: LESSONS_FULL=1 környezeti változóval, egymástól független játszmákkal.
'use strict';
const assert = require('node:assert/strict');
const { isMainThread, Worker, parentPort } = require('node:worker_threads');
const E = require('../src/engine.js');
const { makeSave } = require('../src/save.js');
const save = makeSave({ Position: E.Position, START_FEN: E.START_FEN, today: () => '2026-12-27' });
const full = process.env.LESSONS_FULL === '1';

// Önálló ellenőr: csak a szabálymotor és a mentési séma áll rendelkezésére.
// A forrásjátszmát is visszajátssza. Nem használja az edző osztályozóját.
function audit(game, l) {
  assert.ok(save.lessonOk(l));
  const p = new E.Position(game.startFen);
  const step = (q, u) => {
    const m = q.moveFromUci(u);
    assert.ok(m && q.uci(m) === u);
    q.make(m);
    return m;
  };
  for (const u of game.moves.slice(0, l.ply)) step(p, u);
  assert.equal(p.fen(), l.fen);
  assert.equal(l.kid, game.kid);
  assert.equal(p.turn, l.kid === 'w' ? 0 : 1);
  assert.equal(l.gameId, game.id);
  assert.equal(l.actual[0], game.moves[l.ply]);
  assert.ok(!p.inCheck() && p.legalMoves().length > 1 && E.evalMaterial(p) > -500);
  assert.equal(l.hypothetical, l.actual.length > 1 && l.actual[1] !== game.moves[l.ply + 1]);
  const after = p.clone(), original = step(after, l.actual[0]);
  const moves = p.legalMoves();
  const isMate = (q, m) => {
    q.make(m);
    const yes = q.status().reason === 'mate';
    q.undo();
    return yes;
  };
  const gain = m => E.MV[E.typeOf(m.captured)] + (m.promo ? E.MV[E.typeOf(m.promo)] - 100 : 0);
  const profit = (q, m) => {
    q.make(m);
    const replies = q.legalMoves().filter(r => r.captured && r.to === m.to);
    q.undo();
    return gain(m) - Math.max(0, ...replies.map(gain));
  };
  function destination(m) {
    if (m.from === l.targetSq) return m.to;
    if (m.flags & E.F_CASTLE) {
      const row = m.from & 0x70;
      if (l.targetSq === row + (m.to > m.from ? 7 : 0)) return row + (m.to > m.from ? 5 : 3);
    }
    return l.targetSq;
  }
  if (l.type === 'save' || l.type === 'preventMate') {
    const r = after.moveFromUci(l.actual[1]);
    assert.ok(r);
    if (l.type === 'save') {
      assert.equal(r.to, destination(original));
      assert.ok(p.board[l.targetSq] && E.colorOf(p.board[l.targetSq]) === p.turn);
      assert.ok(r.captured && profit(after, r) - gain(original) >= 300);
    } else assert.ok(isMate(after, r));
  }
  if (l.type === 'capture') assert.equal(p.moveFromUci(l.better[0]).to, l.targetSq);
  const actual = p.clone(), better = p.clone();
  for (const u of l.actual) step(actual, u);
  for (const u of l.better) step(better, u);
  assert.equal(l.actual.length + l.better.length <= 4, true);
  let unknown = 0, typical = 0, unsure = 0;
  for (const m of moves) {
    const u = p.uci(m), yes = l.accepted.includes(u), no = l.rejected.includes(u);
    const likely = l.type === 'save' ? m.from === l.targetSq || (m.captured && p.attacksFrom(m.to).includes(l.targetSq)) :
      l.type === 'capture' ? m.captured : l.type === 'preventMate' ? m.from === l.targetSq ||
        (E.typeOf(m.piece) === E.PAWN && Math.abs((m.from & 7) - (l.targetSq & 7)) <= 1) : p.san(m, 'en').match(/[+#]$/);
    if (likely) { typical++; if (!yes && !no) unsure++; }
    if (!yes && !no) unknown++;
    if (l.type === 'mate1') {
      assert.equal(yes, isMate(p, m));
      assert.equal(no, !yes);
      continue;
    }
    const q = p.clone();
    q.make(m);
    const replies = q.legalMoves();
    const mate = replies.some(r => isMate(q, r));
    const exposed = l.type === 'save' && replies.some(r => r.captured && r.to === destination(m) && profit(q, r) > 0);
    const invalidCapture = l.type === 'capture' && (!m.captured || E.MV[E.typeOf(m.captured)] < 300 ||
      replies.some(r => r.captured && r.to === m.to));
    if (yes) {
      assert.ok(!mate && !exposed && !invalidCapture && !q.status().over, 'hibás megoldás: ' + u);
      assert.ok(!replies.some(r => r.captured && profit(q, r) - gain(m) >= 300), 'másik tiszt elveszne: ' + u);
    }
    if (no) assert.ok(mate || exposed || invalidCapture || (l.type === 'capture' && replies.some(r => r.captured && profit(q, r) - gain(m) >= 300)),
      'téves elutasítás: ' + u);
  }
  if (l.type !== 'mate1') {
    // Pontos hatos keresés az eredetire és az elfogadottakra. A többi
    // gyökérlépés a már ismert legjobb értéket próbálja megjavítani.
    const S = new E.Search(p, { material: true, useQ: true });
    const exact = u => S.moveValue(p.moveFromUci(u), 6);
    const played = exact(l.actual[0]), accepted = l.accepted.map(exact);
    let best = Math.max(played, ...accepted);
    for (const m of S.order(moves, 0)) {
      const value = S.moveValue(m, 6, best - 51, E.INF);
      if (l.rejected.includes(p.uci(m))) assert.ok(value < best - 50, 'azonos értékű lépés elutasítva');
      best = Math.max(best, value);
    }
    assert.ok(!S.stop);
    for (const v of accepted) {
      assert.ok(v - played >= 200 && best - v <= 50, [played, v, best].join('/'));
      assert.ok(v >= E.evalMaterial(p) + (l.type === 'capture' ? 200 : l.type === 'preventMate' ? -100 : 0));
    }
  }
  assert.ok(unknown * 2 <= moves.length && unsure * 2 <= typical);
  return { unknown, legal: moves.length, typical, unsure };
}

// Előállítás és mérés. A kontroll ideje nem része a gyerek által kivárt időnek.
function generate(id) {
  const C = require('../src/coach.js');
  const F = require('../src/free.js');
  let seed = Math.imul(id + 117, 2654435761) >>> 0;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const moves = [], pos = new E.Position(), reps = new Map(), kid = id % 2;
  for (; moves.length <= 320;) {
    const key = pos.key(), n = (reps.get(key) || 0) + 1;
    reps.set(key, n);
    const st = pos.status(n);
    if (st.over) return { id, mode: 'free', startFen: E.START_FEN, kid: kid ? 'b' : 'w', moves, date: '2026-12-27',
      result: st.winner === -1 ? 'draw' : st.winner === kid ? 'win' : 'loss' };
    const cfg = id > 500 ? F.freeCfg(pos.turn === kid ? 8 + id % 20 : 30 + id % 25, rng) : id % 3 ? C.skillCfg(4 + id % 12, rng) : F.freeCfg(6 + id % 15, rng);
    const m = E.think(pos, { ...cfg, rng, timeMs: 0 }).move;
    moves.push(pos.uci(m));
    pos.make(m);
  }
  return null;
}
function sample(game) {
  const L = require('../src/lessons.js');
  const start = Date.now(), list = L.lessonCandidates(game).filter(c => game.id <= 500 || c.type === 'preventMate'), found = [];
  let tested = 0, timeouts = 0;
  for (const cand of list) {
    if (found.some(l => l.type === cand.type || Math.abs(l.ply - cand.ply) < 6)) continue;
    const left = 6000 - (Date.now() - start);
    if (left <= 0) break;
    tested++;
    const r = L.proveLesson(cand, { timeMs: Math.min(1200, left) });
    if (r.status === 'timeout') timeouts++;
    if (r.lesson) found.push(r.lesson);
    if (found.length === 2) break;
  }
  const elapsed = Date.now() - start;
  const verified = found.map(l => {
    try { return { fen: l.fen, type: l.type, ...audit(game, l) }; }
    catch (e) { return { fen: l.fen, type: l.type, error: e.stack, gameId: game.id, ply: l.ply }; }
  });
  return { elapsed, candidates: list.length, tested, timeouts, verified };
}
function run() {
  const start = Date.now(), count = Math.min(6, require('node:os').cpus().length);
  let next = 0, games = 0, candidates = 0, tested = 0, timeouts = 0, unknown = 0, legal = 0, failed = 0, running = count;
  let typical = 0, unsure = 0;
  const types = { save: 0, capture: 0, mate1: 0, preventMate: 0 }, times = [], positions = new Set();
  function report() {
    times.sort((a, b) => a - b);
    const n = times.length;
    console.log(JSON.stringify({ games, candidates, tested, timeouts, types, distinct: positions.size,
      failed, unknown, legal, typical, unsure, medianMs: (times[(n - 1) >> 1] + times[n >> 1]) / 2,
      maxMs: times[n - 1], seconds: (Date.now() - start) / 1000 }));
  }
  function send(w) {
    // az első szakasz minden témát mér; az 500 fölötti játszmákból csak a ritka engedett mattot (erősebb ellenféllel)
    if (next < 500 && games >= 100 && positions.size >= 110) next = 500;
    if (next >= 4000 || types.preventMate >= 8) {
      w.terminate();
      if (--running === 0) {
        report();
        assert.equal(failed, 0);
        assert.ok(games >= 100 && positions.size >= 100 && Object.values(types).every(n => n > 0));
      }
    } else w.postMessage(++next);
  }
  for (let i = 0; i < count; i++) {
    const w = new Worker(__filename);
    w.on('message', r => {
      if (r) {
        games++;
        times.push(r.elapsed);
        candidates += r.candidates;
        tested += r.tested;
        timeouts += r.timeouts;
        for (const v of r.verified) {
          if (v.error) { failed++; console.error(v); continue; }
          positions.add(v.fen.split(' ').slice(0, 4).join(' '));
          types[v.type]++;
          unknown += v.unknown;
          legal += v.legal;
          typical += v.typical;
          unsure += v.unsure;
        }
        if (games % 20 === 0) report();
      }
      send(w);
    });
    send(w);
  }
}
if (!isMainThread) {
  parentPort.on('message', id => {
    const g = generate(id);
    parentPort.postMessage(g && sample(g));
  });
} else if (full) run();
else {
  for (const [i, [startFen, u, type]] of [
    ['6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1a2', 'mate1'],
    ['6k1/5p2/8/5r2/3N4/8/5P2/6K1 w - - 0 1', 'g1h1', 'capture'],
    ['6k1/8/8/8/8/r7/8/1R4K1 w - - 0 1', 'b1b3', 'save'],
    ['3r2k1/5ppp/8/8/8/N7/5PPP/6K1 w - - 0 1', 'a3b5', 'preventMate']
  ].entries()) {
    const r = sample({ id: i, mode: 'train', result: 'loss', date: '2026-12-27', kid: 'w', startFen, moves: [u] });
    assert.equal(r.verified[0]?.type, type, JSON.stringify(r));
    assert.ok(!r.verified[0].error, r.verified[0].error);
  }
  console.log('OK   Négy témájú független kontroll. Teljes mérés: LESSONS_FULL=1.');
}
