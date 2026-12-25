/* Sakkedző – „Ravasz trükkök”: kezdő csapdák, amelyekbe a gép szándékosan belelép, hogy a gyerek alkalmazhassa őket.
   setup: a közös kezdés; bait: szándékos áldozat (az edző hibának látná); mistake: a gép hibája; solution: a gyerek megoldása (köztük a gép kényszerű válaszai);
   defense: a gép helyes védekezése, utána egy jó folytatás; good: a gyerek ilyenkor elfogadott jó lépései (több lépésnél | választja el őket); alts: ugyanaz a kezdés más sorrendben.
   pages: a bemutató oldalai, n = ennyi fél-lépés látszik a (setup + mistake + solution) sorból; ask: a hiba utáni, win: a megoldás utáni oldal. */
(function (EXP) {
  'use strict';
  const TRAPS = [
    {
      id: 'pawn', side: 'w', icon: '♟️', name: 'A szemtelen gyalog', desc: 'Világossal: megtámadják a futódat – de ki védi a támadót?',
      setup: 'e2e4 e7e5 g1f3 b8c6 f1c4', alts: ['e2e4 e7e5 f1c4 b8c6 g1f3'], mistake: 'b7b5', solution: 'c4b5', defense: 'f8c5 e1g1', good: 'e1g1 c2c3 d2d3 b1c3',
      pages: [
        { n: 5, text: 'Így kezdődik: gyalog középre, huszár ki, futó ki. Ez a megszokott terved!' },
        { n: 6, ask: true, arrows: [['b5', 'c4', 'red']], text: 'Az ellenfél egy gyaloggal támadja a futódat. Állj meg, és nézd meg: védi valami azt a gyalogot?' },
        { n: 7, win: true, text: 'Senki sem védte! A futó leüti a gyalogot, és nem kell elszaladnia. Ha megtámadnak, először nézd meg: le tudod-e ütni a támadót?' }
      ],
      defText: 'Ha az ellenfél jól lép, nincs csapda – de semmi baj! Sáncolsz, és jól állsz.'
    },
    {
      id: 'queen', side: 'b', icon: '👸', name: 'A mohó vezér', desc: 'Sötéttel: világos rossz bábuval üt vissza.',
      setup: 'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4', mistake: 'd1d4', solution: 'c6d4', defense: 'f3d4 f8c5', good: 'f8c5 g8f6 c6d4',
      pages: [
        { n: 6, arrows: [['c6', 'd4', 'green']], text: 'Világos középen támad, te pedig leütöd a gyalogot. A huszárod már kint van, és figyeli a d4 mezőt!' },
        { n: 7, ask: true, marks: [['d4', 'target']], text: 'A mohó vezér visszaüt – de rossz bábuval ütött! Ki tudja leütni a vezért?' },
        { n: 8, win: true, arrows: [['f3', 'd4', 'red']], text: 'A huszár leüti a vezért! Világos visszaütheti a huszárt, de egy vezér sokkal többet ér, mint egy huszár.' }
      ],
      defText: 'Ha világos a huszárral üt vissza, nincs csapda. Hozd ki a futódat, és jól állsz!'
    },
    {
      id: 'bishop', side: 'w', icon: '♝', name: 'Az ottfelejtett futó', desc: 'Világossal: egy gyalog egyszerre két dolgot támad.',
      setup: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 d7d6 d2d4', alts: ['e2e4 e7e5 f1c4 b8c6 g1f3'], mistake: 'g8f6', solution: 'd4c5', defense: 'e5d4 c3d4 c5b6', good: 'c3d4',
      pages: [
        { n: 6, marks: [['c5', 'target']], text: 'Mindkét futó kijött. Jegyezd meg jól a sötét futót a c5 mezőn!' },
        { n: 9, arrows: [['d4', 'c5', 'green'], ['d4', 'e5', 'green']], text: 'A c3 gyalog előkészíti a d4 lépést. A d4 gyalog egyszerre támadja a futót és az e5 gyalogot!' },
        { n: 10, ask: true, marks: [['c5', 'target']], text: 'Sötét kihozza a huszárját, de valamit ottfelejtett. Mit támadsz éppen?' },
        { n: 11, win: true, text: 'Megvan a futó! Sötét visszaüthet egy-két gyalogot, de egy futó többet ér náluk. Minden lépés után nézd meg: mit támadok, és mit felejtettek ott?' }
      ],
      defText: 'Ha sötét leüti a d4 gyalogot, te visszaütsz, és két gyalogod áll középen. Csapda nélkül is szép állás!'
    },
    {
      id: 'scholar', side: 'b', icon: '🛑', name: 'A susztermatt visszafelé sül el', desc: 'Sötéttel: a vezér sakkot ad – de pórul jár.',
      setup: 'e2e4 e7e5 d1h5 b8c6 f1c4 g7g6', mistake: 'h5e5', solution: 'c6e5', defense: 'h5f3 g8f6', good: 'g8f6 d8f6 d8e7',
      pages: [
        { n: 5, marks: [['f7', 'danger']], arrows: [['h5', 'f7', 'red'], ['c4', 'f7', 'red']], text: 'Világos susztermattot akar: a vezér és a futó is az f7 mezőt támadja.' },
        { n: 6, arrows: [['g6', 'h5', 'green']], text: 'A g6 lépés elzárja a vezér útját, és meg is támadja a vezért.' },
        { n: 7, ask: true, marks: [['e8', 'danger']], arrows: [['e5', 'e8', 'red']], text: 'A vezér mohón leüti az e5 gyalogot, és még sakkot is ad. Ne ijedj meg! Melyik bábud figyeli az e5 mezőt?' },
        { n: 8, win: true, text: 'A huszár leüti a vezért, és a sakknak is vége! Ha sakkot kapsz, mindig nézd meg: le tudod-e ütni azt, aki a sakkot adja?' }
      ],
      defText: 'Ha a vezér visszamegy az f3 mezőre, vigyázz: megint mattal fenyeget az f7-en! A huszárod kijön, és elzárja az útját – te közben fejlődtél is.'
    },
    {
      id: 'mate', side: 'w', icon: '⚡', name: 'Susztermatt', desc: 'Világossal: gyors matt – de csak akkor, ha az ellenfél nem figyel.',
      setup: 'e2e4 e7e5 d1h5 b8c6 f1c4', mistake: 'g8f6', solution: 'h5f7', defense: 'g7g6 h5f3 g8f6 g1e2', good: 'h5f3 h5e2 h5d1 | g1e2 b1c3',
      pages: [
        { n: 5, arrows: [['h5', 'f7', 'green'], ['c4', 'f7', 'green']], text: 'A vezér és a futó együtt támadja az f7 mezőt. Azt a gyalogot csak a király védi!' },
        { n: 6, ask: true, arrows: [['f6', 'h5', 'red']], text: 'Az ellenfél megtámadta a vezéredet, de nem vette észre, mire készülsz. Van jobb lépésed, mint elszaladni?' },
        { n: 7, win: true, arrows: [['c4', 'f7', 'green']], text: 'Matt! A vezért a futó védi, ezért a király nem ütheti le. De vigyázz: ez csak figyelmetlen ellenfél ellen működik!' }
      ],
      defText: 'Ha az ellenfél g6-ot lép, a vezérnek vissza kell mennie, és a huszár megint elzárja az útját. Nincs matt, a vezér csak az időt vitte! Hozd ki a többi bábudat – rendes játszmában pedig a huszárral és a futóval kezdj!'
    },
    {
      id: 'sac', side: 'b', icon: '🧨', name: 'Az elhamarkodott áldozat', desc: 'Sötéttel: az ellenfél túl korán támad a futójával.',
      setup: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', mistake: 'c4f7', solution: 'e8f7', defense: 'c2c3 g8f6', good: 'g8f6 d7d6 d8e7',
      pages: [
        { n: 6, arrows: [['c4', 'f7', 'red']], text: 'A világos futó az f7 gyalogot nézi. Azt csak a királyod védi!' },
        { n: 7, ask: true, marks: [['e8', 'danger']], arrows: [['f7', 'e8', 'red']], text: 'A futó leütötte a gyalogot, és sakkot ad. Védi valami ezt a futót?' },
        { n: 8, win: true, text: 'Senki sem védte! A király leüti a futót, és egy futót nyertél egy gyalogért. Sáncolni már nem tudsz, ezért mostantól nagyon figyelj a királyodra!' }
      ],
      defText: 'Ha világos nyugodtan játszik, te is kihozod a másik huszárodat. Nincs csapda, de jól állsz!'
    },
    {
      id: 'fool', side: 'b', icon: '🙈', name: 'Bolondmatt', desc: 'Sötéttel: matt már a második lépésben!',
      setup: 'f2f3 e7e5', mistake: 'g2g4', solution: 'd8h4', defense: 'e2e4 g8f6', good: 'g8f6 b8c6 f8c5 d7d5 d7d6',
      pages: [
        { n: 2, text: 'Világos az f-gyaloggal kezdett. Ez gyengíti a királya környékét. Te pedig középre léptél!' },
        { n: 3, ask: true, marks: [['e1', 'target']], text: 'Most a g-gyalog is előrement. Nézd meg a világos királyt: melyik bábud tud neki rögtön sakkot adni?' },
        { n: 4, win: true, arrows: [['h4', 'e1', 'green']], text: 'Matt! A vezér most kivételesen korán jöhetett ki, mert azonnal mattot ad. Te se told el a gyalogokat a saját királyod elől!' }
      ],
      defText: 'Ha világos középre lép, nincs matt. Hozd ki a huszárodat, és játssz tovább a terved szerint!'
    },
    {
      id: 'legal', side: 'w', icon: '🎩', name: 'Légal-matt', desc: 'Világossal, haladóknak: a vezér a csali, és három kisebb bábu ad mattot!',
      setup: 'e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 h7h6 f3e5', bait: 'f3e5', mistake: 'g4d1', solution: 'c4f7 e8e7 c3d5', defense: 'd6e5 d1g4', good: 'd1g4',
      pages: [
        { n: 6, arrows: [['g4', 'f3', 'red']], text: 'A sötét futó a huszárodat támadja, és mögötte ott áll a vezéred. Úgy tűnik, a huszár nem mozdulhat – de tényleg így van?' },
        { n: 9, arrows: [['g4', 'd1', 'red']], text: 'Kijön a másik huszár, aztán az első leüti az e5 gyalogot, és otthagyja a vezért! Ez szándékos csali.' },
        { n: 10, ask: true, marks: [['e8', 'target']], text: 'Sötét leütötte a vezéredet, és nem nézte meg, mire készülsz. Melyik bábuddal tudsz sakkot adni?' },
        { n: 13, win: true, marks: [['e7', 'target']], text: 'Matt a futóval és a két huszárral! Csak akkor hagyd ott a vezéredet, ha végigszámoltad, hogy nyersz vele!' }
      ],
      defText: 'Ha sötét inkább a huszárt üti le, a vezéred leüti a futót a g4 mezőn. Így is van egy gyalog előnyöd.'
    }
  ];
  const list = s => String(s || '').trim().split(/\s+/).filter(Boolean);
  const trapById = id => TRAPS.find(t => t.id === id) || null;
  /* A teljes sor: kezdés + hiba + megoldás. */
  const trapLine = t => list(t.setup).concat(t.mistake, list(t.solution));
  const trapDefLine = t => list(t.setup).concat(list(t.defense));

  /* Állás-kulcs -> lépés térkép a gépnek és a gyereknek: így más lépéssorrendből és visszalépés után is működik.
     A gyerek térképén: phase 'setup' | 'solution' | 'defense' (a gép jól védekezett); last: ez zárja a trükköt; good: a védekezésre elfogadott lépések. */
  function buildTrap(SE, t, defend) {
    const kid = t.side === 'w' ? SE.WHITE : SE.BLACK, bot = new Map(), kidMap = new Map();
    const walk = (pos, moves, phase) => moves.forEach((u, i) => {
      const m = pos.moveFromUci(u);
      if (!m) throw new Error('Szabálytalan trükk: ' + t.id + ' ' + u);
      const map = pos.turn === kid ? kidMap : bot, k = pos.key();
      // last: utána már nem jön a gyerektől várt lépés
      if (!map.has(k)) map.set(k, { u, phase, last: pos.turn === kid && phase !== 'setup' && i >= moves.length - 2, good: phase === 'defense' ? list(t.good.split('|')[i >> 1]) : null });
      pos.make(m);
    });
    const main = new SE.Position();
    walk(main, list(t.setup), 'setup');
    if (defend) walk(main, list(t.defense), 'defense');
    else { walk(main, [t.mistake], 'mistake'); walk(main, list(t.solution), 'solution'); }
    (t.alts || []).forEach(a => walk(new SE.Position(), list(a), 'setup'));
    return { bot, kid: kidMap };
  }

  /* 1 csillag: gyakorlásban megoldotta; 2: játszmában segítség nélkül; 3: a jól védekező gép ellen is jól lépett. */
  function trapStars(r) { r = r || {}; return r.hits ? (r.defs ? 3 : 2) : r.practice ? 1 : 0; }
  /* Az első játszmákban a gép biztosan belelép; ha a trükk már ment, néha jól védekezik (ne csak bemagolt lépés legyen). */
  function trapDefends(r, rnd) { r = r || {}; return !!r.hits && rnd < (r.defs ? 1 / 3 : 1 / 2); }

  Object.assign(EXP, { TRAPS, trapById, trapLine, trapDefLine, buildTrap, trapStars, trapDefends });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
