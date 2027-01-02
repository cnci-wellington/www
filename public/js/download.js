/* The download buttons find the newest HymnShip by themselves: they ask GitHub which files its latest release has, and how
   big they are. So a new version needs no change on this website. Without an answer (no internet, or GitHub is busy) every
   button opens the page of the latest release on GitHub instead. */
(function () {
  var REPO = 'HymnShip/Software';
  var KIND = { windows: /^HymnShip-Setup-[\d.]+\.exe$/i, macapple: /^HymnShip-[\d.]+-Mac-Apple-chip\.dmg$/i, macintel: /^HymnShip-[\d.]+-Mac-Intel\.dmg$/i, linux: /^hymnship_[\d.]+_amd64\.deb$/i, web: /^HymnShip-[\d.]+-Web\.zip$/i };
  var NAME = { windows: 'Windows', macapple: 'Mac with an Apple chip', macintel: 'Mac with an Intel chip', linux: 'Linux', web: 'the web app' };
  var all = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };
  // what this device is: the large button at the top says so
  var ua = navigator.userAgent, phone = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var os = phone || /CrOS/.test(ua) ? '' : /Windows/i.test(ua) ? 'windows' : /Macintosh|Mac OS X/.test(ua) ? 'mac' : /Linux|X11/.test(ua) ? 'linux' : '';
  all('[data-main]').forEach(function (a) {
    if (os === 'windows' || os === 'linux') { a.dataset.get = os; a.textContent = 'Download for ' + NAME[os]; }
    else { a.textContent = os === 'mac' ? 'Download for Mac' : 'Get it for your computer'; a.href = '#download'; delete a.dataset.get; }
  });
  if (phone) all('[data-phone]').forEach(function (e) { e.hidden = false; });
  // The version number in a tag, a title or a file's name ("v1.0.0", "HymnShip 1.0.0", "HymnShip-Setup-1.0.0.exe"), or ''
  function verIn(t) { var m = /(?:^|[^\d.])(\d+\.\d+\.\d+)(?!\d|\.\d)/.exec(String(t || '')); return m ? m[1] : ''; }
  function newer(a, b) { var x = (a || '0.0.0').split('.'), y = (b || '0.0.0').split('.'); for (var i = 0; i < 3; i++) if (+x[i] !== +y[i]) return +x[i] > +y[i]; return false; }
  function show(r) {
    var v = '', files = {}, list = (r && r.assets) || [];
    if (list.length && !list.some(function (f) { return /^hymnship[-_]/i.test(f.name); })) r = null;   // a release from before the name HymnShip
    // of each kind the newest file (an older one may have been left in the release); its number is the version
    if (r) Object.keys(KIND).forEach(function (k) { (r.assets || []).forEach(function (f) { if (KIND[k].test(f.name) && (!files[k] || newer(verIn(f.name), verIn(files[k].name)))) files[k] = f; }); });
    Object.keys(files).forEach(function (k) { if (!v || newer(verIn(files[k].name), v)) v = verIn(files[k].name); });
    if (r && !v) v = verIn(r.tag_name) || verIn(r.name);
    all('[data-get]').forEach(function (a) { var f = files[a.dataset.get]; if (f) a.href = f.browser_download_url; });
    all('[data-size]').forEach(function (e) { var f = files[e.dataset.size]; e.textContent = f && f.size ? (e.dataset.before || '') + Math.round(f.size / 1048576) + ' MB' : ''; });
    if (v) all('[data-version]').forEach(function (e) { e.textContent = 'Version ' + v + ', free for every church.'; });
    var c = document.getElementById('rel');
    if (c) {          // the page /check
      var miss = Object.keys(KIND).filter(function (k) { return !files[k]; }), old = Object.keys(files).filter(function (k) { return verIn(files[k].name) !== v; });
      var ok = !!r && !miss.length && !old.length, d = c.querySelector('div'), add = function (t, x) { var n = document.createElement(t); n.textContent = x; d.appendChild(n); };
      c.className = ok ? 'yes' : 'no'; c.querySelector('b').textContent = ok ? 'Yes' : 'Not yet'; d.textContent = '';
      add('h2', v ? 'The newest HymnShip on GitHub: ' + v : 'The newest HymnShip on GitHub');
      if (!r) add('p', 'GitHub has no release of HymnShip at github.com/' + REPO + ' yet, or it did not answer just now.');
      else if (old.length) add('p', 'The file for ' + old.map(function (k) { return NAME[k] + ' is still ' + verIn(files[k].name); }).join(', for ') + '. Attach the five files of the same version.');
      else if (miss.length) add('p', 'This release has no file for: ' + miss.map(function (k) { return NAME[k]; }).join(', ') + '. Attach the five files as they are: the four installers and the web app’s zip.');
      else add('p', 'All four installers and the web app are attached.');
    }
  }
  fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(show);
})();
