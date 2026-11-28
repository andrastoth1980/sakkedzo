/* Sakkedző – Király + gyalog a király ellen (KPK): tökéletes tudású tábla visszafelé elemzéssel.
   Minden K+P vs K állásról megmondja, nyerő-e (a gyalog biztonságosan vezérré változik) vagy döntetlen,
   és hány fél-lépés kell a vezérig. Ezzel a gép hibátlanul játszik, a bagoly pedig pontosan látja,
   ha a gyerek elrontja a nyerést / a védekezést. */
(function (EXP, E) {
  'use strict';
  const { WHITE, BLACK, PAWN, KING, QUEEN, ROOK, typeOf, colorOf, mk } = E;

  // 64-es index: sq = rank*8 + file, a fehér (támadó) gyalog fölfelé megy
  const R = s => s >> 3, F = s => s & 7;
  const adj = (a, b) => Math.max(Math.abs(R(a) - R(b)), Math.abs(F(a) - F(b))) <= 1;
  const pawnAttacks = (p, s) => R(s) === R(p) + 1 && Math.abs(F(s) - F(p)) === 1;
  const KD = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function kingTargets(s) {
    const out = [];
    for (const [dr, df] of KD) {
      const r = R(s) + dr, f = F(s) + df;
      if (r >= 0 && r < 8 && f >= 0 && f < 8) out.push(r * 8 + f);
    }
    return out;
  }
  const NEIGH = [];
  for (let s = 0; s < 64; s++) NEIGH.push(kingTargets(s));

  const UNKNOWN = 0, INVALID = 1, DRAW = 2, WIN = 4;
  const SIZE = 2 * 64 * 64 * 64;
  const idx = (stm, wk, bk, p) => ((stm * 64 + wk) * 64 + bk) * 64 + p;
  let res = null, dep = null;

  /* Vezér (queen=true) vagy bástya a q mezőn: támadja-e az s mezőt (a világos király takarhat)? */
  function slideAttacks(q, s, wk, queen) {
    const dr = Math.sign(R(s) - R(q)), df = Math.sign(F(s) - F(q));
    const straight = R(s) === R(q) || F(s) === F(q);
    const diag = Math.abs(R(s) - R(q)) === Math.abs(F(s) - F(q));
    if (!(straight || (queen && diag)) || s === q) return false;
    let r = R(q) + dr, f = F(q) + df;
    while (r * 8 + f !== s) { if (r * 8 + f === wk) return false; r += dr; f += df; }
    return true;
  }
  /* Az átváltozás után patt lesz-e (sötét nincs sakkban, és nincs lépése)? */
  function promoStalemates(wk, bk, q, queen) {
    if (slideAttacks(q, bk, wk, queen)) return false;
    for (const s of NEIGH[bk]) {
      if (s === wk || adj(s, wk)) continue;
      if (s !== q && slideAttacks(q, s, wk, queen)) continue;
      if (s === q && adj(q, wk)) continue;
      return false;
    }
    return true;
  }

  function whiteChildren(wk, bk, p) {
    const out = [];
    for (const s of NEIGH[wk]) if (s !== p && !adj(s, bk)) out.push(idx(1, s, bk, p));
    if (R(p) < 6) {
      const q = p + 8;
      if (q !== wk && q !== bk) {
        out.push(idx(1, wk, bk, q));
        if (R(p) === 1 && q + 8 !== wk && q + 8 !== bk) out.push(idx(1, wk, bk, q + 8));
      }
    }
    return out;
  }
  function blackChildren(wk, bk, p) {
    const out = [];
    for (const s of NEIGH[bk]) if (s !== wk && s !== p && !adj(s, wk) && !pawnAttacks(p, s)) out.push(idx(0, wk, s, p));
    return out;
  }

  function build() {
    if (res) return;
    res = new Uint8Array(SIZE);
    dep = new Uint8Array(SIZE);
    const todo = [];
    for (let stm = 0; stm < 2; stm++) for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) for (let p = 0; p < 64; p++) {
      const i = idx(stm, wk, bk, p);
      if (R(p) < 1 || R(p) > 6 || wk === bk || wk === p || bk === p || adj(wk, bk) || (stm === 0 && pawnAttacks(p, bk))) { res[i] = INVALID; continue; }
      if (stm === 0) {
        const q = p + 8;
        if (R(p) === 6 && wk !== q && bk !== q && (!adj(bk, q) || adj(wk, q)) && (!promoStalemates(wk, bk, q, true) || !promoStalemates(wk, bk, q, false))) { res[i] = WIN; dep[i] = 1; continue; }
      } else {
        const moves = blackChildren(wk, bk, p);
        const canTake = adj(bk, p) && !adj(wk, p);
        if (canTake) { res[i] = DRAW; continue; }
        if (!moves.length) { res[i] = pawnAttacks(p, bk) ? WIN : DRAW; continue; }
      }
      todo.push(i);
    }
    let list = todo;
    let changed = true;
    while (changed) {
      changed = false;
      const next = [];
      for (const i of list) {
        const p = i & 63, bk = (i >> 6) & 63, wk = (i >> 12) & 63, stm = i >> 18;
        if (stm === 0) {
          let win = false, best = 255, allDraw = true;
          for (const c of whiteChildren(wk, bk, p)) {
            const r = res[c];
            if (r === WIN) { win = true; if (dep[c] < best) best = dep[c]; }
            else if (r !== DRAW && r !== INVALID) allDraw = false;
          }
          if (win) { res[i] = WIN; dep[i] = Math.min(254, best + 1); changed = true; }
          else if (allDraw) { res[i] = DRAW; changed = true; }
          else next.push(i);
        } else {
          let draw = false, allWin = true, worst = 0;
          for (const c of blackChildren(wk, bk, p)) {
            const r = res[c];
            if (r === DRAW) { draw = true; break; }
            if (r === WIN) { if (dep[c] > worst) worst = dep[c]; } else allWin = false;
          }
          if (draw) { res[i] = DRAW; changed = true; }
          else if (allWin) { res[i] = WIN; dep[i] = Math.min(254, worst + 1); changed = true; }
          else next.push(i);
        }
      }
      list = next;
    }
    for (const i of list) res[i] = DRAW;
  }

  /* 0x88 állás -> normalizált (fehér támadó) leírás, ha pontosan K+P vs K. */
  function describe(pos) {
    let pawn = -1, pc = -1, n = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = pos.board[s];
      if (!p) continue;
      n++;
      if (typeOf(p) === PAWN) { if (pawn >= 0) return null; pawn = s; pc = colorOf(p); }
      else if (typeOf(p) !== KING) return null;
    }
    if (n !== 3 || pawn < 0) return null;
    const to64 = s => (s >> 4) * 8 + (s & 7);
    const flip = s => pc === WHITE ? to64(s) : to64(s ^ 0x70);
    return {
      attacker: pc,
      wk: flip(pos.kings[pc]), bk: flip(pos.kings[pc ^ 1]), p: flip(pawn),
      stm: pos.turn === pc ? 0 : 1
    };
  }

  /* 'win' (a gyalogos fél nyer) | 'draw' | null (nem KPK állás) */
  function probe(pos) {
    const d = describe(pos);
    if (!d) return null;
    build();
    const i = idx(d.stm, d.wk, d.bk, d.p);
    const r = res[i];
    if (r === INVALID) return null;
    return { result: r === WIN ? 'win' : 'draw', attacker: d.attacker, depth: dep[i] };
  }

  /* Egy lépés utáni eredmény: a vezérré változás is kezelve (biztonságos-e). */
  function outcomeAfter(pos, m) {
    pos.make(m);
    let out;
    if (m.promo) {
      // a vezér biztonságos és nem patt -> nyerő; ha leüthető vagy patt -> döntetlen
      const opp = pos.turn;
      const legal = pos.legalMoves();
      const stalemate = !legal.length && !pos.inCheck();
      const mate = !legal.length && pos.inCheck();
      const canTake = legal.some(x => x.to === m.to);
      const strong = typeOf(m.promo) === QUEEN || typeOf(m.promo) === ROOK;
      out = { result: mate || (!stalemate && !canTake && strong) ? 'win' : 'draw', attacker: colorOf(m.piece), depth: 0, promo: true };
      void opp;
    } else if (m.captured) {
      out = { result: 'draw', attacker: colorOf(m.captured), depth: 0 };
    } else {
      out = probe(pos);
      if (out && !pos.legalMoves().length) out = { result: pos.inCheck() ? 'win' : 'draw', attacker: out.attacker, depth: 0 };
    }
    pos.undo();
    return out;
  }

  /* A gép lépése KPK-ban: a támadó a leggyorsabb nyerést, a védő a leghosszabb ellenállást / a döntetlent választja. */
  function bestMove(pos, rng, seen) {
    rng = rng || Math.random;
    const now = probe(pos);
    if (!now) return null;
    const me = pos.turn;
    const attacking = now.attacker === me;
    let best = null, bestScore = -Infinity;
    for (const m of pos.legalMoves()) {
      if (m.promo && typeOf(m.promo) !== QUEEN && typeOf(m.promo) !== ROOK) continue;
      const o = outcomeAfter(pos, m);
      if (!o) continue;
      let sc;
      if (attacking) {
        if (o.result === 'win') sc = 1000 - o.depth;
        else {
          // döntetlen állásban is „kérdezzünk”: hány rossz válasza lehet az ellenfélnek?
          pos.make(m);
          let traps = 0;
          for (const r of pos.legalMoves()) { const o2 = outcomeAfter(pos, r); if (o2 && o2.result === 'win') traps++; }
          // ne ismételgessen: új állásokkal „próbálkozzon”, hogy a gyerek tényleg gyakoroljon
          const rep = seen ? (seen.get(pos.key()) || 0) : 0;
          pos.undo();
          sc = traps - 3 * rep;
        }
      } else {
        if (o.result === 'draw') sc = 1000 + (m.captured ? 100 : 0);
        else sc = o.depth;
      }
      sc += rng() * 0.5;
      if (m.promo && typeOf(m.promo) === QUEEN) sc += 0.6;   // ha a vezér és a bástya is nyer, a vezér a természetes
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    return best;
  }

  /* A gyerek lépésének értékelése: elrontotta-e? */
  function judge(pos, m) {
    const before = probe(pos);
    if (!before) return null;
    const me = pos.turn;
    const attacking = before.attacker === me;
    const after = outcomeAfter(pos, m);
    if (!after) return null;
    const good = [];
    for (const x of pos.legalMoves()) {
      if (x.promo && typeOf(x.promo) !== QUEEN && typeOf(x.promo) !== ROOK) continue;
      const o = outcomeAfter(pos, x);
      if (o && (attacking ? o.result === 'win' : o.result === 'draw')) good.push(x);
    }
    let bad = false;
    if (attacking && before.result === 'win' && after.result !== 'win') bad = true;
    if (!attacking && before.result === 'draw' && after.result === 'win') bad = true;
    return { attacking, before: before.result, after: after.result, bad, good };
  }

  /* Gyalogvégjáték-leckék. goal: 'win' = vidd be a gyalogot, 'draw' = állítsd meg a gyalogot. */
  const PAWN_LESSONS = [
    { id: 'square', icon: '🔲', name: 'Fogd meg a gyalogot! (négyzetszabály)', kid: 'b', goal: 'draw', fen: '8/8/8/5k2/P7/8/8/7K b - - 0 1',
      tip: 'Négyzetszabály: képzelj el egy négyzetet a gyalogtól a tábla széléig, ahová a gyalog be akar érni (a királyod felé eső oldalon). Ha a királyod bele tud lépni ebbe a négyzetbe, elkapja a gyalogot! Lépj be a négyzetbe!',
      short: 'Lépj be a gyalog négyzetébe (a gyalog vagy a célsor felé)!' },
    { id: 'race', icon: '🏃', name: 'Gyalogverseny', kid: 'w', goal: 'win', fen: '8/8/8/8/6k1/8/P7/K7 w - - 0 1',
      tip: 'A sötét király kívül van a gyalog négyzetén, nem éri utol – de csak akkor, ha rögtön kettőt lépsz! Ne vesztegesd az időt a királlyal: előre a gyaloggal a vezérig! (A kezdőhelyén álló gyalog kettőt is léphet.)',
      short: 'Előre a gyaloggal! A király nem éri utol.' },
    { id: 'front', icon: '🛡️', name: 'Király a 6. soron – nyiss utat!', kid: 'w', goal: 'win', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
      tip: 'A királyod már elöl van a 6. soron – ez biztos nyerés! Lépj a királlyal egyet oldalra, de maradj a 6. soron (ne lépj vissza a gyalog mellé!), aztán told előre a gyalogot. A végén vigyázz a pattra!',
      short: 'Maradj a 6. soron, és lépj oldalra a királlyal – utána jöhet a gyalog!' },
    { id: 'opposition', icon: '🤜', name: 'Szembenállás', kid: 'w', goal: 'win', fen: '8/4k3/8/4K3/4P3/8/8/8 b - - 0 1',
      tip: 'Szembenállás: ha a két király egymással szemben áll, és egy mező van köztük, az kerül előnybe, akinek NEM kell lépnie. Most az ellenfél lép: ha oldalra megy, te lépj előre a másik oldalon; ha hátrál, kövesd előre a 6. sorra!',
      short: 'Ha félreáll vagy hátrál, törj előre a királlyal – a gyalog ráér!' },
    { id: 'ahead', icon: '👑', name: 'Előbb a király, aztán a gyalog', kid: 'w', goal: 'win', fen: '8/8/3k4/8/8/3K4/3P4/8 w - - 0 1',
      tip: 'A király menjen elöl, a gyalog utána! Ha a gyalogot túl korán tolod, a sötét király elé áll. Előbb a királyod nyomuljon előre minél messzebbre a gyalog előtt – utána már az előző két lecke szerint nyerhetsz!',
      short: 'Előbb a király lépjen előre, a gyalog ráér!' },
    { id: 'defend', icon: '🧱', name: 'Védekezés: állj szembe!', kid: 'b', goal: 'draw', fen: '8/8/4k3/8/4K3/4P3/8/8 w - - 0 1',
      tip: 'Védekezésnél állj a gyalog elé, és vedd fel a szembenállást: ha a világos király lép, állj vele szembe úgy, hogy egy üres mező legyen köztetek! Ha a gyalog lép előre, húzódj vissza elé (a gyalog oszlopába)!',
      short: 'Állj szembe a világos királlyal – ha pedig a gyalog lép, húzódj vissza elé!' },
    { id: 'stayfront', icon: '🚧', name: 'Maradj a gyalog előtt!', kid: 'b', goal: 'draw', fen: '8/3k4/8/4PK2/8/8/8/8 b - - 0 1',
      tip: 'Ha a gyalog már előrejutott, akkor se add fel! Állj a gyalog elé, és maradj előtte. Ha a tábla szélére szorítanak, akkor is maradj a gyalog előtt: a végén vagy leütöd a gyalogot, vagy patt lesz – és a patt is döntetlen!',
      short: 'Állj a gyalog elé, és maradj előtte!' },
    { id: 'rookpawn', icon: '🏁', name: 'Szélső gyalog: irány a sarok!', kid: 'b', goal: 'draw', fen: '8/8/8/8/5k2/2K5/P7/8 b - - 0 1',
      tip: 'A szélső (a vagy h) gyalog ellen könnyebb védekezni: ha a királyod beér a sarokba (az a8 környékére), onnan nem lehet kiszorítani – döntetlen! Siess a sarok felé.',
      short: 'Siess a sarok felé (a8)!' }
  ];
  const PAWN_HOLD = 12;

  Object.assign(EXP, { PAWN_LESSONS, PAWN_HOLD, KPK: { build, probe, bestMove, judge, outcomeAfter, built: () => !!res } });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}),
  typeof module !== 'undefined' && module.exports ? require('./engine.js') : window.SE);
