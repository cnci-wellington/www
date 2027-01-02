/* The home page: the four slides to try, and the titles and lengths of the videos (from videos.json, so they are written once). */
(function () {
  var all = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); }, tiles = document.querySelector('.tiles');
  function show(b) {
    all('.tile').forEach(function (t) { t.setAttribute('aria-pressed', String(t === b)); });
    all('.slide').forEach(function (s) { s.classList.toggle('on', s.dataset.s === b.dataset.go); });
  }
  if (tiles) {
    tiles.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) show(b); });
    // the arrow keys, as in the app: the slide after it, or the one before
    tiles.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], T = all('.tile'), b = step && T[T.indexOf(document.activeElement) + step];
      if (step) e.preventDefault(); if (b) { b.focus(); show(b); }
    });
  }
  fetch('/videos.json').then(function (r) { return r.json(); }).then(function (L) {
    var sec = 0; L.forEach(function (v) {
      var t = v.time.split(':'); sec += t[0] * 60 + +t[1];
      all('[data-video="' + v.id + '"]').forEach(function (a) { var n = a.querySelector('[data-t]'), c = a.querySelector('time'); if (n) n.textContent = v.title; if (c) c.textContent = v.time; });
    });
    all('[data-count]').forEach(function (e) { e.textContent = L.length; }); all('[data-minutes]').forEach(function (e) { e.textContent = Math.floor(sec / 60); });
  }).catch(function () { /* the page already has them */ });
})();
