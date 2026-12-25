// Egyetlen, telepítés nélkül futó HTML-fájl összeállítása: Sakkedzo.html
// Futtatás: node build.js
const fs = require('fs');
const path = require('path');
const i18n = require('./tools/i18n.js');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');

// Nyelvi táblák: egy közös kulcslista (a magyar szövegek) + nyelvenként a hozzá igazított fordítások.
const packs = i18n.packs();
const langJs = `(function (SE) {
  SE.I18N.keys(${JSON.stringify(packs.keys)});
${Object.entries(packs.langs).map(([code, arr]) => `  SE.I18N.pack(${JSON.stringify(code)}, ${JSON.stringify(arr)});`).join('\n')}
})(window.SE);`;
for (const [code, arr] of Object.entries(packs.langs)) {
  const missing = arr.filter(v => !v).length;
  if (missing) console.log(`FIGYELEM: ${code} – ${missing} szöveg fordítása hiányzik vagy hibás (magyarul jelenik meg). Részletek: node tools/i18n.js`);
}

// A gép gondolkodása Web Workerben fut: a worker forrása = az engine.js + a worker.js (szövegként beépítve, Blob-URL-ből indul).
const workerSrc = 'var window = self;\n' + src('engine.js') + '\n' + src('worker.js');
const workerJs = 'SE.WORKER_SRC = ' + JSON.stringify(workerSrc) + ';';

const parts = [
  ['engine.js'], ['worker (Web Worker forrás)', workerJs], ['i18n.js'], ['speak.js'], ['kinder.js'], ['save.js'], ['nyelvi táblák (src/lang/*.json)', langJs],
  ['coach.js'], ['kpk.js'], ['openings.js'], ['puzzles.js'], ['puzzles-backrank.js'], ['school.js'], ['traps.js'], ['ui.js'], ['app.js']
];
const js = parts.map(([name, code]) => `/* ===== ${name} ===== */\n${code === undefined ? src(name) : code}`).join('\n');
if (/<\/script/i.test(js)) throw new Error('A JS-ben nem lehet </script> szöveg.');
const html = src('index.html')
  .replace('/*CSS*/', () => src('style.css'))
  .replace('/*JS*/', () => js);
const out = path.join(__dirname, 'Sakkedzo.html');
fs.writeFileSync(out, html);
fs.writeFileSync(path.join(__dirname, 'index.html'), html);   // a GitHub Pages ezt szolgálja ki
console.log(`Kész: ${out} (${(html.length / 1024).toFixed(0)} KB, ${Object.keys(packs.langs).length + 1} nyelv, ${packs.keys.length} szöveg)`);

// Online (claude.ai Artifact) változat: a platform maga teszi köré a <html>/<head>/<body> vázat
const online = `<title>Sakkedző</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
${src('style.css')}
</style>
<header class="top" id="hdr"></header>
<main id="view"></main>
<script>
${js}
</script>
`;
const out2 = path.join(__dirname, 'Sakkedzo-online.html');
fs.writeFileSync(out2, online);
console.log(`Kész: ${out2} (${(online.length / 1024).toFixed(0)} KB)`);
