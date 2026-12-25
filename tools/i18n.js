// Többnyelvűség – eszközök: a lefordítandó szövegek kigyűjtése és a fordítások ellenőrzése.
//   node tools/i18n.js            -> ellenőrzés (hiányzó / felesleges / hibás fordítások), kilépési kód 1 hibánál
//   node tools/i18n.js catalog    -> src/lang/_catalog.json (a fordítóknak: forrásonként a magyar szövegek)
// A build.js is ezt használja a nyelvi táblák beágyazásához.
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const LANG_DIR = path.join(SRC, 'lang');
const { LANGS } = require('../src/i18n.js');

/* A forrásban T('…') és N('…') hívások első (szöveg) paramétere. */
function literalsFromCode(file) {
  const src = fs.readFileSync(path.join(SRC, file), 'utf8');
  const out = [];
  const re = /(^|[^\w$.])[TN]\(\s*(['"`])/g;
  let m;
  while ((m = re.exec(src))) {
    const q = m[2];
    let i = re.lastIndex;
    while (i < src.length && src[i] !== q) { if (src[i] === '\\') i++; i++; }
    const raw = src.slice(re.lastIndex - 1, i + 1);
    if (q === '`' && raw.includes('${')) throw new Error(`${file}: T()/N() kulcsában nem lehet \${…}: ${raw.slice(0, 60)}`);
    out.push(Function('return ' + raw)());
  }
  return out;
}

/* Az adatfájlok (megnyitások, iskola, gyalogvégjáték, bábunkénti mondatok) szövegei. */
function literalsFromData() {
  const groups = {};
  const O = require('../src/openings.js');
  groups['openings.js'] = [].concat(...O.OPENING_LINES.map(l => [l.name, l.desc].concat(Object.values(l.notes))));
  const S = require('../src/school.js').SCHOOL;
  groups['school.js'] = [].concat(...S.STEPS.map(s => [s.name, s.desc]
    .concat((s.pages || []).map(p => p.text))
    .concat(...(s.quiz || []).map(q => [q.q].concat(q.opts.map(o => o.t))))));
  groups['traps.js'] = [].concat(...require('../src/traps.js').TRAPS.map(t => [t.name, t.desc, t.defText].concat(t.pages.map(p => p.text))));
  const K = require('../src/kpk.js');
  groups['kpk.js'] = [].concat(...K.PAWN_LESSONS.map(l => [l.name, l.tip, l.short]));
  const C = require('../src/coach.js');
  groups['coach.js (bábunként)'] = C.pieceMsgKeys();
  return groups;
}

function catalog() {
  const groups = {};
  for (const f of ['coach.js', 'ui.js', 'app.js', 'kinder.js']) groups[f] = literalsFromCode(f);
  Object.assign(groups, literalsFromData());
  const seen = new Set();
  const keys = [];
  const bySource = {};
  for (const [g, list] of Object.entries(groups)) {
    bySource[g] = [];
    for (const s of list) {
      if (typeof s !== 'string' || !s || seen.has(s)) continue;
      seen.add(s);
      keys.push(s);
      bySource[g].push(s);
    }
  }
  return { keys, bySource };
}

const placeholders = s => (s.match(/\{\w+\}/g) || []).map(x => x === '{Asq}' || x === '{asq}' ? '{sq}' : x).sort().join(' ');
const tags = s => (s.match(/<[^>]*>/g) || []).sort().join(' ');
const edge = s => [/^\s*/.exec(s)[0], /\s*$/.exec(s)[0]].join('|');

/* Egy fordítás hibái (üres lista = rendben). */
function problems(hu, tr) {
  const out = [];
  if (typeof tr !== 'string' || !tr.trim()) return ['hiányzik'];
  const variants = tr.split(' || ');
  if (variants.length > 1 && !/\{n\}/.test(hu)) out.push('többes számú alak ( || ) csak {n} mellett lehet');
  if (variants.length > 3) out.push('legfeljebb 3 többes számú alak lehet');
  for (const v of variants) {
    if (placeholders(v) !== placeholders(hu)) out.push(`helyőrzők: „${placeholders(v)}” ≠ „${placeholders(hu)}”`);
    if (/\{[Aa]sq\}/.test(v)) out.push('a fordításban {sq} kell az {Asq}/{asq} helyett');
    if (tags(v) !== tags(hu)) out.push(`HTML-címkék eltérnek: „${tags(v)}” ≠ „${tags(hu)}”`);
  }
  if (edge(tr) !== edge(hu)) out.push('szóköz az elején/végén eltér');
  return out;
}

function loadLang(code) {
  const f = path.join(LANG_DIR, code + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

/* A build számára: kulcslista + nyelvenként a kulcsokhoz igazított tömb (hiányzó fordítás = 0). */
function packs() {
  const { keys } = catalog();
  const out = { keys, langs: {} };
  for (const l of LANGS) {
    if (l.code === 'hu') continue;
    const d = loadLang(l.code);
    if (d) out.langs[l.code] = keys.map(k => (typeof d[k] === 'string' && !problems(k, d[k]).length ? d[k] : 0));
  }
  return out;
}

function check() {
  const { keys } = catalog();
  let bad = 0;
  console.log(`Lefordítandó szöveg: ${keys.length} db`);
  for (const l of LANGS) {
    if (l.code === 'hu') continue;
    const d = loadLang(l.code);
    if (!d) { console.log(`HIBA ${l.code}: nincs src/lang/${l.code}.json`); bad++; continue; }
    const errs = [];
    for (const k of keys) { const p = problems(k, d[k]); if (p.length) errs.push(`  „${k.slice(0, 70)}”: ${p.join('; ')}`); }
    const extra = Object.keys(d).filter(k => !keys.includes(k));
    console.log(`${errs.length ? 'HIBA' : 'OK  '} ${l.code}: ${keys.length - errs.length}/${keys.length} rendben${extra.length ? `, ${extra.length} felesleges kulcs` : ''}`);
    errs.slice(0, 40).forEach(e => console.log(e));
    if (errs.length > 40) console.log(`  … és még ${errs.length - 40}`);
    bad += errs.length;
  }
  return bad;
}

module.exports = { catalog, packs, problems, loadLang };

if (require.main === module) {
  if (process.argv[2] === 'catalog') {
    const { keys, bySource } = catalog();
    fs.mkdirSync(LANG_DIR, { recursive: true });
    fs.writeFileSync(path.join(LANG_DIR, '_catalog.json'), JSON.stringify(bySource, null, 1));
    console.log(`Kész: src/lang/_catalog.json (${keys.length} szöveg, ${keys.join('').length} karakter)`);
  } else {
    process.exit(check() ? 1 : 0);
  }
}
