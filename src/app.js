/* Sakkedző – képernyők: főoldal, játék, átnézés, megnyitás-edző, feladványok, mattolás, jelvények, szülői oldal. */
(function (SE) {
  'use strict';
  const { Position, WHITE, BLACK, typeOf, colorOf, sqName, KING, $, $$, esc, S, save, modal, toast, sound, addXP, Board } = SE;
  const T = SE.T, N = SE.N;
  const st = () => S.state;
  const view = () => $('#view');

  /* ---------------- állandók ---------------- */
  const BOTS = [
    null,
    { id: 1, name: N('Kezdő Kázmér'), emoji: '🐣', desc: N('Még csak most tanul. Néha ingyen bábut ad!'), cfg: { depth: 1, useQ: false, noise: 120, randomChance: 0.2 }, book: 0.7 },
    { id: 2, name: N('Óvatos Olga'), emoji: '🐢', desc: N('Lassan, de óvatosan játszik.'), cfg: { depth: 2, noise: 70 }, book: 1 },
    { id: 3, name: N('Okos Ottó'), emoji: '🦊', desc: N('Figyel a bábuira, és lecsap, ha hibázol.'), cfg: { depth: 3, noise: 30, timeMs: 2500 }, book: 1 },
    { id: 4, name: N('Ravasz Rita'), emoji: '🦁', desc: N('Ismeri a villát és a kötést.'), cfg: { depth: 4, timeMs: 1500 }, book: 1 },
    { id: 5, name: N('Mester Miklós'), emoji: '🐉', desc: N('Nagyon erős! Csak bátraknak.'), cfg: { depth: 6, timeMs: 2200 }, book: 1 },
    { id: 6, name: N('Csalafinta Csaba'), emoji: '🃏', desc: N('Furcsa, trükkös megnyitásokkal próbálkozik (korai vezér, szélső gyalog). Büntesd meg!'), cfg: { depth: 2, noise: 50 }, book: 0, level: 2, trick: true }
  ];
  const BOT_ORDER = [1, 2, 6, 3, 4, 5];
  /* Automatikus nehézség: a gép ereje 0–100 skálán folytonosan igazodik a gyerekhez (játszmák között és játék közben is). */
  const botForSkill = sk => Math.max(1, Math.min(5, Math.round((sk - 10) / 20) + 1));   // a legközelebbi „személy” neve és képe
  /* Friss mentésnél a rec.skill -1 (jelző): az ajánlott szintből számoljuk ki, hogy sehol ne jelenjen meg negatív érték. */
  function recSkill(s) { if (!(s.rec.skill >= 0)) s.rec.skill = 10 + (s.rec.bot - 1) * 20; return s.rec.skill; }
  const skillOf = g => (g.autoKind === 'kinder' ? st().kinder.skill : recSkill(st()));
  function skillNow(g) {
    // játék közben: ha a gyerek jóval előnyben van, a gép egy kicsit erősebben, ha hátrányban, gyengébben játszik
    const bal = SE.materialBalance(g.pos, g.kidColor);
    const adj = Math.max(-20, Math.min(15, bal * 4));
    return Math.max(0, Math.min(g.autoKind === 'kinder' ? 45 : 100, skillOf(g) + adj));
  }
  function updateSkill(g, res, blunders, status) {
    const s = st(), kd = g.autoKind === 'kinder';
    recSkill(s);
    const d = res === 'win' ? 6 + (blunders === 0 ? 3 : 0) : res === 'draw' ? 1 : (status.reason === 'resign' ? -3 : -7 - (blunders >= 3 ? 3 : 0));
    const rec = kd ? s.kinder : s.rec, before = Math.round(rec.skill);
    rec.skill = Math.max(0, Math.min(kd ? 45 : 100, rec.skill + d));
    if (!kd) s.rec.bot = botForSkill(s.rec.skill);
    return T('🎚️ A gép szintje: {a} → {b}', { a: before, b: Math.round(rec.skill) }) + ' ';
  }
  const PHASES = {
    A: { name: N('Segítő mód'), short: N('Segítő'), desc: N('A bagoly szól, ha veszélyben van egy bábud, és megmutatja, miért.') },
    B: { name: N('Kérdező mód'), short: N('Kérdező'), desc: N('A bagoly néha megkérdez valamit. A veszélyt te keresed meg.') },
    C: { name: N('Önálló mód'), short: N('Önálló'), desc: N('Játék közben nincs segítség. A végén együtt átnézzük a hibákat.') },
    D: { name: N('Verseny mód'), short: N('Verseny'), desc: N('Mint egy igazi versenyen: érintett bábu lép, nincs visszalépés, a végén átnézés. (A szülő kapcsolhatja be, vagy a Verseny-próbában van.)') }
  };
  const PHASE_ORDER = ['A', 'B', 'C', 'D'];
  const THEMES = {
    ingyen: { name: N('Ingyen bábu'), icon: '🎁', task: N('Keress egy bábut, amit senki sem véd, és üsd le!'), hint1: N('Nézd végig az ellenfél bábuit: melyiket támadod, és melyiket nem védi senki?') },
    mentsd: { name: N('Mentsd meg!'), icon: '🛟', task: N('Az egyik bábudat megtámadták! Mentsd meg!'), hint1: N('Melyik bábudat támadják? Lépj el vele biztonságos helyre, védd meg, vagy üsd le a támadót!') },
    villa: { name: N('Villa'), icon: '🍴', task: N('Keress egy lépést, amivel egyszerre két bábut támadsz!'), hint1: N('Melyik bábud tud olyan mezőre lépni, ahonnan az ellenfél két bábuját is támadja? A huszár a villa mestere!') },
    matt1: { name: N('Matt egy lépésben'), icon: '👑', task: N('Adj mattot egy lépésben!'), hint1: N('Nézd meg, hova tud menekülni a király. Melyik sakk zárja el az összes utat?') },
    alapsor: { name: N('Alapsori matt'), icon: '🏰', task: N('Adj alapsori mattot!'), task2: N('Alapsori matt két lépésben! Először egy erős lépés (gyakran sakk vagy ütés), a gép válaszol, aztán jön a matt.'),
      hint1: N('A király a saját gyalogjai mögött ül, és nem tud elmenekülni. Melyik bábud (bástya vagy vezér) tud az alapsorára lépni sakkal?'),
      hint1b: N('Az ellenfél egyik bábuja még védi az alapsort, vagy a király még el tud lépni. Ütd le a védőt, vagy adj egy erős sakkot – utána jöhet a matt!') },
    ablak: { name: N('Ablakot a királynak!'), icon: '🪟', task: N('Az ellenfél alapsori mattal fenyeget! Védd ki úgy, hogy közben ne veszíts bábut: nyiss ablakot a királynak, vagy védd az alapsort!'),
      hint1: N('Az ellenfél melyik bábuja tudna az alapsorodra lépni? Ha a királyod előtti egyik gyalog előrelép, a királynak lesz menekülőmezője („ablaka”).') }
  };
  const ENDGAMES = [
    { id: 'ladder', name: N('Lépcsőmatt két bástyával'), icon: '🪜', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', badge: 'ladder',
      tip: N('Lépcsőmatt: a két bástya felváltva lép előre, mint egy lépcső. Az egyik elzár egy sort, a másik sakkot ad. Ha a király a bástya közelébe jön, vidd a bástyát a tábla másik szélére!') },
    { id: 'queen', name: N('Matt vezérrel'), icon: '👑', fen: '8/8/8/3k4/8/8/8/3QK3 w - - 0 1', badge: 'qmate',
      tip: N('A vezérrel szorítsd a királyt egyre kisebb helyre – kövesd egy huszárugrásnyira! Ha a szélen van, hozd oda a saját királyodat, és adj mattot. Vigyázz, ne legyen patt: amíg nem adsz mattot, maradjon olyan mező, ahová a király léphet!') },
    { id: 'rook', name: N('Matt egy bástyával'), icon: '🗼', fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', badge: 'rmate',
      tip: N('Szorítsd a királyt a tábla szélére a bástyával, és hozd közelebb a saját királyodat. Ha a két király egy mezőnyi távolságra szemben áll egymással, a bástya sakkja a szélen matt lehet!') }
  ];

  const PAWN_LESSONS = SE.PAWN_LESSONS, PAWN_HOLD = SE.PAWN_HOLD;
  const QUESTS = [
    { id: 'clean3', icon: '🛡️', text: N('Játssz 3 játszmát lógó bábu nélkül'), prog: () => [SE.gameHist().filter(h => h.kidMoves >= 10 && h.blunders === 0).length, 3] },
    { id: 'school', icon: '🏫', text: N('Végezd el a Megnyitás-iskolát'), prog: () => [SCHOOL.filter(stepDone).length, SCHOOL.length] },
    { id: 'wshort', icon: '♙', text: N('A világos terv (rövid olasz) hibátlanul'), prog: () => [Math.min(1, (st().openings['w-short'] || {}).clean || 0), 1] },
    { id: 'scholar', icon: '🛑', text: N('Hárítsd el a susztermattot hibátlanul'), prog: () => [Math.min(1, (st().openings['b-scholar'] || {}).clean || 0), 1] },
    { id: 'qgd', icon: '♟', text: N('d4 ellen sötéttel hibátlanul'), prog: () => [Math.min(1, (st().openings['b-short-d4'] || {}).clean || 0), 1] },
    { id: 'free20', icon: '🎁', text: N('Oldj meg 20 „Ingyen bábu” feladványt'), prog: () => [st().stats.byTheme.ingyen, 20] },
    { id: 'save15', icon: '🛟', text: N('Oldj meg 15 „Mentsd meg!” feladványt'), prog: () => [st().stats.byTheme.mentsd, 15] },
    { id: 'br10', icon: '🏰', text: N('Oldj meg 10 alapsori feladványt (matt vagy ablak)'), prog: () => [(st().stats.byTheme.alapsor || 0) + (st().stats.byTheme.ablak || 0), 10] },
    { id: 'pawn3', icon: '♙', text: N('Teljesíts 3 gyalogvégjáték-leckét'), prog: () => [Object.keys(st().stats.pawnEnd).length, 3] },
    { id: 'qmate', icon: '👑', text: N('Adj mattot vezérrel a király ellen'), prog: () => [st().stats.endgames.queen ? 1 : 0, 1] },
    { id: 'beat3', icon: '🦊', text: N('Győzd le Okos Ottót'), prog: () => [Math.min(1, st().levelWins[3] || 0), 1] },
    { id: 'tourney', icon: '⏱️', text: N('Játssz végig egy verseny-próbát'), prog: () => [Math.min(1, st().stats.tourney), 1] }
  ];

  /* ---------------- navigáció, fejléc ---------------- */
  let cleanup = [];
  let activeGame = null;
  SE.hooks.deferCelebrations = () => activeGame && ((activeGame.mode === 'tournament' && !activeGame.over) || activeGame.mode === 'free');   // szabad játékban az eredménykártya alatt sem ünneplünk
  function go(fn, ...args) {
    document.body.classList.toggle('kinder', kinder());   // törlés / visszatöltés után is a mentett módnak megfelelő kinézet
    if (activeGame && !activeGame.over) { persist(activeGame); Brain.cancel(); }   // elhagyott játszma: a gép ne gondolkodjon tovább
    cleanup.forEach(f => { try { f(); } catch (e) { /* */ } });
    cleanup = [];
    SE.Speak.clear();
    activeGame = null;
    $$('.overlay:not(.blocker)').forEach(o => { if (o._off) o._off(); o.remove(); });
    view().innerHTML = '';
    window.scrollTo(0, 0);
    fn(...args);
    renderHeader();
    if (activeGame && !activeGame.over) Analyst.stop(); else Analyst.kick();
  }
  /* Téma: auto = a készülék beállítása, vagy kézzel világos / sötét (csak ezen az eszközön, böngészőtárolóban). */
  function getTheme() { try { const v = localStorage.getItem('sakkedzo-theme'); return v === 'light' || v === 'dark' ? v : 'auto'; } catch (e) { return 'auto'; } }
  function setTheme(v) { try { if (v === 'auto') localStorage.removeItem('sakkedzo-theme'); else localStorage.setItem('sakkedzo-theme', v); } catch (e) { } applyTheme(); }
  function applyTheme() { const v = getTheme(); if (v === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', v); }
  const themeIcon = () => ({ auto: '🌓', light: '☀️', dark: '🌙' }[getTheme()]);
  applyTheme();

  function renderHeader() {
    const s = st();
    const i = SE.levelIndex(s.xp);
    const L = SE.LEVELS[i], NX = SE.LEVELS[i + 1];
    const pct = NX ? Math.round(100 * (s.xp - L.xp) / (NX.xp - L.xp)) : 100;
    const streak = SE.streakNow();
    $('#hdr').innerHTML = `
      <button class="brand" data-go="home">${SE.pieceHtml(2)} ${T('Sakkedző')}</button>
      ${kinder() ? `<span class="streak kstars" title="⭐">⭐ ${s.kinder.stars}</span>` : ''}
      <div class="hdr-level"><span class="lvl-icon">${i < 6 ? SE.pieceHtml(i + 1) : L.icon}</span>
        <div class="xpwrap"><div class="xptext"><b>${esc(T(L.name))}</b> · ${s.xp} XP${NX ? ` · ${T('következő: {name} ({xp})', { name: esc(T(NX.name)), xp: NX.xp })}` : ''}</div>
        <div class="xpbar"><i style="width:${pct}%"></i></div></div></div>
      <span class="streak" title="${esc(T('Ennyi napja teljesíted a napi célt egymás után'))}">${T('🔥 {n} nap', { n: streak })}</span>
      <button class="hbtn" data-go="home" title="${esc(T('Főoldal'))}">🏠 <span class="hb-t">${T('Főoldal')}</span></button>${!kinder() && !(activeGame && !activeGame.over) ? `<button class="hbtn" id="modebtn" title="${esc(T('Óvodás mód'))}">🧸</button>` : ''}${SE.Speak.supported ? `<button class="hbtn" id="speakbtn" aria-pressed="${speechOn()}" title="${esc(T('Felolvasás'))}">${speechOn() ? '🔊' : '🔇'}</button>` : ''}<button class="hbtn" id="themebtn" title="${esc(T('Téma'))}">${themeIcon()}</button>${activeGame && !activeGame.over ? '' : `<button class="hbtn" id="langbtn" title="${esc(T('Nyelv'))}">🌐 ${SE.lang().toUpperCase()}</button>`}`;
    $$('[data-go="home"]', $('#hdr')).forEach(b => b.onclick = () => go(home));
    if ($('#themebtn')) $('#themebtn').onclick = () => { const o = ['auto', 'light', 'dark']; setTheme(o[(o.indexOf(getTheme()) + 1) % 3]); renderHeader(); };
    if ($('#langbtn')) $('#langbtn').onclick = langPicker;
    if ($('#modebtn')) $('#modebtn').onclick = () => applyMode('kinder');
    if ($('#speakbtn')) $('#speakbtn').onclick = () => {
      st().settings.speak = !st().settings.speak;
      save();
      if (st().settings.speak) { const b = $('#bubble'); if (b && SE.Speak.text) SE.Speak.say(SE.Speak.text, SE.lang(), true); else SE.Speak.say(T('Felolvasás'), SE.lang(), true); } else SE.Speak.stop();
      renderHeader();
    };
  }
  SE.hooks.onXP = renderHeader;

  function back(label, fn) {
    const b = document.createElement('div');
    b.className = 'backlink';
    b.innerHTML = `<button class="btn secondary small">← ${label || T('Vissza')}</button>`;
    b.firstChild.onclick = () => go(fn || home);
    return b;
  }

  /* ---------------- FŐOLDAL ---------------- */
  function home() {
    if (kinder()) { kinderHome(); return; }
    const s = st();
    const d = SE.touchDaily();
    const name = s.settings.childName ? esc(s.settings.childName) : T('Sakkbajnok');
    const tr = trainingState();
    const trSteps = [T('5 feladvány'), T('1 megnyitás'), T('1 játszma')];
    let countdown = '';
    if (s.settings.tournamentDate) {
      const dd = SE.daysBetween(SE.today(), s.settings.tournamentDate);
      if (dd > 0) countdown = `<div class="countdown">${T('🏆 Még {n} nap a versenyig!', { n: dd })}</div>`;
      else if (dd === 0) countdown = `<div class="countdown">${T('🏆 Ma van a verseny! Sok sikert! 🍀 Ne felejtsd: mielőtt a bábuhoz nyúlsz, nézd meg, mit támad az ellenfél!')}</div>`;
    }
    const questsHtml = QUESTS.map(q => {
      const [a, b] = q.prog();
      const done = a >= b;
      return `<div class="quest ${done ? 'done' : ''}"><span class="qi">${done ? '✅' : q.icon}</span><span class="qt">${esc(T(q.text))}</span><span class="muted small">${Math.min(a, b)}/${b}</span></div>`;
    }).join('');
    const ph = PHASES[s.phase];
    view().innerHTML = `
      <div class="hero"><div class="hero-owl" aria-hidden="true">🦉</div><div><h1>${T('Szia, {name}! 👋', { name })}</h1>${countdown}</div></div>
      ${SE.storageOk() ? '' : ('<p class="notice bad">' + T('⚠️ Ebben a böngészőben nem működik a mentés. A haladás a bezáráskor elveszhet.') + '</p>')}
      ${finalDays() ? ('<p class="notice">' + T('🏆 A verseny előtti napokban már nincs új anyag: ismételj, játssz sokat, és bízz magadban! 💪') + '</p>') : ''}
      <div class="grid cols section">
        <div class="card">
          <h3>${T('🎯 Mai cél')}</h3>
          <p class="small">${T('Feladványok: <b>{a}/5</b> · Játszma: <b>{b}/1</b>', { a: Math.min(d.puzzles, 5), b: Math.min(d.games, 1) })} ${d.done ? `· <span class="tag green">${T('Kész! 🎉')}</span>` : ''}</p>
          <div class="progress"><i style="width:${Math.round(100 * (Math.min(d.puzzles, 5) + Math.min(d.games, 1) * 5) / 10)}%"></i></div>
          <p class="small muted" style="margin-top:8px">${T('Ha minden nap teljesíted, nő a 🔥 sorozatod. Hetente egy kihagyott nap nem nullázza le.')}</p>
        </div>
        <div class="card">
          <h3 id="phhead">${T('🦉 A bagoly most így segít')}</h3>
          <p><span class="tag blue" id="phname">${esc(T(ph.name))}</span></p>
          <p class="small" id="phdesc">${esc(T(ph.desc))}</p>
          <div class="phase-steps" role="group" aria-labelledby="phhead">${PHASE_ORDER.map(p => `<button type="button" data-ph="${p}" aria-pressed="${p === s.phase}"${p !== s.phase && (p === 'D' || s.phase === 'D') ? ' aria-disabled="true">🔒 ' : '>'}${esc(T(PHASES[p].short))}</button>`).join('')}</div>
        </div>
      </div>
      <div class="grid tiles section" id="tiles"></div>
      <div class="card section"><h3>${T('🏆 Verseny-küldetések')}</h3>${questsHtml}</div>`;
    // a gyerek maga válthat Segítő/Kérdező/Önálló között; a Verseny módot csak a szülő kapcsolja be és ki
    $$('.phase-steps [data-ph]').forEach(b => b.onclick = () => {
      const p = b.dataset.ph, x = st();
      if (p === x.phase) return;
      if (p === 'D' || x.phase === 'D') { toast(T('🔒 A Verseny módot csak a szülő tudja be- és kikapcsolni.')); return; }
      x.phase = p;
      x.phaseStats = { games: 0, good: 0, bad: 0 };
      const saved = save();
      $('#phname').textContent = T(PHASES[p].name);
      $('#phdesc').textContent = T(PHASES[p].desc);
      $$('.phase-steps [data-ph]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.ph === p)));
      if (saved) toast(T('{mode} bekapcsolva! A következő új játszmától érvényes. 🦉', { mode: T(PHASES[p].name) }));
      else toast(T('A mód most érvényes, de nem sikerült elmenteni.'), 'bad');
    });
    const tiles = [];
    const practice = Object.entries(s.reviewPractice).find(([, task]) => typeof task?.date === 'string' && SE.daysBetween(task.date, SE.today()) > 0);
    if (practice) tiles.push({ ico: '🔁', t: T('Emlékszel még?'), d: T('Ismerős veszély egy új állásban.'), fn: () => startReviewFollowup(...practice) });
    if (s.currentGame) tiles.push({ big: true, ico: '▶️', t: T('Folytatás'), d: T('Folytasd a félbehagyott játszmát!') + (s.currentGame.mode === 'train' && PHASES[s.currentGame.phase] ? ' (' + esc(T(PHASES[s.currentGame.phase].name)) + ')' : ''), fn: () => go(startGame, { resume: s.currentGame }) });
    tiles.push({ big: !!s.freeGame, ico: '🎮', t: T('Csak játszom'), d: s.freeGame ? T('Folytasd a játszmádat!') : T('Senki nem szól közbe. Indulhat a játszma!'), fn: () => go(startFree) });
    tiles.push({ big: !s.currentGame, ico: '📅', t: T('Napi edzés'), d: tr.step >= 3 ? T('Mára kész! Holnap új jön. ✅') : T('Lépés {a}/3: {what}', { a: tr.step + 1, what: trSteps[tr.step] }), fn: () => runTraining() });
    tiles.push({ ico: '♟️', t: T('Játék a gép ellen'), d: T('Válassz ellenfelet, és játssz!'), fn: () => go(gameSetup) });
    const lesson = nextLesson();
    tiles.push({ big: !!lesson, ico: '🔍', t: T('Saját játékom fejlesztése'), d: lesson ? T('Új feladat vár a saját játszmádból! ⭐') : T('Egy pillanat a játszmádból: mi lett volna jobb?'), fn: () => go(ownGames) });
    const ns = nextSchoolStep();
    tiles.push({ big: !!ns && !s.currentGame, ico: '🏫', t: T('Megnyitás-iskola'), d: ns ? T('Következik: {name}', { name: T(ns.name) }) : T('Kész! ✅ Ismételhetsz bármikor.'), fn: () => go(schoolView) });
    tiles.push({ ico: '🦊', t: T('Ravasz trükkök'), d: T('Kezdő csapdák: megnézed, gyakorlod, aztán játszmában is kipróbálod!'), fn: () => { trapFromHome = true; go(trapList); } });
    tiles.push({ ico: '📖', t: T('Megnyitás-edző'), d: T('Gyakorold a saját tervedet (és a haladó vonalakat).'), fn: () => go(openingsList) });
    tiles.push({ ico: '🧩', t: T('Feladványok'), d: T('Ingyen bábu, mentés, villa, matt.'), fn: () => go(puzzleMenu) });
    tiles.push({ ico: '♔', t: T('Végjátékok'), d: T('Gyalogvégjáték és mattolás.'), fn: () => go(endgameMenu) });
    tiles.push({ ico: '📋', t: T('Verseny-kisokos'), d: T('Mire figyelj a versenyen?'), fn: () => tournamentTips() });
    tiles.push({ ico: '🏅', t: T('Jelvényeim'), d: T('{a}/{b} jelvény', { a: Object.keys(s.badges).length, b: SE.BADGES.length }), fn: () => go(badgesView) });
    tiles.push({ ico: '👨‍👩‍👧', t: T('Szülőknek'), d: T('Haladás, beállítások, mentés.'), fn: () => parentGate() });
    const box = $('#tiles');
    for (const t of tiles) {
      const el = document.createElement('button');
      el.className = 'tile' + (t.big ? ' big' : '');
      el.innerHTML = `<span class="ico">${t.ico}</span><span class="t">${t.t}</span><span class="d">${t.d}</span>`;
      el.onclick = t.fn;
      box.appendChild(el);
    }
  }

  function tournamentTips() {
    modal({
      title: T('📋 Verseny-kisokos'),
      body: `<ol>
        <li>${T('<b>Kezdés:</b> köszönj, és fogj kezet az ellenfeleddel.')}</li>
        <li>${T('<b>Érintett bábu lép:</b> amelyik saját bábudat megérinted, azzal lépned kell (ha tudsz vele szabályosan lépni).')}</li>
        <li>${T('<b>Egy kézzel lépj,</b> és az órát is azzal a kézzel nyomd meg, amelyikkel léptél.')}</li>
        <li>${T('<b>Mielőtt a bábuhoz nyúlsz, 2 kérdés:</b> Mit támad most az ellenfél? Ha ezt lépem, mit üthet le?')}</li>
        <li>${T('<b>Ne kapkodj!</b> Ha találtál egy jó lépést, keress egy még jobbat. Van időd!')}</li>
        <li>${T('<b>Ha valami nem stimmel</b> (például szerinted szabálytalan volt a lépés), ne vitatkozz: állítsd meg az órát, és tedd fel a kezed, hogy jöjjön a versenybíró.')}</li>
        <li>${T('<b>Ne add fel könnyen!</b> Az ellenfél is hibázhat.')}</li>
        <li>${T('<b>A játszma végén</b> fogj kezet, és rakjátok vissza a bábukat a helyükre.')}</li>
        <li>${T('<b>Két forduló között</b> igyál vizet, egyél valamit, és felejtsd el az előző játszmát – a következő tiszta lappal indul! 💪')}</li>
      </ol>`,
      buttons: [{ label: T('Értem! 👍') }]
    });
  }

  /* ---------------- NAPI EDZÉS ---------------- */
  function trainingState() {
    const t = SE.today();
    if (st().training.date !== t) st().training = { date: t, step: 0, puzzles: 0 };
    return st().training;
  }
  function runTraining() {
    const tr = trainingState();
    if (tr.step === 0 && tr.puzzles >= 5) { trainingAdvance(0, true); return runTraining(); }
    if (tr.step === 0) go(puzzleRun, 'mix', { training: true });
    else if (tr.step === 1) {
      const ns = finalDays() ? null : nextSchoolStep();
      if (ns) openStep(ns, { training: true });
      else if (finalDays() && !SE.OPENING_LINES.some(l => l.core && lineStars(l.id) >= 1)) { trainingAdvance(1, true); runTraining(); }
      else go(openingTrainer, pickTrainingLine(), { training: true });
    }
    else if (tr.step === 2) go(gameSetup, { training: true });
    else modal({ cls: 'win', title: T('Mára kész vagy! ✅'), body: ('<div class="bigemoji">🌟</div><p>' + T('A mai edzést már befejezted. Játszhatsz még szabadon, vagy pihenj – holnap új edzés vár!') + '</p>') });
  }
  function trainingAdvance(fromStep, silent) {
    const tr = trainingState();
    if (tr.step !== fromStep) return false;
    tr.step++;
    save();
    if (silent) { if (tr.step === 3) addXP(20, T('Napi edzés kész!')); return true; }
    if (tr.step === 3) {
      addXP(20, T('Napi edzés kész!'));
      modal({ cls: 'win', title: T('Napi edzés kész! 🎉'), body: ('<div class="bigemoji">🏆</div><p>' + T('Ügyes voltál! Holnap folytatjuk.') + '</p>'), buttons: [{ label: T('Főoldal'), onClick: () => go(home) }] });
    } else {
      const next = tr.step === 1 ? T('Most jöhet egy megnyitás! 📖') : T('Végül egy játszma a gép ellen! ♟️');
      modal({ cls: 'win', title: T('Szuper! ✅'), body: `<p>${next}</p>`, buttons: [{ label: T('Tovább'), onClick: () => runTraining() }, { label: T('Majd később'), cls: 'secondary', onClick: () => go(home) }] });
    }
  }
  /* A legkevésbé tudott vonal; egyenlőségnél a legrégebben gyakorolt (ismétlés). Az utolsó napokban csak ismétlés. */
  function pickTrainingLine() {
    let core = SE.OPENING_LINES.filter(l => l.core);
    if (finalDays()) { const known = core.filter(l => lineStars(l.id) >= 1); if (known.length) core = known; }
    const stars = l => lineStars(l.id);
    const last = l => (st().openings[l.id] || {}).last || '';
    core.sort((a, b) => stars(a) - stars(b) || (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0));
    const top = core.filter(l => stars(l) === stars(core[0]) && last(l) === last(core[0]));
    return top[Math.floor(Math.random() * top.length)].id;
  }

  /* ---------------- JÁTÉK BEÁLLÍTÁS ---------------- */
  function gameSetup(opts) {
    opts = opts || {};
    const s = st();
    const rec = s.rec.bot || 1;
    let color = 'r', bot = (s.settings.autoLevel !== false && !opts.preBot) ? 'auto' : (opts.preBot || rec), mode = 'train';
    const clock = s.settings.clock || '15+5';
    view().appendChild(back());
    const c = document.createElement('div');
    c.innerHTML = `
      <h1>${T('Játék a gép ellen')} ${opts.training ? ('<span class="tag">' + T('Napi edzés') + '</span>') : ''}</h1>
      <div class="card"><h3>${T('Milyen színnel játszol?')}</h3>
        <div class="row" id="colors">
          <button class="tile" data-c="w"><span class="ico">♔</span><span class="t">${T('Világos')}</span></button>
          <button class="tile" data-c="b"><span class="ico">♚</span><span class="t">${T('Sötét')}</span></button>
          <button class="tile sel" data-c="r"><span class="ico">🎲</span><span class="t">${T('Véletlen')}</span></button>
        </div></div>
      <div class="card section"><h3>${T('Ki legyen az ellenfél?')}</h3><div class="grid tiles" id="bots"></div></div>
      <div class="card section"><h3>${T('Hogyan játszunk?')}</h3>
        <div class="row" id="modes">
          <button class="tile sel" data-m="train"><span class="ico">🦉</span><span class="t">${T('Edzés')}</span><span class="d">${esc(T(PHASES[s.phase].name))}: ${esc(T(PHASES[s.phase].desc))}</span></button>
          <button class="tile" data-m="tournament"><span class="ico">⏱️</span><span class="t">${T('Verseny-próba')}</span><span class="d">${clock !== '0' ? T('Mint a versenyen: érintett bábu lép, nincs segítség, óra: {m} perc + {s} mp.', { m: esc(clock.split('+')[0]), s: esc(clock.split('+')[1] || '0') }) : T('Mint a versenyen: érintett bábu lép, nincs segítség.')}</span></button>
        </div></div>
      <div class="section"><button class="btn accent big" id="start">${T('Indulhat a játszma! ▶')}</button></div>`;
    view().appendChild(c);
    const botBox = $('#bots');
    {
      const el = document.createElement('button');
      el.className = 'tile' + (bot === 'auto' ? ' sel' : '');
      el.dataset.b = 'auto';
      el.innerHTML = `<span class="ico">🎚️</span><span class="t">${T('Automatikus')}</span><span class="d">${T('A gép ereje magától igazodik hozzád: ha nyersz, erősebb lesz, ha veszítesz, gyengébb. Játék közben is egy kicsit.')}</span>
        <span><span class="tag green">${T('Ajánlott')}</span> <span class="tag blue">${T('Szint: {n}/100', { n: Math.round(recSkill(s)) })}</span></span>`;
      botBox.appendChild(el);
    }
    for (const i of BOT_ORDER) {
      const b = BOTS[i];
      const wins = s.levelWins[i] || 0;
      const el = document.createElement('button');
      el.className = 'tile' + (i === bot ? ' sel' : '');
      el.dataset.b = i;
      el.innerHTML = `<span class="ico">${b.emoji}</span><span class="t">${i <= 5 ? i + '. ' : '🃏 '}${esc(T(b.name))}</span><span class="d">${esc(T(b.desc))}</span>${b.trick ? ('<span><span class="tag blue">' + T('Megnyitás-gyakorlás') + '</span></span>') : ''}
        <span>${i === rec ? ('<span class="tag green">' + T('Ajánlott') + '</span> ') : ''}${wins ? `<span class="tag">${T('Legyőzted {n}×', { n: wins })}</span>` : ''}</span>`;
      botBox.appendChild(el);
    }
    const pick = (box, attr, cb) => $$('button', box).forEach(b => b.onclick = () => { $$('button', box).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); cb(b.dataset[attr]); });
    pick($('#colors'), 'c', v => color = v);
    pick(botBox, 'b', v => bot = v === 'auto' ? 'auto' : +v);
    pick($('#modes'), 'm', v => mode = v);
    $('#start').onclick = () => {
      const kid = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
      const begin = () => go(startGame, bot === 'auto' ? { mode, kid, bot: botForSkill(recSkill(st())), auto: true, training: !!opts.training } : { mode, kid, bot, training: !!opts.training });
      newGameGuard(begin);
    };
  }

  /* Félbehagyott játszmánál előbb rákérdezünk, mielőtt az új felülírja. */
  function newGameGuard(begin) {
    if (st().currentGame) modal({ cls: 'ask', title: T('Van egy félbehagyott játszmád'), body: ('<p>' + T('Ha újat kezdesz, a félbehagyott játszma elvész. Mit szeretnél?') + '</p>'),
      buttons: [{ label: T('Folytatom a régit'), cls: 'good', onClick: () => go(startGame, { resume: st().currentGame }) }, { label: T('Új játszma'), cls: 'secondary', onClick: begin }] });
    else begin();
  }

  /* ---------------- JÁTSZMA ---------------- */
  function parseClock(c) { if (!c || c === '0') return null; const [m, i] = c.split('+').map(Number); return { ms: m * 60000, inc: (i || 0) * 1000 }; }

  function startGame(cfg) {
    Brain.warm();   // a worker előre elindul, így az első gépi lépés nem vár rá
    let g;
    if (cfg.resume) {
      g = Object.assign({}, cfg.resume);
      g.records = g.records || [];
    } else {
      const tour = cfg.mode === 'tournament';
      const ck = tour ? parseClock(st().settings.clock) : null;
      g = {
        id: Date.now(), created: SE.today(), mode: cfg.mode, kid: cfg.kid, bot: cfg.bot,
        startFen: cfg.startFen || SE.START_FEN, moves: [], records: [],
        phase: tour ? 'D' : ((cfg.mode === 'endgame' || cfg.mode === 'pawn' || cfg.mode === 'develop') ? (st().phase === 'D' ? 'C' : st().phase) : st().phase),
        hintsUsed: 0, takebacks: 0, endgameId: cfg.endgameId || null, lessonId: cfg.lessonId || null, training: !!cfg.training,
        warnedPlies: [], undonePlies: [],
        trap: cfg.trap || null, auto: !!cfg.auto, autoKind: cfg.auto ? (kinder() ? 'kinder' : 'rec') : null,
        clockMs: ck ? ck.ms : null, botClockMs: ck ? ck.ms : null, clockInc: ck ? ck.inc : 0
      };
    }
    g.kidColor = g.kid === 'w' ? WHITE : BLACK;
    if (kinder() && g.mode === 'train' && !(cfg.resume && g.autoKind !== 'kinder')) g.phase = 'A';   // az iskolásként elkezdett játszma megtartja a fokozatát
    if (g.mode === 'tournament') {
      g.phase = 'D';
      if (g.clockMs != null && g.botClockMs == null) g.botClockMs = (parseClock(st().settings.clock) || parseClock('15+5')).ms;
      $$('.toast.xp').forEach(t => t.remove());
    }
    g.lesson = g.mode === 'pawn' ? PAWN_LESSONS.find(l => l.id === g.lessonId) : null;
    g.botCfg = (g.mode === 'endgame' || g.mode === 'pawn') ? { depth: 4, timeMs: 900 } : BOTS[g.bot].cfg;
    if (BOTS[g.bot] && BOTS[g.bot].trick && !g.trick) { const plans = TRICKS[g.kid === 'w' ? 'b' : 'w']; g.trick = { plan: plans[Math.floor(Math.random() * plans.length)], i: 0 }; }
    g.book = (g.mode === 'endgame' || g.mode === 'pawn') ? new Map() : SE.buildBook(SE, g.kid);
    const trap = g.trap && SE.trapById(g.trap.id);
    if (!trap) g.trap = null;
    g.trapMap = trap ? SE.buildTrap(SE, trap, !!g.trap.defend) : null;
    if (trap && !g.moves.length) g.pendingBubble = { text: T('🦊 Kezdj úgy, ahogy a trükknél tanultad! Minden lépés után nézd meg: hibázott az ellenfél? Lehet, hogy most jól védekezik.'), kind: 'tip' };
    rebuild(g);
    if (!g.askedPositions && g.phase === 'B' && g.warnedPly === g.moves.length) g.askedPositions = [g.pos.key()];
    activeGame = g;
    persist(g);
    renderGameView(g);
    if (checkEnd(g)) return;
    if (checkFlag(g)) return;
    if (g.awaitingClock) {
      g.clockStart = Date.now();
      showHandoff(g);
    } else if (g.pos.turn === g.kidColor) kidTurn(g);
    else computerMove(g);
  }

  /* Állás újraépítése a lépésekből (folytatás és visszalépés után). */
  function rebuild(g) {
    g.pos = new Position(g.startFen);
    g.sans = [];
    g.reps = new Map();
    g.opening = SE.newOpeningCtx();
    if (g.mode === 'develop') g.dev = { center: 0, minors: [], castled: false };
    g.lastMove = null;
    const bump = () => { const k = g.pos.key(); g.reps.set(k, (g.reps.get(k) || 0) + 1); };
    bump();
    for (const u of g.moves) {
      const m = g.pos.moveFromUci(u);
      if (!m) break;
      if (!isFree(g) && g.pos.turn === g.kidColor) { SE.openingFeedback(g.opening, g.pos, m, false); if (g.mode === 'develop') devScore(g, g.pos, m, true); }
      g.sans.push(g.pos.san(m, 'hu'));
      g.pos.make(m);
      g.lastMove = m;
      bump();
    }
    g.an = null;
  }
  function persist(g) {
    if (g.over || g.mode === 'endgame' || g.mode === 'pawn' || g.mode === 'develop') return;
    if (isFree(g)) {
      freeHome(g.profile).freeGame = { id: g.id, created: g.created, mode: 'free', profile: g.profile, kid: g.kid, level: g.level, startFen: g.startFen, moves: g.moves.slice() };
      return save();
    }
    st().currentGame = {
      id: g.id, created: g.created, mode: g.mode, kid: g.kid, bot: g.bot, startFen: g.startFen, moves: g.moves.slice(),
      records: g.records, phase: g.phase, hintsUsed: g.hintsUsed, takebacks: g.takebacks, endgameId: g.endgameId,
      training: g.training, clockMs: clockLeft(g, true), botClockMs: clockLeft(g, false), clockInc: g.clockInc,
      awaitingClock: !!g.awaitingClock, moveXp: g.moveXp || 0,
      warned: g.warned || 0, warnedPly: g.warnedPly, undone: g.undone || 0, warnedPlies: g.warnedPlies, undonePlies: g.undonePlies, xpPlies: g.xpPlies || [], savedXp: g.savedXp || 0, savedXpPly: g.savedXpPly,
      reminded: g.reminded || [], askedPositions: g.askedPositions || [], assistedPly: g.assistedPly, rethinkPly: g.rethinkPly,
      lockSq: g.lockSq, lockPly: g.lockPly, patient: g.patient || 0, patientHinted: !!g.patientHinted, auto: !!g.auto, autoKind: g.autoKind || null,
      trick: g.trick || null, trap: g.trap || null, devNoted: !!g.devNoted, oppDev: !!g.oppDev, planEndNoted: !!g.planEndNoted
    };
    return save();
  }

  function renderGameView(g) {
    const isEnd = g.mode === 'endgame' || g.mode === 'pawn';
    const eg = g.mode === 'endgame' ? ENDGAMES.find(e => e.id === g.endgameId) : g.lesson;
    const opp = isEnd ? { emoji: '🤖', name: T('Gép király') } : BOTS[g.bot];
    const ph = g.phase;
    const tour = g.mode === 'tournament';
    view().innerHTML = `
      <div class="game gm">
        <div><div class="boardhost" id="bh"></div></div>
        <div class="side">
          <div class="card opp"><span class="av">${opp.emoji}</span><div><div class="nm">${esc(T(opp.name))}${g.auto ? ` <span class="tag blue" id="lvl" title="${esc(T('Automatikus nehézség'))}">🎚️ ${Math.round(skillNow(g))}</span>` : ''}</div>
            <div class="thinking" id="think"></div><div class="bag" id="bag" role="img" hidden></div></div>
            <div class="right"><span class="tag blue phasebadge">${isEnd ? esc(T(eg.name)) : g.mode === 'develop' ? T('⭐ Fejlődési verseny') : esc(T(PHASES[ph].name))}</span>${g.trap ? ` <span class="tag">${T('🦊 Trükk')}</span>` : ''}</div></div>
          ${tour ? `<div class="card row tournament-clock">
            ${g.clockMs != null ? `<div><b>${T('Te')}</b><span class="clock" id="kidclock"></span></div><div><b>${T('Ellenfél')}</b><span class="clock" id="botclock"></span></div>` : ''}
            <button class="btn accent" id="pressclock" disabled>${T('Óra ⏱')}</button></div>` : ''}
          ${g.mode === 'develop' ? '<div class="card" id="devstars"></div>' : ''}
          <div class="coach">${tour ? '' : '<span class="owl">🦉</span>'}<div class="bubble" id="bubble"></div></div>
          <div class="ritual" id="ritual" role="img" hidden title="${esc(T('Kéz az ölbe, szem a táblán'))}" aria-label="${esc(T('Kéz az ölbe, szem a táblán'))}"><span>🙌</span><i>➜</i><span>👀</span><i>➜</i><span>🧐</span><i>➜</i><span>♟️</span></div>
          <div class="moves" id="moves"></div>
          <div class="row ctl">
            ${ph === 'A' || ph === 'B' ? `<button class="btn small accent" id="hint"${kt(T('🆘 Segíts!'))}>${kl(T('🆘 Segíts!'))}</button><button class="btn small secondary" id="undo"${kt(T('↩️ Visszalépés'))}>${kl(T('↩️ Visszalépés'))}</button>` : ''}
            <button class="btn small secondary" id="resign"${kt(T('🏳️ Feladom'))}>${kl(T('🏳️ Feladom'))}</button>
            <button class="btn small secondary" id="leave"${kt(T('⏸️ Szünet'))}>${kl(T('⏸️ Szünet'))}</button>
          </div>
        </div>
      </div>`;
    const board = new Board($('#bh'));
    g.board = board;
    cleanup.push(() => board.destroy());
    board.orient = g.kidColor;
    board.kidColor = g.kidColor;
    board.touchMove = ph === 'D';
    board.showTargets = board.showCheck = !tour;
    board.onLockedTry = () => { toast(T('Érintett bábu lép! Ezzel a bábuval kell lépned.'), 'bad'); sound.wrong(); };
    board.onLock = s => { g.lockSq = s; g.lockPly = g.moves.length; persist(g); };
    board.onMove = m => onKidMove(g, m);
    board.setPos(g.pos, g.lastMove);
    renderMoves(g);
    if (tour) $('#pressclock').onclick = () => pressClock(g);
    if ($('#hint')) $('#hint').onclick = () => giveHint(g);
    if ($('#undo')) $('#undo').onclick = () => takeback(g);
    $('#resign').onclick = () => { dropWarn(g); g.resignDialog = modal({
      cls: 'ask', title: T('Biztosan feladod?'), body: ('<p>' + T('Egy versenyen ne add fel könnyen – az ellenfél is hibázhat! Gyakorlásnál azért újrakezdheted, ha szeretnéd.') + '</p>'),
      buttons: [{ label: T('Inkább játszom tovább'), cls: 'secondary' }, { label: T('Feladom'), cls: 'danger', onClick: () => {
        if (!checkFlag(g)) endGame(g, { over: true, winner: g.kidColor ^ 1, reason: 'resign' });
      } }]
    }); };
    if (isEnd || g.mode === 'develop') {
      $('#leave').textContent = T('🚪 Kilépés');
      $('#leave').onclick = () => go(g.mode === 'develop' ? schoolView : endgameMenu);
    } else $('#leave').onclick = () => {
      dropWarn(g);
      g.thinkTk = (g.thinkTk || 0) + 1; Brain.cancel();
      const ok = persist(g);
      go(home);
      if (ok) toast(T('A játszma elmentve – a főoldalon folytathatod.'));
      else toast(T('⚠️ A mentés nem sikerült ebben a böngészőben – a játszma bezáráskor elveszhet.'), 'bad');
    };
    if (g.mode === 'develop') renderDevStars(g);
    g.bagShown = bagOn(g) ? bagLosses(g).length : 0;
    renderBag(g, true);
    if (isEnd) {
      g.lessonTip = (g.lesson ? `<b>${g.lesson.goal === 'win' ? T('🎯 Cél: vidd be a gyalogot, és legyen belőle vezér!') : T('🎯 Cél: állítsd meg a gyalogot! (Ha {n} lépésig kitartasz, sikerült.)', { n: PAWN_HOLD })}</b><br>` : '') + esc(T(eg.tip));
      setBubble(g.lessonTip, 'tip');
    }
    if (g.clockMs != null) {
      const iv = setInterval(() => { renderClocks(g); checkFlag(g); }, 100);
      cleanup.push(() => clearInterval(iv));
      renderClocks(g);
    }
  }

  /* Felolvasás: a bagoly buborékának szövege kimondható alakban (bábunevek, szavas jelölés). */
  /* Az ellenfél zsákja: a gépnek ingyen odaadott bábuk (olvasás nélkül látszik, mi vész el, ha a gyerek ottfelejt valamit). */
  function bagLosses(g) {
    const l = SE.freeLosses(g.startFen, g.moves, g.kidColor), t = g.trap && SE.trapById(g.trap.id);
    const n = t && t.bait ? t.setup.split(' ').length : 0;
    if (n && g.moves[n - 1] === t.bait && g.moves[n] === t.mistake) { const i = l.findIndex(p => typeOf(p) === SE.QUEEN); if (i >= 0) l.splice(i, 1); }   // a szándékos vezéráldozat nem ottfelejtett bábu
    return l;
  }
  function bagOn(g) { return (g.mode === 'train' || g.mode === 'develop') && g.phase !== 'D'; }
  function renderBag(g, quiet) {
    const el = $('#bag');
    if (!el) return;
    const bag = bagOn(g) ? bagLosses(g) : [];
    const grew = bag.length > (g.bagShown || 0);
    g.bagShown = bag.length;
    el.hidden = !bag.length;
    el.setAttribute('aria-label', T('Ezeket vitte el az ellenfél'));
    el.title = T('Ezeket vitte el az ellenfél');
    el.innerHTML = '👜' + bag.map(p => SE.pieceHtml(p)).join('');
    if (grew && !quiet) {
      sound.warn();
      const av = $('.opp .av');
      if (av) { av.classList.remove('munch'); void av.offsetWidth; av.classList.add('munch'); }
      el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce');
    }
  }
  function speechOpts() {
    return {
      words: ['', T('Gyalog'), T('Huszár'), T('Futó'), T('Bástya'), T('Vezér'), T('Király')].map(w => w.toLowerCase()),
      takes: T('üt'), check: T('sakk'), mate: T('matt'), castleShort: T('sánc (rövid)'), castleLong: T('sánc (hosszú)'),
      letters: st().settings.notation === 'standard' ? SE.langInfo().letters : ''
    };
  }
  const speechOn = () => SE.Speak.supported && !!st().settings.speak;
  function speakText(text, force) {
    if (!SE.Speak.supported) return;
    const plain = SE.Speak.toSpeech(SE.kidText(text), speechOpts());
    if (force || st().settings.speak) SE.Speak.say(plain, SE.lang(), force);
    else SE.Speak.text = plain;      // némítva is megjegyezzük, hogy a visszakapcsolás a látható szöveget mondja
  }
  /* A lépés „lejátszása” a táblán: a gyerek tervezett lépése, majd az ellenfél válasza (ütés / matt). pos: a lépés ELŐTTI állás. */
  function demoSteps(pos, m, reply) {
    const steps = [{ from: m.from, to: m.to, piece: m.piece, keep: true, gone: !!m.captured }];
    if (reply) {
      const q = pos.clone(); q.make(m); q.make(reply);
      const mated = q.inCheck() && q.legalMoves().length === 0;
      const kingSq = typeOf(m.piece) === KING ? m.to : pos.kings[colorOf(m.piece)];
      steps.push({ from: reply.from, to: reply.to, piece: reply.piece, capture: !!reply.captured, hit: mated ? kingSq : (reply.captured ? reply.to : null), burst: mated ? '👑💥' : '💥' });
    }
    return steps;
  }
  /* Képes összefoglaló a figyelmeztetéshez: ki üti le kit (olvasás nélkül is érthető). */
  function visBlunder(g, ex, m) {
    const P = SE.pieceHtml, r = ex.reply;
    if (!r) return '<span class="vis">⚠️</span>';
    const mate = ex.kind === 'mate' || ex.kind === 'backrank';
    if (mate) return `<span class="vis">${P(r.piece)} <b>➜</b> ${P(6 | (g.kidColor << 3))} 👑💥</span>`;
    if (ex.kind === 'fork') return `<span class="vis">${P(r.piece)} <b>➜</b> ❗❗</span>`;
    return `<span class="vis">${P(r.piece)} <b>➜</b> ${P(r.captured || ex.piece || m.piece)} 💥</span>`;
  }
  /* Újralejátszó gomb a buborékban (a 🔊 mellett). */
  function addDemoButton(fn) {
    const b = $('#bubble');
    const sp = b && b.querySelector('span[aria-live="off"]');
    if (!sp) return;
    sp.insertAdjacentHTML('afterbegin', `<button type="button" class="say demo" title="${esc(T('Mutasd újra'))}" aria-label="${esc(T('Mutasd újra'))}">🎬</button>`);
    sp.firstChild.onclick = fn;
  }
  let lastBubble = null;
  function setBubble(text, kind) {
    const b = $('#bubble');
    if (!b) return;
    lastBubble = { text, kind };
    b.className = 'bubble ' + (kind || '');
    b.innerHTML = SE.figs(SE.kidText(text));
    if (text) {
      b.insertAdjacentHTML('beforeend', `<span aria-live="off">${SE.Speak.supported ? `<button type="button" class="say" title="${esc(T('Olvasd fel újra'))}" aria-label="${esc(T('Olvasd fel újra'))}">🔊</button>` : ''}</span>`);
      if (SE.Speak.supported) { b.lastChild.firstChild.onclick = () => speakText(text, true); speakText(text, false); }
    }
  }
  /* Lépéslista: sorszám és lépések; a bábu-képecske nagyobb betűvel jelenik meg. */
  function movesHtml(sans, num, white, cur, strip) {
    let html = '';
    sans.forEach((s, i) => {
      if (white || i === 0) html += `<span class="mn">${num}.${white ? '' : '..'}</span>`;
      html += `<span class="mv ${i === cur ? 'cur' : ''}">${SE.figs(esc(strip ? SE.stripCheck(s) : s))}</span>`;
      if (!white) num++;
      white = !white;
    });
    return html;
  }
  function renderMoves(g) {
    const box = $('#moves');
    if (!box) return;
    const start = new Position(g.startFen);
    box.innerHTML = movesHtml(g.sans, start.fullmove, start.turn === WHITE, g.sans.length - 1, g.mode === 'tournament' && !g.over) ||
      `<span class="muted">${T('Még nincs lépés.')}</span>`;
    box.scrollTop = box.scrollHeight;
  }
  function kidClockActive(g) { return g.awaitingClock || g.pos.turn === g.kidColor; }
  function clockLeft(g, kid, now = Date.now()) {
    const ms = kid ? g.clockMs : g.botClockMs;
    if (ms == null) return null;
    return Math.max(0, ms - (g.clockStart != null && kid === kidClockActive(g) ? now - g.clockStart : 0));
  }
  /* A gép elemzésének ideje (a lépés után, szinkron) ne a gyerek óráját fogyassza. */
  function refundClock(g, t0) { if (g.clockStart != null) g.clockStart += Date.now() - t0; }
  function settleClock(g, increment = 0, now = Date.now()) {
    if (g.clockMs == null) return;
    const kid = kidClockActive(g);
    g[kid ? 'clockMs' : 'botClockMs'] = clockLeft(g, kid, now) + increment;
    g.clockStart = null;
  }
  function checkFlag(g, now = Date.now()) {
    if (activeGame !== g || g.over || g.clockMs == null || clockLeft(g, kidClockActive(g), now) > 0) return false;
    const flagged = kidClockActive(g) ? g.kidColor : g.kidColor ^ 1;
    const canMate = g.pos.hasMatingMaterial(flagged ^ 1);
    settleClock(g, 0, now);
    endGame(g, { winner: canMate ? flagged ^ 1 : -1, reason: canMate ? 'flag' : 'flagdraw', flagged });
    return true;
  }
  function renderClocks(g) {
    if (g.clockMs == null) return;
    const show = (id, kid) => {
      const el = $(id);
      const seconds = Math.ceil(clockLeft(g, kid) / 1000);
      el.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      el.classList.toggle('low', seconds < 60);
      el.classList.toggle('running', !g.over && kid === kidClockActive(g));
    };
    show('#kidclock', true);
    show('#botclock', false);
  }
  function showHandoff(g) {
    g.board.interactive = false;
    $('#pressclock').disabled = false;
    setBubble(T('Most nyomd meg az órát!'), '');
    renderClocks(g);
  }
  function pressClock(g) {
    if (activeGame !== g || g.over || !g.awaitingClock) return;
    const now = Date.now();
    if (checkFlag(g, now)) return;
    settleClock(g, g.clockInc, now);
    g.awaitingClock = false;
    $('#pressclock').disabled = true;
    computerMove(g, now);
    persist(g);
  }

  function rememberPrompt(g, kind) {
    const key = `${kind || 'tip'}:${g.moves.length}:${g.pos.key()}`;
    g.reminded = g.reminded || [];
    if (g.reminded.includes(key)) return false;
    g.reminded.push(key);
    return true;
  }

  /* „Kéz az ölbe, szem a táblán”: a lépés előtt ~2,6 mp-es, szavak nélküli rutin. A tábla halványul (kéz le), az ellenfél utolsó lépése villog
     (nézd meg, mit lépett), majd a saját bábuk ugrándoznak (nézd meg, mid van), és csak utána lehet lépni. A gyakorlás előrehaladtával ritkul. */
  /* Türelem-gyűrű: a tábla kerete PATIENCE_MS alatt lassan „feltöltődik”, a végén ⭐ villan: innentől jár a türelem-csillag a jó lépésért. */
  function ringStop(g) {
    clearTimeout(g.ringTimer);
    const w = g.board && g.board.wrap;
    if (!w) return;
    w.classList.remove('pg');
    const el = w.querySelector('.pring');
    if (el) el.remove();
  }
  function ringStart(g) {
    ringStop(g);
    if (!g.board || g.over || !(g.mode === 'train' || g.mode === 'develop') || g.phase === 'D' || g.assistedPly === g.moves.length) return;
    const w = g.board.wrap;
    void w.offsetWidth;
    w.classList.add('pg');
    g.ringTimer = setTimeout(() => {
      if (activeGame !== g || g.over) return;
      w.classList.remove('pg');
      const s = document.createElement('div');
      s.className = 'pring';
      s.textContent = '⭐';
      w.appendChild(s);
    }, PATIENCE_MS);
  }
  const RITUAL_MS = 2600;
  function startRitual(g) {
    ringStop(g);
    // előbb mindig letakarítjuk az előző (félbeszakadt) rutint: időzítők, osztályok, csík
    clearTimeout(g.ritualTimer); clearTimeout(g.ritualT2); clearTimeout(g.ritualT3);
    g.ritualId = (g.ritualId || 0) + 1;
    const strip = $('#ritual');
    if (strip) { strip.hidden = true; strip.classList.remove('run'); }
    if (g.board && g.board.wrap) g.board.wrap.classList.remove('rt-1', 'rt-2', 'rt-3');
    if (!strip || !g.board || !SE.ritualDue({ on: st().settings.ritual !== false, mode: g.mode, phase: g.phase, kidMoves: countKidMoves(g), assisted: g.assistedPly === g.moves.length })) return false;
    const board = g.board, w = board.wrap, id = g.ritualId;
    board.interactive = false;
    w.classList.toggle('kid-w', g.kidColor === WHITE);
    w.classList.toggle('kid-b', g.kidColor !== WHITE);
    strip.hidden = false;
    strip.classList.remove('run');
    void strip.offsetWidth;
    strip.classList.add('run');
    const step = n => { if (g.ritualId !== id) return; w.classList.remove('rt-1', 'rt-2', 'rt-3'); if (n) w.classList.add('rt-' + n); };
    step(1);
    g.ritualT2 = setTimeout(() => step(2), 900);
    g.ritualT3 = setTimeout(() => step(3), 1800);
    g.ritualTimer = setTimeout(() => {
      if (g.ritualId !== id) return;
      step(0);
      strip.hidden = true;
      strip.classList.remove('run');
      if (activeGame === g && !g.over && g.pos.turn === g.kidColor) { board.interactive = true; g.turnStart = Date.now(); ringStart(g); }   // a türelem a rutin UTÁN kezdődik
    }, RITUAL_MS);
    cleanup.push(() => { clearTimeout(g.ritualT2); clearTimeout(g.ritualT3); clearTimeout(g.ritualTimer); });
    return true;
  }
  /* Türelem-csillag: ha a gyerek legalább PATIENCE_MS ideig nézte a táblát, és a lépése nem hiba. */
  const PATIENCE_MS = 4000;
  function patienceStar(g, cls, ply) {
    if (!SE.patientMove({ mode: g.mode, phase: g.phase, kind: cls.kind, assistedPly: g.assistedPly, ply, turnStart: g.turnStart, now: g.moveAt || Date.now(), ms: PATIENCE_MS })) return;
    g.patient = (g.patient || 0) + 1;
    const s = st();
    s.stats.patient = (s.stats.patient || 0) + 1;
    if (kinder()) s.kinder.stars++;
    if (g.patient <= 5) gameMoveXP(g, 2, T('Türelem-csillag'));   // játszmánként legfeljebb 5-ször jár érte XP
    toast(T('⏳ Türelem-csillag! ⭐'), 'xp');
    sound.good();
    save();
    SE.checkBadges();
  }
  function noteWarning(g) {
    const te = g.trapMap && g.trapMap.kid.get(g.pos.key());
    if (te && te.phase !== 'setup') g.trap.helped = true;   // a bagoly a kulcsállásban szólt: ez már nem „segítség nélkül”
    const ply = g.moves.length;
    g.assistedPly = ply;
    if (g.warnedPly !== ply) {
      g.warned = (g.warned || 0) + 1;
      if (g.warnedPlies) g.warnedPlies.push(ply);
      g.warnedPly = ply;
    }
    persist(g);
  }

  function askBeforeMove(g, pend) {
    const te = g.trapMap && g.trapMap.kid.get(g.pos.key());
    if (te && te.phase === 'setup') return false;   // a trükk betanult kezdését ne szakítsa meg a veszély-kérdés
    if (!SE.selfCheckDue(g.phase, countKidMoves(g), st().phaseStats.good) || !rememberPrompt(g, 'ask')) return false;
    // sakkban a régi, szöveges kérdés marad; egyébként a gyerek MUTAT: koppint a veszélyben lévő bábuja, vagy 👍 (nincs veszély)
    if (g.pos.inCheck() || !g.an || !g.board) {
      const q = g.pos.inCheck() ? T('Először hárítsd el a sakkot!') : T('Mit támad most az ellenfél? Ha ezt lépem, mit üthet le?');
      setBubble(pend ? pend.text + '<br><br>🤔 ' + q : q, 'tip');
      if (pend) applyVis(g, pend.vis);
      persist(g);
      return true;
    }
    const board = g.board, dsq = g.an.danger.filter(x => x.gain >= 200).map(x => x.sq);
    const prefix = pend ? pend.text + '<br><br>' : '';
    let misses = 0, over = false;
    setBubble(prefix + T('🧐 Mit támad az ellenfél? Koppints arra a bábudra, amit le tudna ütni! Ha egyik sem veszélyben van, nyomd meg a 👍 gombot.'), 'tip');
    if (pend) applyVis(g, pend.vis);
    const row = $('.side .ctl');
    if (row) row.insertAdjacentHTML('afterbegin', `<button type="button" class="btn good" id="askok" title="${esc(T('Nincs veszély'))}" aria-label="${esc(T('Nincs veszély'))}">👍</button>`);
    const finish = () => { over = true; g.endAsk = null; board.onSquare = null; const b = $('#askok'); if (b) b.remove(); persist(g); };
    g.endAsk = () => { if (!over) finish(); };   // a „Segíts!” felfedi a választ: a veszélykeresés ilyenkor lezárul (találati XP nélkül)
    const showDanger = () => {
      board.clearMarks();
      dsq.forEach(s => board.mark(s, 'danger'));
      board.render();
      const tm = dsq.length ? SE.threatMove(g.pos, dsq[0]) : null;
      if (tm) board.demo([{ from: tm.from, to: tm.to, piece: tm.piece, capture: true }]);
    };
    const answer = (res, tapped) => {
      if (over || !activeGame || activeGame !== g || g.over) return;
      if (res === 'found') {
        finish();
        showDanger();
        const s0 = st();
        s0.stats.hunted = (s0.stats.hunted || 0) + 1;
        if (kinder()) s0.kinder.stars++;
        save();
        addXP(3, T('Észrevetted a veszélyt!'));
        sound.good();
        setBubble(T('Észrevetted! 👀 Most gondold végig, hogyan védd meg!'), 'good');
      } else if (res === 'ok-right') {
        finish();
        sound.good();
        setBubble(T('Jól látod, most nincs veszély! 👍 Gondold végig a lépésed.'), 'good');
      } else {
        misses++;
        sound.wrong();
        if (misses >= 3 && dsq.length) {   // nem találta: megmutatjuk, de ez a bagoly beavatkozása
          finish();
          noteWarning(g);
          showDanger();
          setBubble(T('Ezt a bábut támadják. Nézd meg, aztán mentsd meg! 🛟'), 'tip');
        } else if (misses >= 3) {
          finish();
          setBubble(T('Jól látod, most nincs veszély! 👍 Gondold végig a lépésed.'), 'tip');
        } else {
          if (tapped != null) flashMiss(board, tapped);
          setBubble(prefix + (res === 'tap-nodanger' ? T('Most egyik bábud sincs veszélyben. Nyomd meg a 👍 gombot!') : res === 'ok-wrong' ? T('Van veszélyben lévő bábud! Keresd meg! 🔍') : T('Nem ez az. Nézd meg újra, melyik bábut támadja az ellenfél! 🔍')), 'tip');
        }
      }
    };
    board.onSquare = s => { if (board.interactive) answer(SE.askCheck(dsq, { tap: s }), s); };
    const ok = $('#askok');
    if (ok) ok.onclick = () => { if (board.interactive) answer(SE.askCheck(dsq, { ok: true })); };
    persist(g);
    return true;
  }

  function canWarn(g) {
    if (g.phase !== 'A' && g.phase !== 'B') return false;
    if (g.phase === 'B') {
      const key = g.pos.key();
      g.askedPositions = g.askedPositions || [];
      if (g.askedPositions.includes(key)) return false;
      g.askedPositions.push(key);
    }
    noteWarning(g);
    return true;
  }

  function kidTurn(g) {
    if (activeGame !== g || g.over) return;
    const board = g.board;
    board.interactive = false;
    $('#think').textContent = '';
    const ready = () => {
      if (activeGame !== g || g.over) return;
      if (g.mode === 'tournament' && g.clockMs != null) g.clockStart = Date.now();
      g.an = g.mode === 'tournament' ? null : SE.analyzeTurn(g.pos);
      board.clearMarks();
      board.lock = -1;
      g.endAsk = null;
      board.onSquare = null;   // egy korábbi „Koppints, mit támad!” kérdés maradványa
      const askOld = $('#askok');
      if (askOld) askOld.remove();
      board.setPos(g.pos, g.lastMove);
      renderBag(g);
      if (g.phase === 'D' && g.lockPly === g.moves.length && g.lockSq != null) { board.lock = g.lockSq; board.sel = g.lockSq; board.render(); }
      g.turnStart = Date.now();
      showKidTurn(g);
      board.interactive = true;
      if (!startRitual(g)) ringStart(g);
      renderClocks(g);
    };
    if (g.mode === 'tournament') ready(); else setTimeout(ready, 20);
  }

  /* „Ne csak olvasd, lásd is!”: a buborék szövegéhez tartozó nyilak és jelölések a táblán. vis = { arrows: [[honnan, hová, szín]], marks: [[mező, fajta]] } */
  /* Rossz koppintás: a mezőn egy pillanatra piros ❌ villan (a gyerek lássa, hogy nem ez az). */
  function flashMiss(board, s) {
    board.missT = board.missT || new Map();
    const running = board.missT.get(s);
    const prev = running ? running.prev : (board.marks && board.marks.get(s));   // ismételt koppintásnál az eredeti jelölést őrizzük, nem a ❌-et
    if (running) clearTimeout(running.t);
    board.mark(s, 'miss');
    board.render();
    const t = setTimeout(() => {
      board.missT.delete(s);
      if (board.marks && board.marks.get(s) === 'miss') { if (prev && prev !== 'miss') board.marks.set(s, prev); else board.marks.delete(s); board.render(); }
    }, 800);
    board.missT.set(s, { t, prev });
  }
  function applyVis(g, vis) {
    if (!vis || !g.board) return;
    (vis.marks || []).forEach(([s, k]) => g.board.mark(s, k));
    (vis.arrows || []).forEach(([f, t, c]) => g.board.arrow(f, t, c));
    g.board.render();
  }

  function showKidTurn(g) {
    const pend = g.pendingBubble;
    g.pendingBubble = null;
    if (askBeforeMove(g, pend)) return;
    if (g.lessonTip) { setBubble(pend ? pend.text : g.lessonTip, pend ? pend.kind : 'tip'); if (pend) applyVis(g, pend.vis); return; }
    if (g.phase === 'A' && !trapNow(g)) {   // trükk-játszmában a gép hibájánál a bagoly nem szól előre
      const dg = g.an.danger.filter(x => x.gain >= 200);
      if (g.an.mate1 && rememberPrompt(g, 'mate')) {
        setBubble(T('Psszt… mattot adhatsz egy lépésben! Keresd meg! 👑'), 'tip');
        applyVis(g, { marks: [[g.pos.kings[g.kidColor ^ 1], 'target']] });   // a lila keret az ellenfél királyán: ide kell a mattot adni
        persist(g);
        return;
      }
      if (dg.length && canWarn(g)) {
        dg.forEach(x => g.board.mark(x.sq, 'danger'));
        g.board.render();
        const tm = SE.threatMove(g.pos, dg[0].sq);
        setBubble((tm ? `<span class="vis">${SE.pieceHtml(tm.piece)} <b>➜</b> ${SE.pieceHtml(dg[0].piece)} 💥</span><br>` : '') + SE.pieceMsg('danger', typeOf(dg[0].piece), SE.sqp(sqName(dg[0].sq))), 'warn');
        if (tm) {
          const ply0 = g.moves.length;
          const demo = () => { if (activeGame === g && !g.over && g.moves.length === ply0 && g.board.interactive && !g.board.drag && g.board.sel < 0 && g.pos.turn === g.kidColor && document.body.contains(g.board.wrap)) g.board.demo([{ from: tm.from, to: tm.to, piece: tm.piece, capture: true }]); };
          addDemoButton(demo);
          setTimeout(demo, 600);
        }
        return;
      }
      if (g.an.best - g.an.base >= 250 && g.an.best < SE.MATE / 2 && rememberPrompt(g, 'free')) {
        setBubble(T('Nézd meg jól a táblát… van ott valami ingyen? 👀'), 'tip');
        const fr = g.an.free.filter(x => x.gain >= 200);
        applyVis(g, { marks: fr.length ? fr.map(x => [x.sq, 'free']) : (g.an.bestMove ? [[g.an.bestMove.from, 'hint']] : []) });   // zöld keret az ingyen elvihető bábun; ha nincs ilyen (pl. villa), narancs keret az ügyes lépés bábuján
        persist(g);
        return;
      }
    }
    if (g.mode === 'develop' && !g.dev.castled && !g.castleHinted && SE.castleOption(g.pos, g.an) && rememberPrompt(g, 'castle')) {
      g.castleHinted = true;
      setBubble(T('Most sáncolhatsz is. Így biztonságba kerül a királyod! 🏰'), 'tip');
      const cm = g.pos.legalMoves().find(x => (x.flags & SE.F_CASTLE) && SE.pieceSafeAfter(g.pos, x));
      if (cm) applyVis(g, { arrows: [[cm.from, cm.to, 'green']] });   // zöld nyíl: a király a sáncoláskor ide lép
    } else if (pend) { setBubble(pend.text, pend.kind); applyVis(g, pend.vis); }
    else if (!g.patientHinted && g.moves.length < 12 && (g.mode === 'train' || g.mode === 'develop') && g.phase !== 'D') {
      g.patientHinted = true;   // az első lépésnél egyszer elmondjuk, mi a türelem-csillag
      setBubble(T('Te jössz. Ha legalább {s} másodpercig nézed a táblát, és jól lépsz, türelem-csillagot kapsz! ⏳', { s: PATIENCE_MS / 1000 }), 'tip');
    } else setBubble(T('Te jössz.'), '');
  }

  function onKidMove(g, m) {
    if (activeGame !== g || g.over || g.pos.turn !== g.kidColor) return;
    if (checkFlag(g)) return;
    if (g.mode === 'pawn') return onKidPawnMove(g, m);
    g.moveAt = Date.now();   // a gyerek lépésének pillanata (a kiértékelés ideje nem számít bele a türelembe)
    ringStop(g);
    const pos = g.pos;
    const tAnalysis = Date.now();
    if (!g.an) g.an = SE.analyzeTurn(pos);
    const cls = SE.classifyMove(pos, m, g.an);
    const te = g.trapMap && g.trapMap.kid.get(pos.key());
    if (te && te.u === pos.uci(m) && cls.kind === 'blunder') cls.kind = 'ok';   // a tanult csali (vezéráldozat) nem hiba: a bagoly ne beszélje le róla
    refundClock(g, tAnalysis);
    const ph = g.phase;
    const bad = cls.kind === 'blunder' || cls.kind === 'stalemate';
    const fast = g.turnStart && (g.moveAt || Date.now()) - g.turnStart < 3000 && g.moves.length >= 8;
    const fastNote = fast ? ('<p class="notice">' + T('⏱️ Túl gyorsan léptél! Mielőtt lépsz, nézd meg: mit támad az ellenfél, és mit üthet le, ha ezt lépem?') + '</p>') : '';
    if (bad && fast) g.fastBlunders = (g.fastBlunders || 0) + 1;
    if (bad && canWarn(g)) {
      const ex = ph === 'A' ? SE.explainBlunder(pos, m) : null;
      g.board.interactive = false;
      sound.warn();
      if (ph === 'A') {
        const text = SE.explainText(ex, m);
        const mark = () => {
          g.board.clearMarks();
          if (ex.sq != null) g.board.mark(ex.sq, 'danger');
          g.board.arrow(m.from, m.to, 'blue');
          if (ex.reply) g.board.arrow(ex.reply.from, ex.reply.to, 'red');
          g.board.render();
        };
        let warnOpen = true;
        const ply0 = g.moves.length;
        /* „Most te vagy az ellenfél!”: a gyerek kipróbálhatja a másik oldalt, és maga találja meg az ütést (vagy mattot). A pos-t a végén visszaállítjuk. */
        let trying = null;
        const endTry = () => {
          if (!trying) return;
          const t = trying;
          trying = null;
          clearTimeout(t.timer);
          g.board.stopDemo();
          if (g.board.cancelPromotion) g.board.cancelPromotion();   // függő átváltozás-választás ne kerüljön a valódi lépéskezelőhöz
          warnModal.el.classList.remove('trying');
          g.board.onMove = t.origMove;
          g.board.kidColor = t.origKid;
          g.board.interactive = false;
          pos.undo();
          g.board.setPos(pos, g.lastMove);
          mark();
        };
        const startTry = () => {
          if (trying || !warnOpen || activeGame !== g || g.over) return;
          g.board.stopDemo();
          trying = { origMove: g.board.onMove, origKid: g.board.kidColor, timer: null, misses: 0 };
          pos.make(m);
          if (pos.halfmove >= 100 || pos.legalMoves().length === 0) { pos.undo(); trying = null; return; }   // döntetlen/matt/patt: nincs mit kipróbálni
          warnModal.el.classList.add('trying');
          g.board.clearMarks();
          g.board.kidColor = pos.turn;
          g.board.setPos(pos, m);
          g.board.interactive = true;
          setBubble(T('Most te vagy az ellenfél! Keress egy ütést vagy támadást! 🎯'), 'tip');
          g.board.onMove = m2 => {
            if (!trying || !g.board.interactive) return;
            g.board.interactive = false;
            pos.make(m2);
            const mate = pos.inCheck() && pos.legalMoves().length === 0;
            pos.undo();
            let safeCap = false;
            if (m2.captured && ex.sq != null && m2.to === ex.sq) { pos.make(m2); safeCap = SE.see(pos, m2.to) <= 0; pos.undo(); }   // nem lehet nyereségesen visszaütni
            const good = mate || pos.uci(m2) === ex.replyUci || safeCap;
            const done = () => { trying.timer = setTimeout(() => { if (trying) endTry(); }, 2400); };
            if (good) {
              g.board.demo([{ from: m2.from, to: m2.to, piece: m2.piece, capture: !!m2.captured, hit: mate ? pos.kings[g.kidColor] : null, burst: mate ? '👑💥' : '💥' }], { pause: 700 });
              setBubble(T('Látod? Így üthették volna le! 💥 Most találj ki jobb lépést!'), 'good');
              sound.good();
              done();
            } else if (++trying.misses >= 2 && ex.reply) {
              g.board.demo([{ from: ex.reply.from, to: ex.reply.to, piece: ex.reply.piece, capture: !!ex.reply.captured, burst: '💥' }], { pause: 700 });
              setBubble(T('Így üthették volna le. Nézd meg! 👀'), 'tip');
              sound.wrong();
              done();
            } else {
              sound.wrong();
              setBubble(T('Nem ez az. Keress ütést vagy támadást! 🎯'), 'tip');
              g.board.setPos(pos, m);
              g.board.interactive = true;
            }
          };
        };
        const warnModal = modal({
          cls: 'warn dock', title: T('🦉 Állj meg egy pillanatra!'), dismiss: false,
          body: `${fastNote}<div class="visrow">${visBlunder(g, ex, m)}</div><details class="more"><summary>${T('📖 Elolvasom')}</summary><p>${esc(text)}</p>${ex.replySan ? `<p class="small muted">${T('Az ellenfél erre ezt léphetné: <b>{move}</b> (piros nyíl)', { move: esc(ex.replySan) })}</p>` : ''}</details>`,
          buttons: [
            kbtn(T('Inkább mást lépek'), '↩️', { cls: 'good', onClick: () => {
              g.records.push({ ply: g.moves.length, kind: 'saved', text: T('Meghallgattad a baglyot, és nem léptél bele a csapdába: {text}', { text }), played: pos.uci(m) });
              st().stats.saved++;
              savedMoveXP(g);
              persist(g);
              g.cancelWarn = null;
              warnOpen = false;
              endTry();
              g.board.stopDemo();
              g.board.clearMarks();
              g.board.render();
              g.board.interactive = true;
              setBubble(T('Jó döntés! Keress egy biztonságos lépést. 👍'), 'good');
            } }),
            kbtn(T('Mégis ezt lépem'), '➡️', { cls: 'secondary', onClick: () => { g.cancelWarn = null; warnOpen = false; endTry(); g.board.clearMarks(); g.board.stopDemo(); commit(g, m, cls, ex); } }),
            ...(ex.reply ? [{ label: '🎬', title: T('Mutasd újra'), cls: 'secondary tryhide', keep: true, onClick: () => { if (warnOpen && !trying) g.board.demo(demoSteps(pos, m, ex.reply)); } }, { label: '🎮', title: T('Próbáld ki!'), cls: 'accent', keep: true, onClick: startTry }] : []),
            ...(SE.Speak.supported ? [{ label: '🔊', title: T('Olvasd fel újra'), cls: 'secondary tryhide', keep: true, onClick: () => SE.Speak.say(SE.Speak.toSpeech(SE.kidText(text), speechOpts()), SE.lang(), true) }] : [])
          ]
        });
        mark();
        g.cancelWarn = () => { g.cancelWarn = null; warnOpen = false; endTry(); g.board.stopDemo(); warnModal.close(); };
        if (ex.reply) setTimeout(() => { if (warnOpen && !trying && activeGame === g && !g.over && g.moves.length === ply0 && document.body.contains(g.board.wrap)) g.board.demo(demoSteps(pos, m, ex.reply)); }, 450);
      } else {
        const askModal = modal({
          cls: 'ask dock', title: T('🦉 Biztos?'), dismiss: false,
          body: `${fastNote}<div class="visrow"><span class="vis">🧐 👀</span></div><details class="more"><summary>${T('📖 Elolvasom')}</summary><p>${T('Nézd meg még egyszer: <b>minden bábud védve van</b>? Mit tud erre lépni az ellenfél?')}</p></details>`,
          buttons: [
            kbtn(T('Átgondolom'), '↩️', { cls: 'good', onClick: () => { g.cancelWarn = null; g.rethinkPly = g.moves.length; persist(g); g.board.interactive = true; g.board.render(); setBubble(T('Gondold át nyugodtan. 🦉'), 'tip'); } }),
            kbtn(T('Igen, biztos'), '➡️', { cls: 'secondary', onClick: () => { g.cancelWarn = null; commit(g, m, cls, ex); } })
          ]
        });
        g.cancelWarn = () => { g.cancelWarn = null; askModal.close(); };
      }
      return;
    }
    commit(g, m, cls, null);
  }

  /* ---- gyalogvégjáték: a KPK-tábla dönti el, elrontotta-e a lépést ---- */
  function onKidPawnMove(g, m) {
    const pos = g.pos, L = g.lesson, ph = g.phase;
    const j = SE.KPK.judge(pos, m);
    const bad = j && j.bad;
    const good = j && j.good.length ? j.good[0] : null;
    const text = bad ? (j.attacking ? T('Ezzel a lépéssel elszalasztod a nyerést – innen már csak döntetlen lehet.') : T('Ezzel a lépéssel a gyalog bejuthat!')) + ' ' + T(L.short) : '';
    const doCommit = () => {
      if (activeGame !== g || g.over || !g.pos.legalMoves().some(x => x.from === m.from && x.to === m.to && x.piece === m.piece)) return;
      const san = pos.san(m, 'hu');
      if (bad) g.records.push({ ply: g.moves.length, kind: 'blunder', san, played: pos.uci(m), text, best: good ? pos.uci(good) : null, bestSan: good ? pos.san(good, 'hu') : null });
      applyMove(g, m, san);
      if (pawnEnd(g)) return;
      computerMove(g);
    };
    if (bad && canWarn(g)) {
      g.board.interactive = false;
      sound.warn();
      if (ph === 'A') {
        g.board.clearMarks();
        if (good) g.board.arrow(good.from, good.to, 'green');
        g.board.render();
        modal({ cls: 'warn', title: T('🦉 Állj meg egy pillanatra!'), dismiss: false,
          body: `<p>${esc(text)}</p>${good ? `<p class="small muted">${T('Jó lépés például: <b>{move}</b> (zöld nyíl)', { move: esc(pos.san(good, 'hu')) })}</p>` : ''}`,
          buttons: [
            { label: T('Inkább mást lépek'), cls: 'good', onClick: () => { g.board.clearMarks(); g.board.render(); g.board.interactive = true; setBubble(T('Jó döntés! 👍') + ' ' + esc(T(L.short)), 'good'); } },
            { label: T('Mégis ezt lépem'), cls: 'secondary', onClick: () => { g.board.clearMarks(); doCommit(); } }
          ] });
      } else {
        modal({ cls: 'ask', title: T('🦉 Biztos?'), dismiss: false, body: `<p>${T('Gondold végig még egyszer! Tipp: {tip}', { tip: esc(T(L.short)) })}</p>`,
          buttons: [
            { label: T('Átgondolom'), cls: 'good', onClick: () => { g.board.interactive = true; g.board.render(); } },
            { label: T('Igen, biztos'), cls: 'secondary', onClick: doCommit }
          ] });
      }
      return;
    }
    doCommit();
  }

  /* Gyalogvégjáték vége? (vezér lett, leütötték a gyalogot, patt, vagy a védő kitartott) */
  function pawnEnd(g) {
    const L = g.lesson, pos = g.pos;
    const kidAttacks = L.goal === 'win';
    const last = g.lastMove;
    // ismétlésre nem állunk meg: a védekezés gyakorlásához a gyerek tartson ki PAWN_HOLD lépésig
    const st0 = pos.status(0);
    // winner = a sakk-eredmény (-1 döntetlen), success = a lecke célja teljesült-e
    const done = (success, reason, winner) => { endGame(g, { over: true, winner, reason, success }); return true; };
    if (last && last.promo) {
      const promoter = colorOf(last.piece);
      pos.undo();
      const o = SE.KPK.outcomeAfter(pos, last);
      pos.make(last);
      if (o.result === 'win') {
        const kidP = promoter === g.kidColor;
        return done(kidP, kidP ? (typeOf(last.promo) === SE.ROOK ? 'promotedRook' : 'promoted') : 'promotedOpp', promoter);
      }
    }
    if (st0.over) {
      if (st0.reason === 'mate') return done(st0.winner === g.kidColor, st0.winner === g.kidColor ? 'promoted' : 'promotedOpp', st0.winner);
      return done(!kidAttacks, st0.reason === 'material' ? (kidAttacks ? 'pawnLost' : 'pawnTaken') : st0.reason, -1);
    }
    if (!kidAttacks && countKidMoves(g) >= PAWN_HOLD && pos.turn === g.kidColor) {
      const p = SE.KPK.probe(pos);
      if (p && p.result === 'draw') return done(true, 'held', -1);
    }
    if (g.moves.length > 160) return done(!kidAttacks, kidAttacks ? 'lessonLong' : 'held', -1);
    return false;
  }

  function gameMoveXP(g, n, reason) {
    if (g.mode === 'tournament') g.moveXp = (g.moveXp || 0) + n;
    else addXP(n, reason);
  }

  function savedMoveXP(g) {
    if (g.savedXpPly === g.moves.length || (g.savedXp || 0) >= 3) return;
    g.savedXpPly = g.moves.length;
    g.savedXp = (g.savedXp || 0) + 1;
    gameMoveXP(g, 5, T('Jó döntés!'));
  }

  function recordSafeMove(g, m, cls) {
    if (cls.kind === 'blunder' || cls.kind === 'stalemate') return;
    const ply = g.moves.length;
    if (g.rethinkPly === ply) {
      g.records.push({ ply, kind: 'saved', text: T('Átgondoltad a lépést, és találtál egy jobbat. 👍') });
      st().stats.saved++;
      savedMoveXP(g);
      return;
    }
    if (g.assistedPly === ply || cls.value < g.an.base) return;
    const danger = g.an.danger.filter(d => d.gain >= 200);
    if (!danger.length) return;
    g.pos.make(m);
    const still = SE.threats(g.pos);
    g.pos.undo();
    if (danger.some(d => still.some(t => t.sq === (d.sq === m.from ? m.to : d.sq)))) return;
    g.records.push({ ply, kind: 'selfSaved', unassisted: true, text: T('Észrevetted a veszélyt, és megmentetted a bábudat! 👀') });
    g.xpPlies = g.xpPlies || [];
    if (g.xpPlies.includes(-1 - ply)) return;
    g.xpPlies.push(-1 - ply);
    st().stats.selfSaved++;
    st().stats.unassistedSaves++;
    if (g.xpPlies.filter(x => x < 0).length <= 3) gameMoveXP(g, 10, T('Észrevetted a veszélyt!'));
  }

  function commit(g, m, cls, ex) {
    if (activeGame !== g || g.over || checkFlag(g)) return;
    if (!g.pos.legalMoves().some(x => x.from === m.from && x.to === m.to && x.piece === m.piece)) return;   // elavult lépés (pl. visszalépés után): nem hajtjuk végre
    const pos = g.pos, an = g.an;
    const uci = pos.uci(m);
    const ply = g.moves.length;
    const san = pos.san(m, 'hu');
    const wasThreatened = an && an.danger.some(d => d.sq === m.from);
    const fb = g.mode !== 'endgame' ? SE.openingFeedback(g.opening, pos, m, wasThreatened) : { tip: null, praise: null };
    const planMoves = g.book.get(pos.key());
    const followedPlan = !!(planMoves && planMoves.includes(uci));
    const taught = g.trapMap && g.trapMap.kid.get(pos.key());
    if (taught && taught.u === uci) { fb.tip = null; fb.praise = null; }   // a tanult trükk lépését ne szidja a megnyitás-szabály
    const trapBubble = g.trap ? trapAfterMove(g, pos, m, uci, cls) : null;
    recordSafeMove(g, m, cls);
    patienceStar(g, cls, ply);
    g.rethinkPly = null;
    if (cls.kind === 'blunder' || cls.kind === 'stalemate') {
      const tExplain = Date.now();
      ex = ex || SE.explainBlunder(pos, m);
      refundClock(g, tExplain);
      g.records.push({ ply, kind: cls.kind === 'stalemate' ? 'stalemate' : 'blunder', san, played: uci, text: SE.explainText(ex, m), best: an.bestUci, bestSan: an.bestSan, reply: ex.replyUci, replySan: ex.replySan, sq: ex.sq });
    } else if (cls.kind === 'missed' || cls.kind === 'missedMate') {
      g.records.push({ ply, kind: cls.kind, san, played: uci, text: SE.missedText(an), best: an.bestUci, bestSan: an.bestSan });
    } else if (m.captured && an && cls.value - an.base >= 250 && cls.value < SE.MATE / 2) {
      g.records.push({ ply, kind: 'good', san, played: uci, text: T('Ügyes! Leütötted az ingyen bábut ({move}).', { move: san }) });
      g.xpPlies = g.xpPlies || [];
      // játszmánként legfeljebb 3-szor jár érte XP (a gyenge gép ellen különben korlátlanul gyűjthető lenne)
      if (!g.xpPlies.includes(ply)) { g.xpPlies.push(ply); st().stats.freeTaken++; if (g.xpPlies.filter(x => x >= 0).length <= 3) gameMoveXP(g, 10, T('Ingyen bábu!')); }
    }
    if (fb.tip) g.records.push({ ply, kind: 'tip', san, played: uci, text: fb.tip.text });
    if (fb.tip && (g.phase === 'A' || g.phase === 'B')) g.pendingBubble = { text: '💡 ' + fb.tip.text, kind: 'tip', vis: fb.tip.id === 'castle-soon' ? null : { arrows: [[m.from, m.to, 'blue']] } };
    else if (fb.praise && g.mode !== 'develop' && (g.phase === 'A' || g.phase === 'B')) g.pendingBubble = { text: fb.praise.text, kind: 'good', vis: { arrows: [[m.from, m.to, 'blue']] } };
    // eltérés a tanult tervtől (csak az első alkalommal szól)
    if (planMoves && planMoves.length && !followedPlan && !g.devNoted && !g.trap && g.mode !== 'pawn' && g.mode !== 'endgame') {
      g.devNoted = true;
      const pm = pos.moveFromUci(planMoves[0]);
      const planSan = pm ? pos.san(pm, 'hu') : planMoves[0];
      g.records.push({ ply, kind: 'tip', dev: true, san, played: uci, best: planMoves[0], bestSan: planSan, text: T('Itt tértél el a tervtől: a megnyitás-terv szerint {move} jött volna. Nem baj, ha mást lépsz – de a terv biztos és jól bevált.', { move: planSan }) });
      if (g.phase === 'A' || g.phase === 'B' || g.mode === 'develop') g.pendingBubble = { text: T('📖 A terv szerint itt {move} jönne – emlékszel rá? Nem baj, ha mást léptél: kövesd a 3 aranyszabályt!', { move: planSan }), kind: 'tip' };
    }
    if (g.mode === 'develop') devScore(g, pos, m);
    if (g.mode === 'tournament') g.awaitingClock = true;
    applyMove(g, m, san);
    if (followedPlan && !g.book.get(g.pos.key()) && !g.planEndNoted && !g.trap && g.mode !== 'pawn' && g.mode !== 'endgame') {
      g.planEndNoted = true;
      if (g.phase === 'A' || g.phase === 'B' || g.mode === 'develop') g.pendingBubble = { text: T('🎉 Kész a terv! Innentől a 3 aranyszabály vezet: közép, bábuk ki, sánc – és figyelj a bábuidra!'), kind: 'good' };
    }
    if (trapBubble) g.pendingBubble = Object.assign(trapBubble, { vis: { arrows: [[m.from, m.to, 'blue']] } });
    persist(g);
    if (g.mode === 'develop') renderDevStars(g);
    if (checkEnd(g)) return;
    if (g.mode === 'develop' && countKidMoves(g) >= 10) { endGame(g, { over: true, winner: -1, reason: 'devdone', success: true }); return; }
    if (g.awaitingClock) { showHandoff(g); return; }
    computerMove(g);
  }

  function applyMove(g, m, san) {
    const pos = g.pos;
    g.moves.push(pos.uci(m));
    g.sans.push(san);
    const cap = !!m.captured;
    pos.make(m);
    g.lastMove = m;
    const k = pos.key();
    g.reps.set(k, (g.reps.get(k) || 0) + 1);
    if (pos.inCheck() && g.mode !== 'tournament') sound.check(); else if (cap) sound.capture(); else sound.move();
    g.board.clearMarks();
    g.board.lock = -1;
    g.board.setPos(pos, m);
    renderMoves(g);
    persist(g);
  }

  function checkEnd(g) {
    const status = g.pos.status(g.reps.get(g.pos.key()) || 0);
    if (status.over) { endGame(g, status); return true; }
    return false;
  }

  /* A gép gondolkodása külön szálon (Web Worker, Blob-URL-ből): a felület közben nem fagy. Ha a worker nem indul vagy elakad,
     a hívó a régi, szinkron úton számol tovább (think() mindig { uci } vagy { fail: true } értékkel teljesül, soha nem utasít el). */
  const Brain = (function () {
    let w = null, dead = false, seq = 0, errs = 0;
    const pending = new Map();
    function kill() {
      if (w) { try { w.terminate(); } catch (e) { /* már leállt */ } }
      w = null;
      pending.forEach(p => { clearTimeout(p.t); p.done({ fail: true }); });
      pending.clear();
    }
    function start() {
      if (w || dead) return w;
      try {
        if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || !SE.WORKER_SRC) throw new Error('nincs worker');
        const url = URL.createObjectURL(new Blob([SE.WORKER_SRC], { type: 'text/javascript' }));
        w = new Worker(url);
        URL.revokeObjectURL(url);
        w.onmessage = e => {
          const d = e.data || {}, p = pending.get(d.id);
          if (!p) return;
          pending.delete(d.id);
          clearTimeout(p.t);
          if (d.error) { if (++errs >= 2) dead = true; p.done({ fail: true }); } else { errs = 0; p.done({ uci: d.uci }); }
        };
        w.onerror = () => { if (++errs >= 2) dead = true; kill(); };
      } catch (e) { dead = true; w = null; }
      return w;
    }
    return {
      warm: start,
      cancel() { if (pending.size) kill(); },   // szünet / játszmavég: a függő keresés ne fusson tovább
      think(pos, cfg) {
        return new Promise(resolve => {
          if (pending.size) kill();   // egy elavult számolás ne tartsa fel az újat
          const wk = start();
          if (!wk) { resolve({ fail: true }); return; }
          const id = ++seq;
          const t = setTimeout(() => { if (!document.hidden && ++errs >= 2) dead = true; kill(); }, (cfg.timeMs || 1500) + (cfg.graceMs == null ? 4000 : cfg.graceMs));   // háttérbe tett lap: a lefagyasztott időzítő nem számít hibának
          pending.set(id, { t, done: resolve });
          try { wk.postMessage({ id, fen: pos.fen(), cfg }); } catch (e) { dead = true; kill(); }
        });
      }
    };
  })();

  function computerMove(g, now = Date.now()) {
    if (activeGame !== g || g.over) return;
    g.board.interactive = false;
    const timed = g.clockMs != null;
    if (timed) g.clockStart = now;
    const opp = (g.mode === 'endgame' || g.mode === 'pawn') ? T('A gép') : isFree(g) ? '' : T(BOTS[g.bot].name);
    $('#think').textContent = isFree(g) ? T('A Játszótárs lép.') : T('{name} gondolkodik…', { name: opp });
    const lv = $('#lvl');
    if (lv && g.auto) lv.textContent = '🎚️ ' + Math.round(skillNow(g));
    if (g.mode === 'tournament') setBubble(T('Az ellenfél jön.'), '');
    renderClocks(g);
    setTimeout(() => {
      if (activeGame !== g || g.over || checkFlag(g)) return;
      let m = null;
      const bm = g.book.get(g.pos.key());
      const bot = BOTS[g.bot];
      const tm = g.trapMap && g.trapMap.bot.get(g.pos.key());
      if (tm) m = g.pos.moveFromUci(tm.u);   // trükk-játszma: a tanult kezdés, benne a szándékos hiba (vagy a jó védekezés)
      if (!m && bm && bm.length && (!bot || Math.random() < bot.book)) m = g.pos.moveFromUci(bm[Math.floor(Math.random() * bm.length)]);
      if (!m && g.trick) m = trickMove(g);
      if (!m && g.mode === 'pawn') m = SE.KPK.bestMove(g.pos, null, g.reps);
      const play = m => {
        if (!m) { checkEnd(g); return; }
        if (bm && bm.length && !bm.includes(g.pos.uci(m)) && !g.oppDev && !g.trap && (g.phase === 'A' || g.phase === 'B' || g.mode === 'develop')) {
          g.oppDev = true;
          g.pendingBubble = { text: T('🧭 Az ellenfél letért a megszokott útról! Innentől a 3 aranyszabály vezet: közép, bábuk ki, sánc. Ha furcsát lépett, örülj – használd ki!'), kind: 'tip', vis: { arrows: [[m.from, m.to, 'red']] } };
        }
        const thinkMs = timed ? Math.min(800 + Math.random() * 700, Math.max(150, g.botClockMs / 5)) : 510;
        const wait = Math.max(0, thinkMs - (Date.now() - now));
        setTimeout(() => {
          if (activeGame !== g || g.over) return;
          const san = g.pos.san(m, 'hu');
          const playedAt = Date.now();
          if (checkFlag(g, playedAt)) return;
          if (timed) settleClock(g, g.clockInc, playedAt);
          applyMove(g, m, san);
          $('#think').textContent = '';
          if (g.mode === 'pawn' ? pawnEnd(g) : checkEnd(g)) return;
          if (isFree(g)) freeTurn(g); else kidTurn(g);
        }, wait);
      };
      if (m) { play(m); return; }
      const base = isFree(g) ? SE.freeCfg(g.level) : g.auto ? SE.skillCfg(skillNow(g)) : g.botCfg;
      const cfg = timed ? { ...base, timeMs: Math.max(1, Math.min(base.timeMs || 1500, clockLeft(g, false), Math.max(300, clockLeft(g, false) / 8))), graceMs: Math.min(4000, Math.max(300, clockLeft(g, false) / 2)) } : base;   // kevés idő: ne égesse el az egészet
      const ply = g.moves.length, tk = g.thinkTk = (g.thinkTk || 0) + 1;
      Brain.think(g.pos, cfg).then(res => {
        if (activeGame !== g || g.over || g.moves.length !== ply || g.thinkTk !== tk) return;   // közben vége lett / kiléptek / újraindult: az elavult válasz eldobva
        if (res.fail) {   // tartalék, főszálon: a keret a MOST hátralévő időből jön (a worker várakozása közben telt az óra)
          const fb = timed ? { ...cfg, timeMs: Math.max(1, Math.min(cfg.timeMs, clockLeft(g, false) / 8)) } : cfg;
          const r = SE.think(g.pos, fb); play(r && r.move); return;
        }
        play(res.uci ? g.pos.moveFromUci(res.uci) : null);
      });
    }, 60);
  }

  function giveHint(g) {
    dropWarn(g);
    if (g.pos.turn !== g.kidColor || g.over) return;
    if (g.phase === 'B' && g.hintsUsed >= 3) { toast(T('Kérdező módban játszmánként 3 segítség van. Most rajtad a sor! 💪')); return; }
    g.hintsUsed++;
    g.assistedPly = g.moves.length;
    if (g.endAsk) g.endAsk();
    if (g.mode === 'pawn') {
      const best = SE.KPK.bestMove(g.pos);
      g.board.clearMarks();
      if (g.phase === 'A' && best) g.board.arrow(best.from, best.to, 'green');
      g.board.render();
      setBubble(g.phase === 'A' && best ? T('Jó lépés most: <b>{move}</b> (zöld nyíl)', { move: esc(g.pos.san(best, 'hu')) }) : esc(T(g.lesson.short)), 'tip');
      return;
    }
    const te = g.trapMap && g.trapMap.kid.get(g.pos.key());
    if (te && te.phase !== 'setup') g.trap.helped = true;   // visszalépés és folytatás után is megmarad
    if (te && te.phase === 'setup') {   // a trükk kezdésénél a tanult lépést mutatjuk
      const m = g.pos.moveFromUci(te.u);
      g.board.clearMarks();
      g.board.arrow(m.from, m.to, 'green');
      g.board.render();
      setBubble(T('🦊 A trükk kezdése szerint most ez jön: <b>{move}</b> (zöld nyíl).', { move: esc(g.pos.san(m, 'hu')) }), 'tip');
      persist(g);
      return;
    }
    const h = SE.hintFor(g.pos);
    if (h.danger.length || SE.mateThreat(g.pos)) noteWarning(g);
    g.board.clearMarks();
    h.danger.forEach(s => g.board.mark(s, 'danger'));   // a kért segítségnél minden fázisban látszik, melyik bábu van veszélyben
    if (g.phase === 'A') {
      h.free.forEach(s => g.board.mark(s, 'free'));
      if (h.mate) g.board.mark(g.pos.kings[g.kidColor ^ 1], 'target');
    }
    let extra = '';
    const book = SE.buildBook(SE, g.kid).get(g.pos.key());
    if (book && book.length && g.phase === 'A' && !h.danger.length && !h.free.length) {
      const m = g.pos.moveFromUci(book[0]);
      if (m) { extra = '<br>' + T('📖 A megnyitás-terv szerint most jó lépés: <b>{move}</b>', { move: esc(g.pos.san(m, 'hu')) }); g.board.arrow(m.from, m.to, 'green'); }
    }
    g.board.render();
    setBubble(h.lines.map(esc).join('<br>') + extra, h.danger.length ? 'warn' : 'tip');
    persist(g);
  }

  function dropWarn(g) { if (g.cancelWarn) g.cancelWarn(); }
  function takeback(g) {
    dropWarn(g);
    if (g.over || g.pos.turn !== g.kidColor) { toast(T('Várd meg, amíg az ellenfél lép.')); return; }
    // utolsó saját lépésig vissza (és az ellenfél válaszát is)
    let n = g.moves.length;
    const start = new Position(g.startFen);
    const kidAt = i => ((start.turn === WHITE ? 0 : 1) + i) % 2 === g.kidColor;
    let cut = -1;
    for (let i = n - 1; i >= 0; i--) if (kidAt(i)) { cut = i; break; }
    if (cut < 0) { toast(T('Nincs mit visszavenni.')); return; }
    g.moves = g.moves.slice(0, cut);
    const taken = g.records.filter(r => r.ply >= cut && r.kind === 'blunder');
    g.undone = (g.undone || 0) + taken.length;
    if (g.undonePlies) g.undonePlies.push(...taken.map(r => r.ply));
    g.records = g.records.filter(r => r.ply < cut);
    g.devNoted = g.records.some(r => r.kind === 'tip' && (r.dev || /tértél el a tervtől/.test(r.text)));
    g.oppDev = false;
    g.planEndNoted = false;
    g.rethinkPly = null;
    g.assistedPly = null;
    if (g.trap && g.trap.mark && g.trap.mark.ply >= cut) g.trap.mark = null;
    if (g.trap && g.trap.morePly >= cut) g.trap.morePly = null;
    if (g.trap && g.trap.done && g.trap.donePly >= cut) g.trap.done = null;   // a visszavett siker nem siker
    g.takebacks++;
    rebuild(g);
    g.board.clearMarks();
    g.board.setPos(g.pos, g.lastMove);
    renderMoves(g);
    persist(g);
    if (g.mode === 'develop') renderDevStars(g);
    setBubble(T('Visszaléptünk. Gondold át újra! 🤔'), '');
    kidTurn(g);
  }

  /* ---------------- JÁTSZMA VÉGE ---------------- */
  const REASONS = {
    mate: N('Matt!'), stalemate: N('Patt – döntetlen.'), material: N('Döntetlen – nincs elég bábu a mattadáshoz.'),
    fifty: N('Döntetlen – 50 lépés óta nem volt ütés vagy gyaloglépés.'), repetition: N('Döntetlen – háromszor ismétlődött ugyanaz az állás.'),
    resign: N('Feladtad a játszmát.'),
    devdone: N('Letelt a 10 lépés – nézzük, mennyi csillagot gyűjtöttél!'),
    promoted: N('A gyalogból vezér lett! 👑'), promotedRook: N('A gyalogból bástya lett – így is nyerő, és itt pont ez volt a jó választás! 🗼'),
    lessonLong: N('Túl sokáig tartott, és a gyalog nem jutott be. Próbáld rövidebb úton!'), promotedOpp: N('Az ellenfél gyalogja beért, és vezér lett belőle.'),
    pawnTaken: N('Leütötted a gyalogot! Ez döntetlen – és most pont ez volt a cél. 🛡️'), pawnLost: N('A gyalogodat leütötték, így döntetlen lett.'),
    held: N('Kitartottál! A gyalog nem jut be – döntetlen, és most pont ez volt a cél. 🛡️')
  };
  function endGame(g, status) {
    if (g.over) return;
    g.over = true;
    Brain.cancel();
    ringStop(g);
    settleClock(g);
    if (g.board) {
      g.board.interactive = false;
      if (g.board.cancelPromotion) g.board.cancelPromotion();
    }
    if (isFree(g)) { endFree(g, status); return; }
    if (g.mode === 'tournament') {
      if (g.resignDialog) g.resignDialog.close();
      $('#pressclock').disabled = true;
      $('#think').textContent = '';
      setBubble(T('Vége a játszmának.'), '');
      renderClocks(g);
      renderMoves(g);
    }
    const s = st();
    const ownSlot = s.currentGame && s.currentGame.id === g.id;
    if (s.history.some(h => h.id === g.id)) { if (ownSlot) s.currentGame = null; save(); go(home); return; }
    const res = status.winner === -1 ? 'draw' : status.winner === g.kidColor ? 'win' : 'loss';
    const kidMoves = countKidMoves(g);
    const blunders = g.records.filter(r => r.kind === 'blunder').length + (g.undone || 0);
    const finished = status.reason !== 'resign' && !((status.reason === 'flag' || status.reason === 'flagdraw') && status.flagged === g.kidColor);
    // csak a „valódi” játszma számít (legalább 6 saját lépés, vagy győzelem)
    // (a trükk gyors mattja külön jutalmat kap: ne lehessen vele korlátlanul győzelmeket és XP-t gyűjteni)
    const qualifying = g.trap ? kidMoves >= 10 : (kidMoves >= 6 || res === 'win');
    const missed = g.records.filter(r => r.kind === 'missed' || r.kind === 'missedMate').length;
    const xp = [];
    let phaseMsg = '';
    if (g.mode === 'develop') {
      const gaveUp = status.reason === 'resign';
      const stars = gaveUp ? 0 : devStars(g) + (blunders === 0 ? 1 : 0);
      g.devFinal = stars;
      const S = schoolSt(), prev = S.s5 || {};
      const runsToday = prev.date === SE.today() ? (prev.runs || 0) : 0;
      S.s5 = { done: !!prev.done || stars >= 4, best: Math.max(prev.best || 0, stars), date: SE.today(), runs: runsToday + (gaveUp ? 0 : 1) };
      if (runsToday < 3 && stars) xp.push([stars * 2, T('Fejlődési verseny: {n} csillag', { n: stars })]);
      if (!prev.done && stars >= 4) xp.push([15, T('Lecke kész!')]);
      phaseMsg = gaveUp ? T('Feladtad a versenyt – ez most nem számít. Próbáld újra!') : (stars >= 6 ? T('🥇 Aranyérem! Nagyon szép kezdés!') : stars >= 4 ? T('🥈 Ezüstérem! Jól kezdtél.') : T('🥉 Bronzérem – próbáld újra, gyűjts legalább 4 csillagot!')) + ' ' + (blunders ? T('(Lógó bábu: {n} – ezért most nem jár a +1 csillag.)', { n: blunders }) : T('(+1 ⭐, mert nem hagytál lógó bábut!)'));
      if (g.training && S.s5.done && trainingAdvance(1, true)) g.trainNext = true;
      updateSchoolDone();
    } else if (g.mode === 'pawn') {
      if (status.success) {
        const first = !s.stats.pawnEnd[g.lessonId];
        s.stats.pawnEnd[g.lessonId] = (s.stats.pawnEnd[g.lessonId] || 0) + 1;
        xp.push([first ? 30 : 5, first ? T('Új gyalogvégjáték-lecke!') : T('Gyalogvégjáték gyakorlás')]);
      } else phaseMsg = T('Próbáld újra! Tipp: {tip}', { tip: T(g.lesson.short) });
    } else if (g.mode === 'endgame') {
      const eg = ENDGAMES.find(e => e.id === g.endgameId);
      if (res === 'win') {
        const first = !s.stats.endgames[eg.id];
        s.stats.endgames[eg.id] = (s.stats.endgames[eg.id] || 0) + 1;
        xp.push([first ? 40 : 10, T('Mattot adtál!')]);
      } else if (status.reason === 'stalemate') phaseMsg = T('Patt lett! Legközelebb hagyj lépési lehetőséget a királynak, amíg nem adsz mattot.');
    } else if (!qualifying) {
      if (!(g.trap && res === 'win')) phaseMsg = T('Ez a játszma nagyon rövid volt, ezért nem számít bele az eredményekbe.') + ' ';
    } else {
      s.stats.games++;
      if (res === 'win') s.stats.wins++; else if (res === 'draw') s.stats.draws++; else s.stats.losses++;
      if (g.mode === 'tournament' && status.reason !== 'resign') s.stats.tourney++;
      if (g.opening.castled) s.stats.castles++;
      xp.push([kidMoves >= 6 && finished ? 20 : 5, T('Lejátszott játszma')]);
      if (res === 'win') { xp.push([10 * (BOTS[g.bot].level || g.bot), T('Győzelem: {name}', { name: T(BOTS[g.bot].name) })]); if (!g.trap) s.levelWins[g.bot] = (s.levelWins[g.bot] || 0) + 1; }
      if (SE.cleanGameBonus(g, kidMoves, blunders, finished)) xp.push([50, T('Lógó bábu nélkül! 🛡️')]);
      if (g.opening.castled && g.opening.castledAt <= 10) xp.push([15, T('Sáncolás a 10. lépésig')]);
      if (g.opening.developedAt10 === 4) xp.push([15, T('Minden huszár és futó kint a 10. lépésig')]);
      // ajánlott ellenfél
      const rec = s.rec;
      if (g.trap) { /* az ajándék hiba miatt a trükk-játszma nem állítja az ajánlott ellenfelet */ }
      else if (g.auto) phaseMsg += updateSkill(g, res, blunders, status);
      else if (g.bot <= 5 && g.bot >= rec.bot) {
        if (res === 'win') { rec.w++; rec.l = 0; if (rec.w >= 2 && rec.bot < 5) { rec.bot++; rec.w = 0; phaseMsg += T('Ügyes vagy! Mostantól {name} az ajánlott ellenfél.', { name: T(BOTS[rec.bot].name) }) + ' '; } }
        else if (res === 'loss' && g.bot === rec.bot) { rec.l++; rec.w = 0; if (rec.l >= 3 && rec.bot > 1) { rec.bot--; rec.l = 0; } }
      }
      // fázis
      // az A/B fokozatban a bagoly minden beavatkozása hibának számít (különben a bagoly „menti meg” a fokozást)
      // (ugyanaz a hiba csak egyszer számít, a feladott játszma pedig nem váltja a fokozatot)
      const errors = SE.phaseErrors(Object.assign({}, g, { reason: status.reason, kidMoves }));
      if (errors != null && s.settings.autoPhase && g.phase === s.phase && !kinder()) phaseMsg += updatePhase(errors);
      SE.touchDaily().games++;
      if (g.training && trainingAdvance(2, true)) phaseMsg += T('A mai edzés kész! 🏆') + ' ';
    }
    if (g.trap) phaseMsg += trapEndText(g.trap) + ' ';
    if (g.moveXp) xp.push([g.moveXp, T('Ügyes lépések a játszmában')]);
    const hist = {
      id: g.id, date: SE.today(), mode: g.mode, bot: g.bot, kid: g.kid, startFen: g.startFen, moves: g.moves, records: g.records,
      result: res, reason: status.reason, blunders, missed, kidMoves, castledAt: g.opening.castled ? g.opening.castledAt : 0,
      developedAt10: g.opening.developedAt10, phase: g.phase, warned: g.warned || 0, patient: g.patient || 0,
      endgameId: g.endgameId, lessonId: g.lessonId || null, success: !!status.success, reviewed: false, practiced: false,
      trap: g.trap ? g.trap.id : null, autoKind: g.autoKind || null
    };
    s.history.push(hist);
    if (kinder() && g.mode === 'train' && finished) s.kinder.stars += res === 'win' ? 3 : 2;
    if (s.history.length > 40) s.history = s.history.slice(-40);
    if (ownSlot) s.currentGame = null;
    save();
    xp.forEach(([n, r]) => addXP(n, r, true));
    const total = xp.reduce((a, b) => a + b[0], 0);
    if (total) toast(`+${total} XP`, 'xp');
    SE.checkDaily();
    SE.checkBadges();
    if (res === 'win') sound.good();
    if (status.reason === 'mate' && res === 'win' && g.lastMove && g.mode !== 'pawn') {
      if (SE.isBackRankMated(g.pos)) phaseMsg += T('Ez alapsori matt volt! 🏰') + ' ';
    }
    const head = g.mode === 'develop' ? ['⭐', T('{n} / 8 csillag', { n: g.devFinal })] : g.mode === 'pawn' ? (status.success ? ['🎉', T('Sikerült!')] : ['💪', T('Most nem sikerült – próbáld újra!')])
      : res === 'win' ? ['🎉', T('Nyertél!')] : res === 'draw' ? ['🤝', T('Döntetlen')] : ['💪', T('Most nem sikerült – de tanultunk belőle!')];
    const flagText = status.flagged === g.kidColor ? T('Lejárt az időd.') : T('Lejárt az ellenfél ideje.');
    const reason = status.reason === 'flag' ? flagText : status.reason === 'flagdraw' ?
      flagText + ' ' + T('A másik fél nem tud mattot adni, ezért döntetlen.') : T(REASONS[status.reason] || '');
    const kidEnd = kinder() && g.mode === 'train';
    const bagFinal = bagOn(g) ? bagLosses(g) : [];
    const retryEx = (g.mode === 'train' || g.mode === 'tournament') ? firstReviewExercise(hist, positionsOf(hist)) : null;   // egyetlen saját hiba kijavítása
    const retryBtn = retryEx ? [{ label: kinder() ? '🛟' : '🛟 ' + T('Javítsd ki a hibádat!'), title: T('Javítsd ki a hibádat!'), cls: 'accent', onClick: () => go(reviewRetry, hist, retryEx) }] : [];
    setTimeout(() => {
      if (activeGame !== g) return;
      modal({
        cls: 'win', title: head[1], dismiss: false,
        body: kidEnd ? `<div class="bigemoji">${head[0]}</div><p>${esc(reason)}</p>${bagFinal.length ? `<p class="bagrow">👜 ${bagFinal.map(p => SE.pieceHtml(p)).join('')}${retryEx ? ' ➜ 🛟' : ''}</p>` : ''}` : `<div class="bigemoji">${head[0]}</div><p>${esc(reason)}</p>
          ${g.mode !== 'endgame' && g.mode !== 'pawn' && g.mode !== 'develop' ? `<p>${T('Lógó bábu: <b>{a}</b> · Kihagyott lehetőség: <b>{b}</b>', { a: blunders, b: missed })}</p>` : ''}
          ${bagFinal.length ? `<p class="bagrow" title="${esc(T('Ezeket vitte el az ellenfél'))}">👜 ${bagFinal.map(p => SE.pieceHtml(p)).join('')}${retryEx ? ' ➜ 🛟' : ''}</p>` : ''}
          ${g.patient ? `<p>${T('⏳ Türelem-csillag: <b>{n}</b>', { n: g.patient })}</p>` : ''}
          ${xp.length ? `<ul class="xplist">${xp.map(([n, r]) => `<li><span>${esc(r)}</span><b>+${n} XP</b></li>`).join('')}<li><span><b>${T('Összesen')}</b></span><b>+${total} XP</b></li></ul>` : ''}
          ${phaseMsg ? `<p class="notice">${esc(phaseMsg)}</p>` : ''}`,
        buttons: kidEnd ? [
          ...retryBtn,
          { label: '▶', title: T('Új játék'), cls: 'good big', onClick: () => go(startGame, { mode: 'train', kid: 'w', bot: botForSkill(st().kinder.skill), auto: true }) },
          { label: '🏠', title: T('Főoldal'), cls: 'secondary big', onClick: () => go(home) }
        ] : g.mode === 'develop' ? [
          ...(g.trainNext ? [{ label: T('Tovább a játszmához ▶'), cls: 'good', onClick: () => runTraining() }] : []),
          { label: T('🔍 Nézzük át!'), cls: 'accent', onClick: () => go(review, hist) },
          { label: T('🔄 Újra'), cls: 'secondary', onClick: () => go(startGame, { mode: 'develop', kid: Math.random() < 0.5 ? 'w' : 'b', bot: 2, training: g.training && !g.trainNext }) },
          { label: T('🏫 Iskola'), cls: 'secondary', onClick: () => go(schoolView) }
        ] : g.trap ? [
          ...retryBtn,
          { label: T('🔍 Nézzük át!'), cls: 'accent', onClick: () => go(review, hist) },
          { label: T('🔄 Újra'), cls: 'secondary', onClick: () => trapGame(g.trap.id) },
          { label: T('🦊 Ravasz trükkök'), cls: 'secondary', onClick: () => go(trapList) }
        ] : [
          ...retryBtn,
          { label: T('🔍 Nézzük át!'), cls: 'accent', onClick: () => go(review, hist) },
          ...((g.mode === 'endgame' || g.mode === 'pawn') ? [{ label: T('🔄 Újra'), cls: 'secondary', onClick: () => go(startGame, { mode: g.mode, kid: g.kid, bot: 4, startFen: g.startFen, endgameId: g.endgameId, lessonId: g.lessonId }) }] : []),
          { label: (g.mode === 'endgame' || g.mode === 'pawn') ? T('Másik feladat') : T('Új játék'), cls: 'secondary', onClick: () => go((g.mode === 'endgame' || g.mode === 'pawn') ? endgameMenu : gameSetup) },
          { label: T('Főoldal'), cls: 'secondary', onClick: () => go(home) }
        ]
      });
    }, 700);
  }
  function positionsOf(h) {
    const ps = [new Position(h.startFen)];
    for (const u of h.moves) {
      const p = ps[ps.length - 1].clone();
      const m = p.moveFromUci(u);
      if (!m) break;
      p.make(m);
      ps.push(p);
    }
    return ps;
  }
  function countKidMoves(g) {
    const start = new Position(g.startFen);
    const first = start.turn;
    let n = 0;
    g.moves.forEach((u, i) => { if (((first + i) % 2) === g.kidColor) n++; });
    return n;
  }
  function updatePhase(blunders) {
    const s = st(), was = PHASE_ORDER.indexOf(s.phase), r = SE.phaseUpdate(s.phase, s.phaseStats, blunders), i = PHASE_ORDER.indexOf(r.phase);
    let msg = '';
    // automatikusan legfeljebb az Önálló módig (C) lépünk; a Verseny mód a Verseny-próbában vagy szülői beállítással jön
    if (i > was) { msg = i === 1 ? T('Mostantól kérdező módban játszol. A bagoly néha kérdez, a veszélyt te keresed meg. 🦉') : T('Nagyszerű! Már egyre kevesebb segítség kell. Mostantól: {mode}. 🚀', { mode: T(PHASES[PHASE_ORDER[i]].name) }); }
    else if (i < was) { msg = T('Most egy kicsit több segítséget kapsz: {mode}. Ez nem baj – így tanulunk! 🦉', { mode: T(PHASES[PHASE_ORDER[i]].name) }); }
    s.phase = r.phase;
    s.phaseStats = r.phaseStats;
    return msg;
  }

  /* ---------------- ÁTNÉZÉS ---------------- */
  function review(h, attempt) {
    const kidColor = h.kid === 'w' ? WHITE : BLACK;
    view().appendChild(isFree(h) ? back(T('Szülőknek'), parentView) : back(T('Főoldal')));
    const wrap = document.createElement('div');
    wrap.innerHTML = `<h1>${T('🔍 Átnézés')}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div>
        <div class="row section"><button class="btn secondary small" id="f0">⏮</button><button class="btn secondary small" id="fp">◀</button>
        <button class="btn secondary small" id="fn">▶</button><button class="btn secondary small" id="fe">⏭</button><span class="muted small" id="plyinfo"></span></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div id="retry"></div>
        <div id="moments"></div>
        <button class="btn good" id="done">${T('✅ Átnéztem')}</button></div></div>`;
    view().appendChild(wrap);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = kidColor;
    const positions = [new Position(h.startFen)];
    const movesObj = [];
    const sans = [];
    for (const u of h.moves) {
      const p = positions[positions.length - 1].clone();
      const m = p.moveFromUci(u);
      if (!m) break;
      sans.push(p.san(m, 'hu'));
      p.make(m);
      movesObj.push(m);
      positions.push(p);
    }
    let cur = positions.length - 1;
    // csoportosítva: elöl a hibák (ebből tanulunk), aztán a dicséretek, végül a megnyitási tippek
    const GROUPS = [
      { title: T('⚠️ Ezekből tanulhatunk'), kinds: ['blunder', 'stalemate', 'missed', 'missedMate'] },
      { title: T('🌟 Ügyes voltál'), kinds: ['good', 'selfSaved', 'saved'] },
      { title: T('💡 Megnyitás-tippek'), kinds: ['tip'] }
    ];
    const moments = [].concat(...GROUPS.map(G => h.records.filter(r => G.kinds.includes(r.kind))));
    const exercise = firstReviewExercise(h, positions);
    const startRetry = () => go(reviewRetry, h, exercise);
    const show = (i, rec) => {
      cur = Math.max(0, Math.min(positions.length - 1, i));
      board.clearMarks();
      if (rec) {
        const p = positions[rec.ply] || positions[0];
        const toObj = u => (typeof u === 'string' ? p.moveFromUci(u) : null);
        const played = toObj(rec.played), best = rec.kind !== 'good' ? toObj(rec.best) : null;
        if (played) board.arrow(played.from, played.to, rec.kind === 'blunder' || rec.kind === 'stalemate' ? 'red' : 'blue');
        if (best) board.arrow(best.from, best.to, 'green');
        if (attempt && rec === attempt.record) board.mark(exercise.danger.sq, 'danger');
        else if (rec.sq != null) board.mark(rec.sq, 'danger');
        let txt = esc(rec.text);
        if (rec.kind === 'blunder') {
          // a lépések nevét az állásból írjuk ki újra, így mindig a mostani nyelven és jelöléssel jelennek meg
          const bestSan = best ? p.san(best, 'hu') : rec.bestSan;
          const after = positions[rec.ply + 1];
          const reply = typeof rec.reply === 'string' && after ? after.moveFromUci(rec.reply) : null;
          const replySan = reply ? after.san(reply, 'hu') : rec.replySan;
          if (bestSan) txt += '<br>' + T('💡 Jobb lett volna: <b>{move}</b> (zöld nyíl).', { move: esc(bestSan) });
          if (replySan) txt += '<br>' + T('Az ellenfél válasza ez lehetett: <b>{move}</b>.', { move: esc(replySan) });
        }
        setBubble(txt, rec.kind === 'blunder' || rec.kind === 'stalemate' ? 'warn' : rec.kind === 'tip' || rec.kind.startsWith('missed') ? 'tip' : 'good');
      }
      board.setPos(positions[cur], cur > 0 ? movesObj[cur - 1] : null);
      $('#plyinfo').textContent = cur === 0 ? T('Kezdőállás') : T('{n}. lépés: {move}', { n: Math.ceil(cur / 2), move: sans[cur - 1] });
      $$('.moment').forEach(b => b.classList.toggle('cur', !!rec && +b.dataset.i === moments.indexOf(rec)));
      if (rec) {   // nem elolvasni kell, hanem látni: lejátsszuk, mi történt (vagy mi lett volna jobb)
        const p0 = positions[rec.ply] || positions[0];
        let steps = null;
        if (rec.kind === 'blunder' && typeof rec.played === 'string') {
          const pl = p0.moveFromUci(rec.played), aft = positions[rec.ply + 1];
          const rp = typeof rec.reply === 'string' && aft ? aft.moveFromUci(rec.reply) : null;
          if (pl && rp) steps = demoSteps(p0, pl, rp);
        } else if ((rec.kind === 'missed' || rec.kind === 'missedMate') && typeof rec.best === 'string') {
          const bm = p0.moveFromUci(rec.best);
          if (bm) steps = [{ from: bm.from, to: bm.to, piece: bm.piece, capture: !!bm.captured, burst: '🎁' }];
        }
        if (steps) { const at = cur; const run = () => { if (cur === at && document.body.contains(board.wrap)) board.demo(steps); }; addDemoButton(run); setTimeout(run, 500); }
      }
    };
    const box = $('#moments');
    if (exercise) {
      const retry = $('#retry');
      const n = positions[exercise.record.ply].fullmove;
      retry.innerHTML = `<button class="btn accent" id="retrymove">${T('Próbáld újra')}</button><p class="muted small">${T('{n}. lépés', { n })}</p>`;
      $('#retrymove').onclick = startRetry;
      if (attempt) retry.insertAdjacentHTML('afterbegin',
        `<p class="notice ${attempt.goodMove && attempt.goodSquare ? 'good' : ''}">${esc(attempt.text)}</p>`);
    }
    const LABEL = { blunder: T('❌ Lógó bábu'), missed: T('🎁 Kihagyott lehetőség'), missedMate: T('👑 Kihagyott matt'), good: T('✅ Ügyes'), saved: T('🦉 Jó döntés'), selfSaved: T('👀 Észrevetted'), tip: T('💡 Megnyitás tipp'), stalemate: T('⚠️ Patt') };
    if (!moments.length && !isFree(h)) box.innerHTML = ('<p class="card">' + T('Ebben a játszmában nem volt hiba, amit át kellene nézni. Szuper! 🌟') + '</p>');
    let lastGroup = null;
    moments.forEach((r, i) => {
      const G = GROUPS.find(x => x.kinds.includes(r.kind));
      if (G !== lastGroup) { lastGroup = G; const hh = document.createElement('h3'); hh.className = 'section'; hh.textContent = G.title; box.appendChild(hh); }
      const b = document.createElement('button');
      b.className = 'moment ' + r.kind;
      b.dataset.i = i;
      b.innerHTML = `<b>${LABEL[r.kind] || ''}</b> <span class="muted small">${T('{n}. lépés', { n: Math.floor(r.ply / 2) + 1 })}${r.san ? ': ' + SE.kidHtml(esc(sans[r.ply] || r.san)) : ''}</span>`;
      b.onclick = () => {
        if (exercise && r.ply === exercise.record.ply && !h.practiced) startRetry();
        else show(r.ply, r);
      };
      box.appendChild(b);
    });
    const res = isFree(h) && h.reason === 'resign' ? T('Befejeztük a játszmát.') : h.result === 'win' ? T('Nyertél! 🎉') : h.result === 'draw' ? T('Döntetlen 🤝') : T('Ezt most az ellenfél nyerte.');
    const bl = h.records.filter(r => r.kind === 'blunder').length;
    setBubble(`${res} ${moments.length ? T('Kattints a jobb oldali pontokra, és nézzük meg, mi történt!') : ''}${bl ? ' ' + T('Ebben a játszmában {n} lógó bábu volt – nézzük meg együtt, hol kellett volna vigyázni!', { n: bl }) : ''}`, '');
    $('#f0').onclick = () => show(0);
    $('#fp').onclick = () => show(cur - 1);
    $('#fn').onclick = () => show(cur + 1);
    $('#fe').onclick = () => show(positions.length - 1);
    const key = e => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); };
    document.addEventListener('keydown', key);
    cleanup.push(() => document.removeEventListener('keydown', key));
    $('#done').onclick = () => {
      const hh = st().history.find(x => x.id === h.id);
      if (hh && !hh.reviewed) { hh.reviewed = true; save(); }
      go(isFree(h) ? parentView : home);
    };
    if (attempt) show(attempt.record.ply, attempt.record);
    else show(positions.length - 1);
  }

  function firstReviewExercise(h, positions) {
    for (const record of h.records) {
      const pos = positions[record.ply];
      if (!pos || record.kind !== 'blunder' || !record.played || pos.turn !== (h.kid === 'b' ? BLACK : WHITE)) continue;
      const m = pos.moveFromUci(record.played);
      const danger = m && SE.reviewDanger(pos, m);
      if (danger) return { record, pos, m, danger };
    }
    return null;
  }

  function reviewRetry(h, exercise) {
    const { record, pos, m, danger } = exercise;
    view().appendChild(back(T('Átnézés'), () => review(h)));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('Próbáld újra')}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
        <div class="side"><div class="bubble" id="bubble" aria-live="polite"></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = board.kidColor = pos.turn;
    board.showCheck = false;
    board.setPos(pos, null);
    board.arrow(m.from, m.to, 'blue');   // kék nyíl: ezt lépted
    board.render();
    const san = pos.san(m, 'hu');
    const question = danger.type === 'capture' ? T('Melyik bábudat üthetné le az ellenfél? Koppints arra a bábura!') :
      T('Az ellenfél mattot adhatna. Koppints arra a bábudra, amelyik mattot kapna!');
    setBubble(T('Ezt lépted: <b>{move}</b>.', { move: esc(san) }) + ' ' + question, '');
    let square;
    board.onSquare = s => {
      square = s;
      board.onSquare = null;
      board.interactive = true;
      setBubble(T('Most lépj úgy, hogy elkerüld a veszélyt!'), '');
    };
    board.onMove = move => {
      board.interactive = false;
      const an = SE.analyzeTurn(pos);
      const goodMove = SE.classifyMove(pos, move, an).kind !== 'blunder';
      const goodSquare = square === danger.sq;
      const moveText = goodMove ? T('Biztonságosabb lépést találtál!') : T('Ez a lépés is veszélyes. Megpróbálhatod még egyszer.');
      const squareText = goodSquare ? T('Jól láttad, melyik bábu volt veszélyben.') :
        T('{Asq} mezőn álló bábud volt veszélyben.', SE.sqp(sqName(danger.sq)));
      if (!h.practiced) {
        h.practiced = true;
        if (!st().reviewPractice[danger.type]) st().reviewPractice[danger.type] = { date: SE.today(), position: pos.key() };
        save();
        addXP(10, T('Újra megpróbáltad!'));
      }
      go(review, h, { record, goodMove, goodSquare, text: squareText + ' ' + moveText });
    };
  }


  /* ---------------- CSAK JÁTSZOM (szabad játék a Játszótárssal) ---------------- */
  /* Nincs tanács, kérdés, figyelmeztetés, XP-felugrás. Az ellenfél neve és arca mindig ugyanaz; az ereje csak két játszma között
     változik (free.js). Az óvodás és az iskolás szabad játék külön mentési helyen, külön erősséggel él. */
  const isFree = g => !!g && g.mode === 'free';
  const freeHome = profile => (profile === 'kinder' ? st().kinder : st());

  function startFree() {
    Brain.warm();
    const kd = kinder(), p = freeHome(kd ? 'kinder' : 'school');
    if (!p.freeGame) {
      if (p.free.rating == null) p.free.rating = SE.freeStart(kd ? p.skill : recSkill(st()), kd);
      p.freeGame = { id: Date.now(), created: SE.today(), mode: 'free', profile: kd ? 'kinder' : 'school', kid: kd ? 'w' : p.free.nextColor,
        level: SE.freeOpponent(p.free, kd), startFen: SE.START_FEN, moves: [] };
    }
    const g = Object.assign({}, p.freeGame, { moves: p.freeGame.moves.slice(), records: [], phase: 'C', book: new Map() });
    g.kidColor = g.kid === 'w' ? WHITE : BLACK;
    rebuild(g);
    activeGame = g;
    renderFree(g);
    persist(g);
    if (checkEnd(g)) return;
    if (g.pos.turn === g.kidColor) freeTurn(g); else computerMove(g);
  }

  function renderFree(g) {
    view().innerHTML = `
      <div class="game gm free">
        <div><div class="boardhost" id="bh"></div></div>
        <div class="side">
          <div class="card opp"><span class="av">🤖</span><div><div class="nm">${T('Játszótárs')}</div><div class="thinking" id="think" aria-live="polite"></div></div></div>
          <div class="card freeend" id="freeend" aria-live="polite" tabindex="-1" hidden></div>
          <div class="row ctl">
            <button class="btn small secondary" id="leave"${kt(T('⏸️ Szünet'))}>${kl(T('⏸️ Szünet'))}</button>
            <button class="btn small secondary" id="resign"${kt(T('🏳️ Feladom'))}>${kl(T('🏳️ Feladom'))}</button>
          </div>
          ${kinder() ? '' : `<details class="movelist"><summary>${T('Lépések')}</summary><div class="moves" id="moves"></div></details>`}
        </div>
      </div>`;
    const board = g.board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = board.kidColor = g.kidColor;
    board.onMove = m => {
      if (activeGame !== g || g.over || g.pos.turn !== g.kidColor) return;
      const uci = g.pos.uci(m), lm = g.pos.legalMoves().find(x => g.pos.uci(x) === uci);
      if (!lm) return;
      board.interactive = false;
      applyMove(g, lm, g.pos.san(lm, 'hu'));
      if (!checkEnd(g)) computerMove(g);
    };
    board.setPos(g.pos, g.lastMove);
    renderMoves(g);
    $('#leave').onclick = () => {
      const ok = persist(g);
      go(home);
      if (!ok) toast(T('⚠️ A mentés nem sikerült ebben a böngészőben – a játszma bezáráskor elveszhet.'), 'bad');
    };
    $('#resign').onclick = () => { g.resignDialog = modal({
      cls: 'ask', title: T('Befejezed ezt a játszmát?'),
      buttons: [kbtn(T('Játszom tovább'), '▶️', { cls: 'good' }), kbtn(T('Feladom'), '🏳️', { cls: 'secondary', onClick: () => endGame(g, { over: true, winner: g.kidColor ^ 1, reason: 'resign' }) })]
    }); };
  }

  function freeTurn(g) {
    if (activeGame !== g || g.over) return;
    $('#think').textContent = T('Te jössz.');
    g.board.interactive = true;
  }

  function endFree(g, status) {
    if (g.resignDialog) g.resignDialog.close();
    const s = st(), p = freeHome(g.profile), today = SE.today();
    const res = status.winner === -1 ? 'draw' : status.winner === g.kidColor ? 'win' : 'loss';
    const resigned = status.reason === 'resign', known = p.free.history.some(h => h.id === g.id);
    const paid = p.free.day.date === today ? p.free.day.rewarded : 0;
    p.free = SE.freeUpdate(p.free, { id: g.id, date: today, mode: 'free', profile: g.profile, kid: g.kid, level: g.level, startFen: g.startFen,
      moves: g.moves, result: res, reason: status.reason, kidMoves: countKidMoves(g), finished: !resigned });
    p.freeGame = null;
    let xp = 0;
    if (!known && !resigned) {
      SE.touchDaily().games++;   // a mai célba beszámít; a hagyományos statisztikába, fokozatba és ajánlott szintbe nem
      if (g.profile === 'kinder') s.kinder.stars += 2;
      if (p.free.day.rewarded > paid) xp = 10;   // az eredménytől független, naponta legfeljebb három játszmáért jár
    }
    if (!save()) toast(T('⚠️ A mentés nem sikerült ebben a böngészőben – a játszma bezáráskor elveszhet.'), 'bad');
    if (xp) addXP(xp, '', true);
    SE.checkDaily();   // az ünneplés és az XP-felirat a főoldalig vár (deferCelebrations)
    if (res === 'win') sound.good();
    $('#think').textContent = '';
    const [ico, title, line] = resigned ? ['👋', T('Befejeztük a játszmát.'), T('Köszönöm a játékot!')] : res === 'win' ? ['🎉', T('Nyertél!'), T('Szép játék volt!')] : res === 'draw' ? ['🤝', T('Döntetlen'), T('Ez most döntetlen lett.')] :
      ['♟️', T('Most a Játszótárs nyert.'), T('Köszönöm a játékot!')];
    const why = resigned ? '' : T(REASONS[status.reason] || '');
    const box = $('#freeend');
    box.hidden = false;
    box.innerHTML = `<div class="bigemoji">${ico}</div><h2>${title}</h2><p>${line}</p>${why ? `<p class="small muted">${esc(why)}</p>` : ''}
      <div class="row"><button class="btn good" id="again"${kt(T('Még egy játszma'))}>${kinder() ? '▶️' : T('Még egy játszma')}</button><button class="btn secondary" id="fhome"${kt(T('Főoldal'))}>${kinder() ? '🏠' : T('Főoldal')}</button></div>`;
    $('.game.free .ctl').hidden = true;
    $('#again').onclick = () => go(startFree);
    $('#fhome').onclick = () => go(home);
    if (kinder()) speakText(title + ' ' + line + ' ' + why, false);   // olvasni nem tudó gyereknek
    renderHeader();
    box.focus({ preventScroll: true });   // nem a gombra: egy véletlen dupla Enter ne indítson új játszmát
    if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
  }

  /* ---------------- HÁTTÉRELEMZŐ (leckék a saját játszmákból) ---------------- */
  /* Külön worker: csak akkor dolgozik, ha nincs játszma, a lap látszik, és ez az ablak írhat. Játszma indulásakor azonnal megáll,
     később a félbehagyott jelölttől folytatja. Bizonytalan eredményből nem lesz lecke. */
  const Analyst = (function () {
    const ENOUGH = 4, PER_GAME = 2;
    const skip = new Set();   // ebben a munkamenetben nem sikerült megvizsgálni (elakadt worker): később újra sorra kerül
    let w = null, run = 0, busy = false, broken = false, timer = null, wait = null;
    function drop() {
      if (w) { try { w.terminate(); } catch (e) { /* már leállt */ } }
      w = null;
      if (wait) { clearTimeout(wait.t); const done = wait.done; wait = null; done(null); }
    }
    function stop() { run++; busy = false; clearTimeout(timer); timer = null; drop(); }
    function ask(msg, ms) {
      return new Promise(resolve => {
        try {
          if (!w) {
            const url = URL.createObjectURL(new Blob([SE.ANALYST_SRC], { type: 'text/javascript' }));
            w = new Worker(url);
            URL.revokeObjectURL(url);
            w.onmessage = e => { if (!wait || !e.data || e.data.id !== wait.id) return; clearTimeout(wait.t); const done = wait.done; wait = null; done(e.data); };
            w.onerror = () => { broken = true; drop(); };
          }
          wait = { id: Math.random(), done: resolve, t: setTimeout(drop, ms) };
          w.postMessage(Object.assign({ id: wait.id }, msg));
        } catch (e) { broken = true; drop(); resolve(null); }
      });
    }
    const allowed = () => !broken && !!SE.ANALYST_SRC && typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && !kinder() && !document.hidden && SE.canWrite() && !(activeGame && !activeGame.over);
    const fresh = s => s.lessons.filter(l => !l.done).length;
    /* Azonosító szerint csökkenő sorrend: elöl a legutóbbi játszma. */
    function games(s) {
      return s.free.history.concat(s.history.filter(h => (h.mode === 'train' || h.mode === 'tournament') && !h.trap && h.autoKind !== 'kinder'))
        .sort((a, b) => b.id - a.id);
    }
    const nextGame = s => (fresh(s) >= ENOUGH ? null : games(s).find(g => !skip.has(g.id) && !s.lessonScan.completed.includes(g.id)) || null);
    function add(s, l) {
      if (s.lessons.some(x => x.id === l.id || x.fen === l.fen)) return;
      s.lessons.push(l);
      while (s.lessons.length > SE.LESSON_MAX) {   // előbb a már megoldottak, aztán a legkevésbé fontos esik ki
        const old = s.lessons.findIndex(x => x.done);
        s.lessons.splice(old >= 0 ? old : s.lessons.indexOf(s.lessons.reduce((a, b) => (b.priority < a.priority ? b : a))), 1);
      }
      const h = s.free.history.find(x => x.id === l.gameId);
      if (h && !h.topics.includes(l.type) && h.topics.length < PER_GAME) h.topics.push(l.type);
    }
    async function work(my) {
      const s = st(), ok = () => my === run && st() === s && allowed();   // visszatöltött vagy törölt mentésbe régi eredmény nem kerülhet
      for (let g; ok() && (g = nextGame(s));) {
        const scan = s.lessonScan;
        const r = await ask({ task: 'candidates', game: { id: g.id, date: g.date, mode: g.mode, kid: g.kid, result: g.result, startFen: g.startFen, moves: g.moves }, opts: { timeMs: 1500 } }, 5000);
        if (!ok()) return;
        if (!r || !r.candidates) { skip.add(g.id); continue; }
        const list = r.candidates;
        for (let i = scan.pending && scan.pending.gameId === g.id ? scan.pending.candidateIndex : 0; i < list.length; i++) {
          const c = list[i], mine = s.lessons.filter(l => l.gameId === g.id);
          if (mine.length >= PER_GAME) break;
          if (!mine.some(l => l.type === c.type || Math.abs(l.ply - c.ply) < 6)) {
            const p = await ask({ task: 'lesson', candidate: c, opts: { timeMs: 3000 } }, 4500);
            if (!ok()) return;
            if (p && p.status === 'proved' && p.lesson) add(s, p.lesson);
          }
          scan.pending = { gameId: g.id, candidateIndex: i + 1 };
          save();
        }
        const ids = new Set(games(s).map(x => x.id));
        scan.completed = scan.completed.filter(id => ids.has(id)).concat(g.id).slice(-60);
        scan.pending = null;
        save();
      }
    }
    function kick() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (busy || !allowed()) return;
        busy = true;
        const my = ++run, s = st();
        const end = () => { if (my !== run) return; busy = false; drop(); if (st() !== s) { skip.clear(); kick(); } if (API.onIdle) API.onIdle(); };
        work(my).then(end, end);
      }, 700);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else kick(); });
    const API = { kick, stop, onIdle: null, hasGames: () => games(st()).length > 0, pending: () => allowed() && !!nextGame(st()) };
    return API;
  })();

  /* ---------------- SAJÁT JÁTÉKOM FEJLESZTÉSE ---------------- */
  function lessonDay() {
    const s = st();
    if (s.lessonDay.date !== SE.today()) s.lessonDay = { date: SE.today(), done: 0, rewarded: 0 };
    return s.lessonDay;
  }
  const nextLesson = () => (lessonDay().done >= SE.LESSON_DAILY_MAX ? null : SE.pickLesson(st().lessons, SE.today()));

  function ownGames() {
    const l = nextLesson();
    if (l) { lessonRun(l); return; }
    view().appendChild(back());
    const c = document.createElement('div');
    const full = lessonDay().done >= SE.LESSON_DAILY_MAX, search = !full && Analyst.pending();
    const [ico, title, text] = full ? ['⭐', T('Mára kész vagy! ✅'), T('Holnap megint megnézhetünk egy lépést.')] :
      !Analyst.hasGames() ? ['🔍', T('Itt lesznek a saját játszmáid.'), T('Játssz egyet, és keresek benne egy érdekes pillanatot!')] :
      search ? ['🦉', T('Keresek egy érdekes pillanatot a játszmádból.'), ''] : ['🌟', T('Most nincs új feladatod.'), T('Játssz egyet, és keresek benne egy érdekes pillanatot!')];
    c.innerHTML = `<h1>${T('🔍 Saját játékom fejlesztése')}</h1><div class="card lessonempty" aria-live="polite"><div class="bigemoji${search ? ' searching' : ''}">${ico}</div><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}
      <div class="row"><button class="btn good" id="lplay">🎮 ${T('Csak játszom')}</button><button class="btn secondary" id="lhome">${T('Főoldal')}</button></div></div>`;
    view().appendChild(c);
    $('#lplay').onclick = () => go(startFree);
    $('#lhome').onclick = () => go(home);
    if (search) {   // ha az elemző végzett, a képernyő magától frissül
      Analyst.onIdle = () => { if (document.body.contains(c)) go(ownGames); };
      cleanup.push(() => { Analyst.onIdle = null; });
      const iv = setInterval(() => { if (nextLesson()) go(ownGames); }, 600);
      cleanup.push(() => clearInterval(iv));
    }
  }

  const LESSON_TEXT = {
    save: { ask: N('Meg tudod menteni a bábudat?'), good: N('Megmentetted a bábudat! ⭐'), show: N('Nézd, így biztonságba kerül a bábud.') },
    capture: { ask: N('Melyik bábut ütheted le biztonságosan?'), good: N('Biztonságosan leütötted a bábut! ⭐'), show: N('Nézd, ezt a bábut biztonságosan leütheted.') },
    mate1: { ask: N('Találsz itt egy mattot?'), good: N('Mattot adtál! ⭐'), show: N('Nézd, ezzel a lépéssel mattot adsz.') },
    safer: { ask: N('Találsz itt egy biztonságosabb lépést?'), good: N('Ügyes! Ez biztonságosabb lépés. ⭐'), show: N('Nézd, ez a lépés biztonságosabb.') },
    preventMate: { ask: N('Hogyan védheted meg a királyodat?'), good: N('Kivédted a mattot! ⭐'), show: N('Nézd, így most elkerülöd a mattot.') }
  };
  function lessonRun(l) {
    const pos = new Position(l.fen), threatened = SE.lessonThreatened(l), words = LESSON_TEXT[threatened ? l.type : 'safer'];
    const move = u => pos.moveFromUci(u);
    view().appendChild(back());
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('🔍 Saját játékom fejlesztése')}</h1>
      <div class="game gm"><div><div class="boardhost" id="bh"></div></div>
        <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble" aria-live="polite"></div></div>
          <div class="row ctl" id="lrow"></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = board.kidColor = pos.turn;
    let tries = 0, tried = false, over = false;
    const buttons = list => {
      const row = $('#lrow');
      row.innerHTML = '';
      for (const [label, cls, fn] of list) {
        const b = document.createElement('button');
        b.className = 'btn ' + cls;
        b.innerHTML = label;
        b.onclick = fn;
        row.appendChild(b);
      }
      if (!list[0][1].includes('secondary')) row.firstChild.focus({ preventScroll: true });   // a „Mutasd!” ne süljön el véletlen Enterre
    };
    const clean = () => { board.clearMarks(); board.setPos(pos, null); };

    /* 1. Emlék: legfeljebb két féllépés abból, ami történt (vagy történhetett volna). */
    function memory() {
      const m = move(l.actual[0]), after = pos.clone();
      after.make(m);
      const reply = (l.type === 'save' || l.type === 'preventMate') && l.actual[1] ? after.moveFromUci(l.actual[1]) : null;
      clean();
      board.arrow(m.from, m.to, 'blue');
      if (reply) board.arrow(reply.from, reply.to, 'red');
      board.drawArrows();
      setBubble(T('Ezt lépted a játszmában.') + (!reply ? '' : ' ' + (l.hypothetical ? T('Ezt léphette volna az ellenfeled.') :
        l.type === 'preventMate' ? T('Itt az ellenfeled mattot adott.') : T('Itt az ellenfeled leütötte a bábudat.'))), '');
      const play = () => board.demo(demoSteps(pos, m, reply));
      addDemoButton(play);
      const t = setTimeout(play, 500);
      cleanup.push(() => clearTimeout(t));
      buttons([[T('Tovább ▶'), 'good', () => { clearTimeout(t); question(); }]]);
    }
    /* 2. Ugyanaz az állás, most a gyerek lép. */
    function question(text, kind) {
      clean();
      if (l.type === 'save' && threatened) board.mark(l.targetSq, 'danger');
      board.render();
      board.interactive = true;
      setBubble(text || T(words.ask), kind || '');
      buttons([[T('💡 Mutasd!'), 'secondary', () => finish(false)]]);
    }
    board.onMove = m => {
      if (over) return;
      const uci = pos.uci(m), v = uci === l.actual[0] ? 'incorrect' : SE.checkTry(l, uci);   // az eredeti lépésnél bizonyítottan van jobb
      tried = true;   // a próbálkozás számít, nem az eredménye
      if (v === 'correct') { finish(true, m); return; }
      if (v === 'unknown') { question(T('Ezt a lépést még nem tudom biztosan megítélni.') + ' ' + T('Próbáld meg még egyszer!'), 'tip'); return; }   // nem fogyaszt próbát
      if (++tries >= 2) finish(false); else question((uci === l.actual[0] ? T('Ezt lépted akkor is.') : T('Ez most még nem az.')) + ' ' + T('Próbáld meg még egyszer!'), 'tip');
    };
    /* 3. A gyerek saját megoldása, vagy a megmutatott jobb lépés. A „Mutasd!” nem kudarc. */
    function finish(solved, m) {
      if (over) return;
      over = true;
      board.interactive = false;
      const best = solved ? m : move(l.better[0]), after = pos.clone();
      after.make(best);
      const place = () => { board.clearMarks(); board.arrow(best.from, best.to, 'green'); board.setPos(after, best); };
      setBubble(T(solved ? words.good : words.show), 'good');
      if (solved) { sound.good(); place(); } else {
        const play = () => { clean(); board.demo(demoSteps(pos, best, null), { pause: 300, done: place }); };
        play();
        addDemoButton(play);
      }
      const day = lessonDay();
      let xp = 0;
      if (!l.done) {
        l.done = true;
        l.attempts = tries;
        l.shownAt = SE.today();
        day.done = Math.min(SE.LESSON_DAILY_MAX, day.done + 1);
        if (tried && !l.rewarded && day.rewarded < day.done) { l.rewarded = true; day.rewarded++; xp = 10; }
      }
      save();
      if (xp) addXP(xp, solved ? T('Megoldottad!') : T('Megpróbáltad!'));
      Analyst.kick();
      const theme = SE.lessonPracticeTheme(l);
      buttons([
        [T('Kész'), 'good', () => go(home)],
        ...(theme ? [[T('Gyakorolj ilyet'), 'secondary', () => go(puzzleRun, theme, {})]] : []),
        ...(nextLesson() ? [[T('Még egyet?'), 'secondary', () => go(ownGames)]] : [])
      ]);
    }
    memory();
  }

  /* Szülői összesítő: a szabad játszmák a hagyományos statisztikától külön. */
  function freeParentHtml() {
    const f = freeHome(kinder() ? 'kinder' : 'school').free, sum = SE.freeSummary(f);
    const icon = { win: '🟢', draw: '⚪', loss: '🔴' }, name = { win: T('győzelem'), draw: T('döntetlen'), loss: T('vereség') };
    const topic = { save: T('Érdemes gyakorolni a megtámadott bábuk megmentését.'), capture: T('Érdemes gyakorolni a biztonságos ütéseket.'),
      mate1: T('Érdemes gyakorolni az egylépéses mattokat.'), preventMate: T('Érdemes gyakorolni a matt kivédését.') }[sum.frequentTopic];
    const lv = sum.levels, W = 480, H = 150, P = 30;
    const x = i => (lv.length === 1 ? W / 2 : P + (W - 2 * P) * i / (lv.length - 1)), y = v => H - 20 - (H - 34) * v / 100;
    const chart = lv.length ? `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(T('A Játszótárs erőssége'))}">
      ${[0, 50, 100].map(v => `<line x1="${P}" x2="${W - P}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)"/><text x="${P - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      <polyline fill="none" stroke="#4a86d4" stroke-width="3" stroke-linejoin="round" points="${lv.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>${lv.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#4a86d4"><title>${Math.round(v)}</title></circle>`).join('')}</svg>` : '';
    return `<div class="card section"><h3>${T('🎮 Szabad játszmák')}</h3>
      <p class="small muted">${T('A gyerek itt segítség nélkül játszik. A gép minden játszma után magától egy kicsit erősebb vagy gyengébb lesz.')}</p>
      <p>${T('Befejezett játszmák: <b>{n}</b>', { n: sum.games })}</p>
      ${sum.recent.length ? `<p>${T('Az utolsó eredmények (balról a régebbi):')} ${sum.recent.map(r => `<span role="img" title="${esc(name[r])}" aria-label="${esc(name[r])}">${icon[r]}</span>`).join(' ')}</p>` : `<p class="muted">${T('Még nincs ilyen játszma.')}</p>`}
      ${topic ? `<p class="notice">${topic}</p>` : ''}
      ${chart ? `<h4>${T('A Játszótárs erőssége')}</h4><p class="small muted">${T('A gép szintje 0 és 100 között változik.')}</p>${chart}` : ''}
      ${f.history.length ? `<div class="table-scroll"><table class="tbl"><tr><th>${T('Dátum')}</th><th>${T('Szín')}</th><th>${T('Eredmény')}</th><th></th></tr>${f.history.slice(-10).reverse().map(h =>
        `<tr><td>${esc(h.date)}</td><td>${h.kid === 'w' ? T('világos') : T('sötét')}</td><td>${h.reason === 'resign' ? T('abbahagyta') : name[h.result]}</td><td><button class="btn secondary small" data-frev="${esc(h.id)}">${T('Átnézés')}</button></td></tr>`).join('')}</table></div>` : ''}</div>`;
  }

  /* ---------------- MEGNYITÁS-ISKOLA ---------------- */
  const SCHOOL = SE.SCHOOL.STEPS;
  function schoolSt() { if (!st().school) st().school = {}; return st().school; }
  /* A verseny előtti utolsó 3 nap: nincs új anyag, csak ismétlés és játék. */
  function finalDays() {
    const d = st().settings.tournamentDate;
    if (!d) return false;
    const n = SE.daysBetween(SE.today(), d);
    return n >= 0 && n <= 3;
  }
  function shortLines() { return SE.OPENING_LINES.filter(l => l.core); }
  function stepDone(step) {
    if (step.type === 'lines') return shortLines().every(l => lineStars(l.id) >= 1);
    return !!(schoolSt()[step.id] && schoolSt()[step.id].done);
  }
  function nextSchoolStep() { return SCHOOL.find(s => !stepDone(s)) || null; }
  function stepUnlocked(i) { return i === 0 || stepDone(SCHOOL[i - 1]); }
  function updateSchoolDone() {
    if (!st().stats.schoolDone && SCHOOL.every(stepDone)) { st().stats.schoolDone = true; save(); SE.checkBadges(); }
  }
  function posFromPage(pg) {
    const p = new Position(pg.fen || SE.START_FEN);
    for (const u of pg.moves || []) p.make(p.moveFromUci(u));
    return p;
  }

  function schoolView() {
    updateSchoolDone();
    view().appendChild(back());
    const c = document.createElement('div');
    const next = nextSchoolStep();
    const doneN = SCHOOL.filter(stepDone).length;
    const best = (schoolSt().s5 || {}).best || 0;
    c.innerHTML = `<h1>${T('🏫 Megnyitás-iskola')}</h1>
      <p class="muted">${T('Lépésről lépésre: előbb a 3 aranyszabály, aztán a saját rövid terved. Egy lépés csak pár perc!')}</p>
      ${finalDays() ? ('<p class="notice">' + T('🏆 A verseny előtti napokban már nincs új anyag – ismételj, és játssz sokat! 💪') + '</p>') : ''}
      <div class="card"><div class="small muted">${T('Haladás: {a}/{b} lépés kész', { a: doneN, b: SCHOOL.length })}${best ? ' · ' + T('Legjobb fejlődési verseny: ⭐ {n}/8', { n: best }) : ''}</div>
        <div class="progress"><i style="width:${Math.round(100 * doneN / SCHOOL.length)}%"></i></div></div>
      <div class="grid tiles section" id="steps"></div>
      <div class="grid tiles section"><button class="tile big" id="traptile"><span class="ico">🦊</span><span class="t">${T('Ravasz trükkök')}</span><span class="d">${T('Kezdő csapdák: megnézed, gyakorlod, aztán játszmában is kipróbálod!')}</span><span>⭐ ${SE.TRAPS.reduce((a, t) => a + SE.trapStars(st().traps[t.id]), 0)}/${SE.TRAPS.length * 3}</span></button></div>`;
    view().appendChild(c);
    $('#traptile').onclick = () => { trapFromHome = false; go(trapList); };
    SCHOOL.forEach((s, i) => {
      const done = stepDone(s), unl = stepUnlocked(i), isNext = next && next.id === s.id;
      const el = document.createElement('button');
      el.className = 'tile' + (isNext ? ' big' : '');
      const info = s.desc ? T(s.desc) : T('{a} oldal + {b} kérdés', { a: (s.pages || []).length, b: (s.quiz || []).length });
      el.innerHTML = `<span class="ico">${unl ? s.icon : '🔒'}</span><span class="t">${esc(/^\d/.test(T(s.name)) ? T(s.name) : (i + 1) + '. ' + T(s.name))}</span><span class="d">${SE.kidHtml(esc(info))}</span>
        <span>${done ? ('<span class="tag green">' + T('✅ Kész – ismételheted') + '</span>') : isNext ? ('<span class="tag">' + T('▶ Ez következik') + '</span>') : unl ? '' : ('<span class="tag blue">' + T('Előbb az előző lépés') + '</span>')}</span>`;
      el.onclick = () => { if (!unl) { toast(T('Előbb az előző lépést fejezd be! 🔒')); return; } openStep(s, {}); };
      $('#steps').appendChild(el);
    });
  }

  function openStep(s, o) {
    o = o || {};
    if (s.type === 'develop') return go(startGame, { mode: 'develop', kid: Math.random() < 0.5 ? 'w' : 'b', bot: 2, training: !!o.training });
    if (s.type === 'lines') return o.training ? go(openingTrainer, pickTrainingLine(), { training: true, fromSchool: true }) : go(schoolLines);
    go(lessonView, T(s.name), s.pages, {
      icon: s.icon, training: o.training, backLabel: T('Megnyitás-iskola'), backFn: schoolView,
      doneLabel: T('Jöhetnek a kérdések! ▶'), onDone: () => go(quizRun, s, 0, o, { firstTry: 0 })
    });
  }

  /* Általános tananyag-nézet: oldalak táblaképpel, nyilakkal, jelölésekkel. */
  function lessonView(title, pages, o) {
    view().appendChild(back(o.backLabel || T('Vissza'), o.backFn || home));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${o.icon || '📖'} ${esc(title)} ${o.training ? ('<span class="tag">' + T('Napi edzés') + '</span>') : ''}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="small muted" id="pageno"></div>
        <div class="row"><button class="btn secondary small" id="prevp">${T('◀ Vissza')}</button><button class="btn accent" id="nextpg">${T('Tovább ▶')}</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    let i = 0;
    const show = () => {
      const P = pages[i];
      const pos = posFromPage(P);
      board.orient = P.orient === 'b' ? BLACK : WHITE;
      board.clearMarks();
      (P.marks || []).forEach(([s, k]) => board.mark(SE.sqIndex(s), k));
      (P.arrows || []).forEach(([a, b, col]) => board.arrow(SE.sqIndex(a), SE.sqIndex(b), col));
      board.setPos(pos, null);
      setBubble(esc(T(P.text)), P.kind || '');
      $('#pageno').textContent = `${i + 1} / ${pages.length}`;
      $('#prevp').disabled = i === 0;
      $('#nextpg').textContent = i === pages.length - 1 ? (o.doneLabel || T('Kész ▶')) : T('Tovább ▶');
    };
    $('#prevp').onclick = () => { if (i > 0) { i--; show(); } };
    $('#nextpg').onclick = () => { if (i < pages.length - 1) { i++; show(); return; } if (o.onDone) o.onDone(); };
    show();
  }

  /* „Melyik a jó lépés?” – 3 lehetőség színes nyilakkal. */
  function quizRun(step, qi, o, acc) {
    const Q = step.quiz[qi];
    const pos = posFromPage(Q);
    const kid = pos.turn;
    view().appendChild(back(T('Megnyitás-iskola'), schoolView));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${step.icon} ${esc(T(step.name))} ${o.training ? ('<span class="tag">' + T('Napi edzés') + '</span>') : ''}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="card"><b>${kid === WHITE ? T('♔ Világos lép') : T('♚ Sötét lép')}</b> · ${T('{a}/{b}. kérdés', { a: qi + 1, b: step.quiz.length })}<br>${esc(T(Q.q || N('Melyik a legjobb lépés?')))}</div>
        <div id="opts" class="opts"></div>
        <div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="row" id="qnext"></div></div></div>`;
    view().appendChild(c);
    setBubble(T('Nézd meg a három színes nyilat a táblán, és válassz!'), '');
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = kid;
    const COLS = ['blue', 'orange', 'purple'], LET = ['A', 'B', 'C'];
    const order = [0, 1, 2];
    for (let i = 2; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const arrows = only => {
      board.clearMarks();
      order.forEach((k, j) => { const m = pos.moveFromUci(Q.opts[k].u); if (only == null || only === j) board.arrow(m.from, m.to, COLS[j]); });
      board.render();
    };
    board.setPos(pos, null);
    arrows();
    let wrongs = 0, solved = false;
    order.forEach((k, j) => {
      const O = Q.opts[k];
      const m = pos.moveFromUci(O.u);
      const b = document.createElement('button');
      b.className = 'btn secondary opt opt-' + COLS[j];
      b.innerHTML = `<b>${LET[j]})</b> ${SE.figs(esc(pos.san(m, 'hu')))}`;
      b.onclick = () => {
        if (solved) return;
        arrows(j);
        if (O.good) {
          solved = true;
          sound.good();
          b.classList.add('good');
          if (!wrongs) acc.firstTry++;
          setBubble('✅ ' + esc(T(O.t)), 'good');
          const last = qi + 1 >= step.quiz.length;
          $('#qnext').innerHTML = `<button class="btn good" id="qn">${last ? T('Kész! ▶') : T('Következő kérdés ▶')}</button>`;
          $('#qn').onclick = e => { e.currentTarget.disabled = true; if (last) finishStep(step, o, acc); else go(quizRun, step, qi + 1, o, acc); };
        } else {
          wrongs++;
          sound.wrong();
          b.disabled = true;
          b.classList.add('bad');
          setBubble('❌ ' + esc(T(O.t)) + ('<br>' + T('Próbáld újra!')), 'warn');
        }
      };
      $('#opts').appendChild(b);
    });
  }

  function finishStep(step, o, acc) {
    const S = schoolSt();
    const first = !(S[step.id] && S[step.id].done);
    S[step.id] = { done: true, date: SE.today(), best: Math.max(acc.firstTry, (S[step.id] || {}).best || 0) };
    save();
    if (first) {
      const n = 15 + acc.firstTry * 5;
      addXP(15, T('Új lecke!'), true);
      if (acc.firstTry) addXP(acc.firstTry * 5, T('Elsőre jó válaszok'), true);
      toast(`+${n} XP`, 'xp');
    }
    updateSchoolDone();
    SE.checkBadges();
    sound.good();
    const body = `<div class="bigemoji">${step.icon}</div><p>${T('{a}/{b} kérdésre elsőre jól válaszoltál.', { a: acc.firstTry, b: step.quiz.length })}</p>`;
    if (o.training) {
      trainingAdvance(1, true);
      modal({ cls: 'win', title: T('Lecke kész! 🎓'), body, dismiss: false, buttons: [{ label: T('Tovább a játszmához ▶'), onClick: () => runTraining() }] });
      return;
    }
    const extra = step.after === 'csaba' ? [{ label: T('🃏 Játssz Csalafinta Csaba ellen!'), cls: 'accent', onClick: () => go(gameSetup, { preBot: 6 }) }] : [];
    modal({ cls: 'win', title: T('Lecke kész! 🎓'), body, dismiss: false, buttons: extra.concat([{ label: T('Tovább az iskolában ▶'), onClick: () => go(schoolView) }]) });
  }

  function schoolLines() {
    view().appendChild(back(T('Megnyitás-iskola'), schoolView));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('📖 A saját terved')}</h1><p class="muted">${T('Világossal 5 lépés, sötéttel 4 lépés. Először csak az első 3 lépést kell tudnod – ha az megy, jön a teljes terv. Minden vonalból szerezz legalább 1 csillagot!')}</p><div class="grid tiles" id="lines"></div>`;
    view().appendChild(c);
    shortLines().forEach(l => {
      const el = document.createElement('button');
      el.className = 'tile';
      el.innerHTML = `<span class="t">${esc(T(l.name))}</span><span class="d">${SE.kidHtml(esc(T(l.desc)))}</span><span>${starsHtml(lineStars(l.id))}</span>`;
      el.onclick = () => go(openingTrainer, l.id, { fromSchool: true });
      $('#lines').appendChild(el);
    });
  }

  /* ---- Fejlődési verseny: csillagok a jó megnyitási lépésekért (levonás nincs) ---- */
  function devScore(g, pos, m, silent) {
    const d = g.dev || (g.dev = { center: 0, minors: [], castled: false });
    const star = SE.developmentStar(d, pos, m);
    if (silent) return;
    const t = typeOf(m.piece);
    const praise = { castle: T('Sáncoltál! A királyod biztonságban van.'), center: T('Gyalog középre!'), develop: T('Biztonságos helyre hoztál ki egy bábut!') };
    let msg = null;
    if (star) msg = '⭐ ' + praise[star];
    else if (t === SE.QUEEN && d.minors.length < 2) msg = T('😴 A vezér még fáradt – előbb a többiek jöjjenek ki!');
    else if (t === SE.PAWN && !m.captured && ((m.from & 7) === 0 || (m.from & 7) === 7)) msg = T('🤔 A szélső gyalog most nem segít. Középre lépj, vagy hozz ki egy bábut!');
    if (msg) g.pendingBubble = { text: msg, kind: star ? 'good' : 'tip', vis: { arrows: [[m.from, m.to, 'blue']] } };
  }
  function devStars(g) { const d = g.dev || { center: 0, minors: [], castled: false }; return d.center + d.minors.length + (d.castled ? 1 : 0); }
  function renderDevStars(g) {
    const el = $('#devstars');
    if (!el) return;
    const d = g.dev || { center: 0, minors: [], castled: false };
    const chip = (label, have, max) => `<span class="tag ${have >= max ? 'green' : ''}">${label} ${'⭐'.repeat(have)}${'☆'.repeat(Math.max(0, max - have))}</span>`;
    el.innerHTML = `<b>⭐ ${T('{n} / 8 csillag', { n: devStars(g) })}</b> · ${T('{n}/10 lépés', { n: countKidMoves(g) })}<div class="row" style="margin-top:6px;gap:6px">${chip(T('Közép'), d.center, 2)} ${chip(T('Bábuk'), d.minors.length, 4)} ${chip(T('Sánc'), d.castled ? 1 : 0, 1)} <span class="tag blue">${T('+1 ⭐ ha nem hagysz lógó bábut')}</span></div>
      <p class="small muted">${T('Akkor jár csillag, ha a bábud biztonságos mezőre lép.')}</p>`;
  }

  /* ---------------- RAVASZ TRÜKKÖK ----------------
     Bemutató -> gyakorlás -> játszma, amelyben a gép (szólás nélkül) belelép a csapdába. Adatok és állás-térkép: traps.js. */
  const trapRec = id => (st().traps[id] || (st().traps[id] = { practice: 0, hits: 0, defs: 0 }));
  /* XP: az első siker többet ér, ismétlésért trükkönként naponta egyszer jár. */
  function trapXP(r, first, n, reason) {
    const today = SE.today(), again = r.last !== today;
    r.last = today;
    save();
    if (first) addXP(n, reason); else if (again) addXP(5, reason);
  }
  /* Kulcsállás: a gép már hibázott vagy épp jól védekezett, és a gyerek válasza következik? Ilyenkor a bagoly magától nem súg. */
  function trapNow(g) {
    if (!g.trapMap) return null;
    const e = g.trapMap.kid.get(g.pos.key());
    return e && e.phase !== 'setup' ? e : null;
  }
  let trapFromHome = true;   // a trükklista „vissza” gombja oda visz, ahonnan a gyerek jött
  function trapList() {
    view().appendChild(trapFromHome ? back(T('Főoldal'), home) : back(T('Megnyitás-iskola'), schoolView));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('🦊 Ravasz trükkök')}</h1>
      <p class="muted">${T('Előbb megnézed a trükköt, aztán gyakorlod, végül játszmában is kipróbálod. Az ellenfél nem szól, amikor hibázik – neked kell észrevenned!')}</p>
      <div class="grid tiles" id="traps"></div>`;
    view().appendChild(c);
    SE.TRAPS.forEach(t => {
      const el = document.createElement('button');
      el.className = 'tile';
      el.dataset.trap = t.id;
      el.innerHTML = `<span class="ico">${t.icon}</span><span class="t">${esc(T(t.name))}</span><span class="d">${SE.kidHtml(esc(T(t.desc)))}</span><span>${starsHtml(SE.trapStars(st().traps[t.id]))}</span>`;
      el.onclick = () => {
        const r = st().traps[t.id];
        if (!r || !r.practice) { go(trapDemo, t.id); return; }
        modal({ title: `${t.icon} ${esc(T(t.name))}`, body: `<div>${starsHtml(SE.trapStars(r))}</div><p class="muted small">${T('⭐ megoldod gyakorláskor · ⭐⭐ játszmában is észreveszed, segítség nélkül · ⭐⭐⭐ akkor is jól lépsz, ha az ellenfél nem lép bele')}</p>`,
          buttons: [{ label: T('⚔️ Játszma'), cls: 'good', onClick: () => trapGame(t.id) }, { label: T('🎯 Gyakorlás'), cls: 'accent', onClick: () => go(trapPractice, t.id) }, { label: T('👀 Bemutató'), cls: 'secondary', onClick: () => go(trapDemo, t.id) }] });
      };
      $('#traps').appendChild(el);
    });
  }

  /* Bemutató: a tábla lépésenként lejátssza a trükköt; az utolsó oldal azt mutatja, mi van, ha az ellenfél jól védekezik. */
  function trapDemo(id) {
    const t = SE.trapById(id), kidColor = t.side === 'w' ? WHITE : BLACK;
    const line = SE.trapLine(t), dl = SE.trapDefLine(t), base = t.setup.split(' ').length;
    const pages = t.pages.map(p => Object.assign({ list: line }, p)).concat({ list: dl, n: dl.length, from: base, text: t.defText });
    view().appendChild(back(T('Ravasz trükkök'), trapList));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${t.icon} ${esc(T(t.name))}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="small muted" id="pageno"></div>
        <div class="row"><button class="btn secondary small" id="prevp">${T('◀ Vissza')}</button><button class="btn secondary small" id="replay"${kt(T('Mutasd újra'))}>🎬</button><button class="btn accent" id="nextpg">${T('Tovább ▶')}</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    let timer = 0, i = 0;
    cleanup.push(() => { clearTimeout(timer); board.destroy(); });
    board.orient = kidColor;
    const show = () => {
      clearTimeout(timer);
      const P = pages[i];
      let k = P.from != null ? P.from : i ? pages[i - 1].n : 0;
      const pos = new Position();
      let last = null;
      for (let j = 0; j < k; j++) { last = pos.moveFromUci(P.list[j]); pos.make(last); }
      setBubble(esc(T(P.text)), P.win ? 'good' : P.ask ? 'tip' : '');
      $('#pageno').textContent = `${i + 1} / ${pages.length}`;
      $('#prevp').disabled = i === 0;
      $('#nextpg').textContent = i === pages.length - 1 ? T('Most te jössz! ▶') : T('Tovább ▶');
      board.clearMarks();
      board.setPos(pos, last);
      const tick = () => {
        const m = pos.moveFromUci(P.list[k]);
        const mine = pos.turn === kidColor;
        pos.make(m);
        k++;
        if (m.captured) sound.capture(); else sound.move();
        board.clearMarks();
        board.setPos(pos, m);
        board.arrow(m.from, m.to, mine ? 'blue' : 'red');
        if (k < P.n) timer = setTimeout(tick, 900);
        else {
          if ((P.arrows || []).length) board.arrows = [];   // a magyarázó nyilak a lépés nyila nélkül olvashatóbbak
          (P.marks || []).forEach(([s, kind]) => board.mark(SE.sqIndex(s), kind));
          (P.arrows || []).forEach(([a, b, col]) => board.arrow(SE.sqIndex(a), SE.sqIndex(b), col));
        }
        board.render();
      };
      timer = setTimeout(tick, 700);
    };
    $('#prevp').onclick = () => { if (i > 0) { i--; show(); } };
    $('#replay').onclick = show;
    $('#nextpg').onclick = () => { if (i < pages.length - 1) { i++; show(); } else go(trapPractice, id); };
    show();
  }

  /* Gyakorlás: a gyerek lépi végig a trükköt; hibánál egyre erősebb segítség (kérdés, narancs keret, zöld nyíl). */
  function trapPractice(id) {
    const t = SE.trapById(id), kidColor = t.side === 'w' ? WHITE : BLACK;
    const line = SE.trapLine(t), base = t.setup.split(' ').length;
    const ask = t.pages.find(p => p.ask), win = t.pages.find(p => p.win);
    view().appendChild(back(T('Ravasz trükkök'), trapList));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${t.icon} ${esc(T(t.name))} <span class="tag blue">${T('🎯 Gyakorlás')}</span></h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="card"><div class="small muted">${T('Haladás')}</div><div class="progress"><i id="prog" style="width:0%"></i></div></div>
        <div class="moves" id="moves"></div>
        <div class="row"><button class="btn accent small" id="showme">${T('💡 Mutasd!')}</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    let timer = 0, i = 0, wrong = 0;
    const intro = kidColor === WHITE ? T('<b>Te világossal játszol.</b> Játszd végig a trükköt!') : T('<b>Te sötéttel játszol.</b> Játszd végig a trükköt!');
    cleanup.push(() => { clearTimeout(timer); board.destroy(); });
    board.orient = board.kidColor = kidColor;
    const pos = new Position(), sans = [];
    const make = m => {
      sans.push(pos.san(m, 'hu'));
      if (m.captured) sound.capture(); else sound.move();
      pos.make(m);
      i++;
      wrong = 0;
      board.clearMarks();
      board.setPos(pos, m);
      $('#prog').style.width = Math.round(100 * i / line.length) + '%';
      $('#moves').innerHTML = movesHtml(sans, 1, true, -1);
    };
    const step = () => {
      if (i >= line.length) { finish(); return; }
      board.interactive = pos.turn === kidColor;
      if (board.interactive) return;
      timer = setTimeout(() => {
        const m = pos.moveFromUci(line[i]);
        make(m);
        board.arrow(m.from, m.to, 'red');
        board.render();
        if (i === base + 1) setBubble(esc(T(ask.text)), 'tip');
        else setBubble((i === 1 ? intro + '<br>' : '') + T('Az ellenfél lépése: <b>{move}</b>. Most te jössz!', { move: esc(sans[sans.length - 1]) }), '');
        step();
      }, i ? 800 : 500);
    };
    const reveal = () => {
      const wm = pos.moveFromUci(line[i]);
      board.clearMarks();
      board.arrow(wm.from, wm.to, 'green');
      board.render();
      setBubble(T('Így kell: <b>{move}</b> (zöld nyíl). Lépd meg te!', { move: esc(pos.san(wm, 'hu')) }), 'tip');
    };
    board.onMove = m => {
      const wm = pos.moveFromUci(line[i]);
      if (m.from === wm.from && m.to === wm.to) {
        make(m);
        if (i < line.length) setBubble(`✅ <b>${esc(sans[sans.length - 1])}</b> – ${T('Ügyes!')}`, 'good');
        step();
        return;
      }
      wrong++;
      sound.wrong();
      board.setPos(pos, board.last);
      if (wrong === 1) setBubble(i > base ? T('Nézz körül: mit támadsz most, és mit hagyott ott az ellenfél?') : T('Ez most nem a trükk kezdése. Emlékszel, mit mutatott a bagoly? Próbáld újra!'), 'tip');
      else if (wrong === 2) { board.clearMarks(); board.mark(wm.from, 'hint'); board.render(); setBubble(SE.pieceMsg('thisPiece', typeOf(wm.piece)), 'tip'); }
      else reveal();
    };
    $('#showme').onclick = () => { if (board.interactive) reveal(); };
    const finish = () => {
      board.interactive = false;
      $('#showme').disabled = true;
      const r = trapRec(id), first = !r.practice;
      r.practice = (r.practice || 0) + 1;
      trapXP(r, first, 15, first ? T('Új trükk!') : T('Trükk ismétlése'));
      setBubble(esc(T(win.text)), 'good');
      $('.side .row').innerHTML = `<button class="btn good" id="tgame">${T('⚔️ Jöhet a játszma!')}</button><button class="btn secondary small" id="tagain">${T('🔄 Újra')}</button>`;
      $('#tgame').onclick = () => trapGame(id);
      $('#tagain').onclick = () => go(trapPractice, id);
    };
    setBubble(intro, '');
    board.setPos(pos, null);
    step();
  }

  function trapGame(id) {
    const t = SE.trapById(id);
    newGameGuard(() => go(startGame, { mode: 'train', kid: t.side, bot: botForSkill(recSkill(st())), trap: { id, defend: SE.trapDefends(st().traps[id], Math.random()) } }));
  }
  /* Trükk-játszma: mi legyen a bagoly mondata a gyerek most lépett (pos: a lépés előtti állás) lépése után? */
  function trapAfterMove(g, pos, m, uci, cls) {
    const tr = g.trap, r = trapRec(tr.id), ply = g.moves.length, e = g.trapMap.kid.get(pos.key());
    const helped = !!tr.helped;
    if (tr.done) return null;
    const defended = () => {
      const paid = !!tr.paid;
      tr.done = 'defense'; tr.donePly = ply; tr.paid = true;
      toast(T('🦊 Az ellenfél jól védekezett, te is jól kezdtél!'), 'xp');
      if (!paid) {
        const first = !r.defs;
        if (!helped) r.defs = (r.defs || 0) + 1;
        trapXP(r, first && !helped, 15, T('Jó lépés csapda nélkül is'));
      }
      return { text: T('🦊 Az ellenfél most nem lépett bele a csapdába. Te is jól léptél, így is jól állsz – játssz tovább!'), kind: 'good' };
    };
    if (tr.morePly != null) {   // a kivédett támadás után még egy huszárt vagy futót is ki kell hozni
      const t = typeOf(m.piece), home = g.kidColor === WHITE ? 0 : 7;
      return (t === SE.KNIGHT || t === SE.BISHOP) && (m.from >> 4) === home && (m.to >> 4) !== home && cls.kind !== 'blunder' &&
        !g.records.some(x => x.kind === 'blunder' && x.ply > tr.morePly) ? defended() : null;   // ha közben bábut hagyott ott, nem „áll jól”
    }
    if (!e) return null;
    if (e.phase === 'solution') {
      if (e.u !== uci) { tr.mark = { ply, kind: cls.value >= g.an.best - 50 ? 'alt' : 'miss' }; return null; }
      tr.mark = null;
      if (!e.last) return null;
      const paid = !!tr.paid;   // visszalépés után a trükk újra megoldható, de jutalom játszmánként csak egyszer jár
      tr.done = 'hit'; tr.donePly = ply; tr.paid = true;
      toast(T('🦊 A trükk bejött!'), 'xp');   // a buborékot egy fontosabb figyelmeztetés felülírhatja, ez akkor is látszik
      if (helped) { if (!paid) trapXP(r, false, 0, T('Trükk a játszmában')); return { text: T('🦊 Bejött a trükk! Most a bagoly segített – legközelebb próbáld magadtól észrevenni!'), kind: 'good' }; }
      if (!paid) {
        const first = !r.hits;
        r.hits = (r.hits || 0) + 1;
        trapXP(r, first, 25, T('Trükk a játszmában'));
      }
      return { text: T('🦊 Bejött a trükk! Észrevetted, hogy az ellenfél hibázott!'), kind: 'good' };
    }
    if (e.phase === 'defense') {
      if (!e.good.includes(uci)) { tr.mark = { ply, kind: 'weak' }; return null; }
      tr.mark = null;
      if (!e.last) { tr.morePly = ply; return { text: T('🦊 Az ellenfél kivédte a mattot, és te jól visszavonultál. Most ne erőltesd a támadást: hozz ki még egy huszárt vagy futót!'), kind: 'tip' }; }
      return defended();
    }
    if (e.u === uci || g.trapMap.bot.has(afterKey(pos, m))) return null;
    const want = pos.moveFromUci(e.u);
    tr.mark = { ply, kind: 'off' };
    const o = { move: esc(pos.san(want, 'hu')) };
    return { text: g.phase === 'A' || g.phase === 'B' ? T('🧭 Ez most más út, mint a trükk kezdése ({move}). Így is játszhatsz tovább – vagy lépj vissza, és próbáld meg úgy!', o) : T('🧭 Ez most más út, mint a trükk kezdése ({move}). Így is játszhatsz tovább!', o), kind: 'tip' };
  }
  /* A trükk-játszma végén: mi történt a trükkel? */
  function trapEndText(tr) {
    const k = tr.mark && tr.mark.kind;
    if (tr.done === 'hit') return T('🦊 A trükk bejött!');
    if (tr.done) return T('🦊 Az ellenfél jól védekezett, te is jól kezdtél!');
    if (k === 'miss') return T('🦊 Az ellenfél hibázott, de most nem vetted észre. Nézd meg újra a trükköt!');
    if (k === 'alt') return T('🦊 Az ellenfél hibázott, és te is jó választ találtál!');
    if (k === 'weak') return T('🦊 Az ellenfél most nem lépett bele a csapdába. A bemutató végén megnézheted, mi ilyenkor a jó folytatás!');
    if (k === 'off') return T('🦊 Most nem jött elő a trükk, mert más volt a kezdés. Próbáld újra!');
    return T('🦊 A trükk most félbemaradt. Próbáld újra!');
  }
  function afterKey(pos, m) { pos.make(m); const k = pos.key(); pos.undo(); return k; }

  /* ---- Csalafinta Csaba trükkjei (csak ha nem ad el bábut) ---- */
  const TRICKS = {
    w: [['e2e4', 'd1h5', 'f1c4', 'h5f7'], ['e2e4', 'f1c4', 'd1f3', 'f3f7'], ['h2h4', 'h4h5', 'e2e4'], ['a2a3', 'e2e4', 'd1f3'], ['e2e4', 'd1f3', 'f1c4', 'f3f7']],
    b: [['e7e5', 'd8h4', 'f8c5', 'h4f2'], ['h7h5', 'e7e5', 'd8h4'], ['a7a6', 'e7e5', 'd8f6'], ['e7e5', 'd8f6', 'f8c5', 'f6f2']]
  };
  /* A trükk-terv lépése a gép eddigi lépéseinek számából adódik, így folytatás és visszalépés után is helyes. */
  function trickMove(g) {
    const TR = g.trick;
    if (!TR) return null;
    if (TR.deadAt != null) { if (g.moves.length > TR.deadAt) return null; TR.deadAt = null; }  // visszalépés után újra próbálja
    const idx = g.moves.length - countKidMoves(g);
    if (idx >= TR.plan.length) return null;
    const m = g.pos.moveFromUci(TR.plan[idx]);
    let ok = !!m;
    if (ok && !SE.isMateMove(g.pos, m)) {
      g.pos.make(m);
      ok = SE.see(g.pos, m.to) < 300;
      g.pos.undo();
    }
    if (!ok) { TR.deadAt = g.moves.length; return null; }
    return m;
  }

  /* ---------------- MEGNYITÁS-EDZŐ ---------------- */
  function lineStars(id) {
    const o = st().openings[id] || {};
    const c = o.clean || 0;
    return c >= 2 ? 3 : c >= 1 ? 2 : ((o.introClean || 0) >= 1 || (o.done || 0) >= 1) ? 1 : 0;
  }
  const starsHtml = n => `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;
  function openingsList(side) {
    side = side || 'w';
    view().appendChild(back());
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('📖 Megnyitás-edző')}</h1>
      <p class="muted">${T('A megnyitás az első 10 lépés. A 3 aranyszabály: <b>1.</b> gyalog középre, <b>2.</b> huszárokat és futókat ki, <b>3.</b> sáncolás! Itt megtanulod a tervet lépésről lépésre.')}</p>
      <div class="tabs"><button class="btn ${side === 'w' ? '' : 'secondary'}" data-s="w">${T('♔ Világossal')}</button><button class="btn ${side === 'b' ? '' : 'secondary'}" data-s="b">${T('♚ Sötéttel')}</button></div>
      <div class="grid tiles" id="lines"></div>`;
    view().appendChild(c);
    $$('.tabs button', c).forEach(b => b.onclick = () => go(openingsList, b.dataset.s));
    const box = $('#lines');
    SE.OPENING_LINES.filter(l => l.side === side).sort((a, b) => (b.core ? 1 : 0) - (a.core ? 1 : 0)).forEach(l => {
      const el = document.createElement('button');
      el.className = 'tile';
      el.innerHTML = `<span class="t">${esc(T(l.name))}</span><span class="d">${SE.kidHtml(esc(T(l.desc)))}</span><span>${starsHtml(lineStars(l.id))} ${l.core ? ('<span class="tag">' + T('⭐ Fontos a versenyre') + '</span>') : ''}</span>`;
      el.onclick = () => go(openingTrainer, l.id, {});
      box.appendChild(el);
    });
  }

  function openingTrainer(id, opts) {
    opts = opts || {};
    const line = SE.OPENING_LINES.find(l => l.id === id);
    const kidColor = line.side === 'w' ? WHITE : BLACK;
    view().appendChild(opts.fromSchool ? back(T('Megnyitás-iskola'), schoolView) : back(T('Megnyitások'), () => openingsList(line.side)));
    // először csak az első 3 saját lépés („eleje”), ha az megy, jön a teljes vonal
    const o0 = st().openings[id] || {};
    const kidPlies = line.list.map((u, k) => k).filter(k => k % 2 === (kidColor === WHITE ? 0 : 1));
    const fullKnown = (o0.clean || 0) >= 1 && (o0.len || 0) >= kidPlies.length;
    const intro = kidPlies.length > 3 && !fullKnown && (!((o0.introClean || 0) >= 1) || finalDays());
    const limit = intro ? kidPlies[2] + 1 : line.list.length;
    const c = document.createElement('div');
    c.innerHTML = `<h1>${esc(T(line.name))} ${intro ? ('<span class="tag blue">' + T('Az első 3 lépés') + '</span>') : ''} ${opts.training ? ('<span class="tag">' + T('Napi edzés') + '</span>') : ''}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="card"><div class="small muted">${T('Haladás')}</div><div class="progress"><i id="prog" style="width:0%"></i></div><div class="small" id="mistakes"></div></div>
        <div class="moves" id="moves"></div>
        <div class="row"><button class="btn secondary small" id="restart">${T('🔄 Újra')}</button><button class="btn accent small" id="showme">${T('💡 Mutasd!')}</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = kidColor;
    board.kidColor = kidColor;
    let pos, i, mistakes, wrongHere, sans, shows, run = 0, alive = true;
    cleanup.push(() => { alive = false; });
    const updateUi = () => {
      $('#prog').style.width = Math.round(100 * i / limit) + '%';
      $('#mistakes').textContent = mistakes ? T('Hibák: {n}', { n: mistakes }) : T('Még nincs hiba. 👍');
      $('#moves').innerHTML = movesHtml(sans, 1, true, -1) || `<span class="muted">${T('Kezdőállás')}</span>`;
    };
    const restart = () => {
      pos = new Position(); i = 0; mistakes = 0; wrongHere = 0; sans = []; shows = 0; run++;
      board.clearMarks();
      board.setPos(pos, null);
      setBubble(`${esc(T(line.desc))}<br>${kidColor === WHITE ? T('<b>Te világossal játszol.</b> Lépd meg a terv szerinti lépéseket!') : T('<b>Te sötéttel játszol.</b> Lépd meg a terv szerinti lépéseket!')}`, '');
      updateUi();
      step();
    };
    const step = () => {
      if (!alive) return;
      if (i >= limit) return finish();
      const u = line.list[i];
      if (pos.turn === kidColor) {
        board.interactive = true;
        wrongHere = 0;
        return;
      }
      board.interactive = false;
      const myRun = run, myI = i;
      setTimeout(() => {
        if (!alive || myRun !== run || myI !== i) return;
        const m = pos.moveFromUci(u);
        sans.push(pos.san(m, 'hu'));
        pos.make(m);
        sound.move();
        board.clearMarks();
        board.setPos(pos, m);
        board.arrow(m.from, m.to, 'red');   // az ellenfél lépése nyíllal is
        board.render();
        if (line.notes[i]) setBubble(`<b>${esc(sans[sans.length - 1])}</b> – ${esc(T(line.notes[i]))}<br>${T('Most te jössz!')}`, '');
        else setBubble(T('Az ellenfél lépése: <b>{move}</b>. Most te jössz!', { move: esc(sans[sans.length - 1]) }), '');
        i++;
        updateUi();
        step();
      }, i === 0 ? 400 : 750);
    };
    board.onMove = m => {
      const want = line.list[i];
      const u = pos.uci(m);
      if (u === want) {
        sans.push(pos.san(m, 'hu'));
        pos.make(m);
        sound.move();
        board.clearMarks();
        board.setPos(pos, m);
        setBubble(`✅ <b>${esc(sans[sans.length - 1])}</b> – ${esc(T(line.notes[i] || N('Ügyes!')))}`, 'good');
        i++;
        updateUi();
        step();
      } else {
        mistakes++;
        wrongHere++;
        sound.wrong();
        board.setPos(pos, board.last);
        const wm = pos.moveFromUci(want);
        if (wrongHere === 1) setBubble(T('Hmm, nem ez a terv. Gondolj az aranyszabályokra: gyalog középre, bábukat ki, sáncolás! Próbáld újra!'), 'tip');
        else if (wrongHere === 2) { board.clearMarks(); board.mark(wm.from, 'hint'); board.render(); setBubble(SE.pieceMsg('thisPiece', typeOf(wm.piece)), 'tip'); }
        else { board.clearMarks(); board.arrow(wm.from, wm.to, 'green'); board.render(); setBubble(T('Így kell: <b>{move}</b> (zöld nyíl). Lépd meg te!', { move: esc(pos.san(wm, 'hu')) }), 'tip'); }
        updateUi();
      }
    };
    const finish = () => {
      board.interactive = false;
      const o = st().openings[id] || (st().openings[id] = { done: 0, clean: 0 });
      o.last = SE.today();
      const xp = [];
      if (intro) {
        const firstIntro = !o.introClean && mistakes === 0;
        o.introDone = (o.introDone || 0) + 1;
        if (mistakes === 0) o.introClean = (o.introClean || 0) + 1;
        if (firstIntro) xp.push([10, T('Az első 3 lépés megy!')]);
      } else {
        const firstDone = !o.done, firstClean = !o.clean && mistakes === 0;
        o.done++;
        if (mistakes === 0) { o.clean++; o.len = kidPlies.length; }
        if (firstDone) xp.push([shows ? 10 : 20, T('Új megnyitás!')]); else if (mistakes === 0) xp.push([5, T('Megnyitás gyakorlás')]);
        if (firstClean) xp.push([30, T('Hibátlanul!')]);
      }
      save();
      updateSchoolDone();
      xp.forEach(([n, r]) => addXP(n, r, true));
      if (xp.length) toast(`+${xp.reduce((a, b) => a + b[0], 0)} XP`, 'xp');
      sound.good();
      SE.checkBadges();
      setBubble(mistakes === 0 ? T('Hibátlan! 🌟 Ezt már tudod!') : T('Kész! {n} hibával. Próbáld meg még egyszer hibátlanul!', { n: mistakes }), 'good');
      const introMsg = intro ? ' ' + (mistakes === 0 ? T('Az első 3 lépés megvan – legközelebb a teljes terv jön!') : T('Ha egyszer hibátlanul megy, jön a teljes terv.')) : '';
      modal({
        cls: 'win', title: mistakes === 0 ? T('Hibátlan! 🌟') : T('Kész! 👍'),
        body: `<div>${starsHtml(lineStars(id))}</div><p>${mistakes === 0 ? T('Egyetlen hiba nélkül végigmentél a terven!') : T('Végigmentél a terven {n} hibával.', { n: mistakes })}${introMsg}</p>`,
        buttons: opts.training ? (trainingAdvance(1, true), [{ label: T('Tovább a játszmához ▶'), onClick: () => runTraining() }]) :
          [{ label: T('🔄 Újra'), onClick: () => go(openingTrainer, id, opts) }, { label: opts.fromSchool ? T('Vissza az iskolába') : T('Másik megnyitás'), cls: 'secondary', onClick: () => opts.fromSchool ? go(schoolLines) : go(openingsList, line.side) }]
      });
    };
    $('#restart').onclick = restart;
    $('#showme').onclick = () => {
      if (i >= line.list.length || pos.turn !== kidColor) return;
      const wm = pos.moveFromUci(line.list[i]);
      board.clearMarks(); board.arrow(wm.from, wm.to, 'green'); board.render();
      setBubble(T('A terv szerinti lépés: <b>{move}</b>.', { move: esc(pos.san(wm, 'hu')) }) + ' ' + esc(T(line.notes[i] || '')), 'tip');
      mistakes++;
      shows++;
      updateUi();
    };
    restart();
  }

  /* ---------------- FELADVÁNYOK ---------------- */
  function startReviewFollowup(type, task) {
    if (type === 'capture') {
      const ps = SE.PUZZLES.filter(p => p.t === 'mentsd' && new Position(p.fen).key() !== task.position);
      const p = ps.find(p => !st().solved[p.id]) || ps[0];
      go(puzzleRun, 'mentsd', { forceId: p.id, practice: type });
    } else {
      const ps = SE.MIXED_PUZZLES.filter(p => p.goal === 'mate' && !!p.backRank === (type === 'backrank') &&
        SE.mixedPosition(p).pos.key() !== task.position);
      const p = ps.find(p => !st().solved[p.id]) || ps[0];
      go(mixedPuzzle, p.id, type);
    }
  }

  /* ---------------- ÓVODÁS MÓD (olvasás nélkül) ---------------- */
  /* Képes felület, a bagoly mindent felolvas; csak olyan anyag, ami olvasás nélkül is érthető:
     lépésiskola (a bábuk mozgása), feladványok nyilakkal, játszma a legkönnyebb ellenfelek ellen. */
  const kinder = () => st().settings.mode === 'kinder';
  /* Óvodás módban a gombon csak az emoji látszik (a teljes szöveg a gomb címkéje marad). */
  const kl = s => (kinder() ? String(s).split(' ')[0] : s);
  const kbtn = (label, emoji, o) => (kinder() ? Object.assign({}, o, { label: emoji, title: label }) : Object.assign({}, o, { label }));
  const kt = s => ` title="${esc(s)}" aria-label="${esc(s)}"`;
  function setMode(mode) {
    const s = st(), was = kinder(), next = mode === 'kinder';
    s.settings.mode = next ? 'kinder' : 'school';
    if (next && !was) { s.kinder.speakWas = !!s.settings.speak; s.settings.speak = true; s.settings.notation = 'simple'; SE.setNotation('simple'); }   // olvasni nem tudó gyereknek a bagoly mindent felolvas
    else if (!next && was) s.settings.speak = !!s.kinder.speakWas;                                                                                    // iskolásra visszaváltva a korábbi felolvasás-beállítás tér vissza
    if (!s.settings.speak) SE.Speak.stop();
    save();
    document.body.classList.toggle('kinder', kinder());
  }
  function applyMode(mode) { setMode(mode); go(home); }

  function kinderHome() {
    const s = st();
    const name = s.settings.childName ? esc(s.settings.childName) : T('Sakkbajnok');
    view().innerHTML = `
      <div class="coach kcoach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
      <div class="grid tiles kgrid" id="tiles"></div>`;
    setBubble(T('Szia, {name}! Mivel játszunk? 👆', { name }), '');
    const tiles = [{ ico: SE.pieceHtml(2), t: T('Lépésiskola'), fn: () => go(kinderMoves), big: true }];
    for (const k of ['ingyen', 'mentsd', 'matt1']) tiles.push({ ico: THEMES[k].icon, t: T(THEMES[k].name), fn: () => go(puzzleRun, k, {}) });
    if (s.currentGame && s.currentGame.mode === 'train') tiles.push({ ico: '▶️', t: T('Folytatás'), fn: () => go(startGame, { resume: s.currentGame }), big: true });
    else tiles.push({ ico: '♟️', t: T('Játék a gép ellen'), fn: () => newGameGuard(() => go(startGame, { mode: 'train', kid: 'w', bot: botForSkill(s.kinder.skill), auto: true })) });
    tiles.push({ ico: '🎮', t: T('Csak játszom'), fn: () => go(startFree), big: !!s.kinder.freeGame });
    tiles.push({ ico: '👨‍👩‍👧', t: T('Szülőknek'), fn: () => parentGate() });
    const box = $('#tiles');
    for (const t of tiles) {
      const el = document.createElement('button');
      el.className = 'tile' + (t.big ? ' big' : '');
      el.innerHTML = `<span class="ico">${t.ico}</span><span class="t">${t.t}</span>`;
      el.onclick = t.fn;
      box.appendChild(el);
    }
  }

  const PIECE_NAMES = ['', N('Gyalog'), N('Huszár'), N('Futó'), N('Bástya'), N('Vezér'), N('Király')];
  const { ML, MOVE_ORDER, lessonSteps } = SE.Kinder;
  function kinderMoves() {
    view().appendChild(back(T('Főoldal'), home));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('Lépésiskola')}</h1>
      <div class="coach kcoach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
      <div class="grid tiles kgrid" id="tiles"></div>`;
    view().appendChild(c);
    setBubble(T('Válassz egy bábut, és megmutatom, hogyan lép! 👆'), '');
    const done = st().kinder.moves;
    for (const type of MOVE_ORDER) {
      const el = document.createElement('button');
      el.className = 'tile' + (done[type] ? ' sel' : '');
      el.innerHTML = `<span class="ico">${SE.pieceHtml(type)}</span><span class="t">${esc(T(PIECE_NAMES[type]))}</span><span class="kck">${done[type] ? '✅' : ''}</span>`;
      el.onclick = () => go(moveLesson, type);
      $('#tiles').appendChild(el);
    }
    const gel = document.createElement('button');
    gel.className = 'tile' + (done.guard ? ' sel' : '');
    gel.innerHTML = `<span class="ico">🛡️</span><span class="t">${esc(T('Testőr'))}</span><span class="kck">${done.guard ? '✅' : ''}</span>`;
    gel.onclick = () => go(guardLesson);
    $('#tiles').appendChild(gel);
  }

  /* Testőr-lecke: védtelen és védett gyalog; a testőr visszaüt – látni, nem olvasni. */
  function guardLesson() {
    const steps = SE.Kinder.GUARD, sq = SE.sqIndex, BLACK_PAWN = 1 | (BLACK << 3);
    view().appendChild(back(T('Lépésiskola'), kinderMoves));
    const c = document.createElement('div');
    c.innerHTML = `<h1>🛡️ ${esc(T('Testőr'))}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="row" id="krow"><button class="btn accent big" id="khint" title="${esc(T('Segítség'))}" aria-label="${esc(T('Segítség'))}">💡</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = board.kidColor = WHITE;
    board.showCheck = false;
    board.onLockedTry = () => { sound.wrong(); setBubble(T('Ezt a bábut mozgasd! 👆'), 'tip'); };
    let i = 0, alive = true, idle = null;
    cleanup.push(() => { alive = false; clearTimeout(idle); });
    const hint = () => {
      if (!alive || !board.interactive) return;
      const s = steps[i];
      if (s.choose) { board.arrow(sq(s.guard), sq('e6'), 'red'); board.mark(sq('e6'), 'danger'); }
      else board.arrow(sq(s.from), sq(Object.keys(s.targets)[0]), 'green');
      board.render();
      setBubble(s.choose ? T('Ezt védi egy testőr! Nézd meg! 👀') : T('Üss le egy gyalogot a huszárral! 🎯'), 'tip');
    };
    const show = () => {
      const s = steps[i];
      s.pos = new Position(s.fen);
      board.clearMarks();
      s.mark.forEach(t => board.mark(sq(t), 'hint'));
      board.lock = sq(s.from);
      board.setPos(s.pos, null);
      board.interactive = true;
      setBubble(T(s.say), 'tip');
      clearTimeout(idle);
      idle = setTimeout(hint, 15000);
    };
    $('#khint').onclick = hint;
    board.onMove = m => {
      if (!board.interactive) return;
      const s = steps[i];
      const kind = s.targets[sqName(m.to)];
      if (!kind) {   // nem ütés: a huszár visszaáll
        sound.wrong();
        board.setPos(s.pos, null);
        board.lock = sq(s.from);
        setBubble(T('Üss le egy gyalogot a huszárral! 🎯'), 'tip');
        return;
      }
      board.interactive = false;
      clearTimeout(idle);
      if (kind === 'guarded') {   // a testőr visszaüt
        board.demo([{ from: m.from, to: m.to, piece: m.piece, keep: true, gone: true }, { from: sq(s.guard), to: m.to, piece: BLACK_PAWN, capture: true, burst: '💥' }], { pause: 700 });
        sound.warn();
        setBubble(T('Látod? A testőr visszaüt! 💥 Védett bábut ne üss le ingyen!'), s.choose ? 'warn' : 'good');
        setTimeout(() => { if (!alive) return; if (!s.choose) i++; show(); }, 2600);
        return;
      }
      s.pos.make(m);
      board.clearMarks();
      board.setPos(s.pos, m);
      sound.good();
      if (i < steps.length - 1) { i++; setTimeout(() => { if (alive) show(); }, 900); return; }
      const kd = st().kinder, first = !kd.moves.guard;
      kd.moves.guard = true;
      if (first) kd.stars += 3;
      save();
      if (first) addXP(8, T('Testőr'));
      renderHeader();
      setBubble(T('Ügyes! Ez nem volt védve, így ingyen kaptad! 🎁 Kész, értesz a védelemhez! 🌟'), 'good');
      $('#krow').innerHTML = `<button class="btn good big" id="kdone" title="${esc(T('Tovább'))}" aria-label="${esc(T('Tovább'))}">▶</button>`;
      $('#kdone').onclick = () => go(kinderMoves);
    };
    show();
  }

  function moveLesson(type) {
    const L = ML[type], steps = lessonSteps(type), sq = SE.sqIndex;
    view().appendChild(back(T('Lépésiskola'), kinderMoves));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${SE.pieceHtml(type)} ${esc(T(PIECE_NAMES[type]))}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="row" id="krow"><button class="btn accent big" id="khint" title="${esc(T('Segítség'))}" aria-label="${esc(T('Segítség'))}">💡</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = board.kidColor = WHITE;
    board.showCheck = false;
    board.onLockedTry = () => { sound.wrong(); setBubble(T('Ezt a bábut mozgasd! 👆'), 'tip'); };
    let i = 0, alive = true, idle = null;
    cleanup.push(() => { alive = false; clearTimeout(idle); });
    const hint = () => {
      if (!alive || !board.interactive) return;
      const stp = steps[i];
      board.arrow(sq(stp.from), sq(stp.goal), 'green');
      board.render();
      setBubble(stp.capture ? T('Most üsd le a fekete gyalogot! 🎯') : T('Vidd ide! ⭐'), 'tip');
    };
    const show = () => {
      const stp = steps[i];
      stp.pos = new Position(stp.fen);
      board.clearMarks();
      board.mark(sq(stp.goal), stp.capture ? 'danger' : 'star');
      board.lock = sq(stp.from);
      board.setPos(stp.pos, null);
      board.interactive = true;
      setBubble(i === 0 ? T(L.say) : stp.capture ? T('Most üsd le a fekete gyalogot! 🎯') : T('Ügyes! Most a következő csillagra! ⭐'), i === 0 ? 'tip' : '');
      clearTimeout(idle);
      idle = setTimeout(hint, 15000);
    };
    $('#khint').onclick = hint;
    board.onMove = m => {
      if (!board.interactive) return;
      const stp = steps[i];
      if (m.to !== sq(stp.goal)) {          // szabályos lépés, de nem a csillagra: a bábu visszaáll
        sound.wrong();
        board.setPos(stp.pos, null);
        board.lock = sq(stp.from);
        setBubble(stp.capture ? T('Most üsd le a fekete gyalogot! 🎯') : T('Szép lépés, de most a csillagra menj! ⭐'), 'tip');
        return;
      }
      board.interactive = false;
      clearTimeout(idle);
      stp.pos.make(m);
      board.clearMarks();
      board.setPos(stp.pos, m);
      sound.good();
      if (i < steps.length - 1) { i++; setTimeout(() => { if (alive) show(); }, 700); return; }
      const k = st().kinder, first = !k.moves[type];
      k.moves[type] = true;
      if (first) k.stars += 3;
      save();
      if (first) addXP(8, T('Lépésiskola'));
      renderHeader();
      const all = MOVE_ORDER.every(t => k.moves[t]);
      setBubble(T('Leütötted! Kész, ezt a bábut már ismered! 🌟') + (all && first ? ' ' + T('Mind a hat bábut ismered! 🏆') : ''), 'good');
      $('#krow').innerHTML = `<button class="btn good big" id="kdone" title="${esc(T('Tovább'))}" aria-label="${esc(T('Tovább'))}">▶</button>`;
      $('#kdone').onclick = () => go(kinderMoves);
    };
    show();
  }

  function puzzleMenu() {
    view().appendChild(back());
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('🧩 Feladványok')}</h1><p class="muted">${T('Kezdd a könnyebbekkel! Minden téma a versenyre készít fel.')}</p><div class="grid tiles" id="themes"></div>`;
    view().appendChild(c);
    const box = $('#themes');
    const blind = document.createElement('button');
    blind.className = 'tile big';
    blind.innerHTML = `<span class="ico">♟️</span><span class="t">${T('Te jössz!')}</span><span class="d">${T('Vegyes – téma nélkül')}</span>`;
    blind.onclick = () => go(mixedPuzzle);
    box.appendChild(blind);
    const mixEl = document.createElement('button');
    mixEl.className = 'tile big';
    mixEl.innerHTML = `<span class="ico">🎲</span><span class="t">${T('Vegyes')}</span><span class="d">${T('A bagoly választ – abból, amiben most a legtöbbet fejlődhetsz.')}</span>`;
    mixEl.onclick = () => go(puzzleRun, 'mix', {});
    box.appendChild(mixEl);
    const introEl = document.createElement('button');
    introEl.className = 'tile';
    introEl.innerHTML = `<span class="ico">📖</span><span class="t">${T('Mi az alapsori matt?')}</span><span class="d">${T('Rövid tananyag képekkel – utána jönnek az alapsori feladványok.')}</span>`;
    introEl.onclick = () => go(backRankIntro, () => go(puzzleRun, 'alapsor', {}));
    box.appendChild(introEl);
    for (const [k, t] of Object.entries(THEMES)) {
      const all = SE.PUZZLES.filter(p => p.t === k);
      const done = all.filter(p => st().solved[p.id]).length;
      const el = document.createElement('button');
      el.className = 'tile';
      el.innerHTML = `<span class="ico">${t.icon}</span><span class="t">${T(t.name)}</span><span class="d">${esc(T(t.task))}</span>
        <div class="progress"><i style="width:${Math.round(100 * done / all.length)}%"></i></div><span class="small muted">${T('{a}/{b} megoldva', { a: done, b: all.length })}</span>`;
      el.onclick = () => {
        if ((k === 'alapsor' || k === 'ablak') && !st().seen.backRankIntro) go(backRankIntro, () => go(puzzleRun, k, {}));
        else go(puzzleRun, k, {});
      };
      box.appendChild(el);
    }
  }

  function mixedPuzzle(id, practice) {
    const ps = SE.MIXED_PUZZLES;
    const p = ps.find(x => x.id === id) || ps.find(x => !st().solved[x.id]) || ps[0];
    const { pos, last } = SE.mixedPosition(p);
    view().appendChild(back(T('Feladványok'), puzzleMenu));
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('Te jössz.')}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
        <div class="side"><div class="bubble" id="bubble" aria-live="polite" hidden></div>
        <div class="row"><button class="btn secondary small" id="mixednext">${T('Másikat kérek')}</button></div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = board.kidColor = pos.turn;
    board.showCheck = false;
    board.setPos(pos, last);
    board.interactive = true;
    const next = $('#mixednext');
    next.onclick = () => {
      if (practice) { go(home); return; }
      const i = ps.indexOf(p);
      const rest = ps.slice(i + 1).concat(ps.slice(0, i));
      go(mixedPuzzle, (rest.find(x => !st().solved[x.id]) || rest[0]).id);
    };
    let first = true, an;
    board.onMove = m => {
      if (!board.interactive) return;
      if (!an) an = SE.analyzeTurn(pos);
      $('#bubble').hidden = false;
      if (!SE.gradeMixedMove(p, pos, m, an)) {
        first = false;
        sound.wrong();
        setBubble(T('Próbáld újra!'), 'tip');
        return;
      }
      board.interactive = false;
      pos.make(m);
      board.setPos(pos, m);
      const text = {
        calm: T('Jó lépés! A bábuid biztonságban vannak.'),
        save: T('Megmentetted a bábudat!'),
        capture: T('Észrevetted az ingyen bábut!'),
        mate: T('Elhárítottad a mattot!')
      };
      setBubble(text[p.goal], 'good');
      sound.good();
      recordPuzzle(p, 'mixed', first, false, { practice });
      next.textContent = practice ? T('Kész, vissza a főoldalra') : T('Következő feladvány ▶');
      next.className = 'btn good';
    };
  }

  function recordPuzzle(p, theme, first, revealed, opts) {
    const s = st(), prev = s.solved[p.id];
    if (!prev) {
      s.stats.puzzles++;
      s.stats.byTheme[theme]++;
      if (first) s.stats.puzzlesFirst++;
    }
    s.solved[p.id] = { n: (prev ? prev.n : 0) + 1, first: prev ? prev.first : first };
    const pool = theme === 'mixed' ? SE.MIXED_PUZZLES : SE.PUZZLES.filter(x => x.t === theme);
    if (!prev || pool.every(x => s.solved[x.id])) {
      SE.touchDaily().puzzles++;
      if (opts.training) trainingState().puzzles++;
    }
    if (opts.practice) delete s.reviewPractice[opts.practice];
    if (kinder()) s.kinder.stars++;
    save();
    const xp = prev ? 2 : first ? 15 : revealed ? 3 : 10;
    addXP(xp, prev ? T('Ismétlés') : first ? T('Elsőre megoldottad!') : T('Megoldottad!'));
    SE.checkDaily();
    SE.checkBadges();
  }
  let lastMix = null;
  function pickMixTheme() {
    const h = SE.gameHist().slice(-5);
    const avg = f => h.length ? h.reduce((a, x) => a + (x[f] || 0), 0) / h.length : 0;
    const w = { mentsd: 1 + avg('blunders'), ingyen: 1 + avg('missed'), villa: 0.8, matt1: 0.8, alapsor: 0.7, ablak: 0.7 };
    if (!st().seen.backRankIntro) { delete w.alapsor; delete w.ablak; }   // előbb a tananyag
    if (lastMix && Object.keys(w).length > 1) delete w[lastMix];          // ne jöjjön kétszer egymás után ugyanaz
    const pickW = () => {
      let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
      for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
      return Object.keys(w)[0];
    };
    lastMix = pickW();
    return lastMix;
  }
  function nextPuzzle(theme, exclude, forceId) {
    if (forceId) { const f = SE.PUZZLES.find(x => x.id === forceId); if (f) return f; }
    const t = theme === 'mix' ? pickMixTheme() : theme;
    const ps = SE.PUZZLES.filter(p => p.t === t && p.id !== exclude);
    const uns = ps.filter(p => !st().solved[p.id]).slice(0, 4);
    if (uns.length) return exclude ? uns[Math.floor(Math.random() * uns.length)] : uns[0];
    return ps[Math.floor(Math.random() * ps.length)];
  }
  function puzzleRun(theme, opts) {
    opts = opts || {};
    const p = nextPuzzle(theme, opts.exclude, opts.forceId);
    if ((p.t === 'alapsor' || p.t === 'ablak') && !st().seen.backRankIntro) {
      backRankIntro(() => go(puzzleRun, theme, Object.assign({}, opts, { forceId: p.id })));
      return;
    }
    lastPuzzleFen = p.fen;
    const TH = THEMES[p.t];
    view().appendChild(kinder() ? back(T('Főoldal'), home) : back(T('Feladványok'), puzzleMenu));
    const c = document.createElement('div');
    const pos = new Position(p.fen);
    const kidColor = pos.turn;
    const tr = opts.training ? trainingState() : null;
    c.innerHTML = `<h1>${TH.icon} ${T(TH.name)} ${opts.training ? `<span class="tag">${T('Napi edzés: {n}/5', { n: tr.puzzles })}</span>` : ''}</h1>
      <div class="game"><div><div class="boardhost" id="bh"></div></div>
      <div class="side"><div class="card pz-task"><b>${kidColor === WHITE ? T('♔ Világos lép') : T('♚ Sötét lép')}</b><br>${esc(T(p.n === 2 ? TH.task2 : TH.task))}</div>
        <div class="coach"><span class="owl">🦉</span><div class="bubble" id="bubble"></div></div>
        <div class="row"><button class="btn accent small" id="hintbtn"${kt(T('💡 Tipp'))}>${kl(T('💡 Tipp'))}</button><button class="btn secondary small" id="skip"${kt(T('⏭ Másikat kérek'))}>${kl(T('⏭ Másikat kérek'))}</button></div>
        <div class="small muted">${T('Feladvány: {id}', { id: esc(p.id) })}</div></div></div>`;
    view().appendChild(c);
    const board = new Board($('#bh'));
    cleanup.push(() => board.destroy());
    board.orient = kidColor;
    board.kidColor = kidColor;
    board.setPos(pos, null);
    board.interactive = true;
    let wrong = 0, hintLevel = 0, done = false, usedHint = false, revealed = false, waiting = false, alive = true;
    cleanup.push(() => { alive = false; });
    setBubble(kinder() ? T(p.n === 2 ? TH.task2 : TH.task) : T('Nézd meg, mit támad az ellenfél, aztán lépj! 🤔'), '');
    const sol0 = pos.moveFromUci(p.sol[0]);
    const threatDemo = () => { const tm = p.t === 'mentsd' && p.h ? SE.threatMove(pos, SE.sqIndex(p.h.sq)) : null; if (tm && alive && board.interactive) board.demo([{ from: tm.from, to: tm.to, piece: tm.piece, capture: true }]); };
    /* Veszélyvadászat: előbb a gyerek koppint arra a bábujára, amit az ellenfél le tudna ütni; találatnál megmutatjuk a támadást, és jöhet a mentés. */
    let hunting = false;
    const endHunt = found => {
      hunting = false;
      board.onSquare = null;
      board.clearMarks();
      board.mark(SE.sqIndex(p.h.sq), 'danger');
      board.render();
      threatDemo();
      if (found) {
        const s0 = st();
        s0.stats.hunted = (s0.stats.hunted || 0) + 1;
        if (kinder()) s0.kinder.stars++;
        save();
        addXP(3, T('Észrevetted a veszélyt!'));
      } else usedHint = true;
    };
    if (p.t === 'mentsd' && p.h && p.h.sq) {
      hunting = true;
      let misses = 0;
      setBubble(T('Hol a veszély? Koppints arra a bábudra, amit az ellenfél le tudna ütni! 👆'), 'tip');
      board.onSquare = s => {
        if (!hunting || !alive) return;
        if (s === SE.sqIndex(p.h.sq)) { sound.good(); endHunt(true); setBubble(T('Észrevetted! 👀 Most mentsd meg a bábut!'), 'good'); return; }
        misses++;
        sound.wrong();
        if (misses >= 3) { endHunt(false); setBubble(T('Ezt a bábut támadják. Nézd meg, aztán mentsd meg! 🛟'), 'tip'); }
        else { flashMiss(board, s); setBubble(T('Nem ez az. Nézd meg újra, melyik bábut támadja az ellenfél! 🔍'), 'tip'); }
      };
      addDemoButton(() => { if (!hunting) threatDemo(); });
    } else if (p.t === 'mentsd') { addDemoButton(threatDemo); setTimeout(threatDemo, 800); }
    const showHint = () => {
      if (hunting) { endHunt(false); setBubble(T('Ezt a bábut támadják. Nézd meg, aztán mentsd meg! 🛟'), 'tip'); return; }
      hintLevel++;
      usedHint = true;
      board.clearMarks();
      if (step === 1) {
        const mm = SE.mateInOne(pos);
        if (mm && hintLevel >= 2) { revealed = true; board.arrow(mm.from, mm.to, 'green'); setBubble(T('Így kell: <b>{move}</b> (zöld nyíl).', { move: esc(pos.san(mm, 'hu')) }), 'tip'); }
        else { board.mark(pos.kings[pos.turn ^ 1], 'target'); setBubble(T('A király a saját gyalogjai mögött ül. Melyik bábud (bástya vagy vezér) tud most az alapsorára lépni sakkal?'), 'tip'); }
        board.hintSqs = [...board.marks.keys()]; board.arrows.forEach(x => { x.hint = true; });
        board.render();
        return;
      }
      if (hintLevel === 1) setBubble(esc(T(p.n === 2 && TH.hint1b ? TH.hint1b : TH.hint1)), 'tip');
      else if (hintLevel === 2) {
        if (p.t === 'ingyen') { board.mark(SE.sqIndex(p.h.sq), 'hint'); setBubble(T('Nézd {asq} mezőt! (narancs)', SE.sqp(p.h.sq)), 'tip'); }
        else if (p.t === 'mentsd') { board.mark(SE.sqIndex(p.h.sq), 'danger'); setBubble(SE.pieceMsg('puzzleSave', p.h.pt, SE.sqp(p.h.sq)), 'tip'); }
        else if (p.t === 'ablak') { board.mark(SE.sqIndex(p.h.sq), 'danger'); board.arrow(SE.sqIndex(p.h.sq), SE.sqIndex(p.h.to), 'red'); setBubble(T(({ 4: N('Ez a fenyegetés: ha az ellenfél bástyája {asq} mezőre lép, matt! (piros nyíl) Hogyan előzöd meg?'), 5: N('Ez a fenyegetés: ha az ellenfél vezére {asq} mezőre lép, matt! (piros nyíl) Hogyan előzöd meg?') })[p.h.pt] || N('Ez a fenyegetés: ha az ellenfél bábuja {asq} mezőre lép, matt! (piros nyíl) Hogyan előzöd meg?'), SE.sqp(p.h.to)), 'tip'); }
        else { board.mark(sol0.from, 'hint'); setBubble(SE.pieceMsg('moveWith', typeOf(sol0.piece)), 'tip'); }
      } else {
        revealed = true;
        board.arrow(sol0.from, sol0.to, 'green');
        setTimeout(() => { if (alive && board.interactive) board.demo([{ from: sol0.from, to: sol0.to, piece: sol0.piece, capture: !!sol0.captured, burst: '🎁' }]); }, 350);
        setBubble(T('Így kell: <b>{move}</b> (zöld nyíl). Lépd meg te!', { move: esc(pos.san(sol0, 'hu')) }), 'tip');
      }
      board.hintSqs = [...board.marks.keys()]; board.arrows.forEach(x => { x.hint = true; });   // a tipp saját nyilai/keretei: a hibamagyarázat nem törli, nem keveredik velük
      board.render();
    };
    $('#hintbtn').onclick = () => { if (!done && !waiting) showHint(); };
    $('#skip').onclick = () => {
      if (opts.practice) go(home);
      else go(puzzleRun, theme, Object.assign({}, opts, { exclude: p.id, forceId: null }));
    };
    let stepWrong = 0;
    let step = 0;  // két lépéses mattnál: 0 = első lépés, 1 = a mattot adó lépés
    board.onMove = m => {
      if (done) return;
      const u = pos.uci(m);
      if (p.n === 2 && step === 0 && p.sol.includes(u)) {
        const san1 = pos.san(m, 'hu');
        pos.make(m);
        board.clearMarks();
        board.setPos(pos, m);
        board.interactive = false;
        sound.move();
        setBubble(T('✅ <b>{move}</b> – jó lépés! Most az ellenfél lép…', { move: esc(san1) }), 'good');
        step = 1;
        stepWrong = 0;
        waiting = true;
        setTimeout(() => {
          if (!alive) return;
          waiting = false;
          const r = SE.think(pos, { depth: 2, material: true });
          const reply = r && r.move;
          if (!reply) { board.interactive = true; setBubble(T('Próbáld újra!'), 'tip'); return; }
          const san2 = pos.san(reply, 'hu');
          pos.make(reply);
          sound.move();
          board.setPos(pos, reply);
          board.arrow(reply.from, reply.to, 'red');   // az ellenfél lépése nyíllal is
          board.render();
          board.interactive = true;
          hintLevel = 0;  // a 2. lépés tippjei újra kezdődnek, de a usedHint/revealed megmarad
          setBubble(T('Az ellenfél ezt lépte: <b>{move}</b>. Most jön a matt! 👑', { move: esc(san2) }), 'tip');
        }, 800);
        return;
      }
      const okMove = step === 1 ? SE.isMateMove(pos, m) : p.sol.includes(u);
      if (okMove) {
        done = true;
        board.interactive = false;
        const san = pos.san(m, 'hu');
        pos.make(m);
        board.clearMarks();
        board.setPos(pos, m);
        if (pos.inCheck() && pos.legalMoves().length === 0) { board.mark(pos.kings[pos.turn], 'danger'); board.render(); }   // a mattolt király piros kerete
        sound.good();
        let msg = '';
        const ft = SE.forkTargets(pos, m.to);
        const recapture = m.captured && SE.see(pos, m.to) > 0;
        if (p.t === 'matt1') msg = T('Matt! 👑 A király nem tud elmenekülni.');
        else if (p.t === 'alapsor') msg = T('Alapsori matt! 🏰 A királyt a saját gyalogjai zárták be.');
        else if (p.t === 'ablak') msg = isLuft(m) ? T('Ügyes! Ablakot nyitottál a királynak, így az alapsori matt elmarad. 🪟') : T('Ügyes! Így az alapsori matt elmarad, és bábut sem veszítesz. 🪟');
        else if (p.t === 'villa' && ft.length >= 2) { ft.forEach(s => board.mark(s, 'target')); board.render(); msg = T('Villa! Egyszerre két bábut támadsz (lila mezők). 🍴'); }
        else if (p.t === 'mentsd') msg = T('Jó lépés! 🛟 Így nem veszítesz anyagot.');
        else if (m.captured && !recapture) msg = T('Ingyen bábu! 🎁 Ezt senki sem védte.');
        else msg = T('Ügyes! 🎁 Ezzel a lépéssel anyagot nyersz – még ha vissza is üthet, megéri.');
        const trNow = opts.training ? trainingState() : null;
        recordPuzzle(p, p.t, wrong === 0 && !usedHint, revealed, Object.assign({}, opts, { training: !!tr && trNow === tr }));
        setBubble(`✅ <b>${esc(san)}</b> – ${msg}`, 'good');
        const row = $('.side .row');
        row.innerHTML = `<button class="btn good${kinder() ? ' big' : ''}" id="nextp"${kt(opts.practice ? T('Kész, vissza a főoldalra') : T('Következő feladvány ▶'))}>${kinder() ? '▶' : (opts.practice ? T('Kész, vissza a főoldalra') : T('Következő feladvány ▶'))}</button>`;
        $('#nextp').onclick = () => {
          if (opts.practice) go(home);
          else if (opts.training) {
            const t = trainingState();
            if (t.step === 0 && t.puzzles >= 5) trainingAdvance(0);
            else if (t.step > 0) runTraining();
            else go(puzzleRun, theme, Object.assign({}, opts, { exclude: null, forceId: null }));
          } else go(puzzleRun, theme, Object.assign({}, opts, { exclude: null, forceId: null }));
        };
      } else {
        wrong++;
        stepWrong++;
        sound.wrong();
        let why = T('Nem egészen. Próbáld újra!');
        let replyMate = null;   // ha a rossz lépés után mattot kapnál: piros nyíl mutatja
        let whyMarks = [];      // a magyarázathoz tartozó keretek
        let extraArrows = [];   // a magyarázat további (piros) nyilai
        let showOwn = false;    // matt/alapsor: a gyerek lépése kék nyílként (a tábla a lépés előtti állást mutatja)
        let hinted = false;     // ha a tipp már megmutatta a megoldást, a magyarázó nyilak nem kellenek mellé
        if (p.t === 'mentsd') {
          pos.make(m);
          const still = SE.threats(pos).some(x => SE.sqName(x.sq) === p.h.sq || (x.sq === m.to && SE.sqName(m.from) === p.h.sq));
          const mate = SE.mateInOne(pos);
          pos.undo();
          replyMate = mate;
          if (!mate) { const ex = SE.explainBlunder(pos, m); if (ex && ex.reply) { replyMate = ex.reply; if (ex.sq != null && ex.sq !== m.to) whyMarks.push([ex.sq, 'danger']); } }   // nincs matt: az ellenfél legjobb válasza (ütés) látszik
          why = mate ? T('Ez után mattot kapnál! Keress mást!') : still ? T('A bábu még mindig veszélyben van! Lépj el vele, vagy védd meg!') : T('A bábut így megmentetted, de máshol veszítenél. Van ennél jobb lépés!');
        } else if (p.t === 'ablak') {
          pos.make(m);
          const mate = SE.mateInOne(pos);
          const msan = mate ? pos.san(mate, 'hu') : '';
          pos.undo();
          replyMate = mate;
          if (!mate) { const ex = SE.explainBlunder(pos, m); if (ex && ex.reply) replyMate = ex.reply; }
          why = mate ? T('Ez után az ellenfél mattot ad: {move}! Keress mást!', { move: msan }) : T('Így azonnal nem kapsz mattot, de az ellenfél így is előnyhöz jut (bábut nyer, vagy később mégis mattot ad). Van ennél jobb!');
        } else if (p.t === 'alapsor' && p.n === 2 && step === 0) {
          why = T('Ez még nem elég erős. Keress egy lépést (gyakran sakkot vagy ütést), ami után a matt már nem kerülhető el!');
        } else if (p.t === 'matt1' || p.t === 'alapsor') {
          pos.make(m);
          showOwn = true;
          const chk = pos.inCheck(), kk = pos.kings[pos.turn], legal = pos.legalMoves();
          const kMoves = chk ? legal.filter(o => o.from === kk) : [];
          whyMarks = chk ? kMoves.filter(o => o.to !== m.to).map(o => [o.to, 'free']) : [[kk, 'target']];   // sakk: zöld keret, ahová a király elmenekülhet; nem sakk: lila keret a célponton
          const takes = kMoves.find(o => o.to === m.to);
          if (takes) extraArrows.push([takes.from, takes.to, 'red']);                                      // a király leüti a sakkot adó bábut
          else if (chk && !kMoves.length && legal.length) { const d = legal.find(o => o.to === m.to) || legal[0]; extraArrows.push([d.from, d.to, 'red']); }   // más bábu védi ki: az ő lépése piros nyíl
          why = chk ? (kMoves.length || !legal.length ? T('Sakk – de a király még el tud menekülni. Keress olyat, ahonnan nincs menekvés!') : T('Sakk – de az ellenfél ki tudja védeni (leüti a sakkot adót, vagy közé lép). Keress olyat, ahonnan nincs védekezés!')) : T('Ez nem sakk. A mattnál a király sakkban van, és nem tud menekülni.');
          pos.undo();
        }
        board.setPos(pos, null);
        board.arrows = board.arrows.filter(x => !x.why);   // az előző rossz lépés nyilai ne halmozódjanak
        (board.whySqs || []).forEach(q => { if (board.marks) board.marks.delete(q); });   // és a keretei sem (még a tipp előtt, hogy a tipp keretét ne vigye el)
        const newWhy = whyMarks.map(x => x[0]).filter(q => !(board.hintSqs || []).includes(q));   // a tipp keretét nem a magyarázat „birtokolja”
        if (stepWrong >= 2 && hintLevel < stepWrong) { hinted = true; showHint(); setBubble(esc(why) + '<br>' + (lastBubble ? lastBubble.text : ''), lastBubble ? lastBubble.kind : 'tip'); }
        else setBubble(esc(why), 'tip');
        board.whySqs = newWhy;
        board.arrows = board.arrows.filter(x => !x.hint || x.color === 'green');   // a tipp fenyegetés-nyilát a lépés magyarázata váltja; a zöld megoldás-nyíl marad
        if (board.arrows.some(x => x.hint)) hinted = true;   // a (korábban kért) tipp nyila már a táblán van: mellé nem rakunk magyarázó nyilakat
        if (!hinted && (replyMate || showOwn)) { (replyMate ? [[m.from, m.to, 'blue'], [replyMate.from, replyMate.to, 'red']] : [[m.from, m.to, 'blue']]).concat(extraArrows).forEach(([f, t, c]) => { board.arrow(f, t, c); board.arrows[board.arrows.length - 1].why = true; }); }   // kék: amit léptél, piros: a matt
        whyMarks.forEach(([s, k]) => board.mark(s, k));
        board.render();
      }
    };
  }

  /* „Ablak”: a király előtti (szomszédos oszlopú) gyalog lép előre a kiinduló soráról. */
  function isLuft(m) {
    if (typeOf(m.piece) !== SE.PAWN || m.captured) return false;
    const c = colorOf(m.piece);
    const kingSq = new Position(lastPuzzleFen).kings[c];
    return Math.abs((m.from & 7) - (kingSq & 7)) <= 1 && (m.from >> 4) === (c === WHITE ? 1 : 6);
  }
  let lastPuzzleFen = SE.START_FEN;

  /* ---------------- ALAPSORI MATT – TANANYAG ---------------- */
  const BR_PAGES = [
    { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', marks: [['f7', 'hint'], ['g7', 'hint'], ['h7', 'hint']], arrows: [],
      text: N('Az alapsor a tábla két szélső sora – ahol a játszma elején a király és a tisztek állnak. Nézd a sötét királyt a g8 mezőn! Előtte áll a saját három gyalogja (f7, g7, h7) – ezek elzárják előle a menekülést.') },
    { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', marks: [], arrows: [['a1', 'a8', 'green']],
      text: N('Ha a bástya az ellenfél alapsorára lép (Ba8), sakkot ad. A király nem tud előre menekülni, mert ott a saját gyalogjai állnak: MATT! Ezt hívjuk alapsori mattnak. Ugyanezt a vezér is meg tudja csinálni!') },
    { fen: '6k1/5pp1/7p/8/8/8/5PPP/R5K1 w - - 0 1', marks: [['h7', 'free']], arrows: [['a1', 'a8', 'red'], ['g8', 'h7', 'blue']],
      text: N('De ha sötét korábban előrelépett a h-gyaloggal (h7-ről h6-ra), a királynak van egy „ablaka”: a h7 mező. Ba8+ után a király oda menekül – nincs matt!') },
    { fen: '3r2k1/5pp1/7p/8/8/8/5PPP/6K1 w - - 0 1', kind: 'warn', marks: [['g1', 'danger']], arrows: [['d8', 'd1', 'red'], ['h2', 'h3', 'green']],
      text: N('Te is vigyázz a saját királyodra! Itt sötét bástyája a d1 mezőre lépve mattot adna. Védekezés: nyiss időben ablakot (például a h3 gyaloglépéssel – a szélső gyalog a legbiztonságosabb), vagy máskor tarts egy bástyát az alapsoron!') },
    { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', kind: 'good', marks: [], arrows: [],
      text: N('Jegyezd meg: 1) Ha az ellenfél királya a gyalogjai mögött ül, keresd az alapsori mattot! Ha egy bábu még védi az alapsort, néha le tudod ütni vagy el tudod csalni onnan. 2) Ha a te királyod ül így, időben nyiss neki ablakot. Jöhetnek a feladványok!') }
  ];
  function backRankIntro(next) {
    lessonView(T('Mi az alapsori matt?'), BR_PAGES, {
      icon: '🏰', backLabel: T('Feladványok'), backFn: puzzleMenu, doneLabel: T('Jöhetnek a feladványok! ▶'),
      onDone: () => {
        if (!st().seen.backRankIntro) { st().seen.backRankIntro = true; save(); addXP(10, T('Megtanultad az alapsori mattot!')); }
        if (next) next(); else go(puzzleMenu);
      }
    });
  }

  /* ---------------- MATTOLÁS ---------------- */
  function endgameMenu() {
    view().appendChild(back());
    const c = document.createElement('div');
    c.innerHTML = `<h1>${T('♔ Végjátékok')}</h1><p class="muted">${T('A versenyen sok játszma a végjátékban dől el! Ha előnyben vagy, meg kell tudnod nyerni – ha hátrányban, meg kell tudnod menteni a döntetlent!')}</p>
      <h2 class="section">${T('♙ Gyalogvégjáték')}</h2><p class="muted small">${T('Király és gyalog a király ellen. Itt a gép hibátlanul játszik – és a bagoly is pontosan látja, ha valami elromlik.')}</p><div class="grid tiles" id="pawns"></div>
      <h2 class="section">${T('👑 Mattolás')}</h2><div class="grid tiles" id="egs"></div>`;
    view().appendChild(c);
    for (const e of ENDGAMES) {
      const n = st().stats.endgames[e.id] || 0;
      const el = document.createElement('button');
      el.className = 'tile';
      el.innerHTML = `<span class="ico">${e.icon}</span><span class="t">${esc(T(e.name))}</span><span class="d">${esc(T(e.tip))}</span><span>${n ? `<span class="tag green">${T('Sikerült {n}×', { n })}</span>` : ('<span class="tag">' + T('Még nem sikerült') + '</span>')}</span>`;
      el.onclick = () => go(startGame, { mode: 'endgame', kid: 'w', bot: 4, startFen: e.fen, endgameId: e.id });
      $('#egs').appendChild(el);
    }
    PAWN_LESSONS.forEach((l, i) => {
      const n = st().stats.pawnEnd[l.id] || 0;
      const el = document.createElement('button');
      el.className = 'tile';
      el.innerHTML = `<span class="ico">${l.icon}</span><span class="t">${i + 1}. ${esc(T(l.name))}</span>
        <span class="d">${l.kid === 'w' ? T('♔ Világossal') : T('♚ Sötéttel')} · ${l.goal === 'win' ? T('Vidd be a gyalogot!') : T('Állítsd meg a gyalogot!')}</span>
        <span>${n ? `<span class="tag green">${T('Sikerült {n}×', { n })}</span>` : ('<span class="tag">' + T('Még nem sikerült') + '</span>')}</span>`;
      el.onclick = () => {
        if (!SE.KPK.built()) { toast(T('Egy pillanat, a bagoly végiggondolja az összes gyalogvégjátékot… 🦉')); setTimeout(() => { SE.KPK.build(); if ($('#pawns')) go(startGame, { mode: 'pawn', kid: l.kid, bot: 4, startFen: l.fen, lessonId: l.id }); }, 50); }
        else go(startGame, { mode: 'pawn', kid: l.kid, bot: 4, startFen: l.fen, lessonId: l.id });
      };
      $('#pawns').appendChild(el);
    });
  }

  /* ---------------- JELVÉNYEK ---------------- */
  function badgesView() {
    const s = st();
    view().appendChild(back());
    const c = document.createElement('div');
    const li = SE.levelIndex(s.xp);
    c.innerHTML = `<h1>${T('🏅 Jelvényeim és szintjeim')}</h1>
      <div class="card"><h3>${T('Szintek')}</h3><div class="ladder">${SE.LEVELS.map((L, i) => {
        const rw = s.settings.rewards[L.name];
        return `<div class="st ${i === li ? 'cur' : i < li ? 'done' : ''}"><div class="ico">${L.icon}</div><b>${esc(T(L.name))}</b><div class="small muted">${L.xp} XP</div>${rw ? `<div class="small">🎁 ${esc(rw)}</div>` : ''}</div>`;
      }).join('')}</div></div>
      <div class="grid badges section">${SE.BADGES.map(b => `<div class="card badge ${s.badges[b.id] ? '' : 'off'}"><div class="ico">${b.icon}</div><div class="t">${esc(T(b.name))}</div><div class="d">${esc(T(b.desc))}</div>${s.badges[b.id] ? `<div class="small muted">${esc(s.badges[b.id])}</div>` : ''}</div>`).join('')}</div>`;
    view().appendChild(c);
  }

  /* ---------------- SZÜLŐI OLDAL ---------------- */
  function parentGate() {
    const pin = st().settings.pin;
    if (!pin) return go(parentView);
    const m = modal({
      title: T('Szülői rész'), body: ('<p>' + T('Írd be a szülői PIN-kódot:') + '</p><input id="pinin" class="textin" type="password" inputmode="numeric">'),
      buttons: [{ label: T('Mégse'), cls: 'secondary' }, { label: T('Belépés'), keep: true, onClick: () => { if ($('#pinin').value === pin) { m.close(); go(parentView); } else toast(T('Hibás PIN'), 'bad'); } }]
    });
    setTimeout(() => $('#pinin') && $('#pinin').focus(), 50);
  }
  function parentView() {
    const s = st();
    view().appendChild(back());
    const h = SE.gameHist();
    const independent = h.filter(SE.isUnassisted).slice(-20);
    const assisted = h.filter(x => !SE.isUnassisted(x) && (x.phase === 'A' || x.phase === 'B')).slice(-20);
    const maxY = Math.max(3, ...independent.concat(assisted).map(g => Math.max(g.blunders, g.missed || 0)));
    const avg = (arr, f) => arr.length ? (arr.reduce((a, x) => a + (x[f] || 0), 0) / arr.length).toFixed(1) : '–';
    const last5 = h.slice(-5);
    const castleRate = h.length ? Math.round(100 * h.filter(x => x.castledAt && x.castledAt <= 10).length / h.length) : 0;
    const c = document.createElement('div');
    const exportAge = s.lastExport ? SE.daysBetween(s.lastExport, SE.today()) : null;
    c.innerHTML = `<h1>${T('👨‍👩‍👧 Szülőknek')}</h1>
      ${exportAge === null || exportAge > 7 ? `<p class="notice">${T('💾 Javasoljuk, hogy hetente mentsd el a haladást fájlba (lent: „Mentés fájlba”). A böngésző adatainak törlésekor ugyanis elveszhet.')} ${s.lastExport ? T('Utolsó mentés: {date}.', { date: esc(s.lastExport) }) : T('Még nem volt mentés.')}</p>` : ''}
      <div class="grid cols">
        <div class="card"><h3>${T('Összesítő')}</h3>
          <p>${T('Játszmák: <b>{g}</b> (győzelem {w}, döntetlen {d}, vereség {l})', { g: s.stats.games, w: s.stats.wins, d: s.stats.draws, l: s.stats.losses })}</p>
          <p>${T('Kihagyott lehetőség játszmánként (utolsó 5): <b>{x}</b>', { x: avg(last5, 'missed') })}</p>
          <p>${T('Sáncolás a 10. lépésig: <b>{p}%</b> a játszmákban', { p: castleRate })}</p>
          <p>${T('Feladványok: <b>{p}</b> (elsőre: {f}) · Ingyen bábu: {a}, Mentsd meg: {b}, Villa: {c}, Matt: {d}', { p: s.stats.puzzles, f: s.stats.puzzlesFirst, a: s.stats.byTheme.ingyen, b: s.stats.byTheme.mentsd, c: s.stats.byTheme.villa, d: s.stats.byTheme.matt1 })}</p>
          <p>${T('Magától észrevett veszély az új játszmákban: <b>{a}</b>× · Figyelmeztetésre mást lépett: {b}×', { a: s.stats.unassistedSaves, b: s.stats.saved })}</p>
          <p>${T('⏳ Türelem-csillag (legalább {s} mp-ig nézte a táblát, és jól lépett): <b>{n}</b>', { s: PATIENCE_MS / 1000, n: s.stats.patient || 0 })}</p>
          <p>${T('🎚️ Automatikus gépszint: <b>{n}</b>/100', { n: Math.round(recSkill(s)) })}</p>
          <p>${T('XP: <b>{xp}</b> · Szint: {level} · Sorozat: {n} nap', { xp: s.xp, level: esc(T(SE.LEVELS[SE.levelIndex(s.xp)].name)), n: SE.streakNow() })}</p></div>
      </div>
      <h3 class="section">${T('Hibák játszmánként')}</h3>
      <p class="small muted">${T('A piros vonal a súlyos hibákat, a narancssárga a kihagyott lehetőségeket mutatja.')}</p>
      <div class="grid cols">
        <div class="card"><h3>${T('Segítség nélkül')}</h3><p class="small muted">${T('Önálló mód, verseny mód és verseny-próba')}</p>${chartSvg(independent, maxY)}</div>
        <div class="card"><h3>${T('Bagoly-segítséggel')}</h3><p class="small muted">${T('Segítő és kérdező mód')}</p>${chartSvg(assisted, maxY)}</div>
      </div>
      ${freeParentHtml()}
      <div class="card section"><h3>${T('Megnyitások')}</h3><div class="table-scroll"><table class="tbl"><tr><th>${T('Vonal')}</th><th>${T('Szín')}</th><th>${T('Csillag')}</th><th>${T('Kész / hibátlan')}</th></tr>
        ${SE.OPENING_LINES.map(l => { const o = s.openings[l.id] || {}; return `<tr><td>${esc(T(l.name))} ${l.core ? '⭐' : ''}</td><td>${l.side === 'w' ? T('világos') : T('sötét')}</td><td>${starsHtml(lineStars(l.id))}</td><td>${o.done || 0} / ${o.clean || 0}</td></tr>`; }).join('')}</table></div></div>
      <div class="card section"><h3>${T('Legutóbbi játszmák')}</h3>
        <p class="small muted">${T('A két külön oszlop az első 10 saját lépés hibáit mutatja. Ilyenkor az ellenfél rögtön bábut nyerhetett vagy mattot adhatott.')}</p>
        <div class="table-scroll"><table class="tbl"><tr><th>${T('Dátum')}</th><th>${T('Mód')}</th><th>${T('Ellenfél')}</th><th>${T('Eredmény')}</th><th>${T('Súlyos hiba')}</th><th>${T('Bábuvesztés')}</th><th>${T('Engedett matt')}</th><th>${T('Sánc')}</th><th></th></tr>
        ${s.history.slice(-15).reverse().map(parentGameRow).join('')}</table></div></div>
      <div class="card section"><h3>${T('Beállítások')}</h3><div class="formgrid">
        <label for="f-name">${T('Gyerek neve')}</label><input id="f-name" value="${esc(s.settings.childName)}" placeholder="${esc(T('pl. Bence'))}">
        <label for="f-date">${T('Verseny dátuma')}</label><input id="f-date" type="date" value="${esc(s.settings.tournamentDate)}">
        <label for="f-clock">${T('Óra a verseny-próbán')}</label><select id="f-clock">${['0', '10+5', '15+5', '15+10', '25+10', '30+0'].map(v => `<option value="${v}" ${s.settings.clock === v ? 'selected' : ''}>${v === '0' ? T('nincs óra') : v + ' ' + T('(perc + mp/lépés)')}</option>`).join('')}</select>
        <label for="f-notation">${T('Lépések írása')}</label><select id="f-notation"><option value="simple" ${s.settings.notation !== 'standard' ? 'selected' : ''}>${T('egyszerű: ♘ g1→f3 (ajánlott kezdőknek)')}</option><option value="standard" ${s.settings.notation === 'standard' ? 'selected' : ''}>${T('versenyjelölés: {ex}', { ex: SE.langInfo().letters[0] + 'f3' })}</option></select>
        <label for="f-sound">${T('Hang')}</label><select id="f-sound"><option value="1" ${s.settings.sound ? 'selected' : ''}>${T('be')}</option><option value="0" ${s.settings.sound ? '' : 'selected'}>${T('ki')}</option></select>
        <label for="f-mode">${T('Mód')}</label><select id="f-mode"><option value="school" ${kinder() ? '' : 'selected'}>${T('Iskolás')}</option><option value="kinder" ${kinder() ? 'selected' : ''}>${T('Óvodás (olvasás nélkül)')}</option></select>
        <label for="f-speak">${T('Felolvasás')}</label><select id="f-speak"><option value="1" ${s.settings.speak ? 'selected' : ''}>${T('be')}</option><option value="0" ${s.settings.speak ? '' : 'selected'}>${T('ki')}</option></select>
        <span></span>${SE.Speak.supported ? `<button type="button" class="btn small secondary" id="voicehelp">${T('Nincs hang?')}</button>` : '<span></span>'}
        <label for="f-autolevel">${T('Automatikus nehézség')}</label><select id="f-autolevel"><option value="1" ${s.settings.autoLevel !== false ? 'selected' : ''}>${T('be')}</option><option value="0" ${s.settings.autoLevel !== false ? '' : 'selected'}>${T('ki')}</option></select>
        <label for="f-ritual">${T('Kéz az ölbe, szem a táblán')}</label><select id="f-ritual"><option value="1" ${s.settings.ritual !== false ? 'selected' : ''}>${T('be')}</option><option value="0" ${s.settings.ritual !== false ? '' : 'selected'}>${T('ki')}</option></select>
        <label for="f-phase">${T('Bagoly-segítség')}</label><select id="f-phase">${PHASE_ORDER.map(p => `<option value="${p}" ${s.phase === p ? 'selected' : ''}>${T(PHASES[p].name)}</option>`).join('')}</select>
        <label for="f-auto">${T('Automatikus fokozás')}</label><select id="f-auto"><option value="1" ${s.settings.autoPhase ? 'selected' : ''}>${T('igen (ajánlott)')}</option><option value="0" ${s.settings.autoPhase ? '' : 'selected'}>${T('nem')}</option></select>
        <label for="f-pin">${T('Szülői PIN (nem kötelező)')}</label><input id="f-pin" value="${esc(s.settings.pin)}" inputmode="numeric" placeholder="${esc(T('üresen hagyva nincs védelem'))}">
      </div>
      <h3 class="section">${T('Jutalmak szintenként (nem kötelező)')}</h3><div class="formgrid">
        ${SE.LEVELS.slice(1).map(L => `<label>${L.icon} ${esc(T(L.name))} (${L.xp} XP)</label><input data-rw="${esc(L.name)}" value="${esc(s.settings.rewards[L.name] || '')}" placeholder="${esc(T('pl. közös fagyizás'))}">`).join('')}
      </div>
      <div class="row section"><button class="btn" id="savecfg">${T('💾 Beállítások mentése')}</button></div></div>
      <div class="card section"><h3>${T('Mentés és visszatöltés')}</h3>
        <p class="small muted">${T('A haladás ebben a böngészőben tárolódik. Ha másik gépre költöztök, vagy biztonsági másolatot szeretnél, mentsd fájlba.')}</p>
        <div class="row"><button class="btn" id="exp">${T('⬇️ Mentés fájlba')}</button><label class="btn secondary">${T('⬆️ Visszatöltés fájlból')}<input type="file" id="imp" accept=".json,application/json" hidden></label>
        <button class="btn danger" id="reset">${T('🗑️ Minden haladás törlése')}</button></div></div>`;
    view().appendChild(c);
    $$('[data-rev]', c).forEach(b => b.onclick = () => { const x = s.history.find(y => String(y.id) === b.dataset.rev); if (x) go(review, x); });
    $$('[data-frev]', c).forEach(b => b.onclick = () => {
      const h = freeHome(kinder() ? 'kinder' : 'school').free.history.find(x => String(x.id) === b.dataset.frev);
      if (h) go(review, Object.assign({}, h, { records: [] }));   // csak visszajátszás: elemzetlen játszmáról nem mondunk hibaszámot
    });
    if ($('#voicehelp')) $('#voicehelp').onclick = voiceHelp;
    $('#savecfg').onclick = () => {
      s.settings.childName = $('#f-name').value.trim().slice(0, 30);
      s.settings.tournamentDate = $('#f-date').value;
      s.settings.clock = $('#f-clock').value;
      s.settings.sound = $('#f-sound').value === '1';
      const wantKinder = $('#f-mode').value === 'kinder';
      if (wantKinder !== kinder()) setMode(wantKinder ? 'kinder' : 'school');   // a módváltás maga állítja a felolvasást (óvodásnál be, iskolásnál a korábbi)
      else s.settings.speak = $('#f-speak').value === '1';
      if (!s.settings.speak) SE.Speak.stop();
      s.settings.notation = kinder() || $('#f-notation').value !== 'standard' ? 'simple' : 'standard';
      SE.setNotation(s.settings.notation);
      s.settings.autoPhase = $('#f-auto').value === '1';
      s.settings.ritual = $('#f-ritual').value === '1';
      s.settings.autoLevel = $('#f-autolevel').value === '1';
      s.settings.pin = $('#f-pin').value.trim().slice(0, 12);
      const ph = $('#f-phase').value;
      if (ph !== s.phase) { s.phase = ph; s.phaseStats = { games: 0, good: 0, bad: 0 }; }
      $$('[data-rw]', c).forEach(i => { const v = i.value.trim().slice(0, 60); if (v) s.settings.rewards[i.dataset.rw] = v; else delete s.settings.rewards[i.dataset.rw]; });
      save();
      $('#f-speak').value = s.settings.speak ? '1' : '0';
      $('#f-notation').value = s.settings.notation === 'standard' ? 'standard' : 'simple';
      $('#f-mode').value = kinder() ? 'kinder' : 'school';
      toast(T('Beállítások elmentve ✅'));
      renderHeader();
    };
    $('#exp').onclick = () => {
      s.lastExport = SE.today();
      save();
      const name = `sakkedzo-mentes-${SE.today()}.json`;
      const json = JSON.stringify(s, null, 1);
      // online (claude.ai) változatban a beépített letöltés működik, a sima link ott tiltott
      if (dlApi) {
        dlApi.save({ filename: name, data: json })
          .then(() => toast(T('Mentés letöltve 💾')))
          .catch(err => toast(err && err.code === 'declined' ? T('A mentést most kihagytad.') : T('A mentés itt nem sikerült – próbáld számítógépen, böngészőben.'), 'bad'));
        return;
      }
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast(T('Mentés letöltve 💾'));
    };
    $('#imp').onchange = e => {
      const f = e.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const obj = JSON.parse(rd.result);
          if (!SE.validSave(obj)) throw new Error('rossz');
          modal({ cls: 'ask', title: T('Visszatöltés'), body: `<p>${T('A mentés szerint {xp} XP és {g} játszma van benne. Felülírjuk vele a mostani haladást?', { xp: Math.round(obj.xp), g: (obj.history || []).length })}</p>`,
            buttons: [{ label: T('Mégse'), cls: 'secondary' }, { label: T('Igen, töltsd vissza'), onClick: () => { SE.replaceState(obj); applyLang(st().settings.lang || SE.lang()); toast(T('Visszatöltve ✅')); go(parentView); } }] });
        } catch (err) { toast(T('Ez nem Sakkedző mentésfájl.'), 'bad'); }
      };
      rd.readAsText(f);
    };
    $('#reset').onclick = () => modal({
      cls: 'warn', title: T('Minden haladás törlése'), body: ('<p>' + T('Biztosan törölsz mindent (XP, jelvények, játszmák)? Ezt nem lehet visszacsinálni – előtte érdemes fájlba menteni.') + '</p>'),
      buttons: [{ label: T('Mégse'), cls: 'secondary' }, { label: T('Igen, törlöm'), cls: 'danger', onClick: () => modal({
        cls: 'warn', title: T('Utolsó megerősítés'), body: ('<p>' + T('Tényleg mindent törlünk?') + '</p>'),
        buttons: [{ label: T('Mégse'), cls: 'secondary' }, { label: T('Végleges törlés'), cls: 'danger', onClick: () => { SE.resetState(); applyLang(SE.lang()); toast(T('Minden törölve.')); go(home); } }]
      }) }]
    });
  }
  function parentGameRow(g) {
    const mode = { tournament: T('verseny-próba'), endgame: T('mattolás'), pawn: T('gyalogvégjáték'), develop: T('fejlődési verseny') };
    const result = { win: T('győzelem'), draw: T('döntetlen'), loss: T('vereség') };
    const endgame = g.mode === 'endgame' || g.mode === 'pawn';
    const early = endgame ? null : SE.openingMistakes(g);
    return `<tr><td>${esc(g.date)}</td><td>${mode[g.mode] || T('edzés ({mode})', { mode: esc(T(PHASES[g.phase]?.short || '–')) })}</td>
      <td>${endgame ? '–' : esc(T((BOTS[g.bot] || {}).name || ''))}</td>
      <td>${g.mode === 'pawn' ? (g.success ? T('sikerült') : T('nem sikerült')) : result[g.result] || '–'}</td><td>${g.mode === 'endgame' ? '–' : esc(g.blunders)}</td>
      <td>${early ? early.capture : '–'}</td><td>${early ? early.mate : '–'}</td>
      <td>${g.castledAt ? T('{n}. lépés', { n: esc(g.castledAt) }) : '–'}</td><td><button class="btn secondary small" data-rev="${esc(g.id)}">${T('Átnézés')}</button></td></tr>`;
  }

  function chartSvg(games, maxY) {
    if (!games.length) return ('<p class="muted">' + T('Még nincs ilyen játszma.') + '</p>');
    const W = 480, H = 180, P = 28;
    const x = i => games.length === 1 ? W / 2 : P + (W - 2 * P) * i / (games.length - 1);
    const y = v => H - P - (H - 2 * P) * v / maxY;
    const line = (f, col) => `<polyline fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" points="${games.map((g, i) => `${x(i)},${y(g[f] || 0)}`).join(' ')}"/>` +
      games.map((g, i) => `<circle cx="${x(i)}" cy="${y(g[f] || 0)}" r="4" fill="${col}"><title>${esc(g.date)}: ${g[f] || 0}</title></circle>`).join('');
    let grid = '';
    for (let v = 0; v <= maxY; v++) grid += `<line x1="${P}" x2="${W - P}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)"/><text x="${P - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${grid}${line('missed', '#ef8b21')}${line('blunders', '#d9534f')}
      <text x="${P}" y="${H - 6}">${T('régebbi')}</text><text x="${W - P}" y="${H - 6}" text-anchor="end">${T('legújabb')}</text></svg>`;
  }

  /* ---------------- indulás ---------------- */
  /* A lépésjelölés szavai és betűi, a lap nyelve és címe a kiválasztott nyelven. */
  /* „Nincs hang?” súgó: a nyelvhez talált hangok, próbahang és a telepítés lépései (a hangot az eszközön kell telepíteni, nem a programban). */
  function voiceHelp() {
    const L = SE.langInfo(), vs = SE.Speak.voicesFor(SE.lang());
    const list = vs.map(v => `<li>${esc(v.name)}${v.local ? '' : ' ☁️'}</li>`).join('');
    modal({
      title: '🔊 ' + T('Felolvasás – hangok'),
      body: `<p>${vs.length ? T('Talált hangok ehhez a nyelvhez ({lang}):', { lang: esc(L.name) }) : T('Ehhez a nyelvhez nincs felolvasó hang ezen az eszközön.')}</p>
        ${list ? `<ul class="small">${list}</ul><p class="small muted">${T('☁️ = internetet kérő hang')}</p>` : ''}
        <p>${T('A felolvasáshoz a böngésző az eszközön lévő hangot használja; a program nem tartalmaz hangfájlt. Ha egy nyelvhez nincs hang, azt az eszközön kell telepíteni (nem a programban), utána indítsd újra a böngészőt:')}</p>
        <ul class="small">
          <li>${T('<b>Windows 11:</b> Beállítások → Idő és nyelv → Beszéd → Hangok kezelése → Hangok hozzáadása, és válaszd ki a nyelvet. (Régebbi Windowson: Idő és nyelv → Nyelv, és a nyelvhez a „Beszéd” csomagot kell hozzáadni.) Az Edge böngésző emellett jó minőségű, internetes hangokat is kínál.')}</li>
          <li>${T('<b>Android:</b> Beállítások → Rendszer (vagy Általános kezelés) → Nyelv és bevitel → Szövegfelolvasó kimenet → a motor mellett a fogaskerék → Hangadatok telepítése, és a nyelv kiválasztása.')}</li>
          <li>${T('<b>iPhone / iPad:</b> Beállítások → Kisegítő lehetőségek → Felolvasott tartalom → Hangok → a nyelv kiválasztása és a hang letöltése.')}</li>
          <li>${T('<b>Mac:</b> Rendszerbeállítások → Kisegítő lehetőségek → Felolvasott tartalom → Rendszerhang → Hangok kezelése…')}</li>
        </ul>
        <p class="small muted">${T('A menük neve a készülék és a rendszer verziója szerint kicsit eltérhet.')}</p>`,
      buttons: [{ label: T('🔊 Próbahang'), cls: 'accent', keep: true, onClick: () => SE.Speak.say(T('Szia! Én vagyok a bagoly.'), SE.lang(), true) }, { label: T('Rendben') }]
    });
  }
  function syncLang() {
    const L = SE.langInfo();
    SE.setSanLocale({
      letters: ['', ''].concat(L.letters.split('')),
      check: ' ' + T('sakk'), mate: ' ' + T('matt'),
      castleShort: T('sánc (rövid)'), castleLong: T('sánc (hosszú)'),
      promo: ['', '', T('– huszár lesz'), T('– futó lesz'), T('– bástya lesz'), T('– vezér lesz'), '']
    });
    document.documentElement.lang = L.code;
    document.title = T('Sakkedző');
  }
  function applyLang(code) {
    st().settings.lang = SE.setLang(code);
    save();
    SE.setNotation(st().settings.notation || 'simple');   // visszatöltés vagy törlés után a jelölés is a mentés szerint
    syncLang();
  }
  const langButtons = () => `<div class="langs">${SE.LANGS.map(l => `<button class="btn small ${l.code === SE.lang() ? '' : 'secondary'}" data-l="${l.code}" lang="${l.code}">${l.name}</button>`).join('')}</div>`;
  function langPicker() {
    const m = modal({ title: '🌐 ' + T('Nyelv'), body: langButtons(), buttons: [{ label: T('Mégse'), cls: 'secondary' }] });
    $$('[data-l]', m.el).forEach(b => b.onclick = () => { m.close(); applyLang(b.dataset.l); go(home); });
  }
  function welcome() {
    const m = modal({
      cls: 'win', title: T('Üdv a Sakkedzőben! 🦉'),
      body: `${langButtons()}<div class="bigemoji">♞</div><p>${T('Szia! Én vagyok a <b>Bölcs Bagoly</b>, az edződ. Segítek, hogy a versenyen <b>ne hagyd ott a bábuidat</b>, és jó tervvel kezdd a játszmát.')}</p>
        <p>${T('Melyik módban kezdjünk?')}</p><div class="row"><button class="btn ${kinder() ? '' : 'secondary'}" data-md="kinder">${T('🧸 Óvodás – képekkel, felolvasással')}</button><button class="btn ${kinder() ? 'secondary' : ''}" data-md="school">${T('🎒 Iskolás – olvasóknak')}</button></div>
        <p>${T('Hogy hívnak?')}</p><input id="kidname" class="textin" placeholder="${esc(T('A neved'))}">`,
      buttons: [{ label: T('Kezdjük! ▶'), onClick: () => { const v = ($('#kidname') || {}).value; if (v && v.trim()) { st().settings.childName = v.trim().slice(0, 30); save(); } go(home); } }]
    });
    $$('[data-l]', m.el).forEach(b => b.onclick = () => {
      const v = ($('#kidname') || {}).value || '';
      m.close();
      applyLang(b.dataset.l);
      go(home);
      welcome();
      if ($('#kidname')) $('#kidname').value = v;
    });
    $$('[data-md]', m.el).forEach(b => b.onclick = () => { setMode(b.dataset.md); $$('[data-md]', m.el).forEach(x => x.classList.toggle('secondary', x !== b)); });
    setTimeout(() => {
      const inp = $('#kidname');
      if (!inp) return;
      inp.focus();
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('.overlay .mbtns button'); if (b) b.click(); } });
    }, 80);
  }
  function boot() {
    SE.setNotation(st().settings.notation || 'simple');
    syncLang();
    SE.Speak.onNoVoice = () => toast(T('Ehhez a nyelvhez nincs felolvasó hang ezen az eszközön.') + ' ' + T('Segítség: Szülőknek → Beállítások → Nincs hang?'));
    document.body.classList.toggle('kinder', kinder());
    // óvodás módban a felugró ablakok szövegét is felolvassa a bagoly
    SE.onModal = ov => {
      if (!kinder() || !SE.Speak.supported || !st().settings.speak) return;
      if ($('.langs', ov)) return;   // a nyelvválasztó neveit nem érdemes egyben felolvasni
      const h = $('h2', ov), b = $('.mbody', ov);
      const bc = b ? b.cloneNode(true) : null;
      if (bc) bc.querySelectorAll('summary').forEach(x => x.remove());
      SE.Speak.say(SE.Speak.toSpeech((h ? h.innerHTML + '. ' : '') + (bc ? bc.innerHTML : ''), speechOpts()), SE.lang(), false);
    };
    go(home);
    if (!st().settings.childName && !st().stats.games && !st().xp) welcome();
  }
  window.addEventListener('beforeunload', () => { if (activeGame && !activeGame.over) persist(activeGame); });
  // claude.ai-ban futva a letöltés a platform saját funkciójával megy
  let dlApi = null;
  try { if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { dlApi = d; }).catch(() => {}); } catch (e) { /* */ }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  SE.app = { go, home, startGame, BOTS, THEMES };
})(window.SE);
