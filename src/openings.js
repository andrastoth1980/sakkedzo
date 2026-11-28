/* Sakkedző – megnyitási repertoár gyerekeknek.
   side: melyik színnel játszik a gyerek. moves: UCI lépések a kezdőállásból.
   notes: lépésindex (0 = első fél-lépés) -> magyarázat. core: alapvonal (verseny előtt ez a fontos). */
(function (EXP) {
  'use strict';
  const LINES = [
    // ---------------- RÖVID ALAPVONALAK (a verseny előtti 2 hétre) ----------------
    {
      id: 'w-short', side: 'w', core: true, short: true, name: 'Világossal: olasz játék – rövid terv',
      desc: 'Csak 5 lépés: e4, Hf3, Fc4, d3, sáncolás.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 g8f6 e1g1',
      notes: {
        0: 'Gyalog középre! Helyet csinál a futónak és a vezérnek.', 1: 'Sötét is középre lép.',
        2: 'Huszár ki! Rögtön támadja az e5 gyalogot.', 3: 'Sötét a huszárjával védi a gyalogot.',
        4: 'A futó az f7 mezőt célozza – azt a gyalogot csak a király védi.', 5: 'Sötét is kihozza a futóját.',
        6: 'Megvédjük az e4 gyalogot, és utat nyitunk a c1 futónak.', 7: 'A sötét huszár is kijön.',
        8: 'Sáncolás! A király biztonságban – kész a terv. Innentől a 3 aranyszabály vezet.'
      }
    },
    {
      id: 'w-short-f6', side: 'w', core: true, short: true, name: 'Világossal: ha sötét Hf6-ot lép',
      desc: 'Ugyanaz a terv: e4, Hf3, Fc4, d3, sáncolás.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1',
      notes: {
        0: 'Gyalog középre!', 2: 'Huszár ki, támadja az e5 gyalogot.', 4: 'Futó ki, az f7 mezőt célozza.',
        5: 'Sötét huszárja támadja az e4 gyalogot.', 6: 'Nyugodtan megvédjük az e4 gyalogot.',
        7: 'Sötét is kihozza a futóját.', 8: 'Sáncolás! Kész a terv.'
      }
    },
    {
      id: 'b-short-e4', side: 'b', core: true, short: true, name: 'Sötéttel e4 ellen: e5 – rövid terv',
      desc: '5 lépés: e5, Hc6, Fc5, Hf6, sáncolás.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 g8f6 e1g1 e8g8',
      notes: {
        0: 'Világos középre lép.', 1: 'Mi is középre lépünk!', 2: 'A világos huszár támadja az e5 gyalogot.',
        3: 'Huszár ki, és védi az e5 gyalogot.', 4: 'A világos futó az f7 mezőt célozza.',
        5: 'Futó ki! A mi futónk az f2 mezőt célozza.', 6: 'Világos megvédi az e4 gyalogot.',
        7: 'A másik huszár is kijön.', 8: 'Világos sáncol.',
        9: 'Mi is sáncolunk! Kész a terv. Ha az ellenfél mást lép, ne gépiesen kövesd – a 3 aranyszabály vezet.'
      }
    },
    {
      id: 'b-short-d4', side: 'b', core: true, short: true, name: 'Sötéttel d4 ellen: d5 – rövid terv',
      desc: '4 lépés: d5, e6, Hf6, Fe7 – utána sánc.',
      moves: 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7',
      notes: {
        0: 'Világos a d-gyaloggal kezd.', 1: 'Mi is középre!', 2: 'Világos megtámadja a d5 gyalogunkat (vezércsel).',
        3: 'Nem ütünk, inkább megvédjük a d5 gyalogot.', 4: 'Világos huszárja is támadja a d5-öt.',
        5: 'Huszár ki, és ő is védi a d5-öt.', 6: 'Világos futója köti a huszárunkat: ha a huszár elmenne, a futó leütné a vezérünket.',
        7: 'Futó ki – és megszűnik a kötés. Kész a terv, jöhet a sánc!'
      }
    },
    {
      id: 'b-short-d4b', side: 'b', core: true, short: true, name: 'Sötéttel d4 ellen, ha világos Hf3-at lép',
      desc: '4 lépés: d5, Hf6, e6, Fe7 – utána sánc.',
      moves: 'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8e7',
      notes: {
        0: 'Világos a d-gyaloggal kezd.', 1: 'Mi is középre!', 2: 'Világos kihozza a huszárját.',
        3: 'Mi is kihozzuk a huszárunkat.', 4: 'Világos kihozza a futóját.',
        5: 'Utat nyitunk a futónknak.', 6: 'Világos is utat nyit a futójának.',
        7: 'Futó ki! Kész a terv, jöhet a sánc!'
      }
    },

    // ---------------- HALADÓ (hosszabb) VONALAK – a verseny után ----------------
    // ---------------- VILÁGOSSAL: olasz játék ----------------
    {
      id: 'w-piano', side: 'w', core: false, name: 'Olasz játék – fő változat',
      desc: 'A legfontosabb: középre, bábukat ki, sáncolás.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8',
      notes: {
        0: 'Gyalog középre! Helyet csinál a futónak és a vezérnek.',
        1: 'Sötét is középre lép.',
        2: 'Huszár ki! Rögtön támadja az e5 gyalogot.',
        3: 'Sötét a huszárjával védi a gyalogot.',
        4: 'A futó az f7 mezőt célozza. Azt a gyalogot csak a király védi!',
        5: 'Sötét is kihozza a futóját.',
        6: 'Előkészítjük a d4 lépést, hogy később még egy gyalog jusson középre.',
        7: 'A sötét huszár támadja az e4 gyalogot.',
        8: 'Megvédjük az e4 gyalogot, és utat nyitunk a c1 futónak.',
        9: 'Sötét is megvédi a gyalogját.',
        10: 'Sáncolás! A király biztonságban van, a bástya pedig játékba jön.',
        11: 'Sötét is sáncol. Mindkét fél szépen kezdett!'
      }
    },
    {
      id: 'w-twoknights', side: 'w', core: false, name: 'Olasz játék – ha sötét Hf6-ot lép',
      desc: 'Sötét a futó helyett a huszárt hozza ki. Nyugodtan védekezünk.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8 c2c3 d7d6',
      notes: {
        0: 'Gyalog középre!', 2: 'Huszár ki, támadja az e5 gyalogot.', 4: 'Futó ki, az f7 mezőt célozza.',
        5: 'Sötét huszárja támadja az e4 gyalogot.',
        6: 'Nyugodtan megvédjük az e4 gyalogot. A korai támadás (Hg5) most kockázatos, ráér.',
        7: 'Sötét is kihozza a futóját, hogy sáncolhasson.',
        8: 'Sáncolás! Előbb a király biztonsága.',
        10: 'Előkészítjük a d4 lépést.'
      }
    },
    {
      id: 'w-philidor', side: 'w', core: false, name: 'Ha sötét d6-ot lép (Philidor-védelem)',
      desc: 'Sötét a gyalogjával védekezik – mi elfoglaljuk a közepet.',
      moves: 'e2e4 e7e5 g1f3 d7d6 d2d4 e5d4 f3d4 g8f6 b1c3 f8e7 f1c4 e8g8 e1g1',
      notes: {
        0: 'Gyalog középre!', 2: 'Huszár ki, támadja az e5 gyalogot.', 3: 'Sötét egy gyaloggal védi az e5-öt.',
        4: 'Még egy gyalog középre, és támadjuk az e5-öt!', 5: 'Sötét leüti a gyalogot.',
        6: 'Visszaütünk! A huszár szép helyen áll középen.', 8: 'Huszár ki, és védi az e4 gyalogot.',
        10: 'Futó ki, az f7 mezőt célozza.', 12: 'Sáncolás!'
      }
    },
    {
      id: 'w-scandi', side: 'w', core: false, name: 'Ha sötét d5-öt lép (skandináv)',
      desc: 'Sötét korán kihozza a vezérét – mi megtámadjuk, és közben a bábuinkat is kihozzuk.',
      moves: 'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8f5 f1c4 e7e6 e1g1',
      notes: {
        0: 'Gyalog középre!', 1: 'Sötét rögtön támad.', 2: 'Leütjük a gyalogot!', 3: 'Sötét a vezérrel üt vissza.',
        4: 'Huszár ki, és közben támadja a vezért! Ezért nem jó korán kihozni a vezért.',
        5: 'A vezérnek el kell lépnie.', 6: 'Gyalog középre.', 8: 'Huszár ki.', 10: 'Futó ki.', 12: 'Sáncolás!'
      }
    },
    {
      id: 'w-sicilian', side: 'w', core: false, name: 'Ha sötét c5-öt lép (szicíliai)',
      desc: 'Egyszerű terv: huszárok ki, futó ki, sáncolás.',
      moves: 'e2e4 c7c5 g1f3 d7d6 b1c3 g8f6 f1e2 g7g6 e1g1 f8g7 d2d3 e8g8',
      notes: {
        0: 'Gyalog középre!', 2: 'Huszár ki, a közép felé néz.', 4: 'A másik huszár is jön, és védi az e4 gyalogot.',
        6: 'Futó ki, hogy sáncolni tudjunk.', 8: 'Sáncolás!', 10: 'Megvédjük az e4-et, és utat nyitunk a c1 futónak.'
      }
    },
    {
      id: 'w-french', side: 'w', core: false, name: 'Ha sötét e6-ot lép (francia)',
      desc: 'Előretoljuk a gyalogot, és erős gyalogláncot építünk.',
      moves: 'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6 f1e2 c5d4 c3d4',
      notes: {
        0: 'Gyalog középre!', 2: 'Még egy gyalog középre – kettő is van már!', 3: 'Sötét támadja az e4 gyalogot.',
        4: 'Előre a gyaloggal! Így a sötét huszár nem jöhet f6-ra.', 6: 'Megtámogatjuk a d4 gyalogot.',
        8: 'Huszár ki, a d4-et is védi.', 10: 'Futó ki, hogy sáncolni tudjunk.', 12: 'Visszaütünk, és a gyalogjaink erősek középen.'
      }
    },
    {
      id: 'w-caro', side: 'w', core: false, name: 'Ha sötét c6-ot lép (Caro–Kann)',
      desc: 'Huszárral támadjuk a futót, és szépen fejlődünk.',
      moves: 'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 g1f3 b8d7 f1d3 g6d3 d1d3',
      notes: {
        0: 'Gyalog középre!', 2: 'Még egy gyalog középre.', 4: 'Huszár ki, védi az e4 gyalogot.',
        6: 'Visszaütünk a huszárral.', 8: 'A huszár támadja a futót – annak el kell mennie.',
        10: 'A másik huszár is jön.', 12: 'Futó ki – ha sötét leüti, a vezérrel ütünk vissza.', 14: 'Visszaütünk. Most már sáncolhatunk!'
      }
    },

    // ---------------- SÖTÉTTEL: e4 ellen ----------------
    {
      id: 'b-piano', side: 'b', core: false, name: 'e4 ellen: olasz játék sötéttel',
      desc: 'Világos olasz játékot játszik – mi is ugyanazt az elvet követjük.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8',
      notes: {
        0: 'Világos középre lép.', 1: 'Mi is középre lépünk!', 2: 'A világos huszár támadja az e5 gyalogot.',
        3: 'Huszár ki, és védi az e5 gyalogot.', 4: 'A világos futó az f7 mezőt célozza.',
        5: 'Futó ki! A mi futónk az f2 mezőt célozza.', 7: 'Huszár ki, és támadja az e4 gyalogot.',
        9: 'Megvédjük az e5 gyalogot, és utat nyitunk a c8 futónak.', 11: 'Sáncolás!'
      }
    },
    {
      id: 'b-scholar', side: 'b', core: true, name: 'Ha világos korán kihozza a vezért (susztermatt-kísérlet)',
      desc: 'Nagyon fontos! Sok gyerek próbál így gyorsan mattot adni.',
      moves: 'e2e4 e7e5 d1h5 b8c6 f1c4 g7g6 h5f3 g8f6',
      notes: {
        0: 'Világos középre lép.', 1: 'Mi is középre!', 2: 'Vigyázz! A vezér támadja az e5 gyalogot és az f7 mezőt is.',
        3: 'Megvédjük az e5 gyalogot a huszárral.', 4: 'Most már két bábu (vezér és futó) támadja az f7-et! Mattot fenyeget.',
        5: 'Elzárjuk a vezér útját, és közben meg is támadjuk! Most az f7-re nem jöhet.',
        6: 'A vezér elmegy, és megint az f7-et célozza.',
        7: 'A huszár elzárja a vezér útját az f7-hez, és közben fejlődik is. Minden rendben, és mi jól állunk!'
      }
    },
    {
      id: 'b-scholar2', side: 'b', core: false, name: 'Susztermatt-kísérlet – másik sorrend',
      desc: 'Ugyanaz a csel, csak előbb jön a futó.',
      moves: 'e2e4 e7e5 f1c4 b8c6 d1h5 g7g6 h5f3 g8f6',
      notes: {
        1: 'Középre!', 2: 'A futó az f7-et célozza.', 3: 'Huszár ki.', 4: 'Vigyázz! Vezér + futó támadja az f7-et: mattot fenyeget!',
        5: 'Elzárjuk a vezért, és meg is támadjuk!', 6: 'Megint az f7-et célozza.',
        7: 'A huszár elzárja a vezér útját az f7-hez, és közben fejlődik is. Világos vezére feleslegesen kalandozott.'
      }
    },
    {
      id: 'b-ruy', side: 'b', core: false, name: 'Ha világos Fb5-öt lép (spanyol)',
      desc: 'Megkérdezzük a futót, aztán fejlődünk és sáncolunk.',
      moves: 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6',
      notes: {
        1: 'Középre!', 3: 'Huszár ki, védi az e5-öt.', 4: 'A futó a huszárunkat támadja.',
        5: 'Megkérdezzük a futót: hova mész?', 7: 'Huszár ki, és támadja az e4 gyalogot.',
        9: 'Futó ki, hogy sáncolni tudjunk.', 11: 'Elkergetjük a futót.', 13: 'Megvédjük az e5 gyalogot. Következik a sáncolás!'
      }
    },
    {
      id: 'b-scotch', side: 'b', core: false, name: 'Ha világos d4-et lép (skót játék)',
      desc: 'Leütjük a gyalogot, és kötéssel válaszolunk.',
      moves: 'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3 f8b4 d4c6 b7c6 f1d3 d7d5',
      notes: {
        1: 'Középre!', 3: 'Huszár ki.', 5: 'Leütjük a gyalogot.', 7: 'Huszár ki, és támadja az e4 gyalogot.',
        9: 'Kötés! A futó a c3 huszárt köti, ami az e4-et védi.', 11: 'Visszaütünk a gyaloggal.', 13: 'Gyalog középre!'
      }
    },
    {
      id: 'b-bishop', side: 'b', core: false, name: 'Ha világos rögtön Fc4-et lép',
      desc: 'Huszár ki, futó ki, sáncolás.',
      moves: 'e2e4 e7e5 f1c4 g8f6 d2d3 f8c5 g1f3 d7d6 e1g1 e8g8',
      notes: { 1: 'Középre!', 3: 'Huszár ki, támadja az e4-et.', 5: 'Futó ki, az f2-t célozza.', 7: 'Megvédjük az e5 gyalogot.', 9: 'Sáncolás!' }
    },
    {
      id: 'b-fourknights', side: 'b', core: false, name: 'Ha világos Hc3-at lép (négyhuszáros)',
      desc: 'Mind a négy huszár kijön – mi is fejlődünk.',
      moves: 'e2e4 e7e5 g1f3 b8c6 b1c3 g8f6 f1b5 f8b4 e1g1 e8g8 d2d3 d7d6',
      notes: { 1: 'Középre!', 3: 'Huszár ki.', 5: 'A másik huszár is jön.', 7: 'Mi is kihozzuk a futót.', 9: 'Sáncolás!', 11: 'Megvédjük az e5-öt, és utat nyitunk a c8 futónak.' }
    },

    // ---------------- SÖTÉTTEL: d4 és más kezdések ellen ----------------
    {
      id: 'b-qgd', side: 'b', core: false, name: 'd4 ellen: d5 és e6',
      desc: 'Mi is középre lépünk, és erősen védjük a d5 gyalogot.',
      moves: 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 b8d7',
      notes: {
        1: 'Mi is középre!', 2: 'Világos megtámadja a d5 gyalogunkat (vezércsel).', 3: 'Nem ütünk, inkább megvédjük a d5 gyalogot. A c8 futó majd később jön ki.',
        5: 'Huszár ki.', 6: 'Kötés: a futó a huszárunkat köti a vezérhez.', 7: 'Futó ki – és megszűnik a kötés.',
        9: 'Sáncolás!', 11: 'A másik huszár is kijön.'
      }
    },
    {
      id: 'b-london', side: 'b', core: false, name: 'Ha világos Ff4-et lép (London-rendszer)',
      desc: 'Egyszerű fejlődés és sáncolás.',
      moves: 'd2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 c7c5 c2c3 b8c6 b1d2 f8d6 f4g3 e8g8',
      notes: { 1: 'Középre!', 3: 'Huszár ki.', 5: 'Utat nyitunk a futónak.', 7: 'Még egy gyalog támadja a közepet.', 9: 'Huszár ki.', 11: 'Futó ki.', 13: 'Sáncolás!' }
    },
    {
      id: 'b-colle', side: 'b', core: false, name: 'Ha világos d4 után Hf3-at lép',
      desc: 'Ugyanaz az egyszerű terv.',
      moves: 'd2d4 d7d5 g1f3 g8f6 e2e3 e7e6 f1d3 c7c5 c2c3 b8c6 e1g1 f8d6 b1d2 e8g8',
      notes: { 1: 'Középre!', 3: 'Huszár ki.', 5: 'Utat nyitunk a futónak.', 7: 'Támadjuk a közepet.', 9: 'Huszár ki.', 11: 'Futó ki.', 13: 'Sáncolás!' }
    },
    {
      id: 'b-english', side: 'b', core: false, name: 'Ha világos c4-et lép (angol megnyitás)',
      desc: 'Elfoglaljuk a közepet e5-tel.',
      moves: 'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5 f1g2 d5b6 e1g1 f8e7',
      notes: { 1: 'Középre!', 3: 'Huszár ki.', 5: 'A másik huszár is.', 7: 'Még egy gyalog középre!', 9: 'Visszaütünk a huszárral.', 11: 'A huszár elmegy a veszélyes átlóról.', 13: 'Futó ki – jöhet a sáncolás.' }
    },
    {
      id: 'b-reti', side: 'b', core: false, name: 'Ha világos Hf3-mal kezd',
      desc: 'Középre, huszár ki, sáncolás.',
      moves: 'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7 d2d3 e8g8',
      notes: { 1: 'Középre!', 3: 'Huszár ki.', 5: 'Utat nyitunk a futónak.', 7: 'Futó ki.', 9: 'Sáncolás!' }
    }
  ];

  for (const l of LINES) l.list = l.moves.split(' ');

  /* Könyv: állás-kulcs -> lehetséges lépések. A gép ellenfélként a gyerek repertoárjába vezető vonalakat játssza. */
  function buildBook(E, kidSide) {
    const book = new Map();
    for (const l of LINES) {
      if (kidSide && l.side !== kidSide) continue;
      const pos = new E.Position();
      for (const u of l.list) {
        const m = pos.moveFromUci(u);
        if (!m) break;
        const k = pos.key();
        if (!book.has(k)) book.set(k, []);
        const arr = book.get(k);
        if (!arr.includes(u)) arr.push(u);
        pos.make(m);
      }
    }
    return book;
  }

  Object.assign(EXP, { OPENING_LINES: LINES, buildBook });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
