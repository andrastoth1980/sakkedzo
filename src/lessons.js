/* Sakkedző – rövid leckék saját játszmákból. Sem felületet, sem mentést nem módosít. */
(function (EXP, E, C, T) {
  'use strict';
  const LESSON_VERSION = 1, LESSON_MAX = 12, LESSON_DAILY_MAX = 3;
  const { Position, Search, MATE, INF, MV, typeOf, F_CASTLE } = E;
  const win = m => MV[typeOf(m.captured)] + (m.promo ? MV[typeOf(m.promo)] - 100 : 0);
  const side = c => c === 'w' ? E.WHITE : E.BLACK;
  const lessonKey = fen => new Position(fen).key();
  const validSide = c => c === 'w' || c === 'b';
  const validResult = r => r === 'win' || r === 'draw' || r === 'loss';
  const validDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
  const hasMove = (p, ms, u) => ms.find(m => p.uci(m) === u);
  const reachedDraw = (p, twice) => p.halfmove >= 100 || p.insufficientMaterial() || (twice.size && twice.has(p.key()));
  const timeout = {};
  let trapKeys;
  function taught(key) {
    if (!trapKeys) {
      trapKeys = new Set();
      for (const t of T.TRAPS) for (const defend of [false, true]) {
        const map = T.buildTrap(E, t, defend);
        for (const k of map.kid.keys()) trapKeys.add(k);
        for (const k of map.bot.keys()) trapKeys.add(k);
      }
    }
    return trapKeys.has(key);
  }

  /* Az eredeti mezőt jelöljük meg, akkor is, ha a bábu a hibás lépésben
     mozdult el. Sáncoláskor a bástya külön mozog. */
  function beforeSquare(m, sq) {
    if (sq === m.to) return m.from;
    if ((m.flags & F_CASTLE) && sq === (m.from + m.to) / 2) return m.from + (m.to > m.from ? 3 : -4);
    return sq;
  }
  function afterSquare(m, sq) {
    if (m.from === sq) return m.to;
    if ((m.flags & F_CASTLE) && sq === m.from + (m.to > m.from ? 3 : -4)) return (m.from + m.to) / 2;
    return sq;
  }

  /* Csak világos, azonnali veszteség: a legerősebb közvetlen visszaütést is
     levonjuk. A távolabbi következményeket külön keresés vizsgálja. */
  function netCapture(p, m) {
    p.make(m);
    let repay = 0;
    for (const r of p.legalMoves()) if (r.to === m.to && r.captured) repay = Math.max(repay, win(r));
    p.undo();
    return win(m) - repay;
  }
  function freeCapture(p, m) {
    if (!m.captured || MV[typeOf(m.captured)] < 300 || m.promo) return false;
    p.make(m);
    const safe = !p.legalMoves().some(r => r.to === m.to && r.captured);
    p.undo();
    return safe;
  }
  function mateMoves(p, ms) {
    return ms.filter(m => C.isMateMove(p, m));
  }
  function danger(p, replies, played) {
    return replies.filter(r => r.captured && !r.promo && win(r) - win(played) >= 300 &&
      netCapture(p, r) - win(played) >= 300);
  }

  /* Egy döntésből legfeljebb egy témát emelünk ki. Ha a gép tényleg
     kihasználta a hibát, mindig az ő válaszát részesítjük előnyben. */
  function inspect(p, legal, m, reply, twice) {
    if (legal.length < 2 || p.inCheck() || E.evalMaterial(p) <= -500 || C.isMateMove(p, m)) return null;
    const king = p.kings[p.turn], other = p.kings[p.turn ^ 1];
    if (C.mateInOne(p)) return { type: 'mate1', targetSq: other, priority: 100 };
    p.make(m);
    const replies = p.legalMoves();
    if (!replies.length || reachedDraw(p, twice)) { p.undo(); return null; }
    const mates = mateMoves(p, replies);
    const threats = mates.length ? mates : danger(p, replies, m);
    const actual = hasMove(p, threats, reply);
    const r = actual || threats.sort((a, b) => win(b) - win(a))[0];
    p.undo();
    if (r) return { type: mates.length ? 'preventMate' : 'save',
      targetSq: mates.length ? king : beforeSquare(m, r.to),
      priority: (mates.length ? 95 : win(r) >= 500 ? 85 : 75) + (actual ? 15 : 0) };
    if (win(m) >= 300) return null;
    const cap = legal.filter(x => x !== m && freeCapture(p, x)).sort((a, b) => win(b) - win(a))[0];
    return cap ? { type: 'capture', targetSq: cap.to, priority: 70 } : null;
  }

  function lessonCandidates(game, opts = {}) {
    if (!game || !['free', 'train', 'tournament'].includes(game.mode) || game.profile === 'kinder' ||
        game.autoKind === 'kinder' || game.kinder || game.trap || !validSide(game.kid) || !validResult(game.result) ||
        !Array.isArray(game.moves) || !Number.isSafeInteger(game.id) || game.id < 0 ||
        !validDate(game.date)) return [];
    let p;
    try { p = new Position(game.startFen || E.START_FEN); } catch (e) { return []; }
    const until = Date.now() + (opts.timeMs ?? 500);
    const exclude = new Set(opts.excludeKeys || []), counts = new Map(), twice = new Set(), out = [];
    for (let ply = 0; ply < game.moves.length; ply++) {
      if (Date.now() >= until) return [];
      const key = p.key();
      if (reachedDraw(p, twice)) return [];
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      if (n === 2) twice.add(key);
      const legal = p.legalMoves(), played = game.moves[ply], m = hasMove(p, legal, played);
      if (!m) return [];
      if (p.turn === side(game.kid) && n === 1 && !exclude.has(key) && !taught(key)) {
        const actualReply = game.moves[ply + 1] || null;
        const info = inspect(p, legal, m, actualReply, twice);
        if (info) {
          out.push({ gameId: game.id, date: game.date, ply, fen: p.fen(), kid: game.kid,
            played, actualReply, result: game.result, ...info, twice: Array.from(twice) });
        }
      }
      p.make(m);
    }
    return out.sort((a, b) => b.priority - a.priority || a.ply - b.ply).slice(0, 6);
  }

  /* A keresésnek és az összes alternatívának közös a kerete. Időtúllépésnél
     a már vizsgált lépésekből sem adunk félkész leckét. */
  function budget(opts) {
    const until = Date.now() + (opts.timeMs ?? 1200);
    const s = { nodes: opts.maxNodes ?? Infinity };
    s.check = () => {
      if (!(s.nodes > 0) || !(Date.now() < until)) throw timeout;
    };
    s.search = p => {
      s.check();
      return new Search(p, { material: true, useQ: true, maxNodes: s.nodes, timeMs: Math.max(1, until - Date.now()) });
    };
    s.value = (search, m, depth, a, b) => {
      s.check();
      const before = search.nodes;
      const v = search.moveValue(m, depth, a, b);
      s.nodes -= search.nodes - before;
      if (search.stop) throw timeout;
      s.check();
      return v;
    };
    return s;
  }

  /* A küszöb alatti lépésekhez elegendő egy bizonyított felső korlát.
     A lejátszott és az elfogadott lépések értéke pontos. */
  function values(p, legal, played, depth, tolerance, time) {
    const search = time.search(p);
    const scores = new Map(), actual = time.value(search, played, depth, -INF, INF);
    let best = actual;
    scores.set(played, actual);
    for (const m of search.order(legal.slice(), 0)) {
      if (m === played) continue;
      const v = time.value(search, m, depth, best - tolerance - 1, INF);
      scores.set(m, v);
      best = Math.max(best, v);
    }
    return { best, actual, scores };
  }

  /* A mélyebb keresésben csak a döntéshez szükséges határok számítanak.
     Az ígéretes lépés alsó és felső korlátját egyszerre ellenőrizzük. */
  function verifyBounds(p, legal, played, good, bad, floor, gain, tolerance, time) {
    const search = time.search(p);
    if (time.value(search, played, 6, floor - gain, floor - gain + 1) > floor - gain) return [];
    const ceiling = floor + tolerance, proved = new Set(), refuted = new Set([played]);
    for (const m of search.order(legal.slice(), 0)) {
      if (m === played) continue;
      // Egy másik taktikai ötlet is lehet jó: a mélyebb keresésben közel
      // azonos értékű lépésre nem mondjuk, hogy hibás.
      const candidate = good.includes(m), limit = floor - tolerance;
      const alpha = candidate ? floor - 1 : bad.includes(m) ? limit - 1 : ceiling;
      const value = time.value(search, m, 6, alpha, ceiling + 1);
      if (value > ceiling) return [];
      if (candidate && value >= floor) proved.add(m);
      if (value < limit) refuted.add(m);
    }
    return [good.filter(m => proved.has(m)), bad.filter(m => refuted.has(m))];
  }

  /* Ha a válaszok több mint fele bizonytalan, keressünk érthetőbb állást.
     Ezt külön nézzük a kézenfekvő próbákra is. */
  function clearEnough(p, legal, type, target, good, bad) {
    const known = new Set(good.concat(bad));
    if (known.size * 2 < legal.length) return false;
    const likely = legal.filter(m => {
      if (type === 'save') return m.from === target || (m.captured && p.attacksFrom(m.to).includes(target));
      if (type === 'capture') return !!m.captured;
      return m.from === target || typeOf(m.piece) === E.PAWN && Math.abs((m.from & 7) - (target & 7)) <= 1;
    });
    return likely.filter(m => known.has(m)).length * 2 >= likely.length;
  }

  /* Közvetlenül ellenőrizhető célok. A kérdésre adott válasz és a lépés
     sakkértéke két külön vizsgálat. */
  function examine(p, m, cand, twice) {
    const { type, targetSq } = cand;
    const takes = type === 'capture' && freeCapture(p, m);
    p.make(m);
    const replies = p.legalMoves(), check = p.inCheck(), draw = reachedDraw(p, twice);
    let ok = false, wrong = false;
    if (replies.length && !draw) {
      const mate = replies.some(r => C.isMateMove(p, r));
      const lost = r => r.captured && netCapture(p, r) > 0;
      const exposed = type === 'save' && replies.some(r => r.to === afterSquare(m, targetSq) && lost(r));
      const other = replies.some(r => r.captured && win(r) - win(m) >= 300 && netCapture(p, r) - win(m) >= 300);
      // Egy másik jó ütést nem minősítünk rossznak csak azért, mert
      // az egyszerű „ingyen tiszt” feltételbe nem illik bele.
      wrong = mate || exposed || (type === 'capture' && (!m.captured || other));
      ok = !wrong && !other && (type !== 'capture' || takes);
    }
    p.undo();
    // Az egyszerű ütés, ellépés vagy védés előzze meg a közbeiktatott sakkot.
    const direct = type === 'capture' || (m.captured && p.attacksFrom(m.to).includes(targetSq));
    const rank = (check && !direct ? 20 : 0) + (direct ? 0 : m.from === targetSq ? 1 : 2);
    return { ok, wrong, rank };
  }

  function prove(cand, opts, time) {
    time.check();
    if (!cand || typeof cand.fen !== 'string' || !validSide(cand.kid) || !validResult(cand.result) ||
        !Number.isSafeInteger(cand.gameId) || cand.gameId < 0 || !Number.isSafeInteger(cand.ply) || cand.ply < 0 ||
        !validDate(cand.date) || (cand.twice != null && !Array.isArray(cand.twice))) return null;
    let p;
    try { p = new Position(cand.fen); } catch (e) { return null; }
    const twice = new Set(cand.twice || []);
    if (p.fen() !== cand.fen || p.turn !== side(cand.kid) || p.inCheck(p.turn ^ 1) || reachedDraw(p, twice) || taught(p.key())) return null;
    const legal = p.legalMoves(), played = hasMove(p, legal, cand.played);
    if (!played) return null;
    const info = inspect(p, legal, played, cand.actualReply, twice);
    if (!info || info.type !== cand.type || info.targetSq !== cand.targetSq) return null;
    const { type, targetSq, priority } = info;
    const actual = [cand.played];
    let hypothetical = false, backRank = false, good = [], bad = [];
    p.make(played);
    const replies = p.legalMoves();
    const actualMove = hasMove(p, replies, cand.actualReply);
    if (cand.actualReply != null && !actualMove) return null;
    if (reachedDraw(p, twice) || !replies.length) return null;
    if (type === 'save' || type === 'preventMate') {
      const threats = type === 'save' ? danger(p, replies, played).filter(r => beforeSquare(played, r.to) === targetSq) :
        mateMoves(p, replies);
      const response = threats.includes(actualMove) ? actualMove : threats[0];
      if (!response) return null;
      hypothetical = response !== actualMove;
      if (type === 'preventMate') backRank = C.backRankMate(p, response);
      actual.push(p.uci(response));
    } else if (actualMove) actual.push(cand.actualReply);
    p.undo();

    if (type === 'mate1') {
      for (const m of legal) (C.isMateMove(p, m) ? good : bad).push(m);
      good.sort((a, b) => +!!b.captured - +!!a.captured);
      backRank = C.backRankMate(p, good[0]);
    } else {
      const tolerance = Math.min(50, Math.max(0, opts.bestTolerance ?? 50));
      const gain = Math.max(200, opts.minGain ?? 200);
      const base = E.evalMaterial(p);
      const need = type === 'capture' ? base + 200 : type === 'save' ? base : base - 100;
      const d1 = Math.max(3, opts.depth1 || 3), d2 = Math.max(d1 + 1, opts.depth2 || 4);
      const tests = [];
      for (const d of [d1, d2]) {
        const v = values(p, legal, played, d, tolerance, time);
        if (v.best < need || v.best - v.actual < gain || v.best > MATE / 2) return null;
        tests.push(v);
      }
      const ranks = new Map();
      for (const m of legal) {
        time.check();
        const test = examine(p, m, cand, twice);
        if (test.ok && tests.every(v => v.scores.get(m) >= Math.max(need, v.best - tolerance, v.actual + gain))) {
          good.push(m);
          const luft = backRank && type === 'preventMate' && typeOf(m.piece) === E.PAWN &&
            Math.abs((m.from & 7) - (targetSq & 7)) <= 1;
          ranks.set(m, luft ? -1 : test.rank);
        } else if (test.wrong && (type === 'preventMate' || tests.every(v => v.scores.get(m) < v.best - tolerance))) bad.push(m);
      }
      if (!good.length || !clearEnough(p, legal, type, targetSq, good, bad)) return null;
      const floor = Math.max(need, Math.min(...tests.map(v => v.best)));
      const checked = verifyBounds(p, legal, played, good, bad, floor, gain, tolerance, time);
      if (!checked.length) return null;
      [good, bad] = checked;
      if (!clearEnough(p, legal, type, targetSq, good, bad)) return null;
      good.sort((a, b) => ranks.get(a) - ranks.get(b));
    }
    time.check();
    if (!good.length || good.includes(played)) return null;
    const accepted = good.map(m => p.uci(m));
    return {
      id: cand.gameId + '-' + cand.ply, version: LESSON_VERSION, gameId: cand.gameId, date: cand.date,
      ply: cand.ply, fen: p.fen(), kid: cand.kid, type, backRank, sourceResult: cand.result,
      targetSq: type === 'capture' ? good[0].to : targetSq, actual, better: [accepted[0]], hypothetical,
      accepted, rejected: bad.map(m => p.uci(m)), priority, attempts: 0, done: false, rewarded: false, shownAt: null
    };
  }
  function proveLesson(candidate, opts = {}) {
    try {
      const lesson = prove(candidate, opts, budget(opts));
      return { status: lesson ? 'proved' : 'rejected', lesson };
    } catch (e) {
      if (e !== timeout) throw e;
      return { status: 'timeout', lesson: null };
    }
  }

  function checkTry(lesson, uci) {
    if (lesson.version !== LESSON_VERSION) return 'unknown';
    if (lesson.accepted.includes(uci)) return 'correct';
    if (lesson.rejected.includes(uci)) return 'incorrect';
    return 'unknown';
  }
  function pickLesson(lessons, today) {
    const freshLoss = l => +(l.date === today && l.sourceResult === 'loss');
    return lessons.filter(l => l.version === LESSON_VERSION && !l.done).sort((a, b) =>
      freshLoss(a) - freshLoss(b) || b.priority - a.priority || b.gameId - a.gameId || a.ply - b.ply)[0] || null;
  }
  /* Már a hibás lépés ELŐTT is fennállt a veszély? Csak ekkor igaz, hogy a gyerek „megmentette” a bábuját vagy
     „kivédte” a mattot; különben a hiba maga a belelépés volt, és a szövegnek ezt kell mondania. */
  function lessonThreatened(l) {
    const p = new Position(l.fen);
    if (l.type === 'preventMate') return !!C.mateThreat(p);
    return l.type !== 'save' || C.threatsAgainst(p, p.turn).some(d => d.sq === l.targetSq);
  }
  function lessonPracticeTheme(l) {
    if (!lessonThreatened(l)) return null;   // a feladványok már fennálló veszélyről szólnak
    return { save: 'mentsd', capture: 'ingyen', mate1: l.backRank ? 'alapsor' : 'matt1',
      preventMate: l.backRank ? 'ablak' : null }[l.type] || null;
  }
  Object.assign(EXP, { LESSON_VERSION, LESSON_MAX, LESSON_DAILY_MAX,
    lessonCandidates, proveLesson, checkTry, pickLesson, lessonThreatened, lessonPracticeTheme, lessonKey });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}),
  typeof module !== 'undefined' && module.exports ? require('./engine.js') : window.SE,
  typeof module !== 'undefined' && module.exports ? require('./coach.js') : window.SE,
  typeof module !== 'undefined' && module.exports ? require('./traps.js') : window.SE);
