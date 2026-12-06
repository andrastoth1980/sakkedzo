// Web Worker: a worker forrása (engine.js + worker.js) önállóan, „worker-szerű” környezetben is jó lépést ad, és a build beépíti.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const E = require('../src/engine.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

/* Ugyanúgy állítjuk össze, mint a build.js */
const src = 'var window = self;\n' + rd('engine.js') + '\n' + rd('worker.js');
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

/* A kész oldalban benne van a worker forrása, és a JS továbbra is érvényes */
const html = path.join(__dirname, '..', 'Sakkedzo.html');
if (fs.existsSync(html)) {
  const h = fs.readFileSync(html, 'utf8');
  ok(h.includes('SE.WORKER_SRC = '), 'a Sakkedzo.html tartalmazza a worker forrását (futtasd: node build.js)');
}
console.log(fail ? `\n${fail} hiba` : '\nMinden rendben.');
process.exit(fail ? 1 : 0);
