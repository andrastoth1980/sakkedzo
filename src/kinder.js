/* Sakkedző – óvodás mód: a Lépésiskola adatai (bábunként 3 csillag, majd egy fekete gyalog leütése).
   Külön fájl, hogy Node-ban tesztelhető legyen: minden lépéssorról ellenőrizzük, hogy szabályos. */
(function (EXP) {
  'use strict';
  const N = s => s;
  const MOVE_ORDER = [4, 3, 5, 2, 6, 1];
  /* Lépésiskola: bábunként 3 csillag (egy-egy lépésre), majd egy fekete gyalog leütése. */
  const ML = {
    4: { start: 'd4', path: ['d7', 'g7', 'g3'], cap: 'c3', wk: 'a1', bk: 'a8', say: N('A bástya egyenesen lép: előre, hátra vagy oldalra, ahány mezőt csak akar. Vidd a csillagra! ⭐') },
    3: { start: 'd4', path: ['g7', 'h6', 'e3'], cap: 'b6', wk: 'h1', bk: 'a8', say: N('A futó átlósan lép, és mindig ugyanolyan színű mezőkön marad. Vidd a csillagra! ⭐') },
    5: { start: 'd4', path: ['g7', 'g2', 'b7'], cap: 'b3', wk: 'h1', bk: 'h5', say: N('A vezér a legerősebb: egyenesen és átlósan is léphet, akár messzire. Vidd a csillagra! ⭐') },
    2: { start: 'd4', path: ['e6', 'g5', 'f3'], cap: 'e5', wk: 'a1', bk: 'a8', say: N('A huszár L betűt rajzol: kettőt egyenesen, egyet oldalra. Ő átugorhat más bábukat is. Vidd a csillagra! ⭐') },
    6: { start: 'e4', path: ['e5', 'e6', 'd6'], cap: 'd7', wk: '', bk: 'h8', say: N('A király csak egy mezőt lép, bármelyik irányba. Vidd a csillagra! ⭐') },
    1: { start: 'e2', path: ['e4', 'e5', 'e6'], cap: 'd7', wk: 'a1', bk: 'h8', say: N('A gyalog előre lép egyet, az első lépésében kettőt is léphet. Ütni csak átlósan tud. Vidd a csillagra! ⭐') }
  };
  function fenFrom(map) {
    const rows = [];
    for (let r = 7; r >= 0; r--) {
      let row = '', e = 0;
      for (let f = 0; f < 8; f++) {
        const ch = map['abcdefgh'[f] + (r + 1)];
        if (ch) { if (e) { row += e; e = 0; } row += ch; } else e++;
      }
      if (e) row += e;
      rows.push(row);
    }
    return rows.join('/') + ' w - - 0 1';
  }
  function lessonSteps(type) {
    const L = ML[type], steps = [], letter = 'PNBRQK'[type - 1];
    let from = L.start;
    const base = cur => { const m = {}; m[cur] = letter; m[L.bk] = 'k'; if (L.wk) m[L.wk] = 'K'; return m; };
    L.path.forEach(goal => { steps.push({ from, goal, fen: fenFrom(base(from)) }); from = goal; });
    const m = base(from); m[L.cap] = 'p';
    steps.push({ from, goal: L.cap, capture: true, fen: fenFrom(m) });
    return steps;
  }

  /* Testőr-lecke: mit jelent, hogy egy bábut „véd” egy másik. Három állás, világos huszárral:
     1) védtelen gyalog – ingyen üthető; 2) védett gyalog – a testőr visszaüt; 3) két gyalog közül a védtelent kell kiválasztani.
     targets: melyik mezőre lépés mit jelent (free = ingyen, guarded = a testőr visszaüt); guard: a testőr mezője. */
  const GUARD = [
    { fen: '7k/8/4p3/8/3N4/8/8/K7 w - - 0 1', from: 'd4', targets: { e6: 'free' }, mark: ['e6'],
      say: N('Itt egy fekete gyalog. Senki sem védi! Üsd le a huszárral! 🎁') },
    { fen: '7k/3p4/4p3/8/3N4/8/8/K7 w - - 0 1', from: 'd4', targets: { e6: 'guarded' }, mark: ['e6'], guard: 'd7',
      say: N('Ennek a gyalognak testőre van! Próbáld meg leütni, és nézd meg, mi történik! 🛡️') },
    { fen: '7k/3p4/4p3/1p6/3N4/8/8/K7 w - - 0 1', from: 'd4', targets: { b5: 'free', e6: 'guarded' }, mark: [], guard: 'd7', choose: true,
      say: N('Melyik gyalogot üthetod le biztonságosan? Amelyiknek nincs testőre! 🤔') }
  ];

  Object.assign(EXP, { ML, MOVE_ORDER, fenFrom, lessonSteps, GUARD });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE.Kinder = window.SE.Kinder || {}));
