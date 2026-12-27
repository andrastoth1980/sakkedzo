/* Sakkedző – önálló játék a Játszótárssal. A szintek és a pontok belső értékek. */
(function (EXP, E) {
  'use strict';
  const FREE_ELO_PER_POINT = 21, FREE_ADVANTAGE = 50, FREE_MAX_CHANGE = 80, FREE_HISTORY_MAX = 20;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  /* Szint, mélység, ütéskeresés esélye, zaj, figyelmetlenség esélye, ms, csomópont.
     A változó szélességű szakaszok a színcserés mérést követik. A két végpont
     között minden lépéshez egy teljes beállítást választunk, egy kereséssel. */
  const ANCHORS = [
    [0,   1, 0,   2800, 0.03,  80,   2048],
    [7,   1, 0,    900, 0.10,  80,   2048],
    [17,  1, 0,    240, 0.20, 100,   3072],
    [23,  1, 0.20,  90, 0.14, 120,   4096],
    [33,  1, 0.48,  75, 0.12, 150,   6144],
    [39,  1, 0.75,  60, 0.10, 180,   8192],
    [48,  1, 0.93,  50, 0.08, 220,  10240],
    [56,  1, 1,     45, 0.04, 300,  16384],
    [69,  2, 1,     35, 0.03, 450,  32768],
    [85,  3, 1,     15, 0.01, 650,  65536],
    [100, 4, 1,      0, 0,    900, 131072]
  ];
  /* A vezérvédelem csak a sekély keresést egészíti ki: 3 féllépéstől a gép maga látja a visszaütést, és a jó áldozatot ne írja felül. */
  function freeCfg(level, rng = Math.random) {
    const s = clamp(Number(level) || 0, 0, 100);
    const i = ANCHORS.findIndex(a => a[0] >= s);
    const hi = ANCHORS[i], lo = ANCHORS[Math.max(0, i - 1)];
    const row = s === hi[0] || rng() < (s - lo[0]) / (hi[0] - lo[0]) ? hi : lo;
    const [, depth, q, noise, slip, timeMs, maxNodes] = row;
    return { depth, useQ: rng() < q, noise, slip, queenGuard: depth < 3, timeMs, maxNodes };
  }

  const FREE_KINDER_MAX = 35;
  const maxLevel = kinder => kinder ? FREE_KINDER_MAX : 100;
  const ratingFor = level => FREE_ADVANTAGE + FREE_ELO_PER_POINT * level;

  function freeDefault() {
    return { ladderVersion: 1, rating: null, games: 0, lossRun: 0, nextColor: 'w',
      history: [], day: { date: '', rewarded: 0 } };
  }

  /* A színcserés régi–új párokból becsült egyenértékű szintek (tools/calibrate-free.js).
     A 19 és 20 közti ugrást a régi motor ütéskeresése okozza. Az átszámítás
     csak egyszer történik, majd négy ponttal könnyebb ellenféllel kezdünk. */
  const LEGACY = [
    [0, 0], [5, 1], [10, 3], [15, 7], [19, 10], [20, 46], [25, 57],
    [30, 68], [40, 77], [50, 86], [60, 98], [65, 100]
  ];
  function freeStart(recSkill, kinder = false) {
    const s = clamp(Number.isFinite(recSkill) && recSkill >= 0 ? recSkill : (kinder ? 5 : 10), 0, LEGACY[LEGACY.length - 1][0]);
    const i = LEGACY.findIndex(([v]) => v >= s);
    const [a, lo] = LEGACY[Math.max(0, i - 1)], [b, hi] = LEGACY[i];
    const equivalent = i ? lo + (hi - lo) * (s - a) / (b - a) : lo;
    return ratingFor(clamp(equivalent - 4, 0, maxLevel(kinder)));
  }
  function freeOpponent(state, kinder = false) {
    return clamp(((state.rating ?? FREE_ADVANTAGE) - FREE_ADVANTAGE) / FREE_ELO_PER_POINT, 0, maxLevel(kinder));
  }

  /* A gyerek körének elején mérünk: a gépnek már volt alkalma visszaütni.
     Csak a játszma végén járjuk végig a lépéseket, keresés nélkül. */
  function materialTrend(g) {
    const pos = new E.Position(g.startFen), kid = g.kid === 'w' ? E.WHITE : E.BLACK;
    const samples = [];
    for (const u of g.moves) {
      const m = pos.moveFromUci(u);
      if (!m) return [];
      pos.make(m);
      if (pos.turn === kid) samples.push(E.evalMaterial(pos) / 100);
    }
    return samples.slice(-3);
  }
  function resultWeight(state, g) {
    if (g.reason === 'resign') {
      if (g.kidMoves < 6) return 0;
      const trend = materialTrend(g);
      return trend.length === 3 && trend.every(v => v <= -5) ? 0.75 : 0.4;
    }
    if (g.reason === 'mate' && g.kidMoves < 6) {
      const repeated = g.result === 'loss' && state.history.some(h => h.date === g.date &&
        h.kid === g.kid && h.result === 'loss' && h.reason === 'mate' && h.moves.join(' ') === g.moves.join(' '));
      return repeated ? 0.25 : 1;
    }
    if (Number.isFinite(g.weight)) return clamp(g.weight, 0.85, 1.15);
    if (g.result === 'draw') return 1;
    const trend = materialTrend(g), sign = g.result === 'win' ? 1 : -1;
    if (trend.length === 3 && trend.every(v => v * sign >= 5)) return 1.15;
    if (g.kidMoves >= 20 && trend.length === 3 && trend.every(v => Math.abs(v) <= 1)) return 0.85;
    return 1;
  }

  function freeUpdate(state, result) {
    const { id, date, profile, kid, level, startFen, moves, reason, kidMoves } = result;
    const resign = reason === 'resign', kinder = profile === 'kinder';
    const score = { win: 1, draw: 0.5, loss: 0 }[result.result];
    if ((!result.finished && !resign) || !Number.isFinite(score) || state.history.some(h => h.id === id)) return { ...state };
    const rating = state.rating ?? ratingFor(level);
    const expected = 1 / (1 + 10 ** ((level * FREE_ELO_PER_POINT - rating) / 400));
    const k = state.games < 5 || state.lossRun === 1 ? 130 : 90;
    const weight = resultWeight(state, result);
    const delta = clamp(k * weight * (score - expected), -FREE_MAX_CHANGE, FREE_MAX_CHANGE);
    const entry = { id, date, mode: 'free', profile, kid, level, startFen, moves: moves.slice(),
      result: result.result, reason, kidMoves, topics: [] };
    const day = state.day.date === date ? { ...state.day } : { date, rewarded: 0 };
    // Az alkalmazás az aznapi jutalmak számának növekedésekor ad XP-t
    // (a korábbi naphoz tartozó számláló összehasonlításkor nullának számít).
    if (!resign && day.rewarded < 3) day.rewarded++;
    return {
      ...state, rating: clamp(rating + delta, FREE_ADVANTAGE, ratingFor(maxLevel(kinder))),
      games: state.games + (resign ? 0 : 1),
      lossRun: resign || weight < 0.85 ? state.lossRun : score === 0 ? state.lossRun + 1 : 0,
      nextColor: kinder || kid === 'b' ? 'w' : 'b', day,
      history: resign && kidMoves < 6 ? state.history : state.history.concat(entry).slice(-FREE_HISTORY_MAX)   // a rögtön abbahagyott játszma ne szorítsa ki a valódiakat
    };
  }

  function freeSummary(state) {
    const history = state.history.filter(h => h.reason !== 'resign');
    const counts = new Map();
    for (const h of history) for (const t of new Set(h.topics)) counts.set(t, (counts.get(t) || 0) + 1);
    const top = Array.from(counts).sort((a, b) => b[1] - a[1])[0];
    return { games: state.games, rating: state.rating, level: state.rating == null ? null : freeOpponent(state),
      recent: history.slice(-10).map(h => h.result), levels: history.map(h => h.level),
      frequentTopic: history.length >= 5 && top && top[1] >= 3 ? top[0] : null };
  }
  Object.assign(EXP, { FREE_ELO_PER_POINT, FREE_ADVANTAGE, FREE_MAX_CHANGE, FREE_HISTORY_MAX, FREE_KINDER_MAX,
    freeDefault, freeStart, freeOpponent, freeCfg, freeUpdate, freeSummary });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}),
  typeof module !== 'undefined' && module.exports ? require('./engine.js') : window.SE);
