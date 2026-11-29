/* Sakkedző – felolvasás (a böngésző beépített beszédmotorjával, telepítés és internet nélkül).
   toSpeech(): a buborék szövegéből kimondható szöveget csinál (bábujelek → bábunevek, jelölések szavakkal,
   emoji és címkék nélkül). A hangot a böngésző adja: a nyelvhez illő, lehetőleg az eszközön lévő hangot választjuk. */
(function (EXP) {
  'use strict';
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', times: '×', rarr: '→', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’' };
  const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    return ENT[e.toLowerCase()] !== undefined ? ENT[e.toLowerCase()] : all;
  });

  /* o: { words: [_, gyalog, huszár, futó, bástya, vezér, király] (típus szerint), takes, check, mate, letters: 'HFBVK' vagy '' } */
  function toSpeech(html, o) {
    o = o || {};
    const W = o.words || [];
    let s = String(html === undefined || html === null ? '' : html);
    s = s.replace(/<br\s*\/?>/gi, '. ').replace(/<\/(p|div|li|h\d)>/gi, '. ').replace(/<[^>]*>/g, '');
    s = decode(s);
    // ♔–♟ → bábunév (világos: ♔♕♖♗♘♙, sötét: ♚♛♜♝♞♟)
    s = s.replace(/([♔-♟])︎?/g, (all, ch) => ' ' + (W[[6, 5, 4, 3, 2, 1][(ch.charCodeAt(0) - 0x2654) % 6]] || '') + ' ');
    s = s.replace(/×/g, ' ' + (o.takes || '') + ' ').replace(/[→⇒➜➔]/g, ' ');
    // versenyjelölés (Nf3, Qxf7+, exd5, e8=Q, O-O): a nyelv bábubetűivel
    if (o.letters && o.letters.length === 5) {
      const L = o.letters, cls = '[' + L.replace(/[\\\]^-]/g, '\\$&') + ']';
      const PRE = '(^|\\d\\.|[\\s(\\[„“‘«"\'–—-])', POST = '(?=[\\s.,!?:;)\\]”’»“"\'…—–]|$)';
      const word = P => W[2 + L.indexOf(P)] || '';
      const tail = ck => (ck === '#' ? ' ' + (o.mate || '') : ck === '+' ? ' ' + (o.check || '') : '');
      s = s.replace(new RegExp(PRE + '([0O])-([0O])-([0O])([+#]?)' + POST, 'g'), (all, pre, a, b, c, ck) => pre + ' ' + (o.castleLong || '') + tail(ck) + ' ');
      s = s.replace(new RegExp(PRE + '([0O])-([0O])([+#]?)' + POST, 'g'), (all, pre, a, b, ck) => pre + ' ' + (o.castleShort || '') + tail(ck) + ' ');
      s = s.replace(new RegExp(PRE + '(' + cls + ')([a-h]?[1-8]?)(x?)([a-h][1-8])(=' + cls + ')?([+#]?)' + POST, 'g'), (all, pre, P, dis, x, sq, pr, ck) =>
        pre + ' ' + word(P) + ' ' + dis + ' ' + (x ? (o.takes || '') + ' ' : '') + sq + (pr ? ' ' + word(pr[1]) : '') + tail(ck) + ' ');
      s = s.replace(new RegExp(PRE + '([a-h])x([a-h][1-8])(=' + cls + ')?([+#]?)' + POST, 'g'), (all, pre, f, sq, pr, ck) =>
        pre + ' ' + f + ' ' + (o.takes || '') + ' ' + sq + (pr ? ' ' + word(pr[1]) : '') + tail(ck) + ' ');
      s = s.replace(new RegExp(PRE + '([a-h][1-8])(=' + cls + ')([+#]?)' + POST, 'g'), (all, pre, sq, pr, ck) =>
        pre + ' ' + sq + ' ' + word(pr[1]) + tail(ck) + ' ');
      s = s.replace(new RegExp(PRE + '([a-h][1-8])([+#])' + POST, 'g'), (all, pre, sq, ck) => pre + ' ' + sq + tail(ck) + ' ');
    }
    s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0E\uFE0F\u200D\u20E3\u{2139}]/gu, ' ');
    s = s.replace(/\s+/g, ' ')
      .replace(/\(\s*\)/g, '')
      .replace(/\s+([.,!?:;…])/g, '$1')
      .replace(/([.!?])(\s+\.)+/g, '$1').replace(/([!?])\.(?!\.)/g, '$1')
      .replace(/^[\s.,;:–-]+/, '');
    return s.trim();
  }

  const API = { toSpeech, supported: false };

  if (typeof window !== 'undefined') {
    const synth = window.speechSynthesis;
    API.supported = !!(synth && window.SpeechSynthesisUtterance);
    const BCP = { hu: 'hu-HU', en: 'en-GB', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', pl: 'pl-PL' };
    const warned = {}, bad = {};
    let timer = null, seq = 0, lastKey = '', lastAt = 0;
    API.onNoVoice = null;
    API.text = '';          // a látható buborék kimondható szövege (az újra-felolvasáshoz és a kapcsoló visszakapcsolásához)

    const norm = l => String(l || '').toLowerCase().replace('_', '-');
    // A hangok egyes böngészőkben csak az első lekérdezés után töltődnek be.
    if (API.supported) { try { synth.getVoices(); synth.addEventListener('voiceschanged', () => { /* a lista frissül */ }); } catch (e) { /* */ } }

    /* A nyelvhez illő hang: az eszközön lévő (internet nélkül is működő) hang előnyben, a „bad” listán lévő nem. */
    function pick(code) {
      const vs = synth.getVoices() || [];
      const want = norm(BCP[code] || code);
      const m = vs.filter(v => norm(v.lang).slice(0, 2) === code && !bad[v.voiceURI || v.name]);
      if (!m.length) return { voice: null, known: vs.length > 0 };
      const score = v => (v.localService ? 5 : 0) + (norm(v.lang) === want ? 4 : 0) + (/natural|neural/i.test(v.name) ? 1 : 0) + (v.default ? 1 : 0);
      m.sort((a, b) => score(b) - score(a));
      return { voice: m[0], known: true };
    }
    /* A nyelvhez talált hangok (a szülői „Nincs hang?” súgóhoz). */
    API.voicesFor = function (code) {
      if (!API.supported) return [];
      return (synth.getVoices() || []).filter(v => norm(v.lang).slice(0, 2) === code).map(v => ({ name: v.name, lang: v.lang, local: !!v.localService }));
    };
    API.stop = function () {
      clearTimeout(timer); timer = null; seq++;
      lastKey = ''; lastAt = 0;
      if (synth) { try { synth.cancel(); } catch (e) { /* */ } }
    };
    API.clear = function () { API.stop(); API.text = ''; };

    /* Mondatokra bontás: a sorszám („1.”) nem mondathatár; a hosszú mondatot vesszőnél is vágjuk
       (a hosszú szöveget egyes böngészők félbehagyják). */
    function chunks(plain) {
      plain = plain.replace(/\s+/g, ' ');
      const raw = (plain.match(/.+?(?:[.!?…]+(?=\s|$)|$)/g) || [plain]).map(x => x.trim()).filter(Boolean);
      const merged = [];
      raw.forEach(x => { if (merged.length && /(^|\s)\d+\.$/.test(merged[merged.length - 1])) merged[merged.length - 1] += ' ' + x; else merged.push(x); });
      const out = [];
      merged.forEach(x => {
        while (x.length > 170) {
          let k = x.lastIndexOf(', ', 160);
          if (k < 60) k = x.lastIndexOf(' ', 160);
          if (k < 60) break;
          out.push(x.slice(0, k + 1).trim()); x = x.slice(k + 1).trim();
        }
        if (x) out.push(x);
      });
      return out;
    }

    function talk(plain, code, mine) {
      if (mine !== seq) return;
      const { voice, known } = pick(code);
      if (!voice && known) {        // ehhez a nyelvhez nincs hang az eszközön: inkább néma, mint idegen kiejtéssel érthetetlen
        if (!warned[code]) { warned[code] = true; if (API.onNoVoice) API.onNoVoice(code); }
        return;
      }
      chunks(plain).forEach((p, i) => {
        const u = new window.SpeechSynthesisUtterance(p);
        u.lang = BCP[code] || code;
        if (voice) u.voice = voice;
        u.rate = 0.9;
        // ha az internetes hang nem szólal meg, egyszer újra próbáljuk helyi hanggal
        if (i === 0 && voice && !voice.localService) u.onerror = ev => {
          if (mine === seq && ev && ev.error !== 'canceled' && ev.error !== 'interrupted') { bad[voice.voiceURI || voice.name] = true; try { synth.cancel(); } catch (e) { /* */ } setTimeout(() => talk(plain, code, mine), 60); }
        };
        synth.speak(u);
      });
    }

    /* A szöveg felolvasása. force: a gyerek kattintására azonnal (a böngészők csak így engedik, iOS-en különösen);
       egyébként rövid késleltetéssel, hogy a gyors egymásutánból csak az utolsó szöveg szóljon. */
    API.say = function (plain, code, force) {
      if (!API.supported) return;
      plain = String(plain || '').trim();
      API.text = plain;
      if (!plain) { API.stop(); return; }
      const key = code + '\u0000' + plain, now = Date.now();
      if (!force && key === lastKey && now - lastAt < 1500) return;
      clearTimeout(timer);
      const mine = ++seq;
      lastKey = key; lastAt = now;
      const run = () => {
        try {
          if (synth.paused) synth.resume();
          if (synth.speaking) { synth.cancel(); setTimeout(() => talk(plain, code, mine), 60); }
          else { if (synth.pending) synth.cancel(); talk(plain, code, mine); }
        } catch (e) { /* a felolvasás nem lehet fontosabb a programnál */ }
      };
      if (force) run(); else timer = setTimeout(run, 150);
    };
    try { window.addEventListener('pagehide', API.stop); } catch (e) { /* */ }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else (window.SE = window.SE || {}).Speak = API;
})();
