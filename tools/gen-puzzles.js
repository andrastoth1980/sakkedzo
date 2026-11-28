// Feladványok előállítása gyenge gépi játszmákból (természetes, gyerekjátszmákra hasonlító állások).
// Témák: ingyen (ingyen bábu), mentsd (mentsd meg a bábudat), villa, matt1 (matt egy lépésben).
// Minden feladványhoz eltároljuk az összes elfogadható megoldást (keresővel ellenőrizve).
// Futtatás: node tools/gen-puzzles.js  -> src/puzzles.js
const fs = require('fs');
const path = require('path');
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const O = require('../src/openings.js');

// determinisztikus véletlen (mindig ugyanazokat a feladványokat kapjuk)
let seed = 20261127;
const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

const TARGET = { ingyen: 60, mentsd: 50, villa: 40, matt1: 50 };
const found = { ingyen: [], mentsd: [], villa: [], matt1: [] };
const seen = new Set();
const book = O.buildBook(E);

function values(pos, depth) {
  const S = new E.Search(pos, { material: true });
  const out = [];
  for (const m of pos.legalMoves()) out.push({ m, uci: pos.uci(m), v: S.moveValue(m, depth) });
  return out;
}
const pieceCount = pos => { let n = 0; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } if (pos.board[s]) n++; } return n; };

function tryPosition(pos) {
  const k = pos.key();
  if (seen.has(k)) return;
  seen.add(k);
  const legal = pos.legalMoves();
  if (legal.length < 2) return;
  const inChk = pos.inCheck();
  const fen = pos.fen();

  // matt egy lépésben
  const mates = legal.filter(m => C.isMateMove(pos, m));
  if (mates.length) {
    if (mates.length <= 2 && found.matt1.length < TARGET.matt1) {
      const t = E.typeOf(mates[0].promo || mates[0].piece);
      found.matt1.push({ t: 'matt1', fen, sol: mates.map(m => pos.uci(m)), h: { pt: t }, n: pieceCount(pos) });
    }
    return; // mattos állásban más témát nem keresünk
  }
  if (inChk) return;

  const base = E.evalMaterial(pos);
  const free = C.threats(pos).filter(x => x.gain >= 300);
  const danger = C.threatsAgainst(pos, pos.turn).filter(x => x.gain >= 300);

  // ingyen bábu
  if (free.length && !danger.length && found.ingyen.length < TARGET.ingyen) {
    const vals = values(pos, 3);
    const best = Math.max(...vals.map(x => x.v));
    const sol = vals.filter(x => x.v - base >= 200 && x.v >= best - 150);
    if (best - base >= 250 && best < E.MATE / 2 && sol.length >= 1 && sol.length <= 2 && sol.every(x => x.m.captured)) {
      found.ingyen.push({ t: 'ingyen', fen, sol: sol.map(x => x.uci), h: { sq: E.sqName(sol[0].m.to) }, n: pieceCount(pos) });
      return;
    }
  }

  // mentsd meg
  if (danger.length === 1 && !free.length && found.mentsd.length < TARGET.mentsd) {
    const vals = values(pos, 3);
    const best = Math.max(...vals.map(x => x.v));
    // „mentsd meg”: a lépés után ne maradjon leüthető bábunk (gyereknek ez a feladat értelme)
    const safeAfter = m => { pos.make(m); const ok = !C.threats(pos).some(x => x.gain >= 200) && !C.mateInOne(pos); pos.undo(); return ok; };
    const sol = vals.filter(x => x.v >= base - 50 && safeAfter(x.m));
    if (best - base < 200 && sol.length >= 1 && sol.length <= Math.max(2, Math.floor(legal.length * 0.35))) {
      found.mentsd.push({ t: 'mentsd', fen, sol: sol.map(x => x.uci), h: { sq: E.sqName(danger[0].sq), pt: E.typeOf(danger[0].piece) }, n: pieceCount(pos) });
      return;
    }
  }

  // villa
  if (!danger.length && found.villa.length < TARGET.villa) {
    const forks = legal.filter(m => {
      if (E.typeOf(m.piece) === E.KING) return false;
      pos.make(m);
      const ft = C.forkTargets(pos, m.to);
      // a villázó bábu ne legyen egyszerűen leüthető
      const safe = C.see(pos, m.to) < 200 || ft.some(t => E.typeOf(pos.board[t]) === E.KING);
      pos.undo();
      return ft.length >= 2 && safe;
    });
    if (forks.length) {
      const vals = values(pos, 4);
      const best = Math.max(...vals.map(x => x.v));
      const sol = vals.filter(x => x.v - base >= 200 && x.v >= best - 150);
      const forkUcis = new Set(forks.map(m => pos.uci(m)));
      if (best - base >= 250 && best < E.MATE / 2 && sol.length >= 1 && sol.length <= 2 && sol.some(x => forkUcis.has(x.uci)) &&
        !sol.some(x => x.m.captured && E.typeOf(x.m.captured) !== E.PAWN)) {
        const fm = sol.find(x => forkUcis.has(x.uci));
        found.villa.push({ t: 'villa', fen, sol: sol.map(x => x.uci), h: { pt: E.typeOf(fm.m.piece) }, n: pieceCount(pos) });
      }
    }
  }
}

function playGame() {
  const pos = new E.Position();
  const lv = [1 + Math.floor(rng() * 3), 1 + Math.floor(rng() * 3)];
  for (let ply = 0; ply < 90; ply++) {
    if (pos.status(1).over) return;
    if (ply >= 8) tryPosition(pos);
    let u = null;
    const bm = book.get(pos.key());
    if (bm && rng() < 0.8) u = bm[Math.floor(rng() * bm.length)];
    let m = u ? pos.moveFromUci(u) : null;
    if (!m) {
      const L = lv[pos.turn];
      const cfg = L === 1 ? { depth: 1, useQ: false, noise: 120, randomChance: 0.15 }
        : L === 2 ? { depth: 2, noise: 60 } : { depth: 2, noise: 25 };
      const r = E.think(pos, Object.assign({ rng }, cfg));
      if (!r) return;
      m = r.move;
    }
    pos.make(m);
  }
}

const t0 = Date.now();
let games = 0;
const done = () => Object.keys(TARGET).every(k => found[k].length >= TARGET[k]);
while (!done() && games < 4000) {
  playGame();
  games++;
  if (games % 50 === 0) console.log(`${games} játszma, ${((Date.now() - t0) / 1000).toFixed(0)} s:`, Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.length])));
}

const all = [];
for (const k of Object.keys(found)) {
  found[k].sort((a, b) => a.n - b.n);  // kevesebb bábu = könnyebb – ezzel kezdünk
  found[k].forEach((p, i) => { delete p.n; p.id = `${k}-${String(i + 1).padStart(3, '0')}`; all.push(p); });
}
const out = `/* Sakkedző – automatikusan előállított feladványok (tools/gen-puzzles.js). Ne kézzel szerkeszd! */
(function (EXP) {
  'use strict';
  EXP.PUZZLES = ${JSON.stringify(all)};
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'puzzles.js'), out);
console.log(`Kész: ${all.length} feladvány, ${games} játszmából, ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
