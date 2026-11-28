/* Sakkedző – Megnyitás-iskola: szabályonként rövid tananyag + „Melyik a jó lépés?” kérdések.
   Egy lépés = 1 szabály (2–3 oldal) és rögtön utána 2–4 kérdés (a Hydrogen javaslata szerint váltakozva).
   A kérdések állása a kezdőállásból megtett lépésekkel (moves) adott; opts: 3 lehetőség, pontosan 1 jó. */
(function (EXP) {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const STEPS = [
    {
      id: 's1', icon: '⬆️', name: '1. szabály: gyalog középre',
      pages: [
        { moves: [], marks: [['d4', 'hint'], ['e4', 'hint'], ['d5', 'hint'], ['e5', 'hint']], arrows: [],
          text: 'A tábla közepe (a d4, e4, d5, e5 mezők) a legfontosabb terület. Aki a közepet uralja, annak a bábui gyorsan eljutnak bárhova.' },
        { moves: ['e2e4'], marks: [], arrows: [['f1', 'c4', 'green'], ['d1', 'e2', 'blue']],
          text: 'Ezért az első lépés: gyalog középre! Az e4 lépés ráadásul utat nyit a futónak és a vezérnek is.' }
      ],
      quiz: [
        { moves: [], opts: [
          { u: 'e2e4', good: true, t: 'Szuper! Gyalog középre, és utat nyitottál a futónak meg a vezérnek.' },
          { u: 'h2h4', t: 'A szélső gyalog nem segít a középen, és a királyod előtt is gyengít.' },
          { u: 'b1a3', t: 'A szélen álló huszár kevés mezőt támad. „Huszár a szélen – szomorú huszár!”' }] },
        { moves: ['e2e4'], opts: [
          { u: 'e7e5', good: true, t: 'Így van! Te is beállsz középre, és nem engeded át az egészet világosnak.' },
          { u: 'a7a6', t: 'Ez a szélső gyalog semmit nem tesz a középért. Közben világos fejlődik.' },
          { u: 'g8h6', t: 'Fejlődni jó, de a szélre? A h6 huszár kevés mezőt támad. Inkább foglald el a közepet!' }] },
        { moves: [], opts: [
          { u: 'd2d4', good: true, t: 'Ez is nagyszerű kezdés: a d-gyalog is középre megy!' },
          { u: 'f2f3', t: 'Az f3 elveszi a huszár legjobb mezőjét, és a királyod előtt is gyengít.' },
          { u: 'g2g4', t: 'Ez nem a közép, és a királyod védelmét is gyengíti.' }] }
      ]
    },
    {
      id: 's2', icon: '🐴', name: '2. szabály: huszárok és futók ki',
      pages: [
        { moves: ['e2e4', 'e7e5'], marks: [], arrows: [['g1', 'f3', 'green'], ['f1', 'c4', 'green'], ['b1', 'c3', 'green']],
          text: 'A középső gyalog után hozd ki a huszárokat és a futókat a kezdőhelyükről. Minden kihozott bábu egy újabb harcos a csatában!' },
        { fen: 'k7/8/8/8/8/N4N2/8/7K w - - 0 1', marks: [['b1', 'hint'], ['c2', 'hint'], ['c4', 'hint'], ['b5', 'hint'],
          ['e1', 'free'], ['g1', 'free'], ['d2', 'free'], ['h2', 'free'], ['d4', 'free'], ['h4', 'free'], ['e5', 'free'], ['g5', 'free']], arrows: [],
          text: 'A huszár középen erős, a szélen gyenge: az f3 huszár 8 mezőt támad (zöld), az a3 huszár csak 4-et (narancs). „Huszár a szélen – szomorú huszár!”' }
      ],
      quiz: [
        { moves: ['e2e4', 'e7e5'], opts: [
          { u: 'g1f3', good: true, t: 'Szép! A huszár kijött, és rögtön támadja az e5 gyalogot.' },
          { u: 'd1h5', t: 'A vezér még ráér! Ha korán kijön, az ellenfél a bábuival kergetni fogja.' },
          { u: 'b2b3', t: 'Ez nem hoz ki új bábut. A megnyitásban minden lépés fejlesszen!' }] },
        { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], opts: [
          { u: 'f1c4', good: true, t: 'Nagyon jó! A futó kijött, és az f7 mezőt célozza.' },
          { u: 'h2h3', t: 'Ez nem hoz ki bábut – időveszteség.' },
          { u: 'f3g5', t: 'A sötét vezér azonnal leüti (Vxg5)! Ráadásul ok nélkül léptél kétszer ugyanazzal a huszárral, miközben a többiek otthon ülnek.' }] },
        { moves: ['e2e4', 'e7e5', 'g1f3'], opts: [
          { u: 'b8c6', good: true, t: 'Kiváló! Fejlődsz, és közben megvéded az e5 gyalogot.' },
          { u: 'f7f6', t: 'Ez megvédi az e5-öt, de elveszi a huszár mezőjét, és gyengíti a királyod környékét.' },
          { u: 'd8f6', t: 'Megvédi az e5-öt, de a vezér túl korán jön ki. Előbb a huszárok és a futók!' }] }
      ]
    },
    {
      id: 's3', icon: '🏰', name: '3. szabály: sáncolás',
      pages: [
        { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'g8f6'], marks: [], arrows: [['e1', 'g1', 'green'], ['h1', 'f1', 'green']],
          text: 'Ha a huszár és a futó már kint van, sáncolj! A király a sarokba megy a gyalogok mögé, a bástya pedig játékba jön. Egyetlen lépésben két jó dolog!' },
        { fen: '4r1k1/ppp2ppp/8/8/8/8/PPP2PPP/R1B1K2R w KQ - 0 1', marks: [['e1', 'danger']], arrows: [['e8', 'e1', 'red']],
          text: 'Itt a király középen maradt, és a nyitott vonalon a sötét bástya máris sakkot ad! Középen a királyt könnyen megtámadják. Sáncolj a 10. lépésig!' }
      ],
      quiz: [
        { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'g8f6'], opts: [
          { u: 'e1g1', good: true, t: 'Igen! Sáncolás: a király biztonságban, a bástya pedig játékba jön.' },
          { u: 'e1e2', t: 'Ne sétálj a királlyal! Így nem tudsz többé sáncolni, és a király középen marad.' },
          { u: 'h2h3', t: 'Ez ráér. Előbb a király biztonsága!' }] },
        { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'g8f6', 'e1g1', 'd7d6', 'c2c3'], opts: [
          { u: 'e8g8', good: true, t: 'Szuper! Sötéttel is sáncolunk időben.' },
          { u: 'e8e7', t: 'A király sétája veszélyes, és elveszted a sáncolás jogát.' },
          { u: 'h7h6', t: 'Ez most ráér. Előbb a király biztonsága: sáncolj!' }] }
      ]
    },
    {
      id: 's4', icon: '🚫', name: 'Mit ne csinálj? – és mi a még fontosabb',
      pages: [
        { moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g7g6'], marks: [['h5', 'danger']], arrows: [['g6', 'h5', 'red']],
          text: '1. tiltás: ne hozd ki korán a vezért! Az ellenfél a bábuival és gyalogjaival kergetni fogja, és közben ő fejlődik.' },
        { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'b1c3', 'g8f6'], marks: [], arrows: [['c3', 'e2', 'red'], ['f1', 'c4', 'green']],
          text: '2. tiltás: ne lépj kétszer ugyanazzal a bábuval OK NÉLKÜL – inkább hozz ki egy újat. De ha a bábudat megtámadták, vagy ingyen üthetsz vele, akkor szabad!' },
        { moves: ['d2d4', 'e7e5'], marks: [['e5', 'free']], arrows: [['d4', 'e5', 'green']],
          text: '3. tiltás: ne a szélső gyalogokkal kezdj. És a legfontosabb szabály minden szabály előtt: nézz körül! Üthetsz ingyen valamit? Fenyeget valamit az ellenfél?' }
      ],
      quiz: [
        { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6', 'd4c6', 'b7c6', 'e4e5'],
          q: 'A gyalog megtámadta a huszárodat! Mit lépsz?', opts: [
          { u: 'f6d5', good: true, t: 'Helyes! A huszárodat megtámadták, ezért most szabad – sőt kell – vele újra lépni.' },
          { u: 'f8c5', t: 'Fejlődni jó, de közben a gyalog leüti a huszárodat, és egy bábuval kevesebbed marad!' },
          { u: 'd7d6', t: 'A huszárod még mindig veszélyben van: a gyalog leüti.' }] },
        { moves: ['e2e4', 'e7e5'], opts: [
          { u: 'g1f3', good: true, t: 'Jó! Fejlődés, és közben az e5 gyalogot is támadod.' },
          { u: 'd1h5', t: 'Korai vezér! Sötét a huszárjával vagy a g6 gyaloggal kergetni fogja.' },
          { u: 'd1g4', t: 'A vezér túl korán jön ki – előbb a huszárok és a futók!' }] },
        { moves: ['d2d4', 'e7e5'], q: 'Az ellenfél gyalogot lépett. Nézz körül!', opts: [
          { u: 'd4e5', good: true, t: 'Ügyes! Ingyen gyalog – az ellenfél nem védte. Mindig nézd meg, mit üthetsz ingyen!' },
          { u: 'g1f3', t: 'Fejlődni jó, de itt egy ingyen gyalogot hagytál ott! Előbb mindig nézz körül.' },
          { u: 'h2h4', t: 'Szélső gyalog, és közben az ingyen gyalogot sem vetted el.' }] },
        { moves: ['e2e4', 'e7e5', 'f1c4', 'f8c5', 'd1h5'], q: 'Az ellenfél vezére kijött. Mit akar?', opts: [
          { u: 'd8e7', good: true, t: 'Szuper! A vezér és a futó az f7-et támadta – mattot fenyegetett. Most kivételesen szabad a vezérrel lépni, mert egyszerre véded az f7-et és az e5 gyalogot is!' },
          { u: 'g8f6', t: 'A huszár támadja a vezért, de jön a Vxf7 matt! Előbb nézd meg, mit fenyeget az ellenfél.' },
          { u: 'b8c6', t: 'Fejlődés, de jön a Vxf7 matt! A fenyegetést mindig előbb nézd meg.' }] },
        { moves: ['e2e4', 'e7e5', 'g1f3', 'f8c5'], q: 'Ingyen üthetsz valamit? Akkor szabad ugyanazzal a bábuval másodszor lépni!', opts: [
          { u: 'f3e5', good: true, t: 'Ügyes! Az e5 gyalogot senki sem védte – ilyenkor szabad (sőt érdemes) újra lépni a huszárral.' },
          { u: 'b1c3', t: 'Fejlődni jó, de itt egy ingyen gyalogot hagytál ott! Mindig nézz körül előbb.' },
          { u: 'h2h3', t: 'Ez nem fejleszt, és az ingyen gyalogot sem vetted el.' }] }
      ]
    },
    { id: 's5', icon: '⭐', name: 'Fejlődési verseny', type: 'develop',
      desc: '10 lépés a gép ellen: gyűjts csillagot minden jó megnyitási lépésért! Legalább 4 csillag kell a továbblépéshez – és napi bemelegítésnek is szuper!' },
    {
      id: 's6', icon: '👑', name: 'Vezértámadás ellen (susztermatt)',
      pages: [
        { moves: ['e2e4', 'e7e5', 'd1h5'], marks: [['f7', 'danger'], ['e5', 'danger']], arrows: [['h5', 'f7', 'red'], ['h5', 'e5', 'red']],
          text: 'Sok gyerek így próbál gyors mattot adni: a vezér támadja az f7 mezőt és az e5 gyalogot. Ez a susztermatt-kísérlet. Ne ijedj meg!' },
        { moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4'], marks: [['f7', 'danger']], arrows: [['c4', 'f7', 'red'], ['h5', 'f7', 'red'], ['g7', 'g6', 'green']],
          text: 'Ha a futó is beáll, kétszer támadják az f7-et: Vxf7 matt fenyeget! Ilyenkor a g6 lépés elzárja a vezér útját, és meg is támadja.' },
        { moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g7g6', 'h5f3'], marks: [['f7', 'danger']], arrows: [['g8', 'f6', 'green']],
          text: 'Ha a vezér az f3-ra megy, és megint az f7-et célozza, a huszár f6-ra lépve elzárja az utat. A vezér feleslegesen kalandozott – te közben fejlődtél!' }
      ],
      quiz: [
        { moves: ['e2e4', 'e7e5', 'd1h5'], opts: [
          { u: 'b8c6', good: true, t: 'Helyes! Megvédted az e5 gyalogot, és fejlődtél is.' },
          { u: 'g7g6', t: 'Vigyázz! Erre jön a Vxe5+: a vezér egyszerre ad sakkot és támadja a h8 bástyát (villa)!' },
          { u: 'g8f6', t: 'A huszár támadja a vezért, de a vezér leüti az e5 gyalogot – ráadásul sakkal.' }] },
        { moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4'], q: 'Most a futó is beállt, és mattot fenyeget az f7-en! Mit lépsz?', opts: [
          { u: 'g7g6', good: true, t: 'Szuper! Elzártad a vezér útját az f7-hez, és meg is támadtad.' },
          { u: 'g8f6', t: 'Vigyázz: erre jön a Vxf7 matt! A huszár itt még nem zárja el az utat.' },
          { u: 'd7d6', t: 'Vigyázz: erre jön a Vxf7 matt!' }] },
        { moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g7g6', 'h5f3'], opts: [
          { u: 'g8f6', good: true, t: 'Kiváló! A huszár elzárja az f-vonalat, és közben fejlődik.' },
          { u: 'f8g7', t: 'Vigyázz: erre jön a Vxf7 matt!' },
          { u: 'd7d6', t: 'Vigyázz: erre jön a Vxf7 matt!' }] },
        { moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1f3'], opts: [
          { u: 'g8f6', good: true, t: 'Ügyes! A huszár elzárja a vezér útját az f7-hez.' },
          { u: 'f8c5', t: 'Vigyázz: erre jön a Vxf7 matt!' },
          { u: 'a7a6', t: 'Vigyázz: erre jön a Vxf7 matt!' }] },
        { moves: ['e2e4', 'e7e5', 'f1c4', 'f8c5', 'd1h5'], q: 'Most nincs huszár a c6-on, és a futód már a c5-ön áll. Vigyázz, itt más a jó védekezés!', opts: [
          { u: 'd8e7', good: true, t: 'Helyes! A vezér egyszerre védi az f7-et és az e5 gyalogot.' },
          { u: 'g7g6', t: 'Csapda! Erre jön a Vxe5+: a vezér sakkot ad, és közben támadja a h8 bástyát és a c5 futót is (villa)!' },
          { u: 'd7d6', t: 'Vigyázz: erre jön a Vxf7 matt!' }] }
      ]
    },
    {
      id: 's7', icon: '🤔', name: 'Ha furcsát lép az ellenfél',
      pages: [
        { moves: ['h2h4'], marks: [['e5', 'hint'], ['d5', 'hint']], arrows: [['e7', 'e5', 'green']],
          text: 'Ha az ellenfél furcsát lép (szélső gyalog, korai vezér), ne ijedj meg – örülj! Ő időt veszít, te pedig foglald el a közepet, és hozd ki a bábuidat.' },
        { moves: ['e2e4', 'a7a6'], marks: [], arrows: [['d2', 'd4', 'green'], ['a2', 'a4', 'red']],
          text: 'Nem kell utánozni! Ha ő a szélső gyalogját tolja, te ne – tedd középre a második gyalogodat is, és kövesd a 3 aranyszabályt.' }
      ],
      quiz: [
        { moves: ['h2h4'], opts: [
          { u: 'e7e5', good: true, t: 'Így kell! Elfoglalod a közepet, amíg ő a szélen játszik.' },
          { u: 'h7h5', t: 'Nem kell utánozni! A szélső gyalog neked sem segít.' },
          { u: 'a7a6', t: 'Ez sem segít. Használd ki, hogy ő időt veszített: középre!' }] },
        { moves: ['e2e4', 'e7e5', 'a2a3'], opts: [
          { u: 'g8f6', good: true, t: 'Szép! Fejlődsz, és közben az e4 gyalogot is támadod.' },
          { u: 'a7a5', t: 'Nem kell utánozni a szélső gyalogot. Inkább hozz ki egy bábut!' },
          { u: 'f7f5', t: 'Ez kinyitja a királyod előtti átlót – veszélyes. Inkább fejlődj!' }] },
        { moves: ['e2e4', 'a7a6'], opts: [
          { u: 'd2d4', good: true, t: 'Szuper! Két gyalog középen – így kell kihasználni az ellenfél furcsa lépését.' },
          { u: 'a2a4', t: 'Nem kell utánozni! Középre lépj, ne a szélre.' },
          { u: 'd1h5', t: 'A korai vezér itt sem jó ötlet. Előbb a közép és a bábuk!' }] },
        { moves: ['e2e4', 'd7d5'], q: 'Az ellenfél nem e5-öt lépett, hanem d5-öt. Nézz körül!', opts: [
          { u: 'e4d5', good: true, t: 'Ügyes! Leütötted a gyalogot. Ha az ellenfél mást lép, mint a tervben, ne gépiesen lépj – nézd meg, mit üthetsz!' },
          { u: 'g1f3', t: 'A terv szerint jönne, de most a d5 gyalog az e4-et támadja – te pedig le tudod ütni a d5 gyalogot! Nézz körül, mielőtt a tervet lépnéd.' },
          { u: 'f1c4', t: 'A futót a d5 gyalog leütné! Nézz körül, mielőtt a tervet lépnéd.' }] }
      ],
      after: 'csaba'
    },
    { id: 's8', icon: '📖', name: 'A saját terved', type: 'lines',
      desc: 'Most tanuld meg a saját rövid tervedet: világossal és sötéttel is 4–5 lépés. Minden vonalból szerezz legalább 1 csillagot!' }
  ];

  Object.assign(EXP, { SCHOOL: { STEPS, START } });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
