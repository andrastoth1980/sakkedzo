# Sakkedző – a chess coach for kids preparing for tournaments

**English** · [Magyar](README.hu.md)

An offline chess trainer for children aged 8–9 who know how the pieces move but need help with their first moves and with leaving pieces hanging. It was built for a child's second tournament. The whole app is **one HTML file** that needs no installation and no internet.

**Play online:** https://andrastoth1980.github.io/sakkedzo/

**To start offline:** double-click `Sakkedzo.html`. It opens in your browser (Edge, Chrome, Safari, Firefox).

The app speaks 7 languages (Hungarian, English, German, French, Spanish, Italian, Polish) and can read the coach's words aloud for children who cannot read yet.

## What it teaches

- **Hanging pieces:** the "Wise Owl" watches every move and gradually takes its help away. It *shows* the danger instead of making the child read: the board animates the opponent's capture (or mate) with a short flash, a small picture says "this piece takes that piece", and the text sits behind a "Read it" fold-out. The opponent's card has a **bag (👜)**: every piece the child leaves hanging and the computer takes for free drops into it (the opponent's avatar "munches" and the bag bounces), and the end-of-game window shows the bag next to the 🛟 fix button. Trades and recaptures do not count. In Question mode the owl's "What is the opponent attacking?" check is now an action too: the child **taps the piece that is in danger**, or presses 👍 if nothing is (a few wrong tries and the owl shows it). On the warning card the 🎮 button lets the child **play the opponent** for one move and find the capture (or mate) themselves; the board is restored afterwards. The same animations replay in the game review and in the "Save it!" puzzles. In "Save it!" the child first has to **tap the piece that is in danger** (danger hunt), and only then sees the attack. Before each of the first moves of a game the short, wordless **"hands down, eyes on the board" routine** (🙌 ➜ 👀 ➜ 🧐 ➜ ♟️) dims the board, flashes the opponent's last move and lets the child's own pieces bob, and only then lets the child move (it fades out as the child practises, and parents can turn it off). The help levels:
  - **Helper mode:** speaks up and shows the danger with an arrow.
  - **Question mode:** only asks "Are you sure?".
  - **Independent mode:** stays quiet; you review the game together afterwards.
  - **Tournament mode:** touch-move rule, no taking moves back.

  The app moves up to the next mode by itself (after 3 good games) and steps back one if the child makes many mistakes.
- **Opening School (8 steps, one after another):**
  1. Rule 1: pawns to the centre
  2. Rule 2: knights and bishops out
  3. Rule 3: castle
  4. What not to do (including "look around: can you capture something for free? is something under attack?")
  5. Development Race: 10 moves with star collecting, also good as a daily warm-up
  6. Against the early queen attack (scholar's mate)
  7. When the opponent plays something odd, then a game against Tricky Tim, who tries tricky openings
  8. The child's own short plan: 5 moves as White, 4 as Black. First only the first 3 moves, then the full plan.

  Each rule is followed right away by "Which move is good?" questions. In the last 3 days before the tournament there is no new material, only revision. During games the owl speaks up when the child leaves the plan or the opponent plays something odd.
- **Automatic difficulty (🎚️):** besides the six fixed opponents there is an "Automatic" opponent (the default). Its strength is a number from 0 to 100 that moves smoothly between the fixed levels: it goes up after wins (a bit more after a game without hanging pieces), down after losses, and it also eases off or tightens up a little *during* the game depending on the material balance. The child sees the level on the opponent's card; parents can see it in the summary and switch the automatic mode off. In Kindergarten mode the automatic level has its own scale and never goes above 45.
- **Openings:** 3 golden rules (pawns to the centre, pieces out, castle) and a small repertoire:
  - the Italian Game as White;
  - as Black, ...e5 against e4 and ...d5 against d4;
  - defending against the scholar's mate attempt.

  The computer opponent plays the same openings, so the child practises them in real games too.
- **Bodyguard lesson ("Testőr")** in the Move School: with a knight the child captures an unprotected pawn, then a protected one (the guard strikes back, animated), and finally has to pick the unprotected one of two. At the end of a game a 🛟 button takes the child to fix one of their own mistakes.
- **Puzzles:** free piece, "Save it!", fork, mate in one (200 puzzles).
- **Back-rank mate:**
  - **Lesson:** 5 illustrated pages. What a back-rank mate is, what a "window" (luft) is and how to defend.
  - **Puzzles:**
    - back-rank mate in one and two moves (46 puzzles);
    - "Make a window for the king!" defence (30 puzzles).

    Half of the puzzles are played as Black.
  - **During games:** the owl warns separately when the child's move would allow a back-rank mate, or when one is threatened.
- **Endgames:**
  - **Pawn endgames, 8 lessons:**
    - the square rule;
    - pawn race;
    - king on the 6th rank;
    - opposition;
    - king first, then the pawn;
    - defending with the opposition;
    - stay in front of the pawn;
    - the rook pawn.

    The app knows king + pawn versus king positions perfectly (from its own built-in table). The computer therefore plays flawlessly, and the owl speaks up exactly when the child throws away a win or a defence.
  - **Checkmates:** the ladder mate with two rooks, queen mate, rook mate.
- **Motivation:** XP, levels (Pawn → Grandmaster), badges, **patience stars** (the board's frame slowly fills for 4 seconds and a ⭐ pops up when the time is over; earned for looking at the board that long and then playing a good move, so the child learns to slow down; the owl does not count if it had to step in that turn), a daily goal, a 🔥 streak and tournament missions with a countdown.

## Kindergarten mode (for children who cannot read yet)

Switch between **School** and **Kindergarten** mode with the 🧸 button in the header, in the welcome window, or in For parents → Settings → Mode. (In Kindergarten mode the switch back to School mode is only in the parent settings, which the optional parent PIN protects, so a small child does not change it by accident.)

Kindergarten mode has a picture-based home screen, short spoken sentences, icon-only buttons, and read aloud is turned on automatically (the owl also reads pop-up windows aloud). It contains only material that needs no reading:
- **Move School:** for each of the six pieces the child moves the piece to 3 stars (one move each), then captures a black pawn. Tapping a piece shows where it can go; a 💡 button (and a hint after 15 seconds) shows an arrow. Finished pieces get a ✅ and stars.
- **Puzzles:** free piece, "Save it!" and mate in one, with the task read aloud and arrows.
- **Game:** against the easiest opponents, with the owl in Helper mode (it warns about dangers aloud and with arrows). The game review is not simplified yet.
- Stars (⭐) replace XP numbers and levels in the header.

## Languages

The app works in 7 languages: **Hungarian, English, German, French, Spanish, Italian and Polish**.

- Change the language with the 🌐 button on the right of the header (it is hidden during a game so the child does not press it by accident), or in the welcome window on the very first start.
- On first start the app picks the browser's language if it is one of the seven; otherwise it starts in Hungarian. The choice is remembered.
- The competition notation of moves follows the language too (Hungarian Hf3, English Nf3, German Sf3, French Cf3, Polish Sf3).
- When reviewing games played earlier, the owl's comments (including the moves mentioned in them) stay in the language the app was in when the game was played; the move list and the suggested moves use the current language.

## Read aloud (for children who cannot read yet)

The owl can also say out loud what it writes in the speech bubble. The app uses the browser's built-in speech engine, so there is nothing to install and no audio files to download.

- **Turn it on:** with the 🔇/🔊 button in the header, or in For parents → Settings → Read aloud. When it is on, every new bubble is read out; the 🔊 button in the corner of the bubble reads it again.
- It speaks in the selected language (hu, en, de, fr, es, it, pl). Chess symbols and moves are spoken as words ("knight f3", "queen takes e5, check").
- The voice depends on the device: the app picks a voice installed on the device (so it also works without internet). If there is no voice for the language, the app says so and does not read the text with a wrong accent. On Windows you can download a voice under Settings → Time & language → Language & region; phones usually have one.
- Read aloud covers only the owl's bubble and the lesson text, not pop-up windows (welcome, end of game).

### No voice for your language?

Read aloud uses a voice that is **installed on the device** (the browser's built-in speech engine); the app itself contains no audio files, so a missing voice has to be installed on the device, not in the app. Then restart the browser.

- **Check what you have:** For parents → Settings → **No voice?** lists the voices found for the current language (☁️ marks a voice that needs internet) and has a test button.
- **Windows 11:** Settings → Time & language → Speech → Manage voices → Add voices, and pick the language. On older Windows: Time & language → Language, and add the "Speech" pack for the language. The Edge browser also offers good-quality online voices (these need internet).
- **Android:** Settings → System (or General management) → Language & input → Text-to-speech output → the gear next to the engine → Install voice data.
- **iPhone / iPad:** Settings → Accessibility → Spoken Content → Voices → choose the language and download the voice.
- **Mac:** System Settings → Accessibility → Spoken Content → System Voice → Manage Voices…
- The menu names differ a little between devices and system versions. If a language still has no voice, the app says so and stays silent instead of reading the text with a wrong accent; everything else works without sound.

## For parents (home screen: "For parents")

- **Chart:** number of hanging pieces per game. The goal is for the red line to come down to 0–1.
- **Settings:** the child's name, the tournament date, the clock for tournament practice, the level of owl help, rewards for each level, an optional parent PIN, read aloud.
- **Save to file / Restore:** progress is stored in the browser. Save it to a file every week, because clearing browser data can erase it.
  - Do not move `Sakkedzo.html`, and always open it in the same browser. Opened from elsewhere or in another browser, the earlier progress will not show. In that case restore it from the saved file.

## For developers

- The source is in `src/`. Build with `node build.js`; it creates `Sakkedzo.html` (and `Sakkedzo-online.html` for hosting inside a web page).
- Tests: `node tests/perft.test.js` (rules), `node tests/coach.test.js` (coach), `node tests/openings.test.js` (openings), `node tests/puzzles.test.js` (puzzles), `node tests/kpk.test.js` (pawn endgame table and lessons), `node tests/backrank.test.js` (back-rank mate), `node tests/school.test.js` (Opening School questions), `node tests/i18n.test.js` (translations), `node tests/speak.test.js` (read aloud), `node tests/save.test.js` (save-file validation), `node tests/kinder.test.js` (Kindergarten mode lessons), `node tests/patience.test.js` (patience stars), `node tests/demo.test.js` (danger demo), `node tests/ritual.test.js`, `node tests/ask.test.js`, `node tests/bag.test.js`, `node tests/skill.test.js` (automatic difficulty) (opponent's bag) (tap what is attacked) (hands-down routine).
- "Virtual kid" test player: `tests/virtual-kid.js` can be loaded into the running page (from a local web server). It plays like a beginner and logs mistakes and pop-up windows.
- Internationalisation: **Hungarian is the source language and the key**: `T('Szia, {name}!', { name })`. In tables, `N('…')` only marks a text for extraction, and `T()` translates it when it is shown. Translations live in `src/lang/<code>.json` (Hungarian text → translation).
  - After adding or changing a text, `node tools/i18n.js` shows what is missing in each language (a missing translation falls back to Hungarian). Test: `node tests/i18n.test.js`.
  - Plural forms are written `one || other` (Polish `one || few || many`) and chosen by the `{n}` parameter.
  - New language: add it to the `LANGS` list in `src/i18n.js` (code, name, piece letters), and create `src/lang/<code>.json`. The list of texts to translate: `node tools/i18n.js catalog` → `src/lang/_catalog.json`.
  - The "virtual kid" looks for Hungarian labels, so run it in Hungarian.
- Read aloud lives in `src/speak.js`: `toSpeech()` turns a bubble's HTML into speakable text (it is unit-tested in Node), and the browser part picks a voice and speaks in short chunks.
- Regenerating puzzles: `node tools/gen-puzzles.js` (about 4 minutes).

## Limitations

- The translations were produced and checked by machine; a native speaker has not reviewed them yet.
- It has not been tested on real phones; it was checked with a phone-sized browser window. On iPhone/iPad, read aloud starts only after the first tap, so use the 🔊 button first.
