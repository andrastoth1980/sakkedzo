/* Web Worker: a gép gondolkodása külön szálon fut, így a felület közben nem fagy (telefonon sem).
   A build ezt az engine.js után fűzi össze, és szövegként (SE.WORKER_SRC) építi be az oldalba; az app Blob-URL-ből indítja.
   Üzenet be: { id, fen, cfg } – üzenet ki: { id, uci, score }. */
(function () {
  if (typeof self === 'undefined' || typeof self.postMessage !== 'function') return;
  self.onmessage = function (e) {
    const d = e.data || {};
    let uci = null, score = 0;
    try {
      const pos = new self.SE.Position(d.fen);
      const r = self.SE.think(pos, d.cfg || {});
      if (r && r.move) { uci = pos.uci(r.move); score = r.score || 0; }
    } catch (err) {
      self.postMessage({ id: d.id, error: String(err && err.message || err) });
      return;
    }
    self.postMessage({ id: d.id, uci, score });
  };
})();
