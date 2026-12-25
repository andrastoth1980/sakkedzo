/* Sakkedző – a mentés szerkezete és ellenőrzése (alapállapot, összefésülés, tisztítás, érvényesség).
   Külön fájl, hogy Node-ban tesztelhető legyen: hibás, sérült vagy rosszindulatú mentésfájl se tudja elrontani a programot. */
(function (EXP) {
  'use strict';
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
      kinder: { stars: 0, moves: {}, speakWas: false, skill: 5 },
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
    (g.phase === undefined || ['A', 'B', 'C', 'D'].includes(g.phase)) && (g.records === undefined || recsOk(g.records)) &&
    (g.bagShown === undefined || numOk(g.bagShown)) && (g.autoKind === undefined || g.autoKind === null || g.autoKind === 'kinder' || g.autoKind === 'rec') && ['clockMs', 'botClockMs', 'clockInc', 'moveXp', 'savedXp', 'patient', 'warned', 'undone', 'hintsUsed', 'takebacks'].every(k => g[k] === undefined || g[k] === null || numOk(g[k])) && fenOk(g.startFen === undefined ? START_FEN : g.startFen) && (g.kid === 'w' || g.kid === 'b') &&
    (g.trap === undefined || g.trap === null || (isObj(g.trap) && typeof g.trap.id === 'string')) &&
    Number.isInteger(g.bot) && g.bot >= 1 && g.bot <= 6;
  function validSave(o) {
    if (!isObj(o) || o.v !== 1 || typeof o.xp !== 'number' || !isFinite(o.xp)) return false;
    if (o.history !== undefined && !Array.isArray(o.history)) return false;
    for (const k of ['stats', 'settings', 'badges', 'solved', 'openings', 'daily', 'streak', 'levelWins', 'rec', 'phaseStats', 'training', 'reviewPractice', 'school', 'traps', 'kinder']) {
      if (o[k] !== undefined && !isObj(o[k])) return false;
    }
    if (o.phase !== undefined && !['A', 'B', 'C', 'D'].includes(o.phase)) return false;
    if (o.currentGame !== null && o.currentGame !== undefined && !gameOk(o.currentGame)) return false;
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
    return out;
  }

    return { defaultState, merge, isObj, numOk, coerce, tidy, fenOk, histOk, gameOk, validSave, sanitize };
  }
  EXP.makeSave = makeSave;
})(typeof module !== 'undefined' && module.exports ? module.exports : window.SE);
