/* Sakkedző – edző logika: lógó bábu felismerés (SEE), hibák osztályozása,
   magyarázatok, megnyitási elvek. */
(function (EXP, E) {
  'use strict';
  const I = typeof module !== 'undefined' && module.exports ? require('./i18n.js') : window.SE;
  const T = I.T, N = I.N;
  const { WHITE, PAWN, KNIGHT, BISHOP, QUEEN, KING, typeOf, colorOf, sqName, Search, MATE, INF, F_EP, F_CASTLE, F_DOUBLE } = E;

  const SEEV = [0, 100, 300, 300, 500, 900, 20000];

  const NAMES = {
    nom: ['', 'gyalog', 'huszár', 'futó', 'bástya', 'vezér', 'király'],
    poss: ['', 'gyalogod', 'huszárod', 'futód', 'bástyád', 'vezéred', 'királyod'],
    possAcc: ['', 'gyalogodat', 'huszárodat', 'futódat', 'bástyádat', 'vezéredet', 'királyodat'],
    acc: ['', 'gyalogot', 'huszárt', 'futót', 'bástyát', 'vezért', 'királyt'],
    ins: ['', 'gyaloggal', 'huszárral', 'futóval', 'bástyával', 'vezérrel', 'királlyal'],
    theirAcc: ['', 'gyalogját', 'huszárját', 'futóját', 'bástyáját', 'vezérét', 'királyát'],
    possSub: ['', 'gyalogodra', 'huszárodra', 'futódra', 'bástyádra', 'vezéredre', 'királyodra']
  };
  /* „az e4”, „a d4”, „az f3” – névelő a mező kiejtése szerint */
  const art = sq => ('aef'.includes(sq[0]) ? 'az ' : 'a ') + sq;
  const Art = sq => ('aef'.includes(sq[0]) ? 'Az ' : 'A ') + sq;
  /* Mező a szövegekben: magyarul névelővel ({Asq}, {asq}), a fordításokban csak a mező neve ({sq}). */
  const sqp = sq => ({ sq, Asq: Art(sq), asq: art(sq) });
  /* Bábunként külön mondat (kulcs), hogy minden nyelven helyes legyen a ragozás, a nem és a névelő. */
  const PIECE_MSG = {
    danger: t => `Figyelj! {Asq} mezőn a ${NAMES.poss[t]} veszélyben van. Mentsd meg!`,
    moved: t => `Vigyázz! {Asq} mezőn a ${NAMES.nom[t]} nincs biztonságban: nincs eléggé védve, és az ellenfél leütheti.`,
    hanging: t => `Vigyázz! Ha ezt léped, a ${NAMES.poss[t]} {asq} mezőn védtelen marad, és az ellenfél leütheti.`,
    fork: t => `Vigyázz! Ezután az ellenfél ${NAMES.ins[t]} villát csinálhat: egyszerre két bábudat támadja meg, és az egyiket elveszíted.`,
    missed: t => `Itt ingyen leüthetted volna az ellenfél ${NAMES.theirAcc[t]} {asq} mezőn ({move}).`,
    hint: t => `{Asq} mezőn a ${NAMES.poss[t]} veszélyben van! Mentsd meg: lépj el vele, védd meg, vagy üss vissza.`,
    puzzleSave: t => `{Asq} mezőn a ${NAMES.poss[t]} van veszélyben. Hova mehet, vagy ki védheti meg?`,
    moveWith: t => `Tipp: a ${NAMES.ins[t]} lépj! (narancs mező)`,
    thisPiece: t => `Tipp: ezzel a bábuval lépj: ${NAMES.nom[t]} (narancs mező).`
  };
  const pieceMsg = (id, t, p) => T(PIECE_MSG[id](t), p);
  const pieceMsgKeys = () => [].concat(...Object.values(PIECE_MSG).map(f => [1, 2, 3, 4, 5, 6].map(t => f(t))));

  /* Statikus cserevizsgálat: mennyit nyer a lépő fél, ha a `sq` mezőn üt (>=0). */
  function see(pos, sq) {
    const caps = [];
    for (const m of pos.legalMoves()) if (m.to === sq && m.captured && !(m.flags & F_EP)) caps.push(m);
    if (!caps.length) return 0;
    caps.sort((a, b) => SEEV[typeOf(a.piece)] - SEEV[typeOf(b.piece)] ||
      (b.promo ? typeOf(b.promo) : 0) - (a.promo ? typeOf(a.promo) : 0));
    const m = caps[0];
    const gainNow = SEEV[typeOf(m.captured)] + (m.promo ? SEEV[typeOf(m.promo)] - 100 : 0);
    pos.make(m);
    const reply = see(pos, sq);
    pos.undo();
    return Math.max(0, gainNow - reply);
  }

  /* A lépő fél mely ellenfél-bábukat ütheti nyereséggel? (király nélkül) */
  function threats(pos) {
    const us = pos.turn, them = us ^ 1, out = [];
    const b = pos.board;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p || colorOf(p) !== them || typeOf(p) === KING) continue;
      if (!pos.isAttacked(s, us)) continue;
      const g = see(pos, s);
      if (g > 0) out.push({ sq: s, piece: p, gain: g });
    }
    out.sort((a, b) => b.gain - a.gain);
    return out;
  }

  /* A `color` színű fél mely bábuit üthetné nyereséggel az ellenfél, ha ő lépne? */
  function threatsAgainst(pos, color) {
    if (pos.turn !== color) return threats(pos);
    if (pos.inCheck()) return [];
    pos.makeNull();
    const r = threats(pos);
    pos.undoNull();
    return r;
  }

  /* A `sq` mezőn álló bábut (a soron következő fél bábuját) az ellenfél melyik lépéssel ütné le? A legkisebb értékű támadót választjuk.
     Az animációhoz kell: így a gyerek nem elolvassa, hanem látja a veszélyt. */
  function threatMove(pos, sq) {
    if (pos.inCheck()) return null;
    pos.makeNull();
    let best = null;
    for (const o of pos.legalMoves()) if (o.to === sq && o.captured && (!best || SEEV[typeOf(o.piece)] < SEEV[typeOf(best.piece)])) best = o;
    pos.undoNull();
    return best;
  }

  function pieceSafeAfter(pos, m) {
    // Sáncoláskor a bástya is lép, a királyt szabályosan nem lehet leütni.
    const sq = m.flags & F_CASTLE ? (m.from + m.to) / 2 : m.to;
    pos.make(m);
    const enPassant = (m.flags & F_DOUBLE) && pos.legalMoves().some(r => r.flags & F_EP);
    const safe = !enPassant && see(pos, sq) === 0;
    pos.undo();
    return safe;
  }

  function castleOption(pos, an) {
    if (pos.inCheck() || an.mate1 || an.danger.length || an.free.length || mateThreat(pos)) return false;
    return pos.legalMoves().some(m => (m.flags & F_CASTLE) && pieceSafeAfter(pos, m));
  }

  function selfCheckDue(phase, kidMoves, recentGood) {
    if (phase === 'A') return kidMoves % (recentGood ? 4 : 3) === 0;
    return phase === 'B' && kidMoves % (recentGood ? 6 : 5) === 1;
  }

  /* A figyelmeztetés, a mégis meglépett hiba és a visszavétel ugyanazon a
     féllépésen egyetlen eset. A régi mentésben csak összesített számok voltak. */
  function phaseErrors(game) {
    if (game.reason === 'resign' || game.kidMoves < 8 || game.trap || (game.mode && game.mode !== 'train')) return null;
    const plies = new Set((game.records || []).filter(r => r.kind === 'blunder').map(r => r.ply));
    if (game.phase === 'A' || game.phase === 'B') {
      for (const p of game.warnedPlies || []) plies.add(p);
      for (const p of game.undonePlies || []) plies.add(p);
      return Math.max(plies.size, game.warnedPlies ? 0 : game.warned || 0, game.undonePlies ? 0 : game.undone || 0);
    }
    return plies.size;
  }

  function phaseUpdate(phase, phaseStats, errors) {
    const ps = { ...phaseStats }, order = 'ABC', i = order.indexOf(phase);
    if (i < 0 || !Number.isInteger(errors) || errors < 0) return { phase, phaseStats: ps };
    ps.games++;
    ps.good = errors <= (i === 0 ? 3 : 1) ? ps.good + 1 : 0;
    ps.bad = errors >= 4 ? ps.bad + 1 : 0;
    const next = i < 2 && ps.good >= 3 ? i + 1 : i > 0 && ps.bad >= 2 ? i - 1 : i;
    return { phase: order[next], phaseStats: next === i ? ps : { games: 0, good: 0, bad: 0 } };
  }

  function isUnassisted(game) {
    return game.mode === 'tournament' || game.phase === 'C' || game.phase === 'D';
  }

  function cleanGameBonus(game, kidMoves, blunders, finished) {
    return kidMoves >= 10 && !blunders && finished && (isUnassisted(game) ||
      (!game.warned && !game.records.some(r => r.kind === 'saved' || r.kind === 'selfSaved' && !r.unassisted)));
  }

  function isMateMove(pos, m) {
    pos.make(m);
    const r = pos.inCheck() && pos.legalMoves().length === 0;
    pos.undo();
    return r;
  }

  function mateInOne(pos) {
    for (const m of pos.legalMoves()) if (isMateMove(pos, m)) return m;
    return null;
  }

  /* Alapsori matt-e a lépés: a mattot kapó király a saját alapsorán áll, és bástya/vezér ad mattot ugyanazon a soron. */
  function backRankMate(pos, m) {
    pos.make(m);
    const ok = isBackRankMated(pos);
    pos.undo();
    return ok;
  }
  /* A lépő fél (pos.turn) alapsori mattot kapott-e: a királya a saját alapsorán, egy bástya/vezér
     ugyanazon a soron ad sakkot, és a király előtti mezők egyikét a saját gyalogja zárja el. */
  function isBackRankMated(pos) {
    const side = pos.turn, k = pos.kings[side];
    const home = side === WHITE ? 0 : 7, front = side === WHITE ? 1 : 6;
    if ((k >> 4) !== home || !pos.inCheck() || pos.legalMoves().length) return false;
    let rankChecker = false;
    for (let f = 0; f < 8; f++) {
      const s = home * 16 + f, p = pos.board[s];
      if (!p || colorOf(p) === side) continue;
      const t = typeOf(p);
      if ((t === E.ROOK || t === QUEEN) && pos.attacksFrom(s).includes(k)) rankChecker = true;
    }
    if (!rankChecker) return false;
    for (let df = -1; df <= 1; df++) {
      const f = (k & 7) + df;
      if (f < 0 || f > 7) continue;
      const p = pos.board[front * 16 + f];
      if (p && colorOf(p) === side && typeOf(p) === PAWN) return true;
    }
    return false;
  }
  /* Matt egy lépésben – ha van alapsori, azt adja vissza elsőként. */
  function findMate(pos) {
    let any = null;
    for (const m of pos.legalMoves()) {
      if (!isMateMove(pos, m)) continue;
      if (backRankMate(pos, m)) return m;
      if (!any) any = m;
    }
    return any;
  }

  /* Az ellenfél mattot fenyeget-e (ha most passzolnánk)? Visszaadja a mattoló lépést. */
  function mateThreat(pos) {
    if (pos.inCheck()) return null;
    pos.makeNull();
    const m = findMate(pos);
    const br = m ? backRankMate(pos, m) : false;
    pos.undoNull();
    return m ? { move: m, backRank: br } : null;
  }

  /* Az adott bábu (sq) által támadott értékes ellenfél-bábuk (>=3 érték vagy király). */
  function forkTargets(pos, sq) {
    const p = pos.board[sq];
    if (!p) return [];
    const c = colorOf(p);
    const out = [];
    for (const t of pos.attacksFrom(sq)) {
      const q = pos.board[t];
      if (q && colorOf(q) !== c && (typeOf(q) === KING || SEEV[typeOf(q)] >= 300)) out.push(t);
    }
    return out;
  }

  /* A lépés elején: legjobb elérhető anyagi eredmény, matt egy lépésben, ingyen bábuk. */
  function analyzeTurn(pos, depth) {
    depth = depth || 3;
    const t0 = Date.now();
    const legal = pos.legalMoves();
    const base = E.evalMaterial(pos);
    const S = new Search(pos, { material: true, timeMs: 4000 });
    let best = -INF, bestMove = null;
    S.order(legal, 0);
    for (const m of legal) {
      const v = S.moveValue(m, depth, best, INF);
      if (S.stop) break;
      if (v > best || !bestMove) { best = v; bestMove = m; }
    }
    const mate = mateInOne(pos);
    if (mate) { best = MATE; bestMove = mate; }
    return {
      fen: pos.fen(), depth, base, best, bestMove,
      bestUci: bestMove ? pos.uci(bestMove) : null,
      bestSan: bestMove ? pos.san(bestMove, 'hu', legal) : null,
      mate1: mate ? pos.uci(mate) : null,
      free: threats(pos),                         // ellenfél bábui, amiket nyereséggel üthetünk
      danger: threatsAgainst(pos, pos.turn),      // saját bábuink, amiket az ellenfél üthetne
      ms: Date.now() - t0
    };
  }

  function exactValue(pos, m, depth) {
    const S = new Search(pos, { material: true, timeMs: 3000 });
    const v = S.moveValue(m, depth || 3);
    return S.stop ? null : v;   // ha az idő közben lejárt, az érték megbízhatatlan (null)
  }

  /* Lépés osztályozása: 'ok' | 'blunder' | 'missed' | 'missedMate'.
     blunder: anyagot veszít a mostanihoz képest, pedig volt jobb lépés. */
  function classifyMove(pos, m, an) {
    let value = exactValue(pos, m, an.depth);
    const unsure = value === null;   // időtúllépés: nem ítélkezünk (inkább ne szóljon a bagoly, mint hamisan)
    if (unsure) value = an.base;
    const uci = pos.uci(m);
    const res = { uci, value, base: an.base, best: an.best, kind: 'ok', loss: 0 };
    pos.make(m);
    const stale = !pos.inCheck() && pos.legalMoves().length === 0;
    pos.undo();
    if (stale && an.base > 0) { res.kind = 'stalemate'; return res; }
    if (an.mate1) {
      if (isMateMove(pos, m)) return res;
      res.kind = 'missedMate';
      res.loss = MATE;
      // ha közben még bábut is elad, az a súlyosabb
      if (value < an.base - 150) res.kind = 'blunder';
      return res;
    }
    const limit = Math.min(an.base - 150, an.best - 199);
    if (unsure) return res;
    if (value < limit) {
      res.kind = 'blunder';
      res.loss = Math.min(an.best, an.base) - value;
    } else if (an.best < MATE / 2 && an.best - value >= 200 && an.best - an.base >= 250) {
      res.kind = 'missed';
      res.loss = an.best - value;
    }
    return res;
  }

  // A lépés UTÁNI állásban: nyerhet-e az ellenfél rögtön egy bábut?
  function loosePiece(pos, m) {
    const capVal = m.captured ? SEEV[typeOf(m.captured)] : 0;
    return threats(pos).find(d => d.gain - capVal >= 200);
  }

  function reviewDanger(pos, m) {
    const king = pos.kings[pos.turn];
    pos.make(m);
    const mate = findMate(pos);
    const loose = mate ? null : loosePiece(pos, m);
    let danger = null;
    if (mate) danger = { type: backRankMate(pos, mate) ? 'backrank' : 'mate', sq: king };
    else if (loose) {
      let sq = loose.sq;
      if (sq === m.to) sq = m.from;
      else if ((m.flags & F_CASTLE) && sq === (m.from + m.to) / 2) sq = (m.from & 0x70) + (m.to > m.from ? 7 : 0);
      danger = { type: 'capture', sq };
    }
    pos.undo();
    return danger;
  }

  function openingMistakes(game) {
    const pos = new E.Position(game.startFen), kid = game.kid === 'b' ? E.BLACK : WHITE;
    const bad = new Set(game.records.filter(r => r.kind === 'blunder').map(r => r.ply));
    const counts = { capture: 0, mate: 0 };
    let n = 0;
    for (let ply = 0; ply < game.moves.length && n < 10; ply++) {
      const m = pos.moveFromUci(game.moves[ply]);
      if (!m) break;
      if (pos.turn === kid) {
        n++;
        const d = bad.has(ply) && reviewDanger(pos, m);
        if (d) counts[d.type === 'capture' ? 'capture' : 'mate']++;
      }
      pos.make(m);
    }
    return counts;
  }

  /* Miért rossz egy lépés? (a lépés előtti állásban hívjuk) */
  function explainBlunder(pos, m) {
    const r = { kind: 'tactic', sq: null, piece: 0, reply: null, replyUci: null, replySan: null, targets: [] };
    pos.make(m);
    if (!pos.inCheck() && pos.legalMoves().length === 0) {
      r.kind = 'stalemate';
      pos.undo();
      return r;
    }
    const mate = findMate(pos);
    if (mate) {
      r.kind = backRankMate(pos, mate) ? 'backrank' : 'mate';
      r.reply = mate;
    } else {
      const loose = loosePiece(pos, m);
      if (loose) {
        r.kind = loose.sq === m.to ? 'moved-hanging' : 'hanging';
        r.sq = loose.sq;
        r.piece = loose.piece;
        const caps = pos.legalMoves().filter(o => o.to === loose.sq && o.captured);
        caps.sort((a, b) => SEEV[typeOf(a.piece)] - SEEV[typeOf(b.piece)]);
        r.reply = caps[0] || null;
      } else {
        const S = new Search(pos, { material: true, timeMs: 2000 });
        let best = -INF, bm = null;
        const legal = S.order(pos.legalMoves(), 0);
        for (const o of legal) {
          const v = S.moveValue(o, 2, best, INF);
          if (S.stop) break;
          if (v > best || !bm) { best = v; bm = o; }
        }
        r.reply = bm;
        if (bm) {
          pos.make(bm);
          const ft = forkTargets(pos, bm.to);
          pos.undo();
          if (ft.length >= 2) { r.kind = 'fork'; r.targets = ft; r.piece = bm.promo || bm.piece; }
        }
      }
    }
    if (r.reply) { r.replyUci = pos.uci(r.reply); r.replySan = pos.san(r.reply, 'hu'); }
    pos.undo();
    return r;
  }

  function blunderText(ex, m) {
    switch (ex.kind) {
      case 'mate': return T('Vigyázz! Ha ezt léped, az ellenfél mattot adhat!');
      case 'backrank': return T('Vigyázz! Ha ezt léped, alapsori mattot kapsz: a királyodat a saját gyalogjai zárják be. Nyiss neki „ablakot” (lépj előre egy gyaloggal a király előtt), vagy ne hagyd őrizetlenül az alapsort!');
      case 'stalemate': return T('Vigyázz! Ez patt lenne – az ellenfél nem tud lépni, és a játszma döntetlen. Hagyj helyet a királyának!');
      case 'moved-hanging': {
        const t = typeOf(m.promo || m.piece);
        return pieceMsg('moved', t, sqp(sqName(ex.sq)));
      }
      case 'hanging': {
        const t = typeOf(ex.piece);
        return pieceMsg('hanging', t, sqp(sqName(ex.sq)));
      }
      default: return T('Vigyázz! Ezzel a lépéssel bábut veszíthetsz. Az ellenfélnek van egy erős válasza.');
    }
  }

  function forkText(ex) {
    const t = typeOf(ex.piece);
    return pieceMsg('fork', t);
  }

  function explainText(ex, m) {
    if (ex.kind === 'fork') return forkText(ex);
    return blunderText(ex, m);
  }

  /* „Kihagyott lehetőség” magyarázat */
  function missedText(an) {
    if (an.mate1) {
      const p = new E.Position(an.fen);
      const m = p.moveFromUci(an.mate1);
      if (m && backRankMate(p, m)) return T('Itt alapsori mattot adhattál volna: {move}! A király nem tudott elmenekülni a saját gyalogjai mögül.', { move: an.bestSan });
      return T('Itt mattot adhattál volna egy lépésben: {move}!', { move: an.bestSan });
    }
    const f = an.free && an.free[0];
    if (f && an.bestMove && an.bestMove.to === f.sq) {
      return pieceMsg('missed', typeOf(f.piece), Object.assign(sqp(sqName(f.sq)), { move: an.bestSan }));
    }
    return T('Itt volt egy jobb lépés is: {move} – ezzel anyagot nyerhettél volna.', { move: an.bestSan });
  }

  /* ---------------- Megnyitási elvek ---------------- */

  const HOME_MINORS = [
    [0x01, 0x06, 0x02, 0x05],         // b1 g1 c1 f1
    [0x71, 0x76, 0x72, 0x75]          // b8 g8 c8 f8
  ];

  function developmentStar(progress, pos, m) {
    const t = typeOf(m.piece);
    if ((m.flags & F_CASTLE) && !progress.castled && pieceSafeAfter(pos, m)) {
      progress.castled = true;
      return 'castle';
    }
    if (t === PAWN && progress.center < 2 && ['e4', 'd4', 'e5', 'd5'].includes(sqName(m.to)) && pieceSafeAfter(pos, m)) {
      progress.center++;
      return 'center';
    }
    if ((t === KNIGHT || t === BISHOP) && HOME_MINORS[pos.turn].includes(m.from) &&
        !progress.minors.includes(m.from) && pieceSafeAfter(pos, m)) {
      progress.minors.push(m.from);
      return 'develop';
    }
    return null;
  }

  function undevelopedMinors(pos, color) {
    let n = 0;
    for (const s of HOME_MINORS[color]) {
      const p = pos.board[s];
      if (p && colorOf(p) === color && (typeOf(p) === KNIGHT || typeOf(p) === BISHOP)) n++;
    }
    return n;
  }

  function newOpeningCtx() {
    return { kidMoves: 0, landed: [], movedHome: [], castled: false, castledAt: 0, tips: [], praise: { center: 0, develop: 0 }, developedAt10: null };
  }

  const TIPS = {
    'queen-early': N('A vezért még ne hozd ki ilyen korán! Az ellenfél kergetni fogja, és közben ő fejlődik. Előbb a huszárokat és a futókat hozd ki.'),
    'twice': N('Ugyanazzal a bábuval lépsz másodszor, pedig még vannak otthon bábuid. A megnyitásban minden bábu lehetőleg csak egyszer lépjen!'),
    'edge-pawn': N('A szélső gyalog lépése (a vagy h) most nem sokat segít. Inkább középre lépj, vagy hozz ki egy bábut!'),
    'king-walk': N('Ne sétálj a királlyal! A király legjobb helye a sáncolás után van.'),
    'castle-soon': N('Ha nincs sürgős veszély, jó ötlet sáncolni. Így a királyod biztonságban lesz!')
  };
  const PRAISE = {
    center: N('Szuper! Gyalog középre – ez az első aranyszabály.'),
    develop: N('Ügyes! Kihoztál egy bábut.'),
    castle: N('Sáncoltál! A királyod biztonságban van. 🏰')
  };

  /* A gyalog a lépés után megtámad-e egy ellenfél-bábut (pl. ...a6 a b5 futó ellen)? */
  function kicksPiece(pos, m) {
    pos.make(m);
    const hit = pos.attacksFrom(m.to).some(s => { const q = pos.board[s]; return q && colorOf(q) !== colorOf(m.piece) && typeOf(q) !== PAWN; });
    pos.undo();
    return hit;
  }

  /* A gyerek lépése előtti állásban hívjuk; frissíti a ctx-et. */
  function openingFeedback(ctx, pos, m, wasThreatened) {
    const us = pos.turn;
    ctx.kidMoves++;
    const n = ctx.kidMoves;
    const t = typeOf(m.piece);
    const out = { tip: null, praise: null };
    const undevBefore = undevelopedMinors(pos, us);
    const fromLanded = ctx.landed.includes(m.from);
    const inChk = pos.inCheck();
    const addTip = id => { if (!ctx.tips.includes(id)) { ctx.tips.push(id); out.tip = { id, text: T(TIPS[id]) }; } };

    if (m.flags & F_CASTLE) {
      ctx.castled = true;
      ctx.castledAt = n;
      out.praise = { id: 'castle', text: T(PRAISE.castle) };
    } else if (n <= 10 && t === QUEEN && !m.captured && undevBefore >= 2) {
      addTip('queen-early');
    } else if (n <= 10 && (t === KNIGHT || t === BISHOP) && fromLanded && !m.captured && !wasThreatened && !inChk && undevBefore >= 1) {
      addTip('twice');
    } else if (n <= 8 && t === PAWN && !m.captured && ((m.from & 7) === 0 || (m.from & 7) === 7) && !kicksPiece(pos, m)) {
      addTip('edge-pawn');
    } else if (n <= 15 && t === KING && !inChk && !ctx.castled) {
      addTip('king-walk');
    } else if (n <= 3 && t === PAWN && ['e4', 'd4', 'e5', 'd5'].includes(sqName(m.to)) && ctx.praise.center < 1) {
      ctx.praise.center++;
      out.praise = { id: 'center', text: T(PRAISE.center) };
    } else if (n <= 10 && (t === KNIGHT || t === BISHOP) && HOME_MINORS[us].includes(m.from) && ctx.praise.develop < 2) {
      ctx.praise.develop++;
      out.praise = { id: 'develop', text: T(PRAISE.develop) };
    }

    if ((t === KNIGHT || t === BISHOP) && HOME_MINORS[us].includes(m.from) && !ctx.movedHome.includes(m.from)) ctx.movedHome.push(m.from);
    // bábu-azonosság követése: ahová lépett, onnan legközelebb „másodszor” lép
    ctx.landed = ctx.landed.filter(s => s !== m.from);
    ctx.landed.push(m.to);

    if (n === 10) {
      pos.make(m);
      ctx.developedAt10 = ctx.movedHome.length;
      const rights = us === WHITE ? (pos.castling & 3) : (pos.castling & 12);
      pos.undo();
      if (!ctx.castled && rights && !out.tip) addTip('castle-soon');
    }
    return out;
  }

  /* „Segíts!” gomb: mire figyeljen most a gyerek? */
  function hintFor(pos) {
    const danger = threatsAgainst(pos, pos.turn).filter(x => x.gain >= 200);
    const free = threats(pos).filter(x => x.gain >= 200);
    const mate = mateInOne(pos);
    const lines = [];
    if (mate) lines.push(T('Psszt… mattot adhatsz egy lépésben! Keresd meg!'));
    const thr = mateThreat(pos);
    if (thr && thr.backRank) lines.push(T('Vigyázz, alapsori matt fenyeget! Nyiss ablakot a királynak (egy gyalog előre a király előtt), vagy védd az alapsort!'));
    else if (thr) lines.push(T('Vigyázz, az ellenfél mattot fenyeget! Nézd meg, honnan adhatna sakkot.'));
    for (const d of danger.slice(0, 2)) {
      lines.push(pieceMsg('hint', typeOf(d.piece), sqp(sqName(d.sq))));
    }
    if (free.length && !mate) lines.push(T('Nézd meg jól a táblát: van egy bábu, amit ingyen leüthetsz!'));
    if (!lines.length) lines.push(T('Most nincs közvetlen veszély. Gondolj a tervre: gyalog középre, bábukat ki, sáncolás!'));
    return { lines, danger: danger.map(d => d.sq), free: free.map(f => f.sq), mate: !!mate };
  }

  /* Témacímke nélküli feladványok: rövid játszmarészletek. */
  const MIXED_PUZZLES = [
    { id: 'te-01', goal: 'calm', line: 'e2e4 e7e5' },
    { id: 'te-02', goal: 'save', sq: 'c3', line: 'e2e4 b7b5 b1c3 b5b4' },
    { id: 'te-03', goal: 'capture', line: 'e2e4 e7e5 g1f3 d8f6 b1c3 f6f3' },
    { id: 'te-04', goal: 'mate', backRank: true, fen: '4r1k1/5ppp/8/8/8/R7/5PPP/6K1 b - - 0 1', line: 'e8d8' },
    { id: 'te-05', goal: 'calm', line: 'd2d4 d7d5 g1f3' },
    { id: 'te-06', goal: 'save', sq: 'c6', line: 'd2d4 b8c6 d4d5' },
    { id: 'te-07', goal: 'capture', line: 'e2e4 e7e5 d1h5 b8c6 h5g6' },
    { id: 'te-08', goal: 'mate', backRank: true, fen: '6k1/5ppp/r7/8/8/8/5PPP/4R1K1 w - - 0 1', line: 'e1d1' },
    { id: 'te-09', goal: 'mate', line: 'e2e4 e7e5 b1c3 f8c5 d2d3 d8h4' },
    { id: 'te-10', goal: 'mate', line: 'e2e4 e7e5 f1c4 b8c6 d1h5' }
  ];

  function mixedPosition(p) {
    const pos = new E.Position(p.fen);
    let last = null;
    for (const u of p.line.split(' ')) {
      last = pos.moveFromUci(u);
      if (!last) throw new Error('Hibás feladvány: ' + p.id);
      pos.make(last);
    }
    return { pos, last };
  }

  function gradeMixedMove(p, pos, m, an) {
    const cls = classifyMove(pos, m, an);
    if (cls.kind !== 'ok' || cls.value < an.base) return false;
    if (p.goal === 'capture' && (!m.captured || cls.value <= an.base || !an.free.some(d => d.sq === m.to))) return false;
    const sq = p.sq ? E.sqIndex(p.sq) : -1;
    pos.make(m);
    const ok = !mateInOne(pos) && (p.goal !== 'save' || !see(pos, m.from === sq ? m.to : sq));
    pos.undo();
    return ok;
  }

  /* Türelem-csillag: a gyerek legalább o.ms ideig nézte a táblát, a lépése nem hiba, és a bagoly nem szólt közbe ebben a körben.
     Versenyóra mellett (D fokozat) és gyakorló végjátékoknál nem jár, mert ott az idő sürgeti. */
  function patientMove(o) {
    if (!(o.mode === 'train' || o.mode === 'develop') || o.phase === 'D') return false;
    if (o.kind === 'blunder' || o.kind === 'stalemate') return false;
    if (o.assistedPly === o.ply) return false;
    return !!o.turnStart && o.now - o.turnStart >= o.ms;
  }

  /* „Kéz az ölbe, szem a táblán”: a lépés előtti rövid rutin. Eleinte (A fokozat: az első 8, B: az első 4 saját lépésnél) fut,
     később elmarad; ha a bagoly már közbeszólt, nem duplázzuk; versenyórás helyzetben sosem. */
  function ritualDue(o) {
    if (!o.on || !(o.mode === 'train' || o.mode === 'develop') || o.assisted) return false;
    const limit = o.phase === 'A' ? 8 : o.phase === 'B' ? 4 : 0;
    return o.kidMoves < limit;
  }

  /* „Koppints, mit támad!”: dsq = a veszélyben lévő saját bábuk mezői; a = { tap: mező } vagy { ok: true } (a 👍 gomb: „nincs veszély”). */
  function askCheck(dsq, a) {
    if (a.ok) return dsq.length ? 'ok-wrong' : 'ok-right';
    if (!dsq.length) return 'tap-nodanger';
    return dsq.includes(a.tap) ? 'found' : 'miss';
  }

  /* Az ellenfél zsákja: a gyerek azon bábui, amelyeket a gép ingyen vitt el (nyereséges ütés, és nem egy csere visszaütése:
     ha a gyerek ütött az adott mezőn, és a gép visszaüt, az csere, nem ingyen bábu). */
  function freeLosses(startFen, moves, kidColor) {
    const p = new E.Position(startFen), bag = [];
    let prev = null;
    for (const u of moves) {
      const m = p.moveFromUci(u);
      if (!m) break;
      if (p.turn !== kidColor && m.captured && colorOf(m.captured) === kidColor && see(p, m.to) > 0 && !(prev && prev.captured && prev.to === m.to)) bag.push(m.captured);
      p.make(m);
      prev = m;
    }
    return bag;
  }

  /* Automatikus nehézség: a 0–100 „erősség” folytonosan átmenet a gép 5 előre vett szintje között.
     A kulcspontok a szintek (Kázmér ≈ 10, Olga ≈ 30, Ottó ≈ 50, Rita ≈ 70, Miklós ≈ 90); köztük a zaj és a véletlen lépések
     folyamatosan változnak, a keresési mélység pedig lépésenként valószínűséggel lép a következő értékre. */
  const SKILL_ANCHORS = [
    [0, { depth: 1, noise: 160, randomChance: 0.3, timeMs: 400 }],
    [10, { depth: 1, noise: 120, randomChance: 0.2, timeMs: 500 }],
    [30, { depth: 2, noise: 70, randomChance: 0, timeMs: 800 }],
    [50, { depth: 3, noise: 30, randomChance: 0, timeMs: 2500 }],
    [70, { depth: 4, noise: 0, randomChance: 0, timeMs: 1500 }],
    [90, { depth: 6, noise: 0, randomChance: 0, timeMs: 2200 }],
    [100, { depth: 6, noise: 0, randomChance: 0, timeMs: 2500 }]
  ];
  function skillCfg(skill, rng) {
    rng = rng || Math.random;
    const s = Math.max(0, Math.min(100, Number(skill) || 0));
    let i = 0;
    while (i < SKILL_ANCHORS.length - 2 && s > SKILL_ANCHORS[i + 1][0]) i++;
    const [s0, a] = SKILL_ANCHORS[i], [s1, b] = SKILL_ANCHORS[i + 1];
    const f = (s - s0) / (s1 - s0);
    const lerp = k => a[k] + (b[k] - a[k]) * f;
    const cfg = { depth: rng() < f ? b.depth : a.depth, noise: Math.round(lerp('noise')), timeMs: Math.round(lerp('timeMs')) };
    const rc = lerp('randomChance');
    if (rc > 0.005) cfg.randomChance = +rc.toFixed(3);
    if (s < 20) cfg.useQ = false;
    return cfg;
  }
  /* Anyagi különbség (gyalog-egységben) a `color` fél szemszögéből: pozitív, ha ő áll jobban. */
  function materialBalance(pos, color) {
    const V = [0, 1, 3, 3, 5, 9, 0];
    let sum = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = pos.board[s];
      if (!p) continue;
      sum += (colorOf(p) === color ? 1 : -1) * V[typeOf(p)];
    }
    return sum;
  }

  Object.assign(EXP, {
    skillCfg, materialBalance, freeLosses, askCheck, ritualDue, threatMove, patientMove, SEEV, NAMES, art, Art, sqp, pieceMsg, pieceMsgKeys, see, threats, backRankMate, isBackRankMated, findMate, mateThreat, threatsAgainst, isMateMove, mateInOne, forkTargets,
    analyzeTurn, exactValue, classifyMove, explainBlunder, explainText, missedText,
    undevelopedMinors, newOpeningCtx, openingFeedback, hintFor, TIPS, pieceSafeAfter, castleOption, developmentStar,
    selfCheckDue, phaseErrors, phaseUpdate, isUnassisted, cleanGameBonus, reviewDanger, openingMistakes,
    MIXED_PUZZLES, mixedPosition, gradeMixedMove
  });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}),
  typeof module !== 'undefined' && module.exports ? require('./engine.js') : window.SE);
