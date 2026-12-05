# Sakkedző – versenyfelkészítő sakkprogram gyerekeknek

[English](README.md) · **Magyar**

**Online:** https://andrastoth1980.github.io/sakkedzo/

**Indítás (offline):** kattints duplán a `Sakkedzo.html` fájlra. Megnyílik a böngészőben (Edge, Chrome), nem kell telepíteni, internet sem kell.

## Mit tanít?
- **Lógó bábu:** a „Bölcs Bagoly” figyeli a lépéseket. A veszélyt *megmutatja*, nem elolvastatja: a táblán lejátssza az ellenfél ütését (vagy mattját) egy kis felvillanással, egy képecske mutatja, melyik bábu melyiket üti le, a szöveg pedig az „Elolvasom” mögött van. Az ellenfél kártyáján van egy **zsák (👜)**: minden bábu, amit a gyerek ottfelejt, és a gép ingyen elvisz, a zsákba kerül (az ellenfél képe „nyammog”, a zsák megugrik), a játszma végi ablakban pedig a zsák a 🛟 hibajavító gomb mellett látszik. A cserék és visszaütések nem számítanak. A Kérdező módban a bagoly „Mit támad az ellenfél?” kérdése is cselekvés: a gyerek **ráböki a veszélyben lévő bábujára**, vagy megnyomja a 👍 gombot, ha nincs veszély (néhány tévedés után a bagoly megmutatja). A figyelmeztető kártyán a 🎮 gombbal a gyerek **az ellenfél oldalára állhat**, és egy lépésben maga találhatja meg az ütést (vagy mattot); utána a tábla visszaáll. Ugyanezek az animációk lejátszódnak az átnézésben és a „Mentsd meg!” feladványokban is. A „Mentsd meg!” feladványban a gyereknek először **rá kell koppintania a veszélyben lévő bábura** (veszélyvadászat), és csak utána látja a támadást. A játszma első lépései előtt egy rövid, szavak nélküli **„Kéz az ölbe, szem a táblán” rutin** (🙌 ➜ 👀 ➜ 🧐 ➜ ♟️) halványítja a táblát, villogtatja az ellenfél utolsó lépését, ugrálnak a saját bábuk, és csak utána lehet lépni (a gyakorlással elmarad, a szülő kikapcsolhatja). A segítség fokozatai:
  - **Segítő mód:** szól, és nyíllal megmutatja a veszélyt.
  - **Kérdező mód:** csak annyit kérdez: „Biztos?”.
  - **Önálló mód:** nem szól közbe, a játszma végén együtt átnézitek.
  - **Verseny mód:** érintett bábu lép, nincs visszalépés.

  A program magától lép a következő módra (3 jó játszma után), és ha a gyereknek sok a hibája, visszalép egyet.
- **Megnyitás-iskola (8 lépés, lépcsőzetesen):**
  1. 1. szabály: gyalog középre
  2. 2. szabály: huszárok és futók ki
  3. 3. szabály: sáncolás
  4. Mit ne csinálj (köztük: „nézz körül – üthetsz ingyen? fenyeget valamit?”)
  5. Fejlődési verseny: 10 lépés csillaggyűjtéssel, napi bemelegítőnek is jó
  6. Vezértámadás ellen (susztermatt)
  7. Ha furcsát lép az ellenfél, utána játszma Csalafinta Csaba ellen, aki trükkös megnyitásokkal próbálkozik
  8. A saját rövid terv: világossal 5 lépés, sötéttel 4. Először csak az első 3 lépés, utána a teljes terv.

  Minden szabály után rögtön „Melyik a jó lépés?” kérdések jönnek. A verseny előtti utolsó 3 napon nincs új anyag, csak ismétlés. Játék közben a bagoly szól, ha a gyerek letér a tervről, vagy ha az ellenfél lép furcsát.
- **Automatikus nehézség (🎚️):** a hat rögzített ellenfél mellett van egy „Automatikus” ellenfél (ez az alapértelmezett). Az ereje egy 0–100 közötti szám, amely folyamatosan mozog a rögzített szintek között: győzelem után nő (egy hibátlan játszma után egy kicsit jobban), vereség után csökken, és *játék közben* is kissé enged vagy szorít az anyagi állás szerint. A gyerek az ellenfél kártyáján látja a szintet; a szülő az összesítőben követheti, és kikapcsolhatja az automatikát. Óvodás módban az automatikus szintnek külön skálája van, és soha nem megy 45 fölé.
- **Megnyitás:** 3 aranyszabály (gyalog középre, bábukat ki, sáncolás) és egy kis repertoár:
  - világossal az olasz játék;
  - sötéttel e4-re e5, d4-re d5;
  - a susztermatt-kísérlet elhárítása.

  A gép ellenfélként ugyanezeket a megnyitásokat játssza, így a játszmákban is gyakorol.
