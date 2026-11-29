// Felolvasás: a buborék szövegéből kimondható szöveg készül (bábunevek, szavas jelölés, emoji nélkül).
const { toSpeech } = require('../src/speak.js');

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('HIBA ' + m); } else console.log('OK   ' + m); };
const hu = { words: ['', 'gyalog', 'huszár', 'futó', 'bástya', 'vezér', 'király'], takes: 'üt', check: 'sakk', mate: 'matt', letters: '' };
const en = { words: ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], takes: 'takes', check: 'check', mate: 'mate', letters: 'NBRQK' };

ok(toSpeech('Szia! 👋', hu) === 'Szia!', 'emoji nélkül');
ok(toSpeech('Egy<br>Kettő', hu) === 'Egy. Kettő', '<br> → mondathatár');
ok(toSpeech('<b>Jó</b> &amp; szép', hu) === 'Jó & szép', 'címkék és HTML-karakterek');
ok(toSpeech('Lépj: ♘→f3!', hu) === 'Lépj: huszár f3!', 'egyszerű jelölés: bábunév + mező → ' + toSpeech('Lépj: ♘→f3!', hu));
ok(toSpeech('♛×e5 sakk', hu) === 'vezér üt e5 sakk', 'ütés szavakkal: ' + toSpeech('♛×e5 sakk', hu));
ok(toSpeech('♟ g7→g8', hu) === 'gyalog g7 g8', 'sötét bábu jele: ' + toSpeech('♟ g7→g8', hu));
ok(toSpeech('Ezt lépted: Nf3.', en) === 'Ezt lépted: knight f3.', 'versenyjelölés (en): ' + toSpeech('Ezt lépted: Nf3.', en));
ok(toSpeech('Qxf7# !', en) === 'queen takes f7 mate!', 'matt jelölés (en): ' + toSpeech('Qxf7# !', en));
ok(toSpeech('Nbd2+', en) === 'knight b d2 check', 'oszlopmegjelölés: ' + toSpeech('Nbd2+', en));
const en2 = Object.assign({ castleShort: 'castles short', castleLong: 'castles long' }, en);
ok(toSpeech('exd5', en2) === 'e takes d5', 'gyalogütés: ' + toSpeech('exd5', en2));
ok(toSpeech('e8=Q#', en2) === 'e8 queen mate', 'gyalogátváltozás: ' + toSpeech('e8=Q#', en2));
ok(toSpeech('exd8=N+', en2) === 'e takes d8 knight check', 'ütéssel átváltozás: ' + toSpeech('exd8=N+', en2));
ok(toSpeech('e4+', en2) === 'e4 check', 'gyalogsakk: ' + toSpeech('e4+', en2));
ok(toSpeech('O-O-O és O-O+', en2) === 'castles long és castles short check', 'sánc: ' + toSpeech('O-O-O és O-O+', en2));
ok(toSpeech('Nf3…', en2) === 'knight f3…', 'hármaspont a jelölés után: ' + toSpeech('Nf3…', en2));
ok(toSpeech('«Cf3» és „Sf3“', { words: en.words, takes: 'x', letters: 'CFTDR' }) === '« knight f3 » és „Sf3“', 'francia idézőjel: ' + toSpeech('«Cf3»', { words: en.words, takes: 'x', letters: 'CFTDR' }));
ok(toSpeech('Várj&hellip; 1️⃣ lépés', hu) === 'Várj… 1 lépés', 'tipográfiai entitás és keycap-emoji: ' + toSpeech('Várj&hellip; 1️⃣ lépés', hu));
ok(toSpeech('A d4 és e5 mező, a hadsereg', en2) === 'A d4 és e5 mező, a hadsereg', 'sima szöveg nem változik jelölésként');
ok(toSpeech('Bad idea: Be4 now', en) === 'Bad idea: bishop e4 now', 'szó eleji nagybetű nem téves találat: ' + toSpeech('Bad idea: Be4 now', en));
ok(toSpeech('', hu) === '' && toSpeech(null, hu) === '' && toSpeech(undefined, hu) === '', 'üres bemenet');
ok(toSpeech('✅ Jó lépés! ❌', hu) === 'Jó lépés!', 'jelek eltávolítva');
ok(toSpeech('A d4 gyalog… és a D4 mező', en) === 'A d4 gyalog… és a D4 mező', 'sima szöveg változatlan');
ok(toSpeech('&#128512; &lt;3 &unknown;', hu) === '<3 &unknown;', 'számkódos emoji és ismeretlen entitás');

ok(toSpeech('1.Nf3 e5 2.O-O', en2) === '1. knight f3 e5 2. castles short', 'szóköz nélküli sorszám: ' + toSpeech('1.Nf3 e5 2.O-O', en2));
ok(toSpeech('Várj... jó!.', hu) === 'Várj... jó!', 'ASCII hármaspont megmarad, !. egyszerűsödik: ' + toSpeech('Várj... jó!.', hu));
ok(toSpeech('‘Nf3’ —Qxd5—', en2) === '‘ knight f3 ’ — queen takes d5 —', 'szimpla idézőjel és gondolatjel: ' + toSpeech('‘Nf3’ —Qxd5—', en2));

console.log(fail ? `\n${fail} HIBA` : '\nMinden felolvasási teszt rendben.');
process.exit(fail ? 1 : 0);
