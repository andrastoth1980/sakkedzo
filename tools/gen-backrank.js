// Alapsori matt feladványok előállítása mintákból + gépi ellenőrzéssel.
//  - alapsor (n=1): alapsori matt egy lépésben
//  - alapsor (n=2): alapsori matt két lépésben (pl. a védő bástya eltérítése, bástyák megkettőzése)
//  - ablak: az ellenfél alapsori mattot fenyeget – védd ki (ablak a királynak / az alapsor védelme)
// A feladványok fele tükrözve (sötéttel) készül.  Futtatás: node tools/gen-backrank.js -> src/puzzles-backrank.js
const fs = require('fs');
const path = require('path');
const E = require('../src/engine.js');
const C = require('../src/coach.js');

let seed = 4242;
const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = a => a[Math.floor(rng() * a.length)];
const FILES = 'abcdefgh';
const sq = (f, r) => FILES[f] + (r + 1);

function fenOf(map, stm) {
  let s = '';
  for (let r = 7; r >= 0; r--) {
    let e = 0;
    for (let f = 0; f < 8; f++) {
      const x = map[sq(f, r)];
      if (x) { if (e) { s += e; e = 0; } s += x; } else e++;
    }
    if (e) s += e;
    if (r) s += '/';
  }
  return `${s} ${stm} - - 0 1`;
}
function mirrorFen(fen) {
  const [b, stm] = fen.split(' ');
  const rows = b.split('/').reverse().map(r => r.replace(/[a-z]/gi, c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
  return `${rows.join('/')} ${stm === 'w' ? 'b' : 'w'} - - 0 1`;
}
const mirrorUci = u => u.replace(/[1-8]/g, d => String(9 - +d));
const mirrorSq = s => s[0] + (9 - +s[1]);
function freeSquare(map, ranks) {
  for (let t = 0; t < 50; t++) { const s = sq(Math.floor(rng() * 8), pick(ranks)); if (!map[s]) return s; }
  return null;
}
function legalPos(fen) {
  let p;
  try { p = new E.Position(fen); } catch (e) { return null; }
  if (p.isAttacked(p.kings[p.turn ^ 1], p.turn)) return null;   // a nem lépő fél nem lehet sakkban
  if (p.inCheck()) return null;                                   // a lépő fél se legyen sakkban (tiszta feladvány)
  if (Math.abs(E.sqIndex(E.sqName(p.kings[0])) - p.kings[1]) === 0) return null;
  return p;
}

const BLACK_SHELTERS = [
  { k: 'g8', p: ['f7', 'g7', 'h7'] }, { k: 'h8', p: ['g7', 'h7'] }, { k: 'h8', p: ['f7', 'g7', 'h7'] },
  { k: 'g8', p: ['f7', 'g7', 'h7'] }, { k: 'f8', p: ['e7', 'f7', 'g7'] }, { k: 'b8', p: ['a7', 'b7', 'c7'] }, { k: 'c8', p: ['b7', 'c7', 'd7'] }
];
const WHITE_SHELTERS = [
  { k: 'g1', p: ['f2', 'g2', 'h3'] }, { k: 'h1', p: ['g2', 'h3'] }, { k: 'g1', p: ['f2', 'g3', 'h2'] }, { k: 'c1', p: ['a2', 'b3', 'c2'] }
];

/* fehér (lépő) támad: alapsori matt 1 vagy 2 lépésben */
function attackPosition(nHeavy, defender) {
  const map = {};
  const bs = pick(BLACK_SHELTERS);
  map[bs.k] = 'k'; bs.p.forEach(s => map[s] = 'p');
  const ws = pick(WHITE_SHELTERS);
  map[ws.k] = 'K'; ws.p.forEach(s => map[s] = 'P');
  for (let i = 0; i < nHeavy; i++) {
    const s = freeSquare(map, [0, 1, 2, 3, 4, 5]);
    if (!s) return null;
    map[s] = i === 0 ? pick(['R', 'R', 'Q']) : pick(['R', 'Q']);
  }
  if (defender) {
    const s = freeSquare(map, [7]);
    if (!s) return null;
    map[s] = pick(['r', 'r', 'q']);
  }
  // néhány „díszlet” bábu
  const extras = Math.floor(rng() * 3);
  for (let i = 0; i < extras; i++) {
    const s = freeSquare(map, [2, 3, 4, 5]);
    if (s) map[s] = pick(['n', 'b', 'p', 'N', 'B', 'P', 'p']);
  }
  return fenOf(map, 'w');
}

/* fehér (lépő) véd: sötét alapsori mattot fenyeget */
function defendPosition() {
  const map = {};
  map[pick(['g1', 'h1'])] = 'K';
  const kf = map.g1 ? 'g1' : 'h1';
  void kf;
  ['f2', 'g2', 'h2'].forEach(s => map[s] = 'P');
  map[pick(['g8', 'h8'])] = 'k';
  ['f7', 'g7'].forEach(s => map[s] = 'p');
  map.h6 = 'p';  // sötétnek van ablaka – ne fehér mattoljon
  // sötét nehéztiszt egy nyitott vonalon
  const s1 = freeSquare(map, [4, 5, 6, 7]);
  if (!s1) return null;
  map[s1] = pick(['r', 'r', 'q']);
  // fehér nehéztiszt a táblán (nem az alapsoron)
  const s2 = freeSquare(map, [2, 3, 4, 5]);
  if (!s2) return null;
  map[s2] = pick(['R', 'R', 'Q']);
  const extras = Math.floor(rng() * 3);
  for (let i = 0; i < extras; i++) {
    const s = freeSquare(map, [2, 3, 4, 5]);
    if (s) map[s] = pick(['n', 'b', 'p', 'N', 'B', 'P']);
  }
  return fenOf(map, 'w');
}

function backRankMove(pos, m) {
  const home = pos.turn === E.WHITE ? 7 : 0; // az ellenfél alapsora
  const t = E.typeOf(m.promo || m.piece);
  return (m.to >> 4) === home && (t === E.ROOK || t === E.QUEEN);
}
const isBackRankMate = (pos, m) => C.backRankMate(pos, m);  // ugyanaz a felismerő, mint a bagolyé
void backRankMove;
function mateIn2(pos) {
  const out = [];
  for (const m of pos.legalMoves()) {
    pos.make(m);
    const replies = pos.legalMoves();
    let ok = replies.length > 0;
    for (const r of replies) {
      pos.make(r);
      const mm = pos.legalMoves().find(x => isBackRankMate(pos, x));
      pos.undo();
      if (!mm) { ok = false; break; }
    }
    pos.undo();
    if (ok) out.push(m);
  }
  return out;
}

const TARGET = { a1: 30, a2: 16, d: 30 };
const found = { a1: [], a2: [], d: [] };
const seen = new Set();
let tries = 0;
const t0 = Date.now();
while ((found.a1.length < TARGET.a1 || found.a2.length < TARGET.a2 || found.d.length < TARGET.d) && tries < 200000) {
  tries++;
  const kind = found.a1.length < TARGET.a1 && rng() < 0.4 ? 'a1' : found.a2.length < TARGET.a2 && rng() < 0.6 ? 'a2' : found.d.length < TARGET.d ? 'd' : 'a2';
  const fen = kind === 'd' ? defendPosition() : attackPosition(kind === 'a2' ? 2 : 1, kind === 'a2' || rng() < 0.3);
  if (!fen || seen.has(fen)) continue;
  seen.add(fen);
  const pos = legalPos(fen);
  if (!pos) continue;
  const legal = pos.legalMoves();
  const mates = legal.filter(m => C.isMateMove(pos, m));
  if (kind === 'a1') {
    if (mates.length < 1 || mates.length > 2 || !mates.every(m => isBackRankMate(pos, m))) continue;
    found.a1.push({ t: 'alapsor', n: 1, fen, sol: mates.map(m => pos.uci(m)), h: { sq: E.sqName(mates[0].from), pt: E.typeOf(mates[0].piece) } });
  } else if (kind === 'a2') {
    if (mates.length) continue;
    const m2 = mateIn2(pos);
    if (m2.length < 1 || m2.length > 2) continue;
    found.a2.push({ t: 'alapsor', n: 2, fen, sol: m2.map(m => pos.uci(m)), h: { sq: E.sqName(m2[0].from), pt: E.typeOf(m2[0].piece) } });
  } else {
    if (mates.length) continue;                              // fehérnek ne legyen saját mattja
    pos.makeNull();
    const threat = pos.legalMoves().find(x => isBackRankMate(pos, x));
    pos.undoNull();
    if (!threat) continue;                                    // kell, hogy legyen alapsori fenyegetés
    const base = E.evalMaterial(pos);
    const S = new E.Search(pos, { material: true });
    const sol = [];
    let best = -Infinity;
    for (const m of legal) {
      const v = S.moveValue(m, 4);                         // 4 fél-lépés: a „sakk, kilép, aztán mégis matt” is látszik
      if (v > best) best = v;
      pos.make(m);
      const mateNext = C.mateInOne(pos);
      pos.undo();
      if (mateNext) continue;
      if (v >= base - 150) sol.push(m);
    }
    if (best - base >= 200) continue;                       // ne legyen mellette ingyen bábu vagy saját matt (az más téma)
    const kf = pos.kings[pos.turn] & 7, startRank = pos.turn === E.WHITE ? 1 : 6;
    const isLuft = m => E.typeOf(m.piece) === E.PAWN && !m.captured && Math.abs((m.from & 7) - kf) <= 1 && (m.from >> 4) === startRank;
    if (!sol.some(isLuft)) continue;                        // az ablaknyitás legyen jó megoldás – ez a téma lényege
    if (!sol.length || sol.length > Math.max(3, Math.floor(legal.length * 0.45))) continue;
    found.d.push({ t: 'ablak', fen, sol: sol.map(m => pos.uci(m)), h: { sq: E.sqName(threat.from), to: E.sqName(threat.to), pt: E.typeOf(threat.piece) } });
  }
}
console.log(`${tries} próbálkozás, ${((Date.now() - t0) / 1000).toFixed(0)} s:`, { a1: found.a1.length, a2: found.a2.length, d: found.d.length });

const pieces = f => f.split(' ')[0].replace(/[^a-z]/gi, '').length;
const out = [];
const finalize = (list, prefix, startIdx) => {
  list.sort((a, b) => pieces(a.fen) - pieces(b.fen));
  list.forEach((p, i) => {
    // minden második feladvány sötéttel (tükrözve)
    if (i % 2 === 1) {
      p.fen = mirrorFen(p.fen);
      p.sol = p.sol.map(mirrorUci);
      p.h = Object.assign({}, p.h, p.h.sq ? { sq: mirrorSq(p.h.sq) } : {}, p.h.to ? { to: mirrorSq(p.h.to) } : {});
    }
    p.id = `${prefix}-${String(startIdx + i + 1).padStart(3, '0')}`;
    out.push(p);
  });
};
finalize(found.a1, 'alapsor', 0);
finalize(found.a2, 'alapsor', found.a1.length);
finalize(found.d, 'ablak', 0);
const js = `/* Sakkedző – alapsori matt feladványok (tools/gen-backrank.js). Ne kézzel szerkeszd! */
(function (EXP) {
  'use strict';
  EXP.PUZZLES = (EXP.PUZZLES || []).concat(${JSON.stringify(out)});
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'puzzles-backrank.js'), js);
console.log(`Kész: ${out.length} feladvány.`);