- **Testőr-lecke** a Lépésiskolában: a gyerek huszárral leüt egy védtelen gyalogot, aztán egy védettet (a testőr visszaüt, animációval), végül két gyalog közül a védtelent kell kiválasztania. A játszma végén a 🛟 gomb egyetlen saját hibája kijavításához visz.
- **Feladványok:** ingyen bábu, „Mentsd meg!”, villa, matt egy lépésben (200 db).
- **Alapsori matt:**
  - **Tananyag:** 5 oldal képekkel. Mi az alapsori matt, mi az „ablak”, és hogyan védekezz ellene.
  - **Feladványok:**
    - alapsori matt egy és két lépésben (46 db);
    - „Ablakot a királynak!” védekezés (30 db).

    A feladványok fele sötéttel van.
  - **Játék közben:** a bagoly külön szól, ha a gyerek lépése alapsori mattot engedne, vagy ha alapsori matt fenyeget.
- **Végjátékok:**
  - **Gyalogvégjáték, 8 lecke:**
    - négyzetszabály;
    - gyalogverseny;
    - király a 6. soron;
    - szembenállás;
    - előbb a király, aztán a gyalog;
    - védekezés szembenállással;
    - maradj a gyalog előtt;
    - szélső gyalog.

    A király + gyalog a király ellen állásokat a program tökéletesen ismeri (egy saját, beépített tábla alapján). Ezért a gép hibátlanul játszik, a bagoly pedig pontosan szól, ha a gyerek elrontja a nyerést vagy a védekezést.
  - **Mattolás:** lépcsőmatt két bástyával, matt vezérrel, matt bástyával.
- **Motivációs elemek:** XP, szintek (Gyalog → Nagymester), jelvények, **türelem-csillag** (a tábla kerete 4 másodperc alatt lassan feltöltődik, a végén ⭐ villan; jár, ha a gyerek legalább ennyi ideig nézte a táblát, és jó lépést tett, így megtanul lassítani; nem jár, ha a bagolynak közbe kellett szólnia), napi cél, 🔥 sorozat, verseny-küldetések visszaszámlálóval.

## Óvodás mód (olvasni még nem tudó gyerekeknek)

Az **Iskolás** és az **Óvodás** mód között a fejléc 🧸 gombjával, az üdvözlő ablakban vagy a Szülőknek → Beállítások → Mód alatt lehet váltani. (Óvodás módból az iskolásba csak a szülői beállításokban lehet visszaváltani, amit a szülői PIN (ha beállítod) véd, így a kisgyerek véletlenül nem teszi meg.)

Az óvodás módban képes főoldal, rövid, felolvasott mondatok és csak emojis gombok vannak, a felolvasás magától bekapcsol (a felugró ablakokat is felolvassa a bagoly). Csak olyan anyag van benne, ami olvasás nélkül is érthető:
- **Lépésiskola:** mind a hat bábunál a gyerek 3 csillagra lépteti a bábut (egy-egy lépéssel), majd leüt egy fekete gyalogot. A bábura koppintva látszik, hova léphet; a 💡 gomb (és 15 másodperc után magától) nyilat mutat. A kész bábu ✅ és csillagokat kap.
- **Feladványok:** ingyen bábu, „Mentsd meg!” és matt egy lépésben, felolvasott feladattal és nyilakkal.
- **Játszma:** a legkönnyebb ellenfelek ellen, Segítő módban (a bagoly hangosan és nyíllal jelzi a veszélyt). A játszma utáni átnézés még nincs egyszerűsítve.
- A fejlécben csillagok (⭐) mutatják a haladást az XP-számok és a szintek helyett.

## Nyelvek
A program 7 nyelven használható: **magyar, angol, német, francia, spanyol, olasz, lengyel**.
- Nyelvet váltani a fejléc jobb szélén lévő 🌐 gombbal lehet (játszma közben nem látszik, hogy a gyerek ne nyomja meg véletlenül), illetve a legelső indításkor az üdvözlő ablakban.
- Első indításkor a böngésző nyelvét választja, ha az a hét között van; különben magyarul indul. A választást megjegyzi.
- A lépések „versenyjelölése” is a nyelvhez igazodik (magyarul Hf3, angolul Nf3, németül Sf3, franciául Cf3, lengyelül Sf3).
- A korábban lejátszott játszmák átnézésénél a bagoly megjegyzései (a bennük említett lépésekkel együtt) azon a nyelven maradnak, amelyiken a játszma idején a program futott; a lépéslista és a javasolt lépések az aktuális nyelven jelennek meg.

## Felolvasás (olvasni még nem tudó gyerekeknek)

A bagoly hangosan is elmondja, amit a buborékban ír. A program a böngésző beépített beszédmotorját használja, ezért nem kell hozzá telepítés vagy külön hangfájl.

- Bekapcsolás: a fejléc 🔇/🔊 gombja, vagy a Szülőknek → Beállítások → Felolvasás. Bekapcsolva minden új buborékot felolvas; a buborék sarkában lévő 🔊 gomb újra elmondja.
- A felolvasás a kiválasztott nyelven szól (hu, en, de, fr, es, it, pl). A bábujeleket és a lépéseket szavakkal mondja („huszár f3”, „vezér üt e5, sakk”).
- A hang az eszközön múlik: az eszközön lévő hangot választja (internet nélkül is működik). Ha az adott nyelvhez nincs hang, a program szól erről, és nem olvas fel idegen kiejtéssel. Windowson a magyar hangot a Beállítások → Idő és nyelv → Nyelv és régió alatt lehet letölteni; telefonokon általában van.
- A felolvasás csak a bagoly buborékát és a leckék szövegét érinti; a felugró ablakokat (üdvözlés, játszma vége) nem.

