/* Sakkedző – mentés, XP, jelvények, segédfüggvények, sakktábla-komponens. */
(function (SE) {
  'use strict';
  const { WHITE, typeOf, colorOf } = SE;
  const T = SE.T, N = SE.N;

  /* ---------------- apró segédek ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dayNum = s => { if (!s) return NaN; const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const daysBetween = (a, b) => dayNum(b) - dayNum(a);
  function isoWeek(s) {
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const day = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    return dt.getUTCFullYear() + '-W' + Math.ceil(((dt - y0) / 86400000 + 1) / 7);
  }
  const GLYPH = ['', '♟', '♞', '♝', '♜', '♛', '♚'];
  /* Saját rajzolt bábuk: egyetlen rejtett SVG-készlet a lapon, a mezők csak hivatkoznak rá (<use>).
     A kitöltés és a körvonal a .pc.w / .pc.b stílusból öröklődik, a részletek (szem, vonalak) színe a --pd. */
  const BASE = '<path d="M26 82h48a5 5 0 0 1 5 5v2a3 3 0 0 1-3 3H24a3 3 0 0 1-3-3v-2a5 5 0 0 1 5-5z"/>';
  const FOOT = '<path d="M37 68c0 7-6 10-8 15h42c-2-5-8-8-8-15z"/>';
  const COLLAR = '<rect x="31" y="61" width="38" height="8" rx="4"/>';
  const DET = 'fill="none" stroke="var(--pd)" stroke-width="3"';
  const DOT = 'fill="var(--pd)" stroke="none"';
  const SHAPES = [
    '',
    // gyalog
    '<path d="M41 50c0 13-10 18-12 33h42c-2-15-12-20-12-33z"/><rect x="34" y="44" width="32" height="8" rx="4"/><circle cx="50" cy="29" r="14"/>' + BASE,
    // huszár
    '<path d="M32 83c0-14 14-19 12-31-4 4-10 8-16 8-6 0-10-4-9-10 1-5 7-10 11-16 3-6 6-12 10-16l-2-10 10 7c16 1 28 15 28 37 0 14-4 23-4 31z"/>' +
      `<path d="M53 21c9 6 15 18 15 33" ${DET}/><circle cx="37" cy="36" r="2.8" ${DOT}/><circle cx="23" cy="52" r="1.6" ${DOT}/>` + BASE,
    // futó
    FOOT + '<path d="M50 20c12 11 18 21 18 29 0 10-8 13-18 13s-18-3-18-13c0-8 6-18 18-29z"/>' + COLLAR + '<circle cx="50" cy="14" r="5.5"/>' +
      `<path d="M57 32l-9 14" ${DET}/>` + BASE,
    // bástya
    '<path d="M35 40h30l3 37H32z"/><path d="M27 17h11v7h7v-7h10v7h7v-7h11v17l-7 7H34l-7-7z"/><rect x="27" y="75" width="46" height="9" rx="3"/>' + BASE,
    // vezér
    FOOT + '<path d="M23 35l10 27h34l10-27-11 15-3-22-6.5 20L50 24l-6.5 24L37 28l-3 22z"/>' + COLLAR +
      '<circle cx="23" cy="33" r="4.5"/><circle cx="37" cy="25" r="4.5"/><circle cx="50" cy="21" r="4.5"/><circle cx="63" cy="25" r="4.5"/><circle cx="77" cy="33" r="4.5"/>' + BASE,
    // király
    FOOT + '<path d="M50 28c11 0 23 3 23 15 0 9-6 14-8 19H35c-2-5-8-10-8-19 0-12 12-15 23-15z"/>' + COLLAR +
      '<path d="M46.5 6h7v6h6v7h-6v9h-7v-9h-6v-7h6z"/>' + `<path d="M50 30v30" ${DET}/>` + BASE
  ];
  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">' +
    SHAPES.map((d, t) => (d ? `<symbol id="pc${t}" viewBox="0 0 100 100">${d}</symbol>` : '')).join('') + '</svg>');
  const pieceHtml = (p) => `<span class="pc ${colorOf(p) === WHITE ? 'w' : 'b'}"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#pc${typeOf(p)}"/></svg></span>`;
  /* A szövegekben lévő sakkfigura-jeleket (♘, ♛ …) a táblán látható, rajzolt bábuk kicsinyített képére cseréli,
     így a világos és a sötét bábu a szövegben is jól megkülönböztethető, és minden gépen egyforma. */
  const figs = html => String(html == null ? '' : html).replace(/([♔-♟])︎?/g, (all, ch) => {
    const i = ch.charCodeAt(0) - 0x2654;
    return `<span class="fig">${pieceHtml([6, 5, 4, 3, 2, 1][i % 6] | ((i >= 6 ? 1 : 0) << 3))}</span>`;
  });
  /* A kézzel írt magyarázatokban szereplő rövid jelölést (Hf3, Vxf7+, 0-0) is átírjuk, ha egyszerű jelölés van. */
  const FIGS = { K: '\u2654', V: '\u2655', B: '\u2656', F: '\u2657', H: '\u2658' };
  function kidText(s) {
    if (s == null || SE.lang() !== 'hu' || SE.notation() !== 'simple') return s;
    return String(s)
      .replace(/(^|[\s(„"'>\u2013-])([KVBFH])([a-h]?[1-8]?)(x?)([a-h][1-8])(=[VBFH])?([+#]?)(?=[\s.,!?:;)”"'<\u2013]|$)/g,
        (all, pre, P, dis, x, sq, pr, ck) => pre + FIGS[P] + '\uFE0E' + (x ? '×' : '→') + sq + (ck === '#' ? ' matt' : ck === '+' ? ' sakk' : ''))
      .replace(/(^|[\s(>])([a-h])x([a-h][1-8])([+#]?)/g, (all, pre, f, sq, ck) => pre + f + '×' + sq + (ck === '#' ? ' matt' : ck === '+' ? ' sakk' : ''))
      .replace(/(^|[\s(>])0-0-0(?=[\s.,!?:;)<]|$)/g, '$1hosszú sánc')
      .replace(/(^|[\s(>])0-0(?=[\s.,!?:;)<]|$)/g, '$1sánc');
  }

  /* ---------------- állapot és mentés ---------------- */
  const STORE_KEY = 'sakkedzo-v1';
  let storageOk = true;

  function defaultState() {
    return {
      v: 1, created: today(), xp: 0,
      phase: 'A', phaseStats: { games: 0, good: 0, bad: 0 },
      badges: {},
      stats: { games: 0, wins: 0, draws: 0, losses: 0, puzzles: 0, puzzlesFirst: 0,
        byTheme: { ingyen: 0, mentsd: 0, villa: 0, matt1: 0, alapsor: 0, ablak: 0, mixed: 0 }, castles: 0, freeTaken: 0,
        selfSaved: 0, unassistedSaves: 0, saved: 0, endgames: {}, pawnEnd: {}, tourney: 0 },
      history: [],
      solved: {},
      openings: {},
      daily: { date: '', puzzles: 0, games: 0, done: false },
      streak: { count: 0, last: '', jokerWeek: '' },
      training: { date: '', step: 0, puzzles: 0 },
      reviewPractice: {},
      kinder: { stars: 0, moves: {}, speakWas: false },
      levelWins: {},
      rec: { bot: 1, w: 0, l: 0 },
      settings: { sound: true, speak: false, tournamentDate: '', rewards: {}, clock: '15+5', pin: '', childName: '', autoPhase: true, notation: 'simple', lang: '', mode: 'school' },
      currentGame: null,
      seen: {},
      lastExport: ''
    };
  }
  function merge(def, s) {
    if (!s || typeof s !== 'object' || Array.isArray(def)) return s === undefined ? def : s;
    const out = Array.isArray(s) ? s : Object.assign({}, s);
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
    for (const r of Object.keys(st.settings.rewards)) if (typeof st.settings.rewards[r] !== 'string') delete st.settings.rewards[r];
    return st;
  }
  /* Mentésből érkező játszmák ellenőrzése: hibás kezdőállással vagy ismeretlen ellenféllel ne akadjon el a program. */
  const fenOk = f => { try { return typeof f === 'string' && !!new SE.Position(f); } catch (e) { return false; } };
  const histOk = h => isObj(h) && Array.isArray(h.moves) && Array.isArray(h.records) && h.records.every(r => isObj(r) && numOk(r.ply)) &&
    numOk(h.id) && numOk(h.blunders) && (h.missed === undefined || numOk(h.missed)) && fenOk(h.startFen);
  const gameOk = g => isObj(g) && Array.isArray(g.moves) && fenOk(g.startFen === undefined ? SE.START_FEN : g.startFen) && (g.kid === 'w' || g.kid === 'b') &&
    Number.isInteger(g.bot) && g.bot >= 1 && g.bot <= 6;
  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) { const o = JSON.parse(raw); if (isObj(o) && o.v === 1) return tidy(merge(defaultState(), sanitize(o))); }
    } catch (e) { storageOk = false; }
    return defaultState();
  }
  /* Egyszerre csak egy ablak írhat. A zárat MÉG A MENTÉS BEOLVASÁSA ELŐTT vesszük át, mentés előtt
     mindig ellenőrizzük, és csak bezáráskor (a végső mentés után) engedjük el. Az elavult ablak nem ment,
     és egy le nem zárható ablak jelenik meg; az „Itt folytatom” átveszi a zárat, és újratölt. */
  const TAB_KEY = 'sakkedzo-tab', LEASE = 4000;
  const myTab = Math.random().toString(36).slice(2);
  let staleTab = false;
  const readLock = () => { try { return JSON.parse(localStorage.getItem(TAB_KEY) || 'null'); } catch (e) { return null; } };
  const writeLock = id => { try { localStorage.setItem(TAB_KEY, JSON.stringify({ id: id || myTab, t: Date.now() })); } catch (e) { /* */ } };
  const lockIsOther = l => !!l && l.id !== myTab && l.id !== 'claim' && Date.now() - l.t < LEASE;
  function becomeStale() {
    if (staleTab) return;
    staleTab = true;
    const show = () => {
      if (!document.body) { setTimeout(show, 100); return; }
      ['hdr', 'view'].forEach(id => { const el = document.getElementById(id); if (el) el.inert = true; });
      const ov = document.createElement('div');
      ov.className = 'overlay blocker';
      ov.innerHTML = `<div class="modal ask"><h2>${T('A Sakkedző egy másik ablakban is nyitva van')}</h2>
        <div class="mbody"><p id="blockmsg">${T('Hogy ne vesszen el semmi, egyszerre csak egy ablakban lehet játszani. Zárd be ezt az ablakot – vagy folytasd itt (ekkor a másik ablak áll meg).')}</p></div>
        <div class="mbtns"><button class="btn">${T('▶ Itt folytatom')}</button></div></div>`;
      const btn = ov.querySelector('button');
      btn.onclick = () => { writeLock('claim'); location.reload(); };
      document.body.appendChild(ov);
      btn.focus();
      // ha a másik ablak közben bezárult, jelezzük, hogy nyugodtan folytathatja itt
      setInterval(() => { const m = document.getElementById('blockmsg'); if (m && !lockIsOther(readLock())) m.textContent = T('A másik ablak már bezárult. Kattints, és folytasd itt!'); }, 2000);
    };
    setTimeout(show, 0);
  }
  (function initLock() {
    const l = readLock();
    if (lockIsOther(l)) becomeStale();
    else writeLock();
  })();
  const S = { state: loadState() };
  /* Nyelv: a mentett beállítás; régi mentésnél magyar; teljesen új indulásnál a böngésző nyelve. */
  (function initLang() {
    const s = S.state;
    if (!s.settings.lang || !SE.I18N.has(s.settings.lang)) s.settings.lang = (s.xp || s.stats.games || s.settings.childName) ? 'hu' : SE.detectLang();
    SE.setLang(s.settings.lang);
  })();
  setInterval(() => {
    if (staleTab) return;
    if (lockIsOther(readLock())) { becomeStale(); return; }
    writeLock();
  }, 1500);
  window.addEventListener('storage', e => {
    if (staleTab) return;
    if (e.key === TAB_KEY) { let v = null; try { v = JSON.parse(e.newValue || 'null'); } catch (x) { /* */ } if (v && v.id !== myTab) becomeStale(); }
    else if (e.key === STORE_KEY) becomeStale();
  });
  // a zárat csak a végső mentés után engedjük el (a pagehide a beforeunload után jön)
  window.addEventListener('pagehide', () => { const v = readLock(); if (!staleTab && v && v.id === myTab) { try { localStorage.removeItem(TAB_KEY); } catch (e) { /* */ } } });
  /* true, ha sikerült menteni */
  function save() {
    if (staleTab) return false;
    if (lockIsOther(readLock())) { becomeStale(); return false; }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S.state)); storageOk = true; return true; } catch (e) { storageOk = false; return false; }
  }
  function validSave(o) {
    if (!isObj(o) || o.v !== 1 || typeof o.xp !== 'number' || !isFinite(o.xp)) return false;
    if (o.history !== undefined && !Array.isArray(o.history)) return false;
    for (const k of ['stats', 'settings', 'badges', 'solved', 'openings', 'daily', 'streak', 'levelWins', 'rec', 'phaseStats', 'training', 'reviewPractice']) {
      if (o[k] !== undefined && !isObj(o[k])) return false;
    }
    if (o.phase !== undefined && !['A', 'B', 'C', 'D'].includes(o.phase)) return false;
    if (o.currentGame !== null && o.currentGame !== undefined && !gameOk(o.currentGame)) return false;
    return (o.history || []).every(histOk);
  }
  /* Sérült mentés esetén a hibás részeket eldobjuk, a jókat megtartjuk (ne vesszen el minden). */
  function sanitize(o) {
    const out = Object.assign({}, o);
    if (typeof out.xp !== 'number' || !isFinite(out.xp)) out.xp = 0;
    for (const k of ['stats', 'settings', 'badges', 'solved', 'openings', 'daily', 'streak', 'levelWins', 'rec', 'phaseStats', 'training', 'reviewPractice']) {
      if (out[k] !== undefined && !isObj(out[k])) delete out[k];
    }
    if (!['A', 'B', 'C', 'D'].includes(out.phase)) delete out.phase;
    out.history = Array.isArray(out.history) ? out.history.filter(histOk) : [];
    if (out.currentGame !== null && out.currentGame !== undefined && !gameOk(out.currentGame)) out.currentGame = null;
    return out;
  }
  let gen = 0;  // állapot-„generáció”: törlés vagy visszatöltés után a régi ünneplések elmaradnak
  function replaceState(obj) { if (!validSave(obj)) throw new Error('Hibás mentés'); S.state = tidy(merge(defaultState(), obj)); gen++; save(); }
  function resetState() { S.state = defaultState(); S.state.settings.lang = SE.lang(); gen++; save(); }

  /* ---------------- hang ---------------- */
  let actx = null;
  function beep(freq, dur, type, vol, delay) {
    if (!S.state.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + (delay || 0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* nincs hang */ }
  }
  const sound = {
    move: () => beep(520, 0.07, 'triangle', 0.1),
    capture: () => { beep(300, 0.09, 'square', 0.07); beep(200, 0.1, 'square', 0.05, 0.05); },
    check: () => beep(880, 0.15, 'sawtooth', 0.06),
    good: () => { beep(660, 0.1); beep(880, 0.12, 'sine', 0.12, 0.1); beep(1100, 0.18, 'sine', 0.12, 0.2); },
    warn: () => { beep(330, 0.18, 'sawtooth', 0.07); beep(250, 0.25, 'sawtooth', 0.06, 0.15); },
    wrong: () => beep(180, 0.2, 'square', 0.06),
    level: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.2, 'triangle', 0.12, i * 0.12))
  };

  /* ---------------- felugró ablak, üzenet ---------------- */
  function modal(o) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="modal ${o.cls || ''}" role="dialog" aria-modal="true">${o.title ? `<h2>${kidText(o.title)}</h2>` : ''}<div class="mbody">${kidText(o.body || '')}</div><div class="mbtns"></div></div>`;
    const box = $('.mbtns', ov);
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    (o.buttons || [{ label: T('Rendben') }]).forEach(b => {
      const bt = document.createElement('button');
      bt.className = 'btn ' + (b.cls || '');
      bt.innerHTML = b.label;
      if (b.title) { bt.title = b.title; bt.setAttribute('aria-label', b.title); }
      bt.onclick = () => { if (b.onClick) b.onClick(); if (!b.keep) close(); };
      box.appendChild(bt);
    });
    const onKey = e => { if (e.key === 'Escape' && o.dismiss !== false) { close(); if (o.onDismiss) o.onDismiss(); } };
    document.addEventListener('keydown', onKey);
    ov._off = () => document.removeEventListener('keydown', onKey);
    document.body.appendChild(ov);
    if (SE.onModal) { try { SE.onModal(ov); } catch (e) { /* */ } }
    if (/\bwin\b/.test(o.cls || '')) confetti(ov);
    const first = box.querySelector('button');
    if (first) setTimeout(() => first.focus(), 30);
    return { close, el: ov };
  }
  /* Rövid konfetti-eső az ünneplő ablakok mögött (az ablakkal együtt tűnik el). */
  function confetti(host) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    const cols = ['#f28c38', '#2f9e5b', '#3373c4', '#ffc93c', '#d64b4b', '#8e5bd6'];
    for (let i = 0; i < 36; i++) {
      const c = document.createElement('i');
      c.style.left = (Math.random() * 100) + '%';
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      c.style.animationDelay = (Math.random() * 0.5) + 's';
      box.appendChild(c);
    }
    host.insertBefore(box, host.firstChild);
    setTimeout(() => box.remove(), 4200);
  }
  function toast(text, kind) {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = text;
    box.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  }
  function choosePromotion(color, onOpen) {
    return new Promise(res => {
      const types = [5, 4, 3, 2];
      const names = { 5: LEVELS[4].name, 4: LEVELS[3].name, 3: LEVELS[2].name, 2: LEVELS[1].name };
      const m = modal({
        title: T('Mivé változzon a gyalog?'), dismiss: false,
        body: `<div class="promo">${types.map(t => `<button data-t="${t}" title="${esc(T(names[t]))}" aria-label="${esc(T(names[t]))}">${pieceHtml(t | (color << 3))}</button>`).join('')}</div>`,
        buttons: []
      });
      if (onOpen) onOpen(() => { m.close(); res(null); });
      $$('.promo button', m.el).forEach(b => b.onclick = () => { m.close(); res(+b.dataset.t); });
    });
  }

  /* ---------------- szintek, XP ---------------- */
  const LEVELS = [
    { name: N('Gyalog'), icon: '♟', xp: 0 },
    { name: N('Huszár'), icon: '♞', xp: 300 },
    { name: N('Futó'), icon: '♝', xp: 900 },
    { name: N('Bástya'), icon: '♜', xp: 2000 },
    { name: N('Vezér'), icon: '♛', xp: 3800 },
    { name: N('Király'), icon: '♚', xp: 6500 },
    { name: N('Nagymester'), icon: '🏆', xp: 10000 }
  ];
  function levelIndex(xp) { let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++; return i; }
  const hooks = { onXP: null, deferCelebrations: null };
  function addXP(n, reason, quiet) {
    if (!n || n <= 0) return;
    const before = levelIndex(S.state.xp);
    S.state.xp += n;
    save();
    if (!quiet) toast(`+${n} XP · ${reason}`, 'xp');
    const after = levelIndex(S.state.xp);
    if (hooks.onXP) hooks.onXP();
    if (after > before) celebrate(() => levelUp(after));
  }
  /* Ünneplő ablakok (szintlépés, jelvény) sorban, egyszerre csak egy – és csak ha nincs más ablak nyitva. */
  const celebrations = [];
  let pumping = false;
  function celebrate(fn) { celebrations.push({ fn, gen }); if (!pumping) { pumping = true; setTimeout(pumpCelebrations, 900); } }
  function pumpCelebrations() {
    if (!celebrations.length) { pumping = false; return; }
    if (document.querySelector('.overlay') || hooks.deferCelebrations?.()) { setTimeout(pumpCelebrations, 500); return; }
    const c = celebrations.shift();
    if (c.gen === gen) { try { c.fn(); } catch (e) { /* */ } }
    setTimeout(pumpCelebrations, 500);
  }
  function levelUp(i) {
    const L = LEVELS[i];
    const reward = S.state.settings.rewards && S.state.settings.rewards[L.name];
    sound.level();
    modal({
      cls: 'win', title: T('Szintlépés! 🎉'),
      body: `<div class="bigemoji">${L.icon}</div><p>${T('Most már <b>{level}</b> szinten vagy!', { level: esc(T(L.name)) })}</p>` +
        (reward ? `<p class="notice">${T('🎁 A jutalmad: <b>{reward}</b>', { reward: esc(reward) })}</p>` : '') +
        (i + 1 < LEVELS.length ? `<p class="muted small">${T('Következő szint: {name} ({xp} XP)', { name: esc(T(LEVELS[i + 1].name)), xp: LEVELS[i + 1].xp })}</p>` : ''),
      buttons: [{ label: T('Hurrá!') }]
    });
  }

  /* ---------------- napi cél, sorozat ---------------- */
  function touchDaily() {
    const t = today();
    if (S.state.daily.date !== t) S.state.daily = { date: t, puzzles: 0, games: 0, done: false };
    return S.state.daily;
  }
  function streakNow() {
    const st = S.state.streak;
    if (!st.last) return 0;
    const d = daysBetween(st.last, today());
    if (d <= 1) return st.count;
    if (d === 2 && st.jokerWeek !== isoWeek(today())) return st.count;
    return 0;
  }
  function checkDaily() {
    const d = touchDaily();
    if (d.done || d.puzzles < 5 || d.games < 1) return;
    d.done = true;
    const st = S.state.streak, t = today();
    if (st.last !== t) {
      const gap = st.last ? daysBetween(st.last, t) : 99;
      if (gap === 1) st.count++;
      else if (gap === 2 && st.jokerWeek !== isoWeek(t)) { st.count++; st.jokerWeek = isoWeek(t); toast(T('🃏 Joker: egy kihagyott nap nem számít!')); }
      else st.count = 1;
      st.last = t;
    }
    save();
    addXP(30, T('Napi cél teljesítve!'));
    checkBadges();
  }

  /* ---------------- jelvények ---------------- */
  const BADGES = [
    { id: 'first-game', icon: '🎬', name: N('Első lépések'), desc: N('Játszd le az első játszmádat.') },
    { id: 'first-win', icon: '🏅', name: N('Első győzelem'), desc: N('Nyerj meg egy játszmát.') },
    { id: 'guard', icon: '🛡️', name: N('Őrző'), desc: N('3 játszma egymás után lógó bábu nélkül.') },
    { id: 'castle10', icon: '🏰', name: N('Várépítő'), desc: N('Sáncolj 10 játszmában.') },
    { id: 'noticed5', icon: '👀', name: N('Sasszem'), desc: N('5-ször magadtól vetted észre a veszélyt.') },
    { id: 'hunter25', icon: '🎯', name: N('Bábuvadász'), desc: N('Üss le 25 ingyen bábut játszmában.') },
    { id: 'fork10', icon: '🍴', name: N('Villamester'), desc: N('Oldj meg 10 villa feladványt.') },
    { id: 'backrank', icon: '🏰', name: N('Alapsor-őr'), desc: N('Oldj meg 10 alapsori matt és 10 „Ablakot a királynak!” feladványt.') },
    { id: 'puzzle50', icon: '🧩', name: N('Feladványfejtő'), desc: N('Oldj meg 50 feladványt.') },
    { id: 'puzzle150', icon: '🧠', name: N('Feladványbajnok'), desc: N('Oldj meg 150 feladványt.') },
    { id: 'school', icon: '🏫', name: N('Megnyitás-iskolás'), desc: N('Végezd el a Megnyitás-iskola mind a 8 lépését.') },
    { id: 'openings', icon: '📖', name: N('Megnyitásmester'), desc: N('Minden fontos megnyitást hibátlanul.') },
    { id: 'ladder', icon: '🪜', name: N('Lépcsőmester'), desc: N('Adj lépcsőmattot két bástyával.') },
    { id: 'qmate', icon: '👑', name: N('Mattoló'), desc: N('Adj mattot vezérrel a király ellen.') },
    { id: 'rmate', icon: '🗼', name: N('Bástyamester'), desc: N('Adj mattot egy bástyával a király ellen.') },
    { id: 'pawnmaster', icon: '♙', name: N('Gyalogmester'), desc: N('Teljesítsd az összes gyalogvégjáték-leckét.') },
    { id: 'streak5', icon: '🔥', name: N('Szorgalmas'), desc: N('Teljesítsd a napi célt 5 napig egymás után.') },
    { id: 'streak10', icon: '🌟', name: N('Kitartó'), desc: N('Teljesítsd a napi célt 10 napig egymás után.') },
    { id: 'beat3', icon: '🦊', name: N('Ottó legyőzője'), desc: N('Győzd le Okos Ottót.') },
    { id: 'beat4', icon: '🦁', name: N('Rita legyőzője'), desc: N('Győzd le Ravasz Ritát.') },
    { id: 'beat5', icon: '🐉', name: N('Sárkányszelídítő'), desc: N('Győzd le Mester Miklóst.') },
    { id: 'tourney', icon: '⏱️', name: N('Versenyző'), desc: N('Játssz végig egy verseny-próbát.') }
  ];
  const gameHist = () => S.state.history.filter(h => h.mode === 'train' || h.mode === 'tournament');
  function cleanStreak() {
    let n = 0;
    const h = gameHist();
    for (let i = h.length - 1; i >= 0; i--) { if (h[i].kidMoves >= 10 && h[i].blunders === 0) n++; else break; }
    return n;
  }
  function badgeEarned(id) {
    const st = S.state, s = st.stats;
    switch (id) {
      case 'first-game': return s.games >= 1;
      case 'first-win': return s.wins >= 1;
      case 'guard': return cleanStreak() >= 3;
      case 'castle10': return s.castles >= 10;
      case 'noticed5': return s.selfSaved >= 5;
      case 'hunter25': return s.freeTaken >= 25;
      case 'fork10': return s.byTheme.villa >= 10;
      case 'backrank': return (s.byTheme.alapsor || 0) >= 10 && (s.byTheme.ablak || 0) >= 10;
      case 'puzzle50': return s.puzzles >= 50;
      case 'puzzle150': return s.puzzles >= 150;
      case 'school': return !!s.schoolDone;
      case 'openings': return SE.OPENING_LINES.filter(l => l.core).every(l => (st.openings[l.id] || {}).clean >= 1);
      case 'ladder': return !!s.endgames.ladder;
      case 'qmate': return !!s.endgames.queen;
      case 'rmate': return !!s.endgames.rook;
      case 'pawnmaster': return SE.PAWN_LESSONS.every(l => (s.pawnEnd || {})[l.id]);
      case 'streak5': return streakNow() >= 5;
      case 'streak10': return streakNow() >= 10;
      case 'beat3': return (st.levelWins[3] || 0) >= 1;
      case 'beat4': return (st.levelWins[4] || 0) >= 1;
      case 'beat5': return (st.levelWins[5] || 0) >= 1;
      case 'tourney': return s.tourney >= 1;
    }
    return false;
  }
  function checkBadges() {
    const got = [];
    for (const b of BADGES) {
      if (!S.state.badges[b.id] && badgeEarned(b.id)) { S.state.badges[b.id] = today(); got.push(b); }
    }
    if (got.length) {
      save();
      got.forEach(b => addXP(50, T('Jelvény: {name}', { name: T(b.name) }), true));
      // több jelvény egyszerre: egyetlen ablakban
      celebrate(() => {
        if (!got.every(b => S.state.badges[b.id])) return;
        sound.good();
        modal({ cls: 'win', title: got.length > 1 ? T('{n} új jelvény!', { n: got.length }) : T('Új jelvény!'),
          body: got.map(b => `<div class="bigemoji">${b.icon}</div><h3>${esc(T(b.name))}</h3><p class="muted">${esc(T(b.desc))} <b>+50 XP</b></p>`).join(''),
          buttons: [{ label: T('Szuper!') }] });
      });
    }
  }

  /* ---------------- sakktábla ---------------- */
  const NS = 'http://www.w3.org/2000/svg';
  class Board {
    constructor(host) {
      this.host = host;
      this.orient = WHITE;
      this.pos = null;
      this.legal = [];
      this.sel = -1;
      this.interactive = false;
      this.kidColor = WHITE;
      this.onMove = null;
      this.onSquare = null;
      this.showTargets = true;
      this.showCheck = true;
      this.touchMove = false;
      this.lock = -1;
      this.onLockedTry = null;
      this.marks = new Map();
      this.arrows = [];
      this.last = null;
      host.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.className = 'board';
      this.wrap = wrap;
      this.cells = [];
      for (let i = 0; i < 64; i++) { const c = document.createElement('div'); c.className = 'sq'; wrap.appendChild(c); this.cells.push(c); }
      this.svg = document.createElementNS(NS, 'svg');
      this.svg.setAttribute('viewBox', '0 0 800 800');
      this.svg.setAttribute('class', 'arrows');
      wrap.appendChild(this.svg);
      host.appendChild(wrap);
      const resize = () => { const w = wrap.clientWidth || wrap.getBoundingClientRect().width; if (w) wrap.style.setProperty('--sq', (w / 8) + 'px'); };
      if (window.ResizeObserver) { this.ro = new ResizeObserver(resize); this.ro.observe(wrap); }
      resize();
      this._down = e => this.down(e);
      this._mv = e => this.move(e);
      this._up = e => this.up(e);
      wrap.addEventListener('pointerdown', this._down);
      window.addEventListener('pointermove', this._mv);
      window.addEventListener('pointerup', this._up);
      this._cancel = e => { const d = this.drag; if (!d || (e && e.pointerId !== d.id)) return; this.drag = null; if (d.ghost) d.ghost.remove(); this.render(); };
      window.addEventListener('pointercancel', this._cancel);
    }
    destroy() {
      window.removeEventListener('pointermove', this._mv);
      window.removeEventListener('pointerup', this._up);
      window.removeEventListener('pointercancel', this._cancel);
      if (this.ro) this.ro.disconnect();
      if (this.cancelPromotion) this.cancelPromotion();
      if (this.drag && this.drag.ghost) this.drag.ghost.remove();
    }
    sqAt(i) { const r = i >> 3, c = i & 7; return this.orient === WHITE ? (7 - r) * 16 + c : r * 16 + (7 - c); }
    idxOf(s) { const r = s >> 4, f = s & 7; return this.orient === WHITE ? (7 - r) * 8 + f : r * 8 + (7 - f); }
    setPos(pos, last) {
      this.pos = pos;
      this.legal = pos.legalMoves();
      this.sel = -1;
      if (last !== undefined) this.last = last;
      this.render();
    }
    clearMarks() { this.marks = new Map(); this.arrows = []; }
    mark(sq, kind) { this.marks.set(sq, kind); }
    arrow(from, to, color) { this.arrows.push({ from, to, color }); }
    render() {
      const pos = this.pos;
      if (!pos) return;
      const chk = this.showCheck && pos.inCheck() ? pos.kings[pos.turn] : -1;
      const targets = this.showTargets && this.sel >= 0 ? this.legal.filter(m => m.from === this.sel) : [];
      for (let i = 0; i < 64; i++) {
        const s = this.sqAt(i), c = this.cells[i];
        const light = ((s >> 4) + (s & 7)) % 2 === 1;
        let cls = 'sq ' + (light ? 'l' : 'd');
        if (this.last && (this.last.from === s || this.last.to === s)) cls += ' last';
        if (s === this.sel) cls += ' sel';
        if (s === chk) cls += ' check';
        const mk = this.marks.get(s);
        if (mk) cls += ' mk-' + mk;
        const tg = targets.find(m => m.to === s);
        if (tg) cls += (pos.board[s] || (tg.flags & SE.F_EP)) ? ' cap' : ' dot';
        c.className = cls;
        c.dataset.sq = s;
        const p = pos.board[s];
        let html = p ? pieceHtml(p) : '';
        if ((i & 7) === 0) html += `<span class="co rk">${(s >> 4) + 1}</span>`;
        if ((i >> 3) === 7) html += `<span class="co fl">${'abcdefgh'[s & 7]}</span>`;
        c.innerHTML = html;
      }
      this.drawArrows();
    }
    drawArrows() {
      const COL = { green: '#2f9e57', red: '#d9534f', orange: '#ef8b21', blue: '#3a76c4', purple: '#8e5bd6' };
      let out = '';
      for (const a of this.arrows) {
        const fi = this.idxOf(a.from), ti = this.idxOf(a.to);
        const x1 = (fi & 7) * 100 + 50, y1 = (fi >> 3) * 100 + 50, x2 = (ti & 7) * 100 + 50, y2 = (ti >> 3) * 100 + 50;
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        const ex = x2 - ux * 30, ey = y2 - uy * 30;
        const hx = x2 - ux * 8, hy = y2 - uy * 8;
        const px = -uy, py = ux;
        const col = COL[a.color] || COL.green;
        out += `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="18" stroke-linecap="round" opacity=".85"/>`;
        out += `<polygon points="${hx},${hy} ${ex + px * 26},${ey + py * 26} ${ex - px * 26},${ey - py * 26}" fill="${col}" opacity=".85"/>`;
      }
      this.svg.innerHTML = out;
    }
    canMovePiece(s) {
      const p = this.pos && this.pos.board[s];
      return this.interactive && p && colorOf(p) === this.pos.turn && this.pos.turn === this.kidColor;
    }
    down(e) {
      if (e.isPrimary === false) return;   // a második ujjat nem vesszük figyelembe
      if (this.drag) { const had = !!this.drag.ghost; if (had) this.drag.ghost.remove(); this.drag = null; if (had) this.render(); }
      if ((!this.interactive && !this.onSquare) || !this.pos) return;
      const cell = e.target.closest('.sq');
      if (!cell) return;
      e.preventDefault();
      const s = +cell.dataset.sq;
      if (this.onSquare) { this.onSquare(s); return; }
      if (this.sel >= 0 && s !== this.sel && this.legal.some(m => m.from === this.sel && m.to === s)) { this.attempt(this.sel, s); return; }
      if (this.canMovePiece(s)) {
        if (this.lock >= 0 && s !== this.lock) { if (this.onLockedTry) this.onLockedTry(); return; }
        const has = this.legal.some(m => m.from === s);
        this.sel = s;
        if (this.touchMove && has && this.lock !== s) { this.lock = s; if (this.onLock) this.onLock(s); }
        this.render();
        this.drag = { s, x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId };
        return;
      }
      if (this.lock < 0 && this.sel >= 0) { this.sel = -1; this.render(); }
    }
    move(e) {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const sz = this.cells[0].getBoundingClientRect().width;
      if (!d.ghost) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.ghost = document.createElement('div');
        d.ghost.className = 'ghost';
        d.ghost.style.width = d.ghost.style.height = sz + 'px';
        d.ghost.style.setProperty('--sq', sz + 'px');
        d.ghost.innerHTML = pieceHtml(this.pos.board[d.s]);
        document.body.appendChild(d.ghost);
        this.cells[this.idxOf(d.s)].classList.add('dragfrom');
      }
      d.ghost.style.left = (e.clientX - sz / 2) + 'px';
      d.ghost.style.top = (e.clientY - sz / 2) + 'px';
    }
    up(e) {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      this.drag = null;
      if (!d.ghost) return;
      d.ghost.remove();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el && el.closest && el.closest('.sq');
      const t = cell && this.wrap.contains(cell) ? +cell.dataset.sq : -1;
      if (t >= 0 && t !== d.s && this.legal.some(m => m.from === d.s && m.to === t)) this.attempt(d.s, t);
      else this.render();
    }
    attempt(from, to) {
      const ms = this.legal.filter(m => m.from === from && m.to === to);
      if (!ms.length) return;
      const finish = m => { this.sel = -1; this.render(); if (this.onMove) this.onMove(m); };
      if (ms.length > 1 && ms[0].promo) {
        const color = this.pos.turn;
        choosePromotion(color, cancel => { this.cancelPromotion = cancel; }).then(pt => {
          this.cancelPromotion = null;
          if (pt) finish(ms.find(x => typeOf(x.promo) === pt) || ms[0]);
        });
      } else finish(ms[0]);
    }
  }

  Object.assign(SE, {
    $, $$, esc, today, daysBetween, isoWeek, GLYPH, pieceHtml, figs, kidText,
    S, save, replaceState, resetState, validSave, defaultState, storageOk: () => storageOk,
    sound, modal, toast, choosePromotion,
    LEVELS, levelIndex, addXP, celebrate, hooks, touchDaily, checkDaily, streakNow,
    BADGES, checkBadges, cleanStreak, gameHist,
    Board
  });
})(window.SE);
