// Ravasz trükkök: szabályosak-e a sorok, tényleg nyer-e a megoldás, nem hiba-e a gyerek egyik lépése sem, működik-e az állás-térkép.
const E = require('../src/engine.js');
const C = require('../src/coach.js');
const X = require('../src/traps.js');
const { makeSave } = require('../src/save.js');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('HIBA ' + m); } };
const play = ms => { const p = new E.Position(); for (const u of ms) { const m = p.moveFromUci(u); if (!m) throw new Error('szabálytalan ' + u); p.make(m); } return p; };
const sp = s => s.split(' ');

for (const t of X.TRAPS) {
  const kid = t.side === 'w' ? E.WHITE : E.BLACK, sgn = p => (p.turn === kid ? 1 : -1);
  const setup = sp(t.setup), line = X.trapLine(t), def = X.trapDefLine(t);
  ok(play(setup).turn !== kid, `${t.id}: a hibánál a gép jön`);
  // a gyerek egyik tanított lépése sem hiba az edző szerint
  for (const ms of [line, def].concat((t.alts || []).map(sp))) {
    const p = new E.Position();
    for (const u of ms) {
      const m = p.moveFromUci(u);
      ok(!!m, `${t.id}: szabályos ${u}`);
      if (p.turn === kid) ok(u === t.bait || C.classifyMove(p, m, C.analyzeTurn(p)).kind !== 'blunder', `${t.id}: ${u} nem hiba`);
      p.make(m);
    }
  }
  // a hiba tényleg hiba, a megoldás a legjobb lépés, a jó védekezés után nem áll rosszul a gyerek
  const val = ms => { const p = play(ms); const r = E.think(p, { depth: 5, timeMs: 3000 }); return { v: sgn(p) * r.score, best: p.uci(r.move) }; };
  const before = val(setup), after = val(setup.concat(t.mistake)), dv = val(def);
  ok(after.best === sp(t.solution)[0], `${t.id}: a legjobb lépés a megoldás (${after.best})`);
  ok(after.v - before.v >= 80, `${t.id}: a hiba legalább egy gyalogot ér (${before.v} -> ${after.v})`);
  ok(dv.v > -80, `${t.id}: a jó védekezés után is játszható (${dv.v})`);
  // a jó védekezésre elfogadott lépések tényleg jók (a legjobbhoz képest legfeljebb fél gyalog a veszteség), és köztük van a tanult lépés
  t.good.split('|').map(x => sp(x.trim())).forEach((good, i) => {
    const dp = play(setup.concat(sp(t.defense).slice(0, 2 * i + 1))), dan = C.analyzeTurn(dp);
    ok(good.includes(sp(t.defense)[2 * i + 1]), `${t.id}: a tanult folytatás elfogadott`);
    for (const u of good) { const m = dp.moveFromUci(u); ok(!!m && C.classifyMove(dp, m, dan).value >= dan.best - 50, `${t.id}: elfogadott jó lépés ${u}`); }
    const e = X.buildTrap(E, t, true).kid.get(dp.key());
    ok(e.good.join(' ') === good.join(' ') && e.last === (i === t.good.split('|').length - 1), `${t.id}: a védekezés ${i + 1}. lépése a térképen`);
  });
  // állás-térkép
  for (const d of [false, true]) {
    const map = X.buildTrap(E, t, d);
    ok(map.bot.get(play(setup).key()).u === (d ? sp(t.defense)[0] : t.mistake), `${t.id}: a gép lépése a kulcsállásban (védekezik: ${d})`);
    for (const a of t.alts || []) {   // más sorrendből is visszajut a kezdésbe
      const k = play(sp(a)).key(), e = map.bot.get(k) || map.kid.get(k);
      ok(!!e, `${t.id}: a másik sorrend ismert álláshoz vezet`);
    }
    const p = play(['a2a3']);
    ok(!map.bot.has(p.key()) && !map.kid.has(p.key()), `${t.id}: ismeretlen állásban nincs kényszerített lépés`);
  }
  const end = play(line);
  ok(/^Matt/.test(t.pages[t.pages.length - 1].text) === (end.inCheck() && !end.legalMoves().length), `${t.id}: a matt tényleg matt`);
  const m = X.buildTrap(E, t, false);
  ok([...m.kid.values()].filter(x => x.last).length === 1, `${t.id}: pontosan egy záró lépés`);
  // oldalak
  ok(t.pages.filter(x => x.ask).length === 1 && t.pages.find(x => x.ask).n === setup.length + 1, `${t.id}: a kérdés oldala`);
  ok(t.pages[t.pages.length - 1].win && t.pages[t.pages.length - 1].n === line.length, `${t.id}: a záró oldal`);
  ok(t.pages.every((x, i) => !i || x.n > t.pages[i - 1].n), `${t.id}: az oldalak sorrendje`);
  for (const pg of t.pages) for (const [a, b] of pg.arrows || []) {   // a nyíl egy ott álló bábuból indul
    const pos = play(line.slice(0, pg.n));
    ok(!!pos.board[E.sqIndex(a)] && /^[a-h][1-8]$/.test(b), `${t.id}: nyíl ${a}-${b}`);
  }
}
// csillagok és védekezés
ok(X.trapStars() === 0 && X.trapStars({ practice: 1 }) === 1 && X.trapStars({ practice: 1, hits: 1 }) === 2 && X.trapStars({ hits: 1, defs: 1 }) === 3, 'csillagok');
ok(!X.trapDefends(undefined, 0) && !X.trapDefends({ practice: 3 }, 0) && X.trapDefends({ hits: 1 }, 0.4) && !X.trapDefends({ hits: 1, defs: 1 }, 0.4), 'mikor védekezik a gép');
// mentés
const S = makeSave({ Position: E.Position, START_FEN: E.START_FEN, today: () => '2026-01-01' });
const old = S.defaultState(); delete old.traps;
ok(S.validSave(old) && JSON.stringify(S.merge(S.defaultState(), old).traps) === '{}', 'régi mentés trükkök nélkül');
const bad = S.defaultState(); bad.traps = { pawn: { hits: 'x', practice: 2, last: 5 }, queen: 7 };
S.tidy(bad);
ok(bad.traps.pawn.hits === 0 && bad.traps.pawn.practice === 2 && !('last' in bad.traps.pawn) && !bad.traps.queen, 'sérült trükk-adatok tisztítása');
const g = { id: 1, created: '2026-01-01', kid: 'w', mode: 'train', moves: [], records: [], bot: 2, startFen: E.START_FEN };
ok(S.gameOk(g) && S.gameOk(Object.assign({ trap: { id: 'pawn', defend: false } }, g)) && !S.gameOk(Object.assign({ trap: 'pawn' }, g)), 'félbehagyott trükk-játszma ellenőrzése');
console.log(fail ? `${fail} hiba` : `Rendben: ${X.TRAPS.length} trükk, ${n} ellenőrzés.`);
process.exit(fail ? 1 : 0);
