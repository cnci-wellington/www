/* The page of the tutorial videos: the list comes from videos.json. /videos#04 opens video 04. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, L = [], now = '';
  function make(tag, o, kids) { var e = document.createElement(tag); Object.keys(o || {}).forEach(function (k) { if (k === 'text') e.textContent = o[k]; else e.setAttribute(k, o[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function open(id, play) {
    var i = L.findIndex(function (v) { return v.id === id; }); if (i < 0) i = 0; var v = L[i], n = L[i + 1]; now = v.id;
    Array.prototype.forEach.call(document.querySelectorAll('#list a'), function (a) { if (a.dataset.v === v.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    $('t').textContent = v.title; $('s').textContent = v.say; $('no').hidden = true; $('v').src = '/video/' + v.id + '.mp4'; document.title = v.title + ' – HymnShip tutorial videos';
    if (play) { var p = $('v').play(); if (p && p.catch) p.catch(function () { /* the person presses play */ }); }
    $('n').parentNode.hidden = !n; if (n) { $('n').href = '#' + n.id; $('nt').textContent = 'Next: ' + n.title; $('nm').textContent = n.time; }
  }
  $('v').addEventListener('error', function () { if ($('v').getAttribute('src')) $('no').hidden = false; });
  $('list').addEventListener('click', function (e) { var a = e.target.closest('a[data-v]'); if (!a) return; e.preventDefault(); go(a.dataset.v); });
  $('n').addEventListener('click', function (e) { e.preventDefault(); go(this.getAttribute('href').slice(1)); });
  function go(id) { history.pushState(null, '', '#' + id); open(id, true); if (innerWidth <= 1080) document.querySelector('.player').scrollIntoView({ block: 'start' }); }
  addEventListener('popstate', function () { var id = location.hash.slice(1); if (id !== now) open(id); }); addEventListener('hashchange', function () { var id = location.hash.slice(1); if (id !== now) open(id); });
  fetch('/videos.json').then(function (r) { return r.json(); }).then(function (l) {
    L = l; var sec = 0, box = $('list'), was = '', ul;
    L.forEach(function (v) { var t = v.time.split(':'); sec += t[0] * 60 + +t[1]; if (v.group !== was) { was = v.group; box.appendChild(make('h3', { text: was })); ul = box.appendChild(make('ul')); }
      ul.appendChild(make('li', {}, [make('a', { href: '#' + v.id, 'data-v': v.id }, [make('span', { text: v.title }), make('time', { text: v.time })])])); });
    $('sum').textContent = L.length + ' short videos, ' + Math.floor(sec / 60) + ' minutes in all. New to HymnShip? Start with the tour.'; open(location.hash.slice(1));
  }).catch(function () { $('no').textContent = 'The list of videos doesn’t load just now. Check the internet, then open this page again.'; $('no').hidden = false; });
})();
