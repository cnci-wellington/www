/* The sign: press a day under the picture, and its letters change. Without this script the sign shows the Sunday service. */
(function () {
  var box = document.getElementById('letters'), week = document.getElementById('week'), hint = document.getElementById('hint');
  if (!box || !week) return;
  hint.hidden = false;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)'), timer = 0;
  function draw(lines) {
    var n = 0;
    box.textContent = '';
    for (var r = 0; r < 3; r++) {
      var row = document.createElement('span'); row.className = 'row';
      String(lines[r] || '').split('').forEach(function (c) {
        var i = document.createElement('i');
        if (c === ' ') i.className = 'gap';
        else { n++; i.textContent = c; i.style.setProperty('--n', n - 1); i.style.setProperty('--y', ((n * 7) % 5 - 2) * .012 + 'em'); i.style.setProperty('--r', ((n * 11) % 7 - 3) * .35 + 'deg'); }
        row.appendChild(i);
      });
      box.appendChild(row);
    }
  }
  week.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    week.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    var lines = JSON.parse(b.dataset.sign);
    clearTimeout(timer);
    if (calm.matches) { box.className = 'letters'; draw(lines); return; }
    box.className = 'letters out';                       // the old letters slide off the board, the new ones are pushed on
    timer = setTimeout(function () { draw(lines); box.className = 'letters in'; timer = setTimeout(function () { box.className = 'letters'; }, 1100); }, 260);
  });
})();
