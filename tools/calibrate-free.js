/* Színcserés mérés 4 véletlen féllépés után. A jobb oldali játékos pontaránya.
   node tools/calibrate-free.js [párok] [mag] [párosítások] [szálak] [mp]
   Példa: node tools/calibrate-free.js 30 123 "0:10,10:20,old10:20" 7 1200
   A csomópontkeret mellett a játék időkorlátját is alkalmazza: --timed */
'use strict';
const { Worker, isMainThread, parentPort } = require('worker_threads');
const E = require('../src/engine.js'), C = require('../src/coach.js'), F = require('../src/free.js');
const timed = process.argv.includes('--timed');
function random(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function opening(seed) {
  const pos = new E.Position(), rng = random(seed), moves = [];
  for (let i = 0; i < 4; i++) {
    const ms = pos.legalMoves(), m = ms[Math.floor(rng() * ms.length)];
    if (!m) break;
    moves.push(m);
    pos.make(m);
  }
  return moves;
}
function player(name, seed) {
  const old = name.startsWith('old'), s = Number(name.replace('old', '')), rng = random(seed);
  return pos => {
    const cfg = old ? C.skillCfg(s, rng) : F.freeCfg(s, rng);
    if (!timed) {
      cfg.timeMs = 0;
      if (old) cfg.maxNodes = 262144;
    }
    cfg.rng = rng;
    return E.think(pos, cfg).move;
  };
}
function game(moves, seed, a, b, side) {
  const pos = new E.Position(), reps = new Map(), players = [];
  players[side] = player(b, seed ^ 0x3461df);
  players[side ^ 1] = player(a, seed ^ 0x51afe1);
  for (let ply = 0; ; ply++) {
    const key = pos.key(), n = (reps.get(key) || 0) + 1;
    reps.set(key, n);
    const st = pos.status(n);
    if (st.over) return { score: st.winner === -1 ? 0.5 : +(st.winner === side), reason: st.reason };
    if (ply >= moves.length + 140) {
      const bal = C.materialBalance(pos, side);
      return { score: bal >= 3 ? 1 : bal <= -3 ? 0 : 0.5, reason: 'limit' };
    }
    pos.make(ply < moves.length ? moves[ply] : players[pos.turn](pos));
  }
}

if (!isMainThread) {
  parentPort.on('message', ({ pair, seed }) => {
    const [a, b] = pair.split(':'), moves = opening(seed);
    const results = [0, 1].map(side => game(moves, seed, a, b, side));
    parentPort.postMessage({ pair, results });
  });
} else {
  const args = process.argv.slice(2).filter(s => s !== '--timed');
  const pairs = +(args[0] || 12), seed = +(args[1] || 12345);
  const list = args[2] ? args[2].split(',') : Array.from({ length: 10 }, (_, i) => (10 * i) + ':' + (10 * i + 10));
  const threads = +(args[3] || Math.max(1, Math.min(7, require('os').cpus().length - 1)));
  const seconds = +(args[4] || 1200);
  if (![pairs, threads, seconds].every(n => Number.isInteger(n) && n > 0) || threads > 32 || !Number.isInteger(seed) ||
      new Set(list).size !== list.length || list.some(p => p.split(':').length !== 2 ||
      p.split(':').some(v => !/^(old)?\d+(\.\d+)?$/.test(v) || +v.replace('old', '') > 100))) throw Error('Hibás mérési paraméter');
  const stats = new Map(list.map(p => [p, { n: 0, wins: 0, draws: 0, limit: 0 }]));
  const pool = new Set(), start = Date.now();
  let next = 0, done = 0;
  const total = pairs * list.length;
  console.log({ pairs, seed, threads, seconds, timed, total });
  function report() {
    console.log('pár   játszma   gy/d/v   limit   felső%   becsült Elo');
    for (const [pair, r] of stats) {
      const { n, wins, draws, limit } = r;
      if (!n) continue;
      const p = (wins + 0.5 * draws) / n;
      console.log(pair, n, [wins, draws, n - wins - draws].join('/'), limit,
        (100 * p).toFixed(1), p && p < 1 ? Math.round(400 * Math.log10(p / (1 - p))) : '–');
    }
    console.log(done * 2, 'játszma,', ((Date.now() - start) / 1000).toFixed(1), 'mp');
  }
  const timer = setTimeout(() => {
    console.log('Időkeret vége, csak a teljes párok számítanak.');
    for (const w of pool) w.terminate();
    pool.clear();
    report();
  }, seconds * 1000);
  function send(w) {
    if (next === total) { pool.delete(w); w.terminate(); return; }
    const i = next++;
    w.postMessage({ pair: list[i % list.length], seed: (seed + Math.imul(0x9e3779b9, Math.floor(i / list.length))) >>> 0 });
  }
  for (let k = 0; k < Math.min(total, threads); k++) {
    const w = new Worker(__filename);
    pool.add(w);
    w.on('message', ({ pair, results }) => {
      if (!pool.has(w)) return;
      const r = stats.get(pair);
      for (const g of results) {
        r.n++;
        if (g.score === 1) r.wins++;
        if (g.score === 0.5) r.draws++;
        if (g.reason === 'limit') r.limit++;
      }
      send(w);
      if (++done === total) { clearTimeout(timer); report(); }
    });
    send(w);
  }
}