### Nincs hang a nyelvhez?

A felolvasás az **eszközön telepített** hangot használja (a böngésző beépített beszédmotorját); a program maga nem tartalmaz hangfájlt, ezért a hiányzó hangot az eszközön kell telepíteni, nem a programban. Utána indítsd újra a böngészőt.

- **Megnézheted, mi van:** Szülőknek → Beállítások → **Nincs hang?** kilistázza az aktuális nyelvhez talált hangokat (a ☁️ internetet kérő hangot jelöl), és van próbahang gomb is.
- **Windows 11:** Beállítások → Idő és nyelv → Beszéd → Hangok kezelése → Hangok hozzáadása, és válaszd ki a nyelvet. Régebbi Windowson: Idő és nyelv → Nyelv, és a nyelvhez a „Beszéd” csomagot kell hozzáadni. Az Edge böngésző jó minőségű, internetes hangokat is kínál (ezekhez internet kell).
- **Android:** Beállítások → Rendszer (vagy Általános kezelés) → Nyelv és bevitel → Szövegfelolvasó kimenet → a motor mellett a fogaskerék → Hangadatok telepítése.
- **iPhone / iPad:** Beállítások → Kisegítő lehetőségek → Felolvasott tartalom → Hangok → a nyelv kiválasztása és a hang letöltése.
- **Mac:** Rendszerbeállítások → Kisegítő lehetőségek → Felolvasott tartalom → Rendszerhang → Hangok kezelése…
- A menük neve a készülék és a rendszer verziója szerint kicsit eltérhet. Ha egy nyelvhez még mindig nincs hang, a program szól erről, és nem olvas fel idegen kiejtéssel; minden más hang nélkül is működik.

## Szülőknek (a főoldalon: „Szülőknek”)
- Grafikon: lógó bábuk száma játszmánként. A cél, hogy a piros vonal lemenjen 0–1 közelébe.
- Beállítások: a gyerek neve, a verseny dátuma, óra a verseny-próbán, a segítség foka, jutalmak szintenként, szülői PIN.
- **Mentés fájlba / Visszatöltés:** a haladás a böngészőben tárolódik. Hetente érdemes fájlba menteni, mert a böngészőadatok törlésével elveszhet.
  - A `Sakkedzo.html` fájlt ne mozgasd el, és mindig ugyanabban a böngészőben nyisd meg. Máshonnan vagy más böngészőben megnyitva nem látszik a korábbi haladás. Ilyenkor a mentésfájlból vissza lehet tölteni.

## Fejlesztőknek
- A forrás az `src/` mappában van. Építés: `node build.js`, ez létrehozza a `Sakkedzo.html`-t.
- Tesztek: `node tests/perft.test.js` (szabályok), `node tests/coach.test.js` (edző), `node tests/openings.test.js` (megnyitások), `node tests/puzzles.test.js` (feladványok), `node tests/kpk.test.js` (gyalogvégjáték-tábla és leckék), `node tests/backrank.test.js` (alapsori matt), `node tests/school.test.js` (Megnyitás-iskola kérdései), `node tests/speak.test.js` (felolvasás), `node tests/save.test.js` (mentés-ellenőrzés), `node tests/kinder.test.js` (óvodás mód lépésiskolája), `node tests/patience.test.js` (türelem-csillag), `node tests/demo.test.js` (veszély-bemutató), `node tests/ritual.test.js`, `node tests/ask.test.js`, `node tests/bag.test.js`, `node tests/skill.test.js` (automatikus nehézség) (az ellenfél zsákja) (koppints, mit támad) (kéz az ölbe rutin).
- „Virtuális gyerek” próbajátékos: a `tests/virtual-kid.js` a futó oldalba tölthető (helyi webszerverről). Kezdő módjára játszik, és naplózza a hibákat meg a felugró ablakokat.
- Többnyelvűség: a forrásban a magyar szöveg a kulcs – `T('Szia, {name}!', { name })`; táblázatokban `N('…')` jelöli meg a szöveget, megjelenítéskor `T()` fordítja. A fordítások az `src/lang/<nyelvkód>.json` fájlokban vannak (magyar szöveg → fordítás).
  - Új vagy módosított szöveg után: `node tools/i18n.js` megmutatja, melyik nyelvből mi hiányzik (hiányzó fordításnál a program a magyar szöveget mutatja). Teszt: `node tests/i18n.test.js`.
  - Új nyelv: vedd fel az `src/i18n.js` `LANGS` listájába (kód, név, bábubetűk), és készítsd el az `src/lang/<kód>.json` fájlt. A lefordítandó szövegek listája: `node tools/i18n.js catalog` → `src/lang/_catalog.json`.
  - A „virtuális gyerek” a magyar feliratokat keresi, ezért magyar nyelven futtasd.
- Feladványok újragenerálása: `node tools/gen-puzzles.js` (~4 perc).
