/* „Virtuális gyerek” – böngészőben futó próbajátékos a Sakkedzőhöz.
   Betöltés a futó oldalba: const s = document.createElement('script'); s.src = 'tests/virtual-kid.js'; document.head.appendChild(s);
   Úgy játszik, mint egy kezdő: néha ottfelejti a bábuját (véletlen lépés), néha hallgat a bagolyra, néha nem.
   Minden eseményt naplóz (VK.log), a hibákat külön gyűjti (VK.errs), és méri a felugró ablakokat. */
(function () {
  'use strict';
  const SE = window.SE;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const log = [], errs = [], metrics = { modals: {}, warnings: 0, games: [] };
  window.addEventListener('error', e => errs.push(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  window.addEventListener('unhandledrejection', e => errs.push('promise: ' + (e.reason && e.reason.message || e.reason)));
  const note = (k, m) => { log.push(`[${k}] ${m}`); };
  const rnd = () => Math.random();

  const cell = s => document.querySelector(`.sq[data-sq="${s}"]`);
  function tap(s) {
    const c = cell(s);
    if (!c) return false;
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    return true;
  }
  async function play(m) {
    tap(m.from); await wait(30); tap(m.to); await wait(60);
    const pr = $('.promo button');
    if (pr) { pr.click(); await wait(30); }
  }
  const overlay = () => $('.overlay');
  const overlayText = () => { const o = overlay(); return o ? o.textContent.replace(/\s+/g, ' ').trim() : ''; };
  function clickBtn(re) {
    const o = overlay();
    const b = o && Array.from(o.querySelectorAll('button')).find(x => re.test(x.textContent));
    if (b) { b.click(); return true; }
    return false;
  }
  function clickTile(re) {
    const t = $$('.tile').find(x => re.test(x.textContent));
    if (t) { t.click(); return true; }
    return false;
  }
  function countModal(title) { metrics.modals[title] = (metrics.modals[title] || 0) + 1; }

  /* általános felugróablak-kezelés; visszaadja, mi történt */
  async function handleOverlay(p) {
    const o = overlay();
    if (!o) return null;
    const h = (o.querySelector('h2') || {}).textContent || '';
    countModal(h.trim());
    const t = overlayText();
    if (/Állj meg egy pillanatra/.test(h)) {
      metrics.warnings++;
      if (rnd() < p.heed) { clickBtn(/Inkább mást/); return 'heeded'; }
      clickBtn(/Mégis/); return 'ignored';
    }
    if (/Biztos\?/.test(h)) {
      metrics.warnings++;
      if (rnd() < p.heed) { clickBtn(/Átgondolom/); return 'rethink'; }
      clickBtn(/Igen, biztos/); return 'sure';
    }
    if (/Nyertél|Döntetlen|Most nem sikerült|Sikerült/.test(h)) return 'result';
    if (/Szintlépés|Új jelvény|Napi edzés kész|Szuper|Hibátlan|Kész/.test(h)) {
      note('ablak', h.trim() + ' – ' + t.slice(0, 90));
      if (!clickBtn(/Tovább|Hurrá|Szuper|Rendben|Főoldal|Értem/)) o.querySelector('button').click();
      return 'info';
    }
    if (/Van egy félbehagyott/.test(h)) { clickBtn(/Új játszma/); return 'replace'; }
    note('ismeretlen ablak', h + ' – ' + t.slice(0, 80));
    o.querySelector('button').click();
    return 'other';
  }

  /* a folyamatban lévő játszma állása a mentésből */
  function gamePos() {
    const g = SE.S.state.currentGame;
    if (!g) return null;
    const pos = new SE.Position(g.startFen);
    for (const u of g.moves) { const m = pos.moveFromUci(u); if (!m) return null; pos.make(m); }
    return { pos, g };
  }
  function kidChoose(pos, p) {
    const legal = pos.legalMoves();
    if (rnd() < p.blunder) return legal[Math.floor(rnd() * legal.length)];
    const r = SE.think(pos, { depth: p.depth || 2, noise: p.noise == null ? 60 : p.noise });
    return r ? r.move : legal[0];
  }

  /* Egy teljes játszma a gép ellen. p: { kid:'w'|'b', bot, mode, blunder, heed, depth, noise, maxMs } */
  async function playGame(p) {
    const t0 = Date.now();
    const before = { xp: SE.S.state.xp, phase: SE.S.state.phase };
    if (p.resume) {
      // a már futó játszmát folytatjuk
    } else if (p.fromSetup) {
      // a beállító képernyőről indul (napi edzés): ott kattintunk
      $$('#colors button').find(b => b.dataset.c === p.kid).click();
      $$('#bots button').find(b => +b.dataset.b === p.bot).click();
      $$('#modes button').find(b => b.dataset.m === (p.mode || 'train')).click();
      $('#start').click();
    } else {
      SE.app.go(SE.app.startGame, { mode: p.mode || 'train', kid: p.kid, bot: p.bot });
    }
    await wait(300);
    const kidColor = p.kid === 'w' ? 0 : 1;
    let lastLen = -1, stuck = 0, turnWaits = [], tTurn = Date.now(), moves = 0;
    const evts = { heeded: 0, ignored: 0, rethink: 0, sure: 0 };
    while (Date.now() - t0 < (p.maxMs || 240000)) {
      await wait(120);
      const ov = await handleOverlay(p);
      if (ov === 'result') break;
      if (ov && evts[ov] != null) evts[ov]++;
      if (ov) continue;
      const gp = gamePos();
      if (!gp) { stuck++; if (stuck > 60) { note('hiba', 'nincs folyamatban lévő játszma, és eredmény sincs'); break; } continue; }
      const { pos, g } = gp;
      if (pos.turn !== kidColor || ($('#think') && $('#think').textContent)) continue;
      if (g.moves.length !== lastLen) { turnWaits.push(Date.now() - tTurn); lastLen = g.moves.length; }
      await wait(80);
      const m = kidChoose(pos, p);
      tTurn = Date.now();
      await play(m);
      moves++;
      if (moves > 150) { note('hiba', 'túl hosszú játszma'); break; }
    }
    const res = overlayText();
    const h = SE.S.state.history[SE.S.state.history.length - 1];
    const sum = {
      bot: p.bot, kid: p.kid, mode: p.mode || 'train', phase: before.phase, phaseAfter: SE.S.state.phase,
      result: h && h.result, reason: h && h.reason, kidMoves: h && h.kidMoves, blunders: h && h.blunders, missed: h && h.missed,
      evts, xp: SE.S.state.xp - before.xp, sec: Math.round((Date.now() - t0) / 1000),
      maxBotWaitMs: turnWaits.length ? Math.max(...turnWaits.slice(1)) : 0, resultText: res.slice(0, 160)
    };
    metrics.games.push(sum);
    note('játszma', JSON.stringify(sum));
    return sum;
  }

  /* Egy feladvány megoldása gyerekesen: p.correct eséllyel elsőre jó, különben hibázik, tippet kér. */
  async function solvePuzzle(p) {
    const idEl = $$('.side .small').find(x => /Feladvány:/.test(x.textContent));
    if (!idEl) return null;
    const id = idEl.textContent.replace('Feladvány: ', '').trim();
    const P = SE.PUZZLES.find(x => x.id === id);
    const pos = new SE.Position(P.fen);
    const out = { id, wrongs: 0, hints: 0 };
    if (rnd() >= p.correct) {
      const w = pos.legalMoves().find(x => !P.sol.includes(pos.uci(x)));
      if (w) { await play(w); out.wrongs++; await wait(200); out.wrongText = $('#bubble').textContent.slice(0, 90); }
      $('#hintbtn').click(); out.hints++; await wait(100);
    }
    await play(pos.moveFromUci(P.sol[0]));
    await wait(200);
    if (P.n === 2) {
      await wait(1800);
      const after = boardPosition(pos.turn);
      const mate = SE.mateInOne(after);
      if (mate) await play(mate); else note('hiba', id + ': a 2. lépésnél nincs matt a táblán');
      await wait(200);
    }
    out.ok = !!$('#nextp');
    out.bubble = $('#bubble').textContent.slice(0, 90);
    return out;
  }
  /* a tábla DOM-jából összerakott állás (a lépő fél megadva) */
  function boardPosition(sideToMove) {
    let rows = [];
    for (let r = 7; r >= 0; r--) {
      let row = '', e = 0;
      for (let f = 0; f < 8; f++) {
        const pc = cell(r * 16 + f).querySelector('.pc');
        if (!pc) { e++; continue; }
        if (e) { row += e; e = 0; }
        const t = ' ♟♞♝♜♛♚'.indexOf(pc.textContent.replace('︎', ''));
        const ch = ' pnbrqk'[t];
        row += pc.classList.contains('w') ? ch.toUpperCase() : ch;
      }
      if (e) row += e;
      rows.push(row);
    }
    return new SE.Position(rows.join('/') + ' ' + (sideToMove === 0 ? 'w' : 'b') + ' - - 0 1');
  }

  /* Megnyitás-edző: p.correct eséllyel jó lépés. */
  async function playOpening(p) {
    const name = $('h1').textContent.replace(/Napi edzés/, '').trim();
    const line = SE.OPENING_LINES.find(l => name.startsWith(l.name));
    if (!line) { note('hiba', 'nem találom a megnyitást: ' + name); return null; }
    const kid = line.side === 'w' ? 0 : 1;
    let mistakes = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      await wait(250);
      if (overlay()) break;
      const sans = $$('#moves .mv').map(x => x.textContent);
      const pos = new SE.Position();
      for (const s of sans) pos.make(pos.legalMoves().find(m => pos.san(m, 'hu') === s));
      if (pos.turn !== kid || sans.length >= line.list.length) continue;
      const want = pos.moveFromUci(line.list[sans.length]);
      let m = want;
      if (rnd() > p.correct) { m = pos.legalMoves().find(x => x !== want && pos.uci(x) !== line.list[sans.length]); mistakes++; }
      await play(m);
      await wait(150);
      if (m !== want) { await play(want); }
      await wait(900);
    }
    const res = { line: line.id, mistakes, modal: overlayText().slice(0, 100) };
    note('megnyitás', JSON.stringify(res));
    return res;
  }

  window.VK = { log, errs, metrics, wait, note, tap, play, handleOverlay, playGame, solvePuzzle, playOpening, clickTile, clickBtn, overlayText, gamePos, boardPosition };
  note('start', 'virtuális gyerek betöltve');
})();
