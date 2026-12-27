/* Sakkedző – a mentés szerkezete és ellenőrzése (alapállapot, összefésülés, tisztítás, érvényesség).
   Külön fájl, hogy Node-ban tesztelhető legyen: hibás, sérült vagy rosszindulatú mentésfájl se tudja elrontani a programot. */
(function (EXP) {
  'use strict';
  const F = typeof module !== 'undefined' && module.exports ? require('./free.js') : window.SE;
  function makeSave(deps) {
    const { Position, START_FEN, today } = deps;

  function defaultState() {
    return {
      v: 1, created: today(), xp: 0,
      phase: 'A', phaseStats: { games: 0, good: 0, bad: 0 },
      badges: {},
      stats: { games: 0, wins: 0, draws: 0, losses: 0, puzzles: 0, puzzlesFirst: 0,
        byTheme: { ingyen: 0, mentsd: 0, villa: 0, matt1: 0, alapsor: 0, ablak: 0, mixed: 0 }, castles: 0, freeTaken: 0,
        selfSaved: 0, unassistedSaves: 0, saved: 0, patient: 0, hunted: 0, endgames: {}, pawnEnd: {}, tourney: 0 },
      history: [],
      solved: {},
      openings: {},
      daily: { date: '', puzzles: 0, games: 0, done: false },
      streak: { count: 0, last: '', jokerWeek: '' },
      training: { date: '', step: 0, puzzles: 0 },
      reviewPractice: {},
      kinder: { stars: 0, moves: {}, speakWas: false, skill: 5, free: F.freeDefault(), freeGame: null },
      free: F.freeDefault(), freeGame: null,
      lessons: [], lessonDay: { date: '', done: 0, rewarded: 0 },
      lessonScan: { version: 1, completed: [], pending: null },
      school: {},
      traps: {},
      levelWins: {},
      rec: { bot: 1, w: 0, l: 0, skill: -1 },
      settings: { sound: true, speak: false, ritual: true, autoLevel: true, tournamentDate: '', rewards: {}, clock: '15+5', pin: '', childName: '', autoPhase: true, notation: 'simple', lang: '', mode: 'school' },
      currentGame: null,
      seen: {},
      lastExport: ''
    };
  }
  /* Másolat a veszélyes kulcsok (__proto__, constructor, prototype) nélkül: a fájlból jövő JSON ne írhassa át az objektumok működését. */
  function plainCopy(o) {
    const out = {};
    for (const k of Object.keys(o)) if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') out[k] = o[k];
    return out;
  }
  function merge(def, s) {
    if (!s || typeof s !== 'object' || Array.isArray(def)) return s === undefined ? def : s;
    const out = Array.isArray(s) ? s : plainCopy(s);
    for (const k of Object.keys(def)) {
      if (!(k in s)) out[k] = def[k];
      else if (def[k] && typeof def[k] === 'object' && !Array.isArray(def[k]) && s[k] && typeof s[k] === 'object') out[k] = merge(def[k], s[k]);
    }
    return out;
  }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  /* A mentésből (fájlból) érkező értékek típusa egyezzen az alapértékekével: ahol szám, szöveg vagy
     igen/nem a helyes, ott más nem maradhat (különben hibás fájl elronthatná a megjelenítést). */
  const numOk = v => typeof v === 'number' && isFinite(v);
  function coerce(def, s) {
    for (const k of Object.keys(def)) {
      const d = def[k], v = s[k];
      if (isObj(d)) { if (!isObj(v)) s[k] = d; else coerce(d, v); }
      else if (typeof d === 'number') { if (!numOk(v)) s[k] = d; }
      else if (typeof d === 'string' || typeof d === 'boolean') { if (typeof v !== typeof d) s[k] = d; }
    }
    return s;
  }
  const numMap = o => { for (const k of Object.keys(o)) if (!numOk(o[k])) delete o[k]; };
  function tidy(st) {
    coerce(defaultState(), st);
    tidyFree(st, 'school');
    tidyFree(st.kinder, 'kinder');
    tidyLessons(st);
    numMap(st.levelWins); numMap(st.stats.endgames); numMap(st.stats.pawnEnd); numMap(st.stats.byTheme);
    for (const k of Object.keys(defaultState().stats.byTheme)) if (!numOk(st.stats.byTheme[k])) st.stats.byTheme[k] = 0;
    for (const id of Object.keys(st.openings)) {
      const o = st.openings[id];
      if (!isObj(o)) { delete st.openings[id]; continue; }
      for (const f of ['done', 'clean', 'introDone', 'introClean', 'len']) if (o[f] !== undefined && !numOk(o[f])) o[f] = 0;
      if (o.last !== undefined && typeof o.last !== 'string') delete o.last;
    }
    for (const id of Object.keys(st.badges)) if (typeof st.badges[id] !== 'string') st.badges[id] = today();
    for (const k of Object.keys(st.kinder.moves)) if (typeof st.kinder.moves[k] !== 'boolean') delete st.kinder.moves[k];
    if (st.settings.mode !== 'kinder') st.settings.mode = 'school';
    st.kinder.stars = Math.max(0, Math.floor(st.kinder.stars));
    for (const k of Object.keys(st.school)) if (!isObj(st.school[k])) delete st.school[k];
    for (const k of Object.keys(st.traps)) {
      const t = st.traps[k];
      if (!isObj(t)) { delete st.traps[k]; continue; }
      for (const f of ['practice', 'hits', 'defs']) if (t[f] !== undefined && !numOk(t[f])) t[f] = 0;
      if (t.last !== undefined && typeof t.last !== 'string') delete t.last;
    }
    if (!['A', 'B', 'C', 'D'].includes(st.phase)) st.phase = 'A';
    st.rec.bot = Number.isInteger(st.rec.bot) ? Math.min(5, Math.max(1, st.rec.bot)) : 1;
    if (st.rec.skill < 0) st.rec.skill = 10 + (st.rec.bot - 1) * 20;   // régi mentés: az ajánlott szintből indulunk
    st.rec.skill = Math.min(100, Math.max(0, st.rec.skill));
    st.kinder.skill = Math.min(45, Math.max(0, st.kinder.skill));
    if (!/^(0|\d{1,3}\+\d{1,3})$/.test(st.settings.clock)) st.settings.clock = '15+5';
    for (const r of Object.keys(st.settings.rewards)) if (typeof st.settings.rewards[r] !== 'string') delete st.settings.rewards[r];
    return st;
  }
  /* Mentésből érkező játszmák ellenőrzése: hibás kezdőállással vagy ismeretlen ellenféllel ne akadjon el a program. */
  const fenOk = f => { try { return typeof f === 'string' && !!new Position(f); } catch (e) { return false; } };
  const recsOk = rs => Array.isArray(rs) && rs.every(r => isObj(r) && Number.isInteger(r.ply) && r.ply >= 0);
  const movesOk = ms => Array.isArray(ms) && ms.every(x => typeof x === 'string');
  const histOk = h => isObj(h) && movesOk(h.moves) && recsOk(h.records) &&
    numOk(h.id) && numOk(h.blunders) && (h.missed === undefined || numOk(h.missed)) && fenOk(h.startFen);
  const gameOk = g => isObj(g) && movesOk(g.moves) && ['train', 'tournament', 'endgame', 'pawn', 'develop'].includes(g.mode) &&
    ['warnedPlies', 'undonePlies'].every(k => g[k] === undefined || (Array.isArray(g[k]) && g[k].every(p => Number.isInteger(p) && p >= 0))) &&
    (g.phase === undefined || ['A', 'B', 'C', 'D'].includes(g.phase)) && (g.records === undefined || recsOk(g.records)) &&
    (g.bagShown === undefined || numOk(g.bagShown)) && (g.autoKind === undefined || g.autoKind === null || g.autoKind === 'kinder' || g.autoKind === 'rec') && ['clockMs', 'botClockMs', 'clockInc', 'moveXp', 'savedXp', 'patient', 'warned', 'undone', 'hintsUsed', 'takebacks'].every(k => g[k] === undefined || g[k] === null || numOk(g[k])) && fenOk(g.startFen === undefined ? START_FEN : g.startFen) && (g.kid === 'w' || g.kid === 'b') &&
    (g.trap === undefined || g.trap === null || (isObj(g.trap) && typeof g.trap.id === 'string')) &&
    Number.isInteger(g.bot) && g.bot >= 1 && g.bot <= 6;
  /* A szabad parti mindig alapállásból indul. A pontos UCI-visszaellenőrzés
     az előléptetés hiányzó vagy fölösleges betűjét is kiszűri. */
  const countOk = (v, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  const dateOk = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
  const sideOk = c => c === 'w' || c === 'b';
  const topicOk = t => ['mate1', 'preventMate', 'save', 'capture'].includes(t);
  const resultOk = r => ['win', 'draw', 'loss'].includes(r);
  const unique = a => new Set(a).size === a.length;
  const levelMax = profile => profile === 'kinder' ? F.FREE_KINDER_MAX : 100;
  function lineOk(fen, moves, max) {
    if (!Array.isArray(moves) || moves.length > max) return false;
    const pos = new Position(fen), reps = new Map();
    for (const u of moves) {
      if (typeof u !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) return false;
      const key = pos.key(), n = (reps.get(key) || 0) + 1;
      if (n >= 3 || pos.halfmove >= 100 || pos.insufficientMaterial()) return false;
      reps.set(key, n);
      const m = pos.moveFromUci(u);
      if (!m || pos.uci(m) !== u) return false;
      pos.make(m);
    }
    return true;
  }
  function freeBaseOk(g, profile) {
    return isObj(g) && countOk(g.id) && g.mode === 'free' && g.profile === profile && sideOk(g.kid) &&
      (profile !== 'kinder' || g.kid === 'w') && numOk(g.level) && g.level >= 0 && g.level <= levelMax(profile) &&
      g.startFen === START_FEN && lineOk(g.startFen, g.moves, 18000);
  }
  function freeGameOk(g, profile = 'school') {
    return freeBaseOk(g, profile) && dateOk(g.created);
  }
  function freeHistOk(g, profile) {
    return freeBaseOk(g, profile) && dateOk(g.date) && resultOk(g.result) &&
      ['mate', 'stalemate', 'material', 'fifty', 'repetition', 'resign'].includes(g.reason) &&
      g.kidMoves === Math.floor((g.moves.length + (g.kid === 'w' ? 1 : 0)) / 2) &&
      Array.isArray(g.topics) && g.topics.length <= 2 && g.topics.every(topicOk);
  }
  const dayOk = d => isObj(d) && (d.date === '' || dateOk(d.date)) && countOk(d.rewarded, 3);
  const ratingOk = (r, profile) => r === null || (numOk(r) && r >= F.FREE_ADVANTAGE &&
    r <= F.FREE_ADVANTAGE + levelMax(profile) * F.FREE_ELO_PER_POINT);
  function profileOk(p, profile) {
    if (p.freeGame != null && !freeGameOk(p.freeGame, profile)) return false;
    const f = p.free;
    if (f === undefined) return true;
    return isObj(f) && f.ladderVersion === 1 && ratingOk(f.rating, profile) && countOk(f.games) &&
      countOk(f.lossRun, f.games) && sideOk(f.nextColor) && (profile !== 'kinder' || f.nextColor === 'w') &&
      dayOk(f.day) && Array.isArray(f.history) && f.history.length <= F.FREE_HISTORY_MAX &&
      f.history.every(h => freeHistOk(h, profile)) && unique(f.history.map(h => h.id)) &&
      (!p.freeGame || !f.history.some(h => h.id === p.freeGame.id));
  }
  function tidyFree(p, profile) {
    const f = isObj(p.free) ? p.free : {}, clean = F.freeDefault();
    if (f.ladderVersion === 1 && ratingOk(f.rating, profile)) clean.rating = f.rating;
    if (countOk(f.games)) clean.games = f.games;
    if (countOk(f.lossRun, clean.games)) clean.lossRun = f.lossRun;
    if (profile !== 'kinder' && sideOk(f.nextColor)) clean.nextColor = f.nextColor;
    if (dayOk(f.day)) clean.day = { date: f.day.date, rewarded: f.day.rewarded };
    if (Array.isArray(f.history)) {
      const seen = new Set();
      for (const h of f.history.slice(-F.FREE_HISTORY_MAX)) {
        if (!freeHistOk(h, profile) || seen.has(h.id)) continue;
        clean.history.push(h);
        seen.add(h.id);
      }
    }
    p.free = clean;
    if (!freeGameOk(p.freeGame, profile) || clean.history.some(h => h.id === p.freeGame.id)) p.freeGame = null;
  }

  /* A mentés a lecke szerkezetét és a lépések szabályosságát ellenőrzi.
     Az állítás sakkbeli helyességét a leckemodul vizsgálja. */
  function lessonOk(l) {
    if (!isObj(l) || l.version !== 1 || !(countOk(l.id) || (typeof l.id === 'string' && l.id.length > 0 && l.id.length <= 100)) ||
        !countOk(l.gameId) || !dateOk(l.date) || !countOk(l.ply) || !sideOk(l.kid) || !topicOk(l.type) ||
        !resultOk(l.sourceResult) || !fenOk(l.fen) || !countOk(l.attempts, 2) || !(l.shownAt === null || dateOk(l.shownAt)) ||
        !numOk(l.priority) || (l.type === 'save' && l.targetSq === null) || !(l.targetSq === null || (countOk(l.targetSq, 119) && !(l.targetSq & 0x88))) ||
        !['backRank', 'hypothetical', 'done', 'rewarded'].every(k => typeof l[k] === 'boolean')) return false;
    const pos = new Position(l.fen);
    if (pos.fen() !== l.fen || pos.turn !== (l.kid === 'w' ? 0 : 1) || pos.inCheck(pos.turn ^ 1)) return false;
    if (![l.actual, l.better].every(ms => lineOk(l.fen, ms, 2) && ms.length) ||
        ![l.accepted, l.rejected].every(ms => Array.isArray(ms) && ms.length <= 218)) return false;
    const legal = new Set(pos.legalMoves().map(m => pos.uci(m)));
    const all = l.accepted.concat(l.rejected);
    return unique(all) && all.every(u => legal.has(u)) && l.accepted.includes(l.better[0]) && !l.accepted.includes(l.actual[0]);
  }
  const lessonDayOk = d => dayOk(d) && countOk(d.done, 3) && d.rewarded <= d.done;
  const pendingOk = p => isObj(p) && countOk(p.gameId) && countOk(p.candidateIndex, 6);
  function lessonsOk(s) {
    if (s.lessons !== undefined && (!Array.isArray(s.lessons) || s.lessons.length > 12 ||
        !s.lessons.every(lessonOk) || !unique(s.lessons.map(l => l.id)))) return false;
    if (s.lessonDay !== undefined && !lessonDayOk(s.lessonDay)) return false;
    const scan = s.lessonScan;
    return scan === undefined || (isObj(scan) && scan.version === 1 && Array.isArray(scan.completed) &&
      scan.completed.length <= 60 && scan.completed.every(id => countOk(id)) && unique(scan.completed) &&
      (scan.pending === null || (pendingOk(scan.pending) && !scan.completed.includes(scan.pending.gameId))));
  }
  function tidyLessons(s) {
    const ls = Array.isArray(s.lessons) ? s.lessons.slice(-12).filter(lessonOk) : [];
    s.lessons = ls.filter((l, i) => ls.findIndex(o => o.id === l.id) === i);
    if (!lessonDayOk(s.lessonDay)) s.lessonDay = { date: '', done: 0, rewarded: 0 };
    const scan = s.lessonScan, valid = isObj(scan) && scan.version === 1;
    const ids = new Set((s.history || []).concat(s.free.history).map(h => h.id));
    const completed = valid && Array.isArray(scan.completed) ?
      Array.from(new Set(scan.completed.filter(id => countOk(id) && ids.has(id)))).slice(-60) : [];
    const p = valid && scan.pending;
    s.lessonScan = { version: 1, completed,
      pending: pendingOk(p) && ids.has(p.gameId) && !completed.includes(p.gameId) ? p : null };
  }
  function validSave(o) {
    if (!isObj(o) || o.v !== 1 || typeof o.xp !== 'number' || !isFinite(o.xp)) return false;
    if (o.history !== undefined && !Array.isArray(o.history)) return false;
    for (const k of ['stats', 'settings', 'badges', 'solved', 'openings', 'daily', 'streak', 'levelWins', 'rec', 'phaseStats', 'training', 'reviewPractice', 'school', 'traps', 'kinder']) {
      if (o[k] !== undefined && !isObj(o[k])) return false;
    }
    if (o.phase !== undefined && !['A', 'B', 'C', 'D'].includes(o.phase)) return false;
    if (o.currentGame !== null && o.currentGame !== undefined && !gameOk(o.currentGame)) return false;
    if (!profileOk(o, 'school') || (o.kinder && !profileOk(o.kinder, 'kinder')) || !lessonsOk(o)) return false;
    return (o.history || []).every(histOk);
  }
  /* Sérült mentés esetén a hibás részeket eldobjuk, a jókat megtartjuk (ne vesszen el minden). */
  function sanitize(o) {
    const out = plainCopy(o);
    if (typeof out.xp !== 'number' || !isFinite(out.xp)) out.xp = 0;
    for (const k of ['stats', 'settings', 'badges', 'solved', 'openings', 'daily', 'streak', 'levelWins', 'rec', 'phaseStats', 'training', 'reviewPractice', 'school', 'traps', 'kinder']) {
      if (out[k] !== undefined && !isObj(out[k])) delete out[k];
    }
    if (!['A', 'B', 'C', 'D'].includes(out.phase)) delete out.phase;
    out.history = Array.isArray(out.history) ? out.history.filter(histOk) : [];
    if (out.currentGame !== null && out.currentGame !== undefined && !gameOk(out.currentGame)) out.currentGame = null;
    if (out.kinder) out.kinder = plainCopy(out.kinder);
    tidyFree(out, 'school');
    if (out.kinder) tidyFree(out.kinder, 'kinder');
    tidyLessons(out);
    return out;
  }

    return { defaultState, merge, isObj, numOk, coerce, tidy, fenOk, histOk, gameOk, freeGameOk, lessonOk, validSave, sanitize };
  }
  EXP.makeSave = makeSave;
})(typeof module !== 'undefined' && module.exports ? module.exports : window.SE);
