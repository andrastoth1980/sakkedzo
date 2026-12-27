// Web Worker: a worker forrása (engine.js + worker.js) önállóan, „worker-szerű” környezetben is jó lépést ad, és a build beépíti.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const E = require('../src/engine.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const { workerSrc: src, analystSrc } = require('../build.js');
ok(!/<\/script/i.test(src), 'a worker forrásában nincs </script>');

const out = [];
const self = { postMessage: m => out.push(m) };
vm.runInNewContext(src, { self, Date, Math, parseInt, Object, Array, Map, Set, String, Number, JSON, Infinity, console });
ok(typeof self.onmessage === 'function', 'a worker üzenetkezelője beállt');
ok(self.SE && typeof self.SE.think === 'function', 'a motor a worker globáljában elérhető (self.SE)');

const start = new E.Position(E.START_FEN);
self.onmessage({ data: { id: 1, fen: start.fen(), cfg: { depth: 2, timeMs: 500 } } });
const r1 = out.pop();
ok(r1 && r1.id === 1 && typeof r1.uci === 'string' && !!start.moveFromUci(r1.uci), 'nyitó állásban szabályos lépést ad (' + (r1 && r1.uci) + ')');

/* Egy lépéses matt: Qh5xf7# a pásztormatt állásban */
const mate = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
self.onmessage({ data: { id: 2, fen: mate, cfg: { depth: 3, timeMs: 1000 } } });
const r2 = out.pop();
ok(r2 && r2.id === 2 && /^h5f7$/.test(r2.uci), 'mattot lát: Vh5xf7 (' + (r2 && r2.uci) + ')');

/* Ugyanaz, mint a főszálon: determinisztikus (zaj nélküli) keresés azonos lépést ad */
const p = new E.Position(mate);
const sync = E.think(p, { depth: 3, timeMs: 1000 });
ok(sync && p.uci(sync.move) === r2.uci, 'a worker és a főszál ugyanazt a lépést választja');

/* Nincs lépés (matt állás): uci = null, nem hiba */
const mated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
self.onmessage({ data: { id: 3, fen: mated, cfg: { depth: 2 } } });
const r3 = out.pop();
ok(r3 && r3.id === 3 && r3.uci === null && !r3.error, 'matt állásban uci = null, hibaüzenet nélkül');

/* Hibás FEN: hibaüzenet, nem összeomlás */
self.onmessage({ data: { id: 4, fen: 'ez nem fen', cfg: {} } });
const r4 = out.pop();
ok(r4 && r4.id === 4 && (r4.error || r4.uci === null), 'hibás FEN nem dönti össze a workert');

/* Az elemző külön névteret és üzenetsort kap. A két oldal között csak
   másolható adat mehet át (nincsenek Position-példányok vagy függvények). */
const answers = [], analyst = { postMessage: m => answers.push(structuredClone(m)) };
vm.runInNewContext(analystSrc, { self: analyst });
ok(!/<\/script/i.test(analystSrc) && typeof analyst.SE.proveLesson === 'function', 'külön, betölthető elemzőforrás');
ok(!self.SE.proveLesson && typeof analyst.SE.buildTrap === 'function', 'a normál motor nem tölti be a leckéket');
const ask = data => {
  analyst.onmessage({ data: structuredClone(data) });
  return answers.shift();
};
const game = { mode: 'free', id: 11, kid: 'w', date: '2026-12-27', result: 'draw',
  startFen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', moves: ['a1a2'] };
const cs = ask({ id: 6, task: 'candidates', game });
ok(cs.id === 6 && cs.task === 'candidates' && cs.candidates.length === 1, 'jelölt records mező nélkül is');
const candidate = cs.candidates[0];
const limit = ask({ id: 7, task: 'lesson', candidate, opts: { timeMs: 0 } });
ok(limit.id === 7 && limit.status === 'timeout' && limit.lesson === null, 'időkeret lejártakor nincs részleges lecke');
const result = ask({ id: 8, task: 'lesson', candidate });
ok(result.id === 8 && result.task === 'lesson' && result.status === 'proved' && result.lesson.accepted.includes('a1a8'), 'az elemző megtalálta a mattot');
ok(ask({ id: 9, task: 'lesson', candidate: { ...candidate, fen: 'x' } }).status === 'rejected', 'hibás jelölt elutasítása');
ok(ask({ id: 10, task: 'x' }).error && out.length === 0, 'ismeretlen feladat, elkülönített üzenetsorok');
ok(!ask({ id: 11, task: 'candidates', game, opts: { excludeKeys: [new E.Position(game.startFen).key()] } }).candidates.length,
  'kizárási lista átadása');

/* A kész oldalban benne van a worker forrása, és a JS továbbra is érvényes */
const html = path.join(__dirname, '..', 'Sakkedzo.html');
if (fs.existsSync(html)) {
  const h = fs.readFileSync(html, 'utf8');
  ok(h.includes('SE.WORKER_SRC = '), 'a Sakkedzo.html tartalmazza a worker forrását (futtasd: node build.js)');
  ok(h.includes('SE.ANALYST_SRC = ' + JSON.stringify(analystSrc)), 'az elemző pontos forrása is beépült');
}
console.log(fail ? `\n${fail} hiba` : '\nMinden rendben.');
process.exit(fail ? 1 : 0);
