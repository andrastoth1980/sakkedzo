// Perft-teszt: a lépésgenerálás összevetése ismert, hivatalos értékekkel.
const E = require('../src/engine.js');

const CASES = [
  ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];

let fail = 0;
for (const [fen, counts] of CASES) {
  const pos = new E.Position(fen);
  counts.forEach((expected, i) => {
    const got = E.perft(pos, i + 1);
    const ok = got === expected;
    if (!ok) fail++;
    console.log(`${ok ? 'OK  ' : 'HIBA'} d${i + 1} ${got} (várt ${expected})  ${fen}`);
  });
  if (pos.fen() !== new E.Position(fen).fen()) { fail++; console.log('HIBA: az állás nem állt vissza: ' + fen); }
}

// FEN oda-vissza
for (const [fen] of CASES) {
  const back = new E.Position(fen).fen();
  if (back !== fen) { fail++; console.log(`HIBA FEN: ${fen} -> ${back}`); }
}

// Lépésjelölés (magyar)
const p = new E.Position();
const sanOf = (pos, u) => pos.san(pos.moveFromUci(u), 'hu');
const checks = [
  [p, 'g1f3', 'Hf3'],
  [new E.Position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), 'e1g1', '0-0'],
  [new E.Position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), 'e1c1', '0-0-0'],
  [new E.Position('7k/P7/8/8/8/8/8/K7 w - - 0 1'), 'a7a8q', 'a8=V+'],
  [new E.Position('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), 'a1a8', 'Ba8#'],
  [new E.Position('k7/8/8/8/8/8/8/KN3N2 w - - 0 1'), 'b1d2', 'Hbd2'],
];
for (const [pos, u, want] of checks) {
  const got = sanOf(pos, u);
  if (got !== want) { fail++; console.log(`HIBA SAN ${u}: ${got} (várt ${want})`); } else console.log(`OK   SAN ${u} = ${got}`);
}

// Játszmavég-állapotok
const st = [
  ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'stalemate'],
  ['7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 'mate'],
  ['8/8/4k3/8/8/3K4/8/5B2 w - - 0 1', 'material'],
];
for (const [fen, reason] of st) {
  const s = new E.Position(fen).status(1);
  if (s.reason !== reason) { fail++; console.log(`HIBA állapot ${fen}: ${s.reason} (várt ${reason})`); } else console.log(`OK   állapot ${reason}`);
}

// Idő lejártakor az ellenfél bábui is segíthetnek a mattban.
const flagCases = [
  ['4k3/7q/8/8/8/8/8/4K3 w - - 0 1', false],
  ['4k3/7q/8/8/8/8/8/4K1N1 w - - 0 1', false],
  ['4k3/7n/8/8/8/8/8/4K1N1 w - - 0 1', true],
  ['4k3/8/8/8/8/8/8/1N2K1N1 w - - 0 1', true],
  ['4k3/8/8/8/8/4B3/8/2B1K3 w - - 0 1', false],
  ['4k3/8/8/8/8/4B3/8/2B1K1B1 w - - 0 1', false],
  ['4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1', true],
];
for (const [fen, canMate] of flagCases) {
  const got = new E.Position(fen).hasMatingMaterial(E.WHITE);
  if (got !== canMate) { fail++; console.log('HIBA mattoló anyag: ' + fen); }
}

console.log(fail ? `\n${fail} HIBA` : '\nMinden perft/szabály teszt rendben.');
process.exit(fail ? 1 : 0);
