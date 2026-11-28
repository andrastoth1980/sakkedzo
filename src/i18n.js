/* Sakkedző – többnyelvűség.
   A forrásban a magyar szöveg a kulcs:  T('Szia, {name}!', { name }).
   A fordítások az src/lang/<kód>.json fájlokban vannak (magyar szöveg -> fordítás); a build tömör,
   indexelt táblává alakítja őket. Hiányzó fordításnál a magyar szöveg jelenik meg.
   N('…') csak megjelöli a szöveget a kigyűjtéshez (táblázatokban) – megjeleníteni T()-vel kell.
   Többes szám: ha a fordításban „egy || több” (lengyelben „egy || néhány || sok”) alak áll, a {n} dönt. */
(function (EXP) {
  'use strict';
  /* letters: a huszár, futó, bástya, vezér és király betűje a versenyjelölésben. */
  const LANGS = [
    { code: 'hu', name: 'Magyar', letters: 'HFBVK' },
    { code: 'en', name: 'English', letters: 'NBRQK' },
    { code: 'de', name: 'Deutsch', letters: 'SLTDK' },
    { code: 'fr', name: 'Français', letters: 'CFTDR' },
    { code: 'es', name: 'Español', letters: 'CATDR' },
    { code: 'it', name: 'Italiano', letters: 'CATDR' },
    { code: 'pl', name: 'Polski', letters: 'SGWHK' }
  ];
  const DICT = {};          // nyelvkód -> Map(magyar szöveg -> fordítás)
  let KEYS = [];            // a build által beágyazott kulcslista (index -> magyar szöveg)
  let cur = LANGS[0];
  let plural = null;

  const fill = (s, p) => (p ? s.replace(/\{(\w+)\}/g, (all, k) => (p[k] === undefined || p[k] === null ? all : p[k])) : s);

  /* Többes számú alak kiválasztása; ha a böngészőben nincs Intl.PluralRules, a hét nyelv szabályai kézzel. */
  function pluralCat(n) {
    if (plural) return plural.select(n);
    const i = Math.abs(n);
    if (cur.code === 'fr') return i < 2 ? 'one' : 'other';
    if (i === 1) return 'one';
    if (cur.code === 'pl') {
      const m10 = i % 10, m100 = i % 100;
      return Number.isInteger(i) && m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14) ? 'few' : 'many';
    }
    return 'other';
  }

  function T(hu, p) {
    if (hu === undefined || hu === null || hu === '') return '';
    let s = String(hu);
    const d = DICT[cur.code];
    if (d) { const v = d.get(s); if (v) s = v; }
    if (p && typeof p.n === 'number' && s.indexOf(' || ') >= 0) {
      const v = s.split(' || ');
      const cat = pluralCat(p.n);
      s = v[cat === 'one' ? 0 : (cat === 'few' && v.length > 2 ? 1 : v.length - 1)];
    }
    return fill(s, p);
  }
  const N = s => s;

  function setLang(code) {
    cur = LANGS.find(l => l.code === code) || LANGS[0];
    try { plural = new Intl.PluralRules(cur.code); } catch (e) { plural = null; }
    return cur.code;
  }
  /* A böngésző nyelve, ha van hozzá fordítás; különben magyar. */
  function detectLang() {
    try {
      const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
      for (const l of list) {
        const c = String(l).slice(0, 2).toLowerCase();
        if (LANGS.some(x => x.code === c)) return c;
      }
    } catch (e) { /* nincs navigator (Node) */ }
    return 'hu';
  }

  const I18N = {
    keys(list) { KEYS = list; },
    pack(code, arr) { const m = new Map(); arr.forEach((v, i) => { if (v) m.set(KEYS[i], v); }); DICT[code] = m; },
    load(code, obj) { DICT[code] = new Map(Object.entries(obj).filter(([, v]) => v)); },
    has: code => code === 'hu' || !!DICT[code]
  };

  Object.assign(EXP, { T, N, LANGS, I18N, setLang, detectLang, pluralCat, noIntl: () => { plural = null; }, lang: () => cur.code, langInfo: () => cur });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
