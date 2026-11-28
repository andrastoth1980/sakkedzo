// Többnyelvűség: a szövegek kigyűjtése, a fordítások teljessége és helyessége, a T() és a lépésjelölés működése.
const I = require('../src/i18n.js');
const tools = require('../tools/i18n.js');
const E = require('../src/engine.js');
const C = require('../src/coach.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };

const { keys } = tools.catalog();
ok(keys.length > 900, `kigyűjtött szövegek: ${keys.length} db`);
ok(new Set(keys).size === keys.length, 'nincs ismétlődő kulcs');
ok(!keys.some(k => k.includes(' || ')), 'a magyar szövegekben nincs többes-szám elválasztó ( || )');
ok(I.LANGS.length === 7, '7 nyelv van felvéve');

/* Minden nyelv: megvan a fájl, minden szöveg le van fordítva, a helyőrzők és a HTML-címkék egyeznek. */
for (const l of I.LANGS) {
  if (l.code === 'hu') continue;
  const d = tools.loadLang(l.code);
  if (!d) { ok(false, `${l.code}: hiányzik az src/lang/${l.code}.json`); continue; }
  const bad = keys.filter(k => tools.problems(k, d[k]).length);
  ok(bad.length === 0, `${l.code} (${l.name}): ${keys.length - bad.length}/${keys.length} fordítás rendben` + (bad.length ? ` – például: „${bad[0].slice(0, 60)}” → ${tools.problems(bad[0], d[bad[0]]).join('; ')}` : ''));
  ok(l.letters.length === 5, `${l.code}: 5 bábubetű a versenyjelöléshez (${l.letters})`);
  I.I18N.load(l.code, d);
}

/* T(): helyőrzők, ismeretlen nyelv, többes szám */
I.setLang('hu');
ok(I.T('Szia, {name}! 👋', { name: 'Bence' }) === 'Szia, Bence! 👋', 'magyarul a kulcs maga a szöveg, a helyőrző kitöltve');
ok(I.T('Nincs ilyen kulcs {x}', { x: 1 }) === 'Nincs ilyen kulcs 1', 'ismeretlen kulcs: változatlanul, helyőrzővel');
ok(I.setLang('xx') === 'hu', 'ismeretlen nyelvkód: magyar');
ok(I.T('') === '' && I.T(undefined) === '', 'üres szöveg: üres');
for (const l of I.LANGS) {
  I.setLang(l.code);
  const one = I.T('🔥 {n} nap', { n: 1 }), many = I.T('🔥 {n} nap', { n: 5 }), few = I.T('🔥 {n} nap', { n: 3 });
  ok(/1/.test(one) && /5/.test(many) && /3/.test(few) && ![one, many, few].some(s => /\|\||[{}]/.test(s)), `${l.code}: többes szám – „${one}”, „${few}”, „${many}”`);
  // a bábunkénti mondatok minden nyelven hiánytalanul kitöltődnek
  const p = Object.assign(C.sqp('e4'), { move: 'x' });
  const left = C.pieceMsgKeys().map(k => I.T(k, p)).filter(s => /[{}]/.test(s));
  ok(left.length === 0, `${l.code}: a bábunkénti mondatokban nem marad kitöltetlen helyőrző` + (left.length ? ` (${left[0]})` : ''));
  if (l.code !== 'hu' && I.I18N.has(l.code)) ok(I.T('Főoldal') !== 'Főoldal', `${l.code}: a szöveg valóban le van fordítva (Főoldal → ${I.T('Főoldal')})`);
}
I.setLang('pl');
I.noIntl();
ok(['one', 'few', 'many', 'few', 'many', 'many'].join() === [1, 2, 5, 23, 12, 112].map(I.pluralCat).join(), 'lengyel többes szám Intl.PluralRules nélkül is helyes (1, 2, 5, 23, 12, 112)');
I.setLang('hu');

/* Versenyjelölés a nyelv bábubetűivel; egyszerű jelölés a nyelv szavaival */
const pos = new E.Position();
const nf3 = pos.moveFromUci('g1f3');
for (const l of I.LANGS) {
  E.setSanLocale({ letters: ['', ''].concat(l.letters.split('')) });
  ok(pos.san(nf3, 'hu') === l.letters[0] + 'f3', `${l.code}: huszárlépés versenyjelöléssel = ${pos.san(nf3, 'hu')}`);
}
E.setSanLocale({ letters: ['', '', 'H', 'F', 'B', 'V', 'K'] });
E.setNotation('simple');
E.setSanLocale({ check: ' check', mate: ' mate', castleShort: 'castles (short)' });
const mate = new E.Position('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
const s1 = mate.san(mate.moveFromUci('a1a8'), 'hu');
ok(/a1→a8 mate$/.test(s1), `egyszerű jelölés a nyelv szavaival: ${s1}`);
ok(E.stripCheck(s1) === s1.replace(' mate', ''), 'a sakk/matt jelzés levehető (verseny-próba)');
const cas = new E.Position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
ok(/castles \(short\)$/.test(cas.san(cas.moveFromUci('e1g1'), 'hu')), 'sánc a nyelv szavaival');
E.setNotation('standard');
E.setSanLocale({ check: ' sakk', mate: ' matt', castleShort: 'sánc (rövid)' });

console.log(fail ? `\n${fail} HIBA` : '\nMinden többnyelvűségi teszt rendben.');
process.exit(fail ? 1 : 0);
