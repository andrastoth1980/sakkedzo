/* Sakkedző – „Ravasz trükkök”: kezdő csapdák, amelyekbe a gép szándékosan belelép, hogy a gyerek alkalmazhassa őket.
   setup: a közös kezdés; mistake: a gép hibája; solution: a gyerek megoldása (köztük a gép kényszerű válaszai);
   defense: a gép helyes védekezése, utána egy jó folytatás; good: a gyerek ilyenkor elfogadott jó lépései; alts: ugyanaz a kezdés más sorrendben.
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
      setup: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 d7d6 d2d4', alts: ['e2e4 e7e5 f1c4 b8c6 g1f3', 'e2e4 e7e5 f1c4 f8c5 g1f3 b8c6'], mistake: 'g8f6', solution: 'd4c5', defense: 'e5d4 c3d4 c5b6', good: 'c3d4',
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
      defText: 'Ha a vezér okosan visszamegy az f3 mezőre, a huszárod kijön, és elzárja az utat az f7 felé. Te közben fejlődtél!'
    }
  ];
  const list = s => String(s || '').trim().split(/\s+/).filter(Boolean);
  const trapById = id => TRAPS.find(t => t.id === id) || null;
  /* A teljes sor: kezdés + hiba + megoldás. */
  const trapLine = t => list(t.setup).concat(t.mistake, list(t.solution));
  const trapDefLine = t => list(t.setup).concat(list(t.defense));

  /* Állás-kulcs -> lépés térkép a gépnek és a gyereknek: így más lépéssorrendből és visszalépés után is működik.
     A gyerek térképén: phase 'setup' | 'solution' (last: ez zárja a trükköt) | 'defense' (a gép jól védekezett). */
  function buildTrap(SE, t, defend) {
    const kid = t.side === 'w' ? SE.WHITE : SE.BLACK, bot = new Map(), kidMap = new Map();
    const walk = (pos, moves, phase) => moves.forEach((u, i) => {
      const m = pos.moveFromUci(u);
      if (!m) throw new Error('Szabálytalan trükk: ' + t.id + ' ' + u);
      const map = pos.turn === kid ? kidMap : bot, k = pos.key();
      if (!map.has(k)) map.set(k, { u, phase, last: phase === 'solution' && i === moves.length - 1 });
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
