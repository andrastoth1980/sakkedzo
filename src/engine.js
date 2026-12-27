/* Sakkedző – sakkmotor: szabályok, lépésgenerálás, FEN, lépésjelölés, keresés.
   Böngészőben a window.SE névtérbe, Node-ban module.exports-ba exportál. */
(function (EXP) {
  'use strict';

  const WHITE = 0, BLACK = 1;
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const mk = (t, c) => t | (c << 3);
  const colorOf = p => (p >> 3) & 1;
  const typeOf = p => p & 7;
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';
  const PIECE_CHARS = ' pnbrqk';
  const sqName = s => FILES[s & 7] + ((s >> 4) + 1);
  const sqIndex = n => (n.charCodeAt(1) - 49) * 16 + (n.charCodeAt(0) - 97);
  const onBoard = s => s >= 0 && (s & 0x88) === 0;

  const KNIGHT_D = [33, 31, 18, 14, -33, -31, -18, -14];
  const KING_D = [1, -1, 16, -16, 17, 15, -17, -15];
  const BISHOP_D = [17, 15, -17, -15];
  const ROOK_D = [16, -16, 1, -1];

  const F_CAPTURE = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8, F_PROMO = 16;
  const WK = 1, WQ = 2, BK = 4, BQ = 8;

  const CASTLE_MASK = new Array(128).fill(15);
  CASTLE_MASK[0x04] = 15 & ~(WK | WQ);
  CASTLE_MASK[0x00] = 15 & ~WQ;
  CASTLE_MASK[0x07] = 15 & ~WK;
  CASTLE_MASK[0x74] = 15 & ~(BK | BQ);
  CASTLE_MASK[0x70] = 15 & ~BQ;
  CASTLE_MASK[0x77] = 15 & ~BK;

  const HU_LETTERS = ['', '', 'H', 'F', 'B', 'V', 'K'];
  /* Lépésjelölés: 'standard' (Hf3, Fxc6+) vagy 'simple' (♘ g1→f3, ♗ b5×c6 sakk) a még olvasni tanuló gyerekeknek. */
  let NOTATION = 'standard';
  const setNotation = mode => { NOTATION = mode === 'simple' ? 'simple' : 'standard'; };
  const FIG_W = ['', '\u2659', '\u2658', '\u2657', '\u2656', '\u2655', '\u2654'];
  const FIG_B = ['', '\u265F', '\u265E', '\u265D', '\u265C', '\u265B', '\u265A'];
  /* A lépésjelölés nyelvfüggő részei (bábubetűk, „sakk”, „matt”, sánc, átváltozás) – az alkalmazás állítja be. */
  let LOC = {
    letters: HU_LETTERS, check: ' sakk', mate: ' matt', castleShort: 'sánc (rövid)', castleLong: 'sánc (hosszú)',
    promo: ['', '', '– huszár lesz', '– futó lesz', '– bástya lesz', '– vezér lesz', '']
  };
  const setSanLocale = o => { LOC = Object.assign({}, LOC, o); };
  /* A lépés végéről leveszi a sakk/matt jelzést (verseny-próbán a lista nem árulja el). */
  const stripCheck = s => { for (const x of [LOC.check, LOC.mate, '+', '#']) if (x && s.endsWith(x)) return s.slice(0, -x.length); return s; };
  const EN_LETTERS = ['', '', 'N', 'B', 'R', 'Q', 'K'];

  class Position {
    constructor(fen) {
      this.board = new Int8Array(128);
      this.kings = [-1, -1];
      this.turn = WHITE;
      this.castling = 0;
      this.ep = -1;
      this.halfmove = 0;
      this.fullmove = 1;
      this.stack = [];
      this.load(fen || START_FEN);
    }

    load(fen) {
      const parts = String(fen).trim().split(/\s+/);
      const rows = parts[0].split('/');
      if (rows.length !== 8) throw new Error('Hibás FEN: ' + fen);
      this.board.fill(0);
      this.kings = [-1, -1];
      this.stack = [];
      for (let i = 0; i < 8; i++) {
        const rank = 7 - i;
        let file = 0;
        for (const ch of rows[i]) {
          if (ch >= '1' && ch <= '8') { file += ch.charCodeAt(0) - 48; continue; }
          const lower = ch.toLowerCase();
          const t = PIECE_CHARS.indexOf(lower);
          if (t < 1 || file > 7) throw new Error('Hibás FEN: ' + fen);
          const c = ch === lower ? BLACK : WHITE;
          const s = rank * 16 + file;
          this.board[s] = mk(t, c);
          if (t === KING) this.kings[c] = s;
          file++;
        }
        if (file !== 8) throw new Error('Hibás FEN: ' + fen);
      }
      if (this.kings[0] < 0 || this.kings[1] < 0) throw new Error('Hiányzó király: ' + fen);
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      const cs = parts[2] || '-';
      this.castling = 0;
      if (cs.includes('K') && this.board[0x04] === mk(KING, WHITE) && this.board[0x07] === mk(ROOK, WHITE)) this.castling |= WK;
      if (cs.includes('Q') && this.board[0x04] === mk(KING, WHITE) && this.board[0x00] === mk(ROOK, WHITE)) this.castling |= WQ;
      if (cs.includes('k') && this.board[0x74] === mk(KING, BLACK) && this.board[0x77] === mk(ROOK, BLACK)) this.castling |= BK;
      if (cs.includes('q') && this.board[0x74] === mk(KING, BLACK) && this.board[0x70] === mk(ROOK, BLACK)) this.castling |= BQ;
      this.ep = (parts[3] && /^[a-h][36]$/.test(parts[3])) ? sqIndex(parts[3]) : -1;
      this.halfmove = parseInt(parts[4] || '0', 10) || 0;
      this.fullmove = parseInt(parts[5] || '1', 10) || 1;
    }

    fen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 16 + f];
          if (!p) { empty++; continue; }
          if (empty) { s += empty; empty = 0; }
          const ch = PIECE_CHARS[typeOf(p)];
          s += colorOf(p) === WHITE ? ch.toUpperCase() : ch;
        }
        if (empty) s += empty;
        if (r) s += '/';
      }
      let c = '';
      if (this.castling & WK) c += 'K';
      if (this.castling & WQ) c += 'Q';
      if (this.castling & BK) c += 'k';
      if (this.castling & BQ) c += 'q';
      return `${s} ${this.turn ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.halfmove} ${this.fullmove}`;
    }

    /* Ismétlés-figyeléshez: állás + lépő fél + sáncjog + (csak valóban üthető) en passant. */
    key() {
      const f = this.fen().split(' ');
      let ep = '-';
      if (this.ep >= 0 && this.legalMoves().some(m => m.flags & F_EP)) ep = f[3];
      return `${f[0]} ${f[1]} ${f[2]} ${ep}`;
    }

    clone() { return new Position(this.fen()); }

    pieceAt(name) { return this.board[sqIndex(name)]; }

    isAttacked(sq, by) {
      const b = this.board;
      let s;
      if (by === WHITE) {
        const wp = mk(PAWN, WHITE);
        s = sq - 15; if (onBoard(s) && b[s] === wp) return true;
        s = sq - 17; if (onBoard(s) && b[s] === wp) return true;
      } else {
        const bp = mk(PAWN, BLACK);
        s = sq + 15; if (onBoard(s) && b[s] === bp) return true;
        s = sq + 17; if (onBoard(s) && b[s] === bp) return true;
      }
      const kn = mk(KNIGHT, by);
      for (let i = 0; i < 8; i++) { s = sq + KNIGHT_D[i]; if (onBoard(s) && b[s] === kn) return true; }
      const kg = mk(KING, by);
      for (let i = 0; i < 8; i++) { s = sq + KING_D[i]; if (onBoard(s) && b[s] === kg) return true; }
      const bi = mk(BISHOP, by), ro = mk(ROOK, by), qu = mk(QUEEN, by);
      for (let i = 0; i < 4; i++) {
        const d = BISHOP_D[i];
        s = sq + d;
        while (onBoard(s)) { const p = b[s]; if (p) { if (p === bi || p === qu) return true; break; } s += d; }
      }
      for (let i = 0; i < 4; i++) {
        const d = ROOK_D[i];
        s = sq + d;
        while (onBoard(s)) { const p = b[s]; if (p) { if (p === ro || p === qu) return true; break; } s += d; }
      }
      return false;
    }

    inCheck(color) {
      const c = color === undefined ? this.turn : color;
      return this.isAttacked(this.kings[c], c ^ 1);
    }

    /* Álszabályos lépések (a király sakkban hagyását nem szűri). capsOnly: ütések + átváltozások. */
    genMoves(capsOnly) {
      const moves = [];
      const b = this.board, us = this.turn, them = us ^ 1;
      const add = (from, to, piece, captured, flags, promo) => {
        moves.push({ from, to, piece, captured, flags, promo: promo || 0 });
      };
      const addPromos = (from, to, piece, captured) => {
        const fl = F_PROMO | (captured ? F_CAPTURE : 0);
        add(from, to, piece, captured, fl, mk(QUEEN, us));
        if (!capsOnly) {
          add(from, to, piece, captured, fl, mk(ROOK, us));
          add(from, to, piece, captured, fl, mk(BISHOP, us));
          add(from, to, piece, captured, fl, mk(KNIGHT, us));
        }
      };
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s];
        if (!p || colorOf(p) !== us) continue;
        const t = typeOf(p);
        if (t === PAWN) {
          const fwd = us === WHITE ? 16 : -16;
          const r = s >> 4;
          const startRank = us === WHITE ? 1 : 6;
          const preRank = us === WHITE ? 6 : 1;
          const to = s + fwd;
          if (onBoard(to) && !b[to]) {
            if (r === preRank) addPromos(s, to, p, 0);
            else if (!capsOnly) {
              add(s, to, p, 0, 0);
              if (r === startRank && !b[to + fwd]) add(s, to + fwd, p, 0, F_DOUBLE);
            }
          }
          for (const dc of [fwd - 1, fwd + 1]) {
            const c = s + dc;
            if (!onBoard(c)) continue;
            const q = b[c];
            if (q && colorOf(q) === them) {
              if (r === preRank) addPromos(s, c, p, q);
              else add(s, c, p, q, F_CAPTURE);
            } else if (!q && c === this.ep) {
              add(s, c, p, mk(PAWN, them), F_CAPTURE | F_EP);
            }
          }
        } else if (t === KNIGHT || t === KING) {
          const D = t === KNIGHT ? KNIGHT_D : KING_D;
          for (let i = 0; i < 8; i++) {
            const to = s + D[i];
            if (!onBoard(to)) continue;
            const q = b[to];
            if (!q) { if (!capsOnly) add(s, to, p, 0, 0); }
            else if (colorOf(q) === them) add(s, to, p, q, F_CAPTURE);
          }
          if (t === KING && !capsOnly) this._genCastles(s, p, add);
        } else {
          const D = t === BISHOP ? BISHOP_D : t === ROOK ? ROOK_D : KING_D;
          for (let i = 0; i < D.length; i++) {
            const d = D[i];
            let to = s + d;
            while (onBoard(to)) {
              const q = b[to];
              if (!q) { if (!capsOnly) add(s, to, p, 0, 0); }
              else { if (colorOf(q) === them) add(s, to, p, q, F_CAPTURE); break; }
              to += d;
            }
          }
        }
      }
      return moves;
    }

    _genCastles(s, p, add) {
      const b = this.board, us = this.turn, them = us ^ 1;
      if (us === WHITE && s === 0x04) {
        if ((this.castling & WK) && !b[0x05] && !b[0x06] && b[0x07] === mk(ROOK, WHITE) &&
          !this.isAttacked(0x04, them) && !this.isAttacked(0x05, them) && !this.isAttacked(0x06, them)) add(0x04, 0x06, p, 0, F_CASTLE);
        if ((this.castling & WQ) && !b[0x03] && !b[0x02] && !b[0x01] && b[0x00] === mk(ROOK, WHITE) &&
          !this.isAttacked(0x04, them) && !this.isAttacked(0x03, them) && !this.isAttacked(0x02, them)) add(0x04, 0x02, p, 0, F_CASTLE);
      } else if (us === BLACK && s === 0x74) {
        if ((this.castling & BK) && !b[0x75] && !b[0x76] && b[0x77] === mk(ROOK, BLACK) &&
          !this.isAttacked(0x74, them) && !this.isAttacked(0x75, them) && !this.isAttacked(0x76, them)) add(0x74, 0x76, p, 0, F_CASTLE);
        if ((this.castling & BQ) && !b[0x73] && !b[0x72] && !b[0x71] && b[0x70] === mk(ROOK, BLACK) &&
          !this.isAttacked(0x74, them) && !this.isAttacked(0x73, them) && !this.isAttacked(0x72, them)) add(0x74, 0x72, p, 0, F_CASTLE);
      }
    }

    make(m) {
      const b = this.board, us = this.turn;
      this.stack.push({ m, castling: this.castling, ep: this.ep, half: this.halfmove, full: this.fullmove });
      b[m.to] = m.promo ? m.promo : m.piece;
      b[m.from] = 0;
      if (m.flags & F_EP) b[us === WHITE ? m.to - 16 : m.to + 16] = 0;
      if (m.flags & F_CASTLE) {
        if (m.to === m.from + 2) { b[m.from + 1] = b[m.from + 3]; b[m.from + 3] = 0; }
        else { b[m.from - 1] = b[m.from - 4]; b[m.from - 4] = 0; }
      }
      if (typeOf(m.piece) === KING) this.kings[us] = m.to;
      this.castling &= CASTLE_MASK[m.from] & CASTLE_MASK[m.to];
      this.ep = (m.flags & F_DOUBLE) ? (m.from + m.to) >> 1 : -1;
      this.halfmove = (typeOf(m.piece) === PAWN || m.captured) ? 0 : this.halfmove + 1;
      if (us === BLACK) this.fullmove++;
      this.turn = us ^ 1;
    }

    undo() {
      const u = this.stack.pop();
      const m = u.m;
      this.turn ^= 1;
      const us = this.turn, b = this.board;
      b[m.from] = m.piece;
      if (m.flags & F_EP) { b[m.to] = 0; b[us === WHITE ? m.to - 16 : m.to + 16] = m.captured; }
      else b[m.to] = m.captured;
      if (m.flags & F_CASTLE) {
        if (m.to === m.from + 2) { b[m.from + 3] = b[m.from + 1]; b[m.from + 1] = 0; }
        else { b[m.from - 4] = b[m.from - 1]; b[m.from - 1] = 0; }
      }
      if (typeOf(m.piece) === KING) this.kings[us] = m.from;
      this.castling = u.castling; this.ep = u.ep; this.halfmove = u.half; this.fullmove = u.full;
    }

    makeNull() {
      this.stack.push({ m: null, castling: this.castling, ep: this.ep, half: this.halfmove, full: this.fullmove });
      this.ep = -1;
      this.turn ^= 1;
    }

    undoNull() {
      const u = this.stack.pop();
      this.turn ^= 1;
      this.castling = u.castling; this.ep = u.ep; this.halfmove = u.half; this.fullmove = u.full;
    }

    legalMoves() {
      const out = [];
      const us = this.turn;
      for (const m of this.genMoves(false)) {
        this.make(m);
        if (!this.isAttacked(this.kings[us], us ^ 1)) out.push(m);
        this.undo();
      }
      return out;
    }

    /* Egy bábu által támadott mezők (védett saját bábuk mezői is). */
    attacksFrom(s) {
      const p = this.board[s];
      const out = [];
      if (!p) return out;
      const t = typeOf(p), c = colorOf(p);
      if (t === PAWN) {
        for (const d of (c === WHITE ? [15, 17] : [-15, -17])) if (onBoard(s + d)) out.push(s + d);
      } else if (t === KNIGHT || t === KING) {
        for (const d of (t === KNIGHT ? KNIGHT_D : KING_D)) if (onBoard(s + d)) out.push(s + d);
      } else {
        const D = t === BISHOP ? BISHOP_D : t === ROOK ? ROOK_D : KING_D;
        for (const d of D) {
          let to = s + d;
          while (onBoard(to)) { out.push(to); if (this.board[to]) break; to += d; }
        }
      }
      return out;
    }

    uci(m) {
      return sqName(m.from) + sqName(m.to) + (m.promo ? ' pnbrqk'[typeOf(m.promo)] : '');
    }

    moveFromUci(u) {
      if (!u || u.length < 4) return null;
      const from = sqIndex(u.slice(0, 2)), to = sqIndex(u.slice(2, 4));
      const pr = u.length > 4 ? ' pnbrqk'.indexOf(u[4]) : 0;
      for (const m of this.legalMoves()) {
        if (m.from === from && m.to === to && (!m.promo || typeOf(m.promo) === (pr || QUEEN))) return m;
      }
      return null;
    }

    /* Gyerekbarát lépésleírás: bábu-képecske, honnan → hova (ütésnél ×), sakk/matt kiírva. */
    simpleText(m) {
      const fig = (colorOf(m.piece) === WHITE ? FIG_W : FIG_B)[typeOf(m.piece)] + '\uFE0E';
      let s;
      if (m.flags & F_CASTLE) s = fig + ' ' + (m.to > m.from ? LOC.castleShort : LOC.castleLong);
      else s = `${fig} ${sqName(m.from)}${m.captured ? '×' : '→'}${sqName(m.to)}`;
      if (m.promo) s += ' ' + LOC.promo[typeOf(m.promo)];
      this.make(m);
      if (this.inCheck()) s += this.legalMoves().length ? LOC.check : LOC.mate;
      this.undo();
      return s;
    }

    san(m, lang, legal) {
      if (NOTATION === 'simple' && lang !== 'en') return this.simpleText(m);
      const L = lang === 'en' ? EN_LETTERS : LOC.letters;
      let s;
      if (m.flags & F_CASTLE) {
        const o = lang === 'en' ? 'O' : '0';
        s = m.to > m.from ? `${o}-${o}` : `${o}-${o}-${o}`;
      } else {
        const t = typeOf(m.piece);
        if (t === PAWN) {
          s = m.captured ? FILES[m.from & 7] + 'x' + sqName(m.to) : sqName(m.to);
          if (m.promo) s += '=' + L[typeOf(m.promo)];
        } else {
          s = L[t];
          const all = legal || this.legalMoves();
          const amb = all.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
          if (amb.length) {
            const sameFile = amb.some(o => (o.from & 7) === (m.from & 7));
            const sameRank = amb.some(o => (o.from >> 4) === (m.from >> 4));
            if (!sameFile) s += FILES[m.from & 7];
            else if (!sameRank) s += String((m.from >> 4) + 1);
            else s += sqName(m.from);
          }
          if (m.captured) s += 'x';
          s += sqName(m.to);
        }
      }
      this.make(m);
      if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
      this.undo();
      return s;
    }

    /* Van-e a `color` félnek elég anyaga a mattadáshoz (idő lejártakor számít)? */
    hasMatingMaterial(color) {
      let knights = 0, bishops = 0, bishopColors = 0;
      let pawnsOrKnights = false, opposingBlocker = false;
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = this.board[s];
        if (!p) continue;
        const t = typeOf(p);
        if (t === BISHOP) bishopColors |= 1 << (((s >> 4) + (s & 7)) & 1);
        if (t === PAWN || t === KNIGHT) pawnsOrKnights = true;
        if (colorOf(p) === color) {
          if (t === PAWN || t === ROOK || t === QUEEN) return true;
          if (t === KNIGHT) knights++;
          if (t === BISHOP) bishops++;
        } else if (t !== KING && t !== QUEEN) opposingBlocker = true;
      }
      if (knights) return knights + bishops >= 2 || opposingBlocker;
      return bishops > 0 && (bishopColors === 3 || pawnsOrKnights);
    }

    insufficientMaterial() {
      const minors = [[], []];
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = this.board[s];
        if (!p) continue;
        const t = typeOf(p);
        if (t === PAWN || t === ROOK || t === QUEEN) return false;
        if (t === KNIGHT || t === BISHOP) minors[colorOf(p)].push({ t, sc: ((s >> 4) + (s & 7)) & 1 });
      }
      const total = minors[0].length + minors[1].length;
      if (total <= 1) return true;
      const all = minors[0].concat(minors[1]);
      if (all.every(x => x.t === BISHOP) && all.every(x => x.sc === all[0].sc)) return true;
      return false;
    }

    /* Játszma állapota. repCount: hányszor fordult elő a mostani állás. */
    status(repCount) {
      const legal = this.legalMoves();
      if (!legal.length) {
        if (this.inCheck()) return { over: true, winner: this.turn ^ 1, reason: 'mate' };
        return { over: true, winner: -1, reason: 'stalemate' };
      }
      if (this.insufficientMaterial()) return { over: true, winner: -1, reason: 'material' };
      if (this.halfmove >= 100) return { over: true, winner: -1, reason: 'fifty' };
      if (repCount >= 3) return { over: true, winner: -1, reason: 'repetition' };
      return { over: false };
    }
  }

  /* ---------------- Értékelés ---------------- */

  const PV = [0, 100, 320, 330, 500, 900, 0];   // keresés értékei
  const MV = [0, 100, 300, 300, 500, 900, 0];   // gyerekbarát anyagérték (gyalog 1, könnyűtiszt 3...)

  const PST = [null,
    [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20]
  ];
  const KING_MID = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
  const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

  const pstIndex = (s, c) => c === WHITE ? (7 - (s >> 4)) * 8 + (s & 7) : (s >> 4) * 8 + (s & 7);

  /* Pozíciós értékelés a lépő fél szemszögéből (centigyalog). */
  function evaluate(pos) {
    const b = pos.board;
    let score = 0;
    const npm = [0, 0], pawns = [0, 0], bishops = [0, 0];
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p) continue;
      const t = typeOf(p), c = colorOf(p);
      if (t === KING) continue;
      const v = PV[t] + PST[t][pstIndex(s, c)];
      if (t === PAWN) pawns[c]++; else npm[c] += PV[t];
      if (t === BISHOP) bishops[c]++;
      score += c === WHITE ? v : -v;
    }
    const endgame = npm[0] + npm[1] <= 2600;
    for (let c = 0; c < 2; c++) {
      const ks = pos.kings[c];
      const kv = (endgame ? KING_END : KING_MID)[pstIndex(ks, c)];
      score += c === WHITE ? kv : -kv;
      if (bishops[c] >= 2) score += c === WHITE ? 30 : -30;
      // „mop-up”: magányos király ellen szélre szorítás, királyok közelítése
      const o = c ^ 1;
      if (npm[o] === 0 && pawns[o] === 0 && npm[c] >= 500) {
        const lk = pos.kings[o], wk = pos.kings[c];
        const lf = lk & 7, lr = lk >> 4;
        const centerDist = Math.max(3 - lf, lf - 4) + Math.max(3 - lr, lr - 4);
        const kd = Math.abs((wk & 7) - lf) + Math.abs((wk >> 4) - lr);
        const bonus = 10 * centerDist + 4 * (14 - kd);
        score += c === WHITE ? bonus : -bonus;
      }
    }
    return pos.turn === WHITE ? score : -score;
  }

  /* Csak anyag (gyalog=100, könnyűtiszt=300, bástya=500, vezér=900), a lépő fél szemszögéből. */
  function evalMaterial(pos) {
    const b = pos.board;
    let score = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p) continue;
      score += colorOf(p) === WHITE ? MV[typeOf(p)] : -MV[typeOf(p)];
    }
    return pos.turn === WHITE ? score : -score;
  }

  /* ---------------- Keresés ---------------- */

  const MATE = 100000;
  const INF = 1000000;

  class Search {
    constructor(pos, opts) {
      opts = opts || {};
      this.pos = pos;
      this.evalFn = opts.material ? evalMaterial : evaluate;
      this.vals = opts.material ? MV : PV;
      this.useQ = opts.useQ !== false;
      this.deadline = opts.timeMs ? Date.now() + opts.timeMs : Infinity;
      this.maxNodes = opts.maxNodes || Infinity;
      this.nodes = 0;
      this.stop = false;
      this.killers = [];
    }

    tick() {
      if ((++this.nodes & 1023) === 0 && (Date.now() > this.deadline || this.nodes > this.maxNodes)) this.stop = true;
      return this.stop;
    }

    order(moves, ply) {
      const k = this.killers[ply];
      const V = this.vals;
      for (const m of moves) {
        let sc = 0;
        if (m.captured) sc = 100000 + V[typeOf(m.captured)] * 10 - V[typeOf(m.piece)];
        else if (m.promo) sc = 90000 + V[typeOf(m.promo)];
        else if (k && k.from === m.from && k.to === m.to) sc = 80000;
        m._s = sc;
      }
      moves.sort((a, b) => b._s - a._s);
      return moves;
    }

    quiesce(alpha, beta, qply, ply) {
      if (this.tick()) return 0;
      const pos = this.pos;
      const us0 = pos.turn;
      if (qply < 6 && pos.isAttacked(pos.kings[us0], us0 ^ 1)) {
        // sakkban nincs „állva maradás”: minden kivédést megnézünk, így a matt is látszik
        let best = -INF, legal = 0;
        for (const m of this.order(pos.genMoves(false), 63)) {
          pos.make(m);
          if (pos.isAttacked(pos.kings[us0], us0 ^ 1)) { pos.undo(); continue; }
          legal++;
          const sc = -this.quiesce(-beta, -alpha, qply + 1, ply + 1);
          pos.undo();
          if (this.stop) return 0;
          if (sc > best) best = sc;
          if (sc > alpha) alpha = sc;
          if (alpha >= beta) break;
        }
        return legal ? best : -MATE + ply;
      }
      const stand = this.evalFn(pos);
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (qply > 12) return stand;
      const moves = this.order(pos.genMoves(true), 63);
      const us = pos.turn;
      let best = stand;
      for (const m of moves) {
        pos.make(m);
        if (pos.isAttacked(pos.kings[us], us ^ 1)) { pos.undo(); continue; }
        const sc = -this.quiesce(-beta, -alpha, qply + 1, ply + 1);
        pos.undo();
        if (this.stop) return 0;
        if (sc > best) best = sc;
        if (sc >= beta) return sc;
        if (sc > alpha) alpha = sc;
      }
      return best;
    }

    negamax(depth, alpha, beta, ply) {
      const pos = this.pos;
      const us = pos.turn;
      const inChk = pos.isAttacked(pos.kings[us], us ^ 1);
      if (pos.halfmove >= 100) return (inChk && pos.legalMoves().length === 0) ? -MATE + ply : 0;
      if (ply > 0 && pos.stack.length && pos.stack[pos.stack.length - 1].m && pos.stack[pos.stack.length - 1].m.captured && pos.insufficientMaterial()) return 0;
      if (inChk && ply < 10) depth++;
      if (depth <= 0) return this.useQ ? this.quiesce(alpha, beta, 0, ply) : this.evalFn(pos);
      if (this.tick()) return 0;
      const moves = this.order(pos.genMoves(false), ply);
      let legal = 0, best = -INF;
      for (const m of moves) {
        pos.make(m);
        if (pos.isAttacked(pos.kings[us], us ^ 1)) { pos.undo(); continue; }
        legal++;
        const sc = -this.negamax(depth - 1, -beta, -alpha, ply + 1);
        pos.undo();
        if (this.stop) return 0;
        if (sc > best) best = sc;
        if (sc > alpha) alpha = sc;
        if (alpha >= beta) {
          if (!m.captured) this.killers[ply] = m;
          break;
        }
      }
      if (!legal) return inChk ? -MATE + ply : 0;
      return best;
    }

    /* Egy gyökérlépés értéke (a lépő fél szemszögéből) az adott ablakkal. */
    moveValue(m, depth, alpha, beta) {
      if (alpha === undefined) alpha = -INF;
      if (beta === undefined) beta = INF;
      this.pos.make(m);
      const v = -this.negamax(depth - 1, -beta, -alpha, 1);
      this.pos.undo();
      return v;
    }
  }

  /* Szabad játék: az ellenfél egyetlen ütéssel legalább egy bástyát nyerne?
     Az előző ütésünket, az átváltozást és a közvetlen visszaütést is beszámítjuk. */
  const gainOf = m => MV[typeOf(m.captured)] + (m.promo ? MV[typeOf(m.promo)] - 100 : 0);
  function givesAway(pos, m) {
    pos.make(m);
    const loss = pos.legalMoves().some(r => {
      const net = gainOf(r) - gainOf(m);
      if (net < 500) return false;
      pos.make(r);
      const repay = pos.legalMoves().some(t => t.to === r.to && net - gainOf(t) < 500);
      pos.undo();
      return !repay;
    });
    pos.undo();
    return loss;
  }

  /* Figyelmetlen körben csak a pillanatnyi állást nézzük. A közvetlen mattot
     felismerjük. Ha minden lépés anyagot veszít, megtartjuk az eredeti választást. */
  function simpleChoice(pos, legal, rng, guard, original) {
    const ranked = legal.map(move => {
      pos.make(move);
      const score = pos.legalMoves().length ? -evaluate(pos) : pos.inCheck() ? MATE - 1 : 0;   // a patt döntetlen, nem előny
      pos.undo();
      return { move, score };
    }).sort((a, b) => b.score - a.score);
    if (ranked[0].score >= MATE - 1) return ranked[0];
    if (!original) {
      const choices = ranked.slice(0, 6).filter(r => r.score >= ranked[0].score - 180);
      original = choices[Math.floor(rng() * choices.length)];
      if (!guard || !givesAway(pos, original.move)) return original;
    }
    return ranked.find(r => r.move !== original.move && !givesAway(pos, r.move)) || original;
  }

  /* Gépi lépésválasztás.
     opts: depth, timeMs, material, useQ, noise (centigyalog zaj), randomChance, rng,
     slip (figyelmetlenség esélye), queenGuard (nagy anyagvesztés kerülése) */
  function think(pos, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const legal = pos.legalMoves();
    if (!legal.length) return null;
    if (legal.length === 1) return { move: legal[0], score: 0 };
    if (opts.slip && rng() < opts.slip) return simpleChoice(pos, legal, rng, opts.queenGuard);
    const result = searchChoice(pos, opts, rng, opts.queenGuard ? legal.slice() : legal);
    if (!opts.queenGuard || Math.abs(result.score) > MATE / 2 || !givesAway(pos, result.move)) return result;
    return simpleChoice(pos, legal, rng, true, result);
  }

  function searchChoice(pos, opts, rng, legal) {
    if (opts.randomChance && rng() < opts.randomChance) {
      return { move: legal[Math.floor(rng() * legal.length)], score: 0, random: true };
    }
    const S = new Search(pos, opts);
    const depth = opts.depth || 3;
    if (opts.noise > 0) {
      let best = null;
      S.order(legal, 0);
      for (const m of legal) {
        let v = S.moveValue(m, depth);
        if (S.stop) break;
        v += (rng() * 2 - 1) * opts.noise;
        if (!best || v > best.score) best = { move: m, score: v };
      }
      return best || { move: legal[0], score: 0 };
    }
    let best = null;
    let order = S.order(legal.slice(), 0);
    for (let d = 1; d <= depth; d++) {
      let alpha = -INF, iterBest = null, complete = true;
      for (const m of order) {
        const v = S.moveValue(m, d, alpha, INF);
        if (S.stop) { complete = false; break; }
        if (!iterBest || v > iterBest.score) iterBest = { move: m, score: v, depth: d };
        if (v > alpha) alpha = v;
      }
      if (!complete) {
        // részleges iteráció: az előző legjobb lépést (a sor elején áll) már ebben a mélységben is végignéztük; ha a most talált legjobb más lépés,
        // az legalább olyan jó (az előző lépés új, mélyebb értéke lehet rosszabb, mint a régi sekély pontszáma – ezért nem a régi pontszámhoz mérjük)
        if (iterBest && best && iterBest.move !== best.move) best = iterBest;
        if (!best) best = iterBest;
        break;
      }
      best = iterBest;
      order = [best.move].concat(order.filter(x => x !== best.move));
      if (Math.abs(best.score) > MATE - 200) break;
    }
    return best || { move: legal[0], score: 0 };
  }

  /* Perft – a lépésgenerálás helyességének tesztjéhez. */
  function perft(pos, depth) {
    if (depth === 0) return 1;
    const us = pos.turn;
    let n = 0;
    for (const m of pos.genMoves(false)) {
      pos.make(m);
      if (!pos.isAttacked(pos.kings[us], us ^ 1)) n += depth === 1 ? 1 : perft(pos, depth - 1);
      pos.undo();
    }
    return n;
  }

  Object.assign(EXP, {
    WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
    F_CAPTURE, F_EP, F_CASTLE, F_DOUBLE, F_PROMO,
    START_FEN, MATE, INF, MV, PV,
    mk, colorOf, typeOf, sqName, sqIndex, onBoard, setNotation, notation: () => NOTATION, setSanLocale, stripCheck,
    Position, Search, evaluate, evalMaterial, think, perft
  });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.SE = window.SE || {}));
