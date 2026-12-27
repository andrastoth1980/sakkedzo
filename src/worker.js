/* Web Worker: a gép gondolkodása külön szálon fut, így a felület közben nem fagy (telefonon sem).
   A build ezt az engine.js után fűzi össze, és szövegként (SE.WORKER_SRC) építi be az oldalba; az app Blob-URL-ből indítja.
   Üzenet be: { id, fen, cfg } – üzenet ki: { id, uci, score }.
   A külön elemzőben a candidates egy partit, a lesson egy jelöltet kap. */
(function () {
  if (typeof self === 'undefined' || typeof self.postMessage !== 'function') return;
  self.onmessage = function (e) {
    const d = e.data || {};
    let uci = null, score = 0;
    try {
      if (d.task === 'candidates') {
        const candidates = self.SE.lessonCandidates(d.game, d.opts);
        self.postMessage({ id: d.id, task: d.task, candidates });
        return;
      }
      if (d.task === 'lesson') {
        const result = self.SE.proveLesson(d.candidate, d.opts);
        self.postMessage({ id: d.id, task: d.task, ...result });
        return;
      }
      if (d.task != null) throw new Error('Ismeretlen workerfeladat');
      const pos = new self.SE.Position(d.fen);
      const r = self.SE.think(pos, d.cfg || {});
      if (r && r.move) { uci = pos.uci(r.move); score = r.score || 0; }
    } catch (err) {
      self.postMessage({ id: d.id, ...(d.task == null ? {} : { task: d.task }), error: String(err && err.message || err) });
      return;
    }
    self.postMessage({ id: d.id, uci, score });
  };
})();
