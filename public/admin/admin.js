/* The admin page: posts, events, Contact us, Join us. The server checks everything again (admin.js in the main folder). */
import { toHtml, clean, esc, address, times } from '/js/text.js';
import { here, dated, when, dayWords, isDay, DAYS, isTime, ownLines, clock, leaves } from '/js/dates.js';

const app = document.getElementById('app'), $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let all = null;                    // what the server gave: the list of posts and events, the two pages
let open = null;                   // what is being written: { unsaved(), text(): { data, changed } }
const today = () => here().day, base = () => all.ready ? '' : '/draft';
const WORDS = { post: { one: 'post', many: 'Posts', add: 'New post' }, event: { one: 'event', many: 'Events', add: 'New event' } };

// ---- talking to the server
class Problem extends Error { constructor(say, status = 0, more = {}) { super(say); this.status = status; this.more = more; } }
async function ask(path, { method = 'GET', data, file } = {}) {
  let r; try { r = await fetch('/admin/api/' + path, { method, credentials: 'same-origin', ...(file ? { body: file, headers: { 'Content-Type': file.type } } : data ? { body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } } : {}) }); } catch { throw new Problem('The website can’t be reached. Check the internet connection, and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { await signInAgain(); return ask(path, { method, data, file }); }      // what is being written stays where it is
  if (!r.ok) throw new Problem(j.say || 'That didn’t work. Try again in a moment.', r.status, j);
  return j;
}

// ---- small things
let noteTimer; function note(words, bad = false, link = '') {
  let n = $('.note-bar'); if (!n) { n = document.createElement('div'); n.className = 'note-bar'; n.setAttribute('role', 'status'); document.body.append(n); }
  n.className = 'note-bar on' + (bad ? ' bad' : ''); n.innerHTML = `<span>${esc(words)}</span>${link}`; clearTimeout(noteTimer); noteTimer = setTimeout(() => n.classList.remove('on'), bad ? 9000 : 6000);
}
const failed = e => note(e instanceof Problem ? e.message : 'Something went wrong. Try again.', true);
// A question with buttons. Gives back the value of the button, or '' for Escape
function question(html, buttons) {
  return new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'ask-box';
    d.innerHTML = `<form method="dialog">${html}<p class="buttons">${buttons.map(([v, w, c = '']) => `<button value="${v}" class="${c}">${esc(w)}</button>`).join('')}</p></form>`;
    d.addEventListener('close', () => { done(d.returnValue); d.remove(); }); document.body.append(d); d.showModal(); d.input = $('input', d); (d.input || $('button', d)).focus(); question.last = d;
  });
}
// (whoever presses “Save” and goes on at once doesn't have to be asked: it's on its way. What comes of it is waited for)
let saving = null; const leaveIt = async () => { await saving?.catch(() => { }); const go = !open?.unsaved() || await question('<h2>Your text isn’t saved yet</h2><p>If you leave now, the changes are gone.</p>', [['stay', 'Keep writing', 'main'], ['leave', 'Leave without saving']]) === 'leave'; if (go) kept.drop(place); return go; };
addEventListener('beforeunload', e => { if (open?.unsaved()) e.preventDefault(); });

// ---- a text that isn't saved yet is also kept on this phone or computer. A phone closes a page in the background when it needs the
//      room, for its camera say, and doesn't ask: the text was gone. It comes back when the same page is opened again, for 30 days
const KEPT = 'cnci-unsaved:';
const kept = {
  get(at) { try { const x = JSON.parse(localStorage.getItem(KEPT + at)); return x?.data && Date.now() - x.at < 30 * 864e5 ? x : null; } catch { return null; } },
  put(at, x) { try { localStorage.setItem(KEPT + at, JSON.stringify({ ...x, at: Date.now() })); } catch { /* it works without */ } },
  drop(at) { try { localStorage.removeItem(KEPT + at); } catch { } },
  all() { try { return Object.keys(localStorage).filter(k => k.startsWith(KEPT)).map(k => k.slice(KEPT.length)).filter(at => kept.get(at) || kept.drop(at)); } catch { return []; } }
};
const keep = () => { if (!open || !all) return; open.unsaved() ? kept.put(place, open.text()) : kept.drop(place); };
setInterval(keep, 2000); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); addEventListener('pagehide', keep);
const cameBack = x => `<p class="tip back"><span>This isn’t saved yet. It was kept here when the page closed.${x.lost ? ' A picture in it was too old to be kept. Add it again.' : ''}</span><button type="button" class="throw">Throw it away</button></p>`;
const called = at => ({ contact: 'Contact us', join: 'Join us', setup: 'Setup' })[at] || `“${kept.get(at)?.data.title || 'Without a title'}”`;
// (the server cleans up a picture that was added but never saved after a day: then the text comes back without it)
async function stillThere(at) {
  const x = kept.get(at); if (!x) return; const d = x.data, gone = new Set();
  await Promise.all([...new Set([d.picture, ...(d.body || []).map(b => b.img)].filter(Boolean))].map(async id => { try { if ((await fetch('/pictures/' + id, { method: 'HEAD', cache: 'no-store' })).status === 404) gone.add(id); } catch { } }));
  if (gone.size) kept.put(at, { ...x, lost: true, data: { ...d, ...(gone.has(d.picture) ? { picture: '', words: '' } : {}), ...(d.body ? { body: d.body.filter(b => !gone.has(b.img)) } : {}) } });
}
// (what comes back can be thrown away: then the page is as it was saved last)
const throwAway = f => { const b = $('.throw', f); if (b) b.onclick = () => { kept.drop(place); open = null; show(); }; };

// ---- signing in
const form = (again = false) => `<form class="sign-in"><p class="wrong" role="alert"></p>
<label>Username<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<button class="main">${again ? 'Sign in again' : 'Sign in'}</button></form>`;
function wire(f, done) {
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('button', f), w = $('.wrong', f); b.disabled = true; w.textContent = '';
    try { await ask('login', { method: 'POST', data: { username: f.username.value, password: f.password.value } }); done(); }
    catch (x) { w.textContent = x.message; if (x.status === 401) { f.password.value = ''; f.password.focus(); } }
    b.disabled = false;
  });
}
function signIn() {
  open = null; app.innerHTML = `<main class="card"><img src="/img/logo-192.webp" width="84" height="84" alt=""><h1>CNCI Wellington</h1>${form()}</main>`; document.title = 'Admin – CNCI Wellington';
  wire($('form'), start); $('input').focus();
}
let again = null; function signInAgain() {
  if (!all) { signIn(); return new Promise(() => { }); }
  return again ??= new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'ask-box'; d.innerHTML = `<h2>Sign in again</h2><p>You’ve been signed out. Your text is still here.</p>${form(true)}`;
    d.addEventListener('cancel', e => e.preventDefault()); document.body.append(d); d.showModal(); $('input', d).focus();
    wire($('form', d), () => { d.close(); d.remove(); again = null; done(); });
  });
}

// ---- the frame: the menu on the left (on a phone, along the top)
function frame() {
  app.innerHTML = `<header class="side"><p class="church"><img src="/img/logo-192.webp" width="40" height="40" alt=""><b>CNCI Wellington</b></p>
<nav aria-label="Admin"><a href="#posts">Posts</a><a href="#events">Events</a><a href="#registration"><span>Event </span>registration</a><a href="#prayers">Prayer<span> requests</span><em></em></a><a href="#contact">Contact<span> us</span></a><a href="#join">Join<span> us</span></a><a href="#setup">Setup</a></nav>
<p class="foot-links"><a href="${base()}/" target="_blank" rel="noopener">See the website</a><button type="button" class="out">Sign out</button></p></header>
<main class="work"><div class="tips"></div><div class="view"></div></main>`;
  $('.out').onclick = async () => {
    if (!await leaveIt()) return; const l = kept.all();
    if (l.length && await question(`<h2>${l.length > 1 ? 'Some texts aren’t' : esc(called(l[0])) + ' isn’t'} saved yet</h2><p>If you sign out now, ${l.length > 1 ? 'they’re' : 'it’s'} gone.</p>`, [['stay', 'Stay signed in', 'main'], ['leave', 'Sign out anyway', 'red']]) !== 'leave') return;
    open = null; l.forEach(kept.drop); try { await ask('logout', { method: 'POST' }); } catch { } location.hash = ''; location.reload();
  };
  tips = (all.ready ? '' : `<p class="tip">Visitors still see “Our new website is on its way.” You can look at the whole website at <a href="/draft" target="_blank" rel="noopener">${location.host}/draft</a>.</p>`) + (all.short ? '<p class="tip">The password is short, so it’s easy to guess. Choose a longer one on Cloudflare.</p>' : '');
}
async function start() {
  try { all = await ask('all'); } catch (e) { app.innerHTML = `<main class="card"><h1>The admin page didn’t open</h1><p>${esc(e.message)}</p><button class="main" type="button">Try again</button></main>`; $('button').onclick = start; return; }
  frame(); count(all.prayers); show();
}
// How many prayer requests nobody has prayed for yet, next to the word in the menu
const count = n => { const e = $('.side nav em'); e.textContent = n || ''; e.title = n ? `${n} new` : ''; };

// ---- where we are: #posts, #post/new, #post/<id> …
let tips = '', place = ''; async function show() {
  const to = location.hash.slice(1) || 'posts';
  if (to === place && open) return;
  if (!await leaveIt()) { history.replaceState(null, '', '#' + place); return; }
  open = null; place = to; $('.view').onclick = null; const [what, id] = to.split('/'); $('.tips').hidden = !!id;
  $('.tips').innerHTML = tips + kept.all().filter(at => at !== to).map(at => `<p class="tip">${esc(called(at))} isn’t saved yet. <a href="#${esc(at)}">Go on with it</a></p>`).join('');
  $$('.side nav a').forEach(a => a.hash.startsWith('#' + what) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
  try {
    if (what === 'posts' || what === 'events') return list(what.slice(0, -1)); if (what === 'prayers') return await prayers(); if (what === 'registration') return await registration(id);
    await stillThere(to); if (place !== to) return;
    if ((what === 'post' || what === 'event') && id) {
      let item = { kind: what, title: '', body: [], picture: '', words: '', day: what === 'post' ? today() : '', time: '', until_day: '', until_time: '', place: '', shown: false };
      if (id !== 'new') try { item = (await ask('item?id=' + encodeURIComponent(id))).item; } catch (e) { if (e.status !== 404 || !kept.get(to)) throw e; }       // (deleted by somebody else, but what was written last is still here: it becomes a new one)
      if (place === to) write(item); return;
    }
    if (Object.hasOwn(FORMS, what)) return FORMS[what]();
    location.hash = 'posts';
  } catch (e) { failed(e); if (e.status === 404) { all = await ask('all'); location.hash = what + 's'; } }
}
addEventListener('hashchange', () => all && show());

function list(kind) {
  const w = WORDS[kind], t = today(), items = all.items.filter(i => i.kind === kind), later = i => i.shown && kind === 'post' && i.day > t;
  const line = i => `<li><a href="#${kind}/${i.id}"><b>${esc(i.title)}</b><span>${kind === 'post' ? dated(i.day) : esc(when(i, t) + (i.place ? ', ' + i.place : ''))}</span></a><em class="${i.shown ? later(i) ? 'later' : 'on' : ''}">${i.shown ? later(i) ? 'From ' + dayWords(i.day, t) : 'On the website' : 'Draft'}</em></li>`;
  const part = (h, l) => l.length ? `${h ? `<h2>${h}</h2>` : ''}<ul class="items">${l.map(line).join('')}</ul>` : '';
  const gone = i => (i.until_day || i.day) < t;
  $('.view').innerHTML = `<div class="head"><h1>${w.many}</h1><a class="button main" href="#${kind}/new">${w.add}</a></div>${items.length ? kind === 'post' ? part('', items) : part('', items.filter(i => !gone(i)).reverse()) + part('Past events', items.filter(gone)).replace('</h2>', '</h2><p class="small past">An event is deleted by itself one month after it’s over.</p>') || '' : `<p class="empty">${kind === 'post' ? 'There are no posts yet. Write the first one: some news, a thank you, or what the message was about on Sunday.' : 'There are no events yet. Add the first one, such as a special service or a shared meal.'}</p>`}`;
  document.title = w.many + ' – Admin';
}

// ---- what visitors have sent: who has registered for an event, and prayer requests. It is only ever shown here
const dayOf = at => here(new Date(at)).day, moment = at => { const h = here(new Date(at)), t = today(); return `${h.day === t ? 'Today' : dayWords(h.day, t)}, ${clock(h.time)}`; }, exact = at => { const h = here(new Date(at)); return h.day + 'T' + h.time; };
const mail = a => `<a href="mailto:${esc(a)}">${esc(a).replace('@', '@<wbr>')}</a>`, call = n => `<a href="tel:${esc(n.replace(/[^\d+]/g, ''))}">${esc(n)}</a>`;
async function excel(name, columns, rows) {
  const { xlsx } = await import('/admin/xlsx.js'), a = document.createElement('a'); a.href = URL.createObjectURL(xlsx(name, columns, rows)); a.download = `${name} ${today()}.xlsx`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); note('Saved as an Excel file. It’s with your downloads.');
}
const people = n => n === 1 ? '1 person has' : `${n} people have`;

// Everybody who used the form of an event: one table for each event, the next event first. (#registration/<id> goes to one of them)
async function registration(id) {
  const to = place, r = await ask('signups'); if (place !== to) return; let l = r.signups; all.items = r.items;
  const t = today(), over = i => (i.until_day || i.day) < t, of = i => l.filter(p => p.item === i.id), none = '<span class="none">–</span>';
  const row = p => `<tr data-id="${p.id}"><td>${esc(p.name)}</td><td>${p.phone ? call(p.phone) : none}</td><td>${p.email ? mail(p.email) : none}</td><td>${esc(p.address) || none}</td><td class="at">${moment(p.at)}</td><td><button type="button" class="x" title="Delete" aria-label="Delete ${esc(p.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></td></tr>`;
  const table = i => { const a = of(i), done = over(i); return `<section class="of" id="of-${i.id}"><div><h2><a href="#event/${i.id}">${esc(i.title)}</a></h2><p>${esc(when(i, t))}${!done ? '' : a.length ? `. It’s over: this list is deleted on ${dayWords(leaves(i), t)}` : '. It’s over'}</p>${a.length ? `<b>${a.length} registered</b>` : ''}</div>
${a.length ? `<table class="people"><thead><tr><th>Name</th><th>Contact number</th><th>E-mail</th><th>Address</th><th>Registered</th><th><span class="hide">Delete</span></th></tr></thead><tbody>${a.map(row).join('')}</tbody></table>` : `<p class="nobody">${done ? 'Nobody registered.' : i.shown ? 'Nobody has registered yet.' : 'This event is a draft. People can register when it’s on the website.'}</p>`}</section>`; };
  const draw = () => {
    const e = all.items.filter(i => i.kind === 'event' && (i.register === 'form' || of(i).length)), events = [...e.filter(i => !over(i)).reverse(), ...e.filter(over)];
    $('.view').innerHTML = `<div class="head"><h1>Event registration</h1>${l.length ? '<button type="button" class="excel">Save as an Excel file</button>' : ''}</div><p class="lead-in">Only whoever is signed in here can see this. The list of an event is deleted together with the event, one month after it’s over.${l.length ? ' An Excel file that you save isn’t: delete it yourself when you no longer need it.' : ''}</p>
${events.length ? events.map(table).join('') : '<p class="empty">No event has a form yet. Open an <a href="#events">event</a>, tick “Registration required”, and choose “Form”. Everybody who registers then appears here.</p>'}`;
    return events;
  };
  let events = draw(); document.title = 'Event registration – Admin'; if (id) document.getElementById('of-' + id)?.scrollIntoView();
  $('.view').onclick = async x => {
    const b = x.target.closest('button'), tr = b?.closest('tr'), p = tr && l.find(p => p.id === tr.dataset.id); if (!b || place !== to) return;
    try {
      if (b.matches('.excel')) return await excel('Event registration', [['Event', 30], ['Day', 15, 'date'], ['Name', 26], ['Contact number', 19], ['E-mail', 30], ['Address', 36], ['Registered', 23, 'date']], events.flatMap(i => of(i).reverse().map(p => [i.title, i.day, p.name, p.phone, p.email, p.address, exact(p.at)])));
      if (!p || await question(`<h2>Delete ${esc(p.name)} from this list?</h2><p>It’s gone for good, and you can’t get it back.</p>`, [['', 'Keep it', 'main'], ['delete', 'Delete it', 'red']]) !== 'delete') return;
      const n = $$('.people tr[data-id]').indexOf(tr); await ask('signup?id=' + p.id, { method: 'DELETE' }); l = l.filter(x => x !== p); note('Deleted.'); events = draw(); ($$('.people .x')[Math.min(n, l.length - 1)] || $('.view a'))?.focus();
    } catch (e) { failed(e); }
  };
}

async function prayers() {
  let l = (await ask('prayers')).prayers; if (place !== 'prayers') return; const t = today();
  const card = p => `<li data-id="${p.id}"><h3>${esc(p.name)}</h3><p class="when">${moment(p.at)}</p><p class="words">${esc(p.words)}</p>${p.email || p.phone || p.address ? `<p class="can">${[p.email && mail(p.email), p.phone && call(p.phone), p.address && esc(p.address)].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</p>` : ''}
<p class="buttons"><button type="button" class="prayed">${p.done ? 'Back to “New”' : 'Mark as prayed for'}</button><button type="button" class="red">Delete</button><span class="small">Is deleted by itself on ${dayWords(dayOf(p.until), t)}</span></p></li>`;
  const draw = () => {
    const a = l.filter(p => !p.done), b = l.filter(p => p.done), part = (h, l) => l.length ? `<h2>${h}</h2><ul class="prayers">${l.map(card).join('')}</ul>` : '';
    $('.view').innerHTML = `<div class="head"><h1>Prayer requests</h1>${l.length ? '<button type="button" class="excel">Save as an Excel file</button>' : ''}</div><p class="lead-in">Only whoever is signed in here can see them. Each one is deleted by itself after four weeks.${l.length ? ' An Excel file that you save isn’t: delete it yourself when you no longer need it.' : ''}</p>
${l.length ? part('New', a) + part('Prayed for', b) : `<p class="empty">There are no prayer requests right now. When somebody sends one on the <a href="${base()}/prayer" target="_blank" rel="noopener">website</a>, it appears here.</p>`}`;
  };
  draw(); document.title = 'Prayer requests – Admin'; count(l.filter(p => !p.done).length);
  $('.view').onclick = async e => {
    const b = e.target.closest('button'), li = b?.closest('li'), p = li && l.find(p => p.id === li.dataset.id); if (!b || place !== 'prayers') return;
    try {
      if (b.matches('.excel')) return await excel('Prayer requests', [['Received', 23, 'date'], ['Name', 24], ['Prayer request', 72], ['E-mail', 28], ['Phone', 17], ['Address', 30], ['Prayed for', 12], ['Deleted from the website on', 27, 'date']], l.map(p => [exact(p.at), p.name, p.words, p.email, p.phone, p.address, p.done ? 'Yes' : 'No', dayOf(p.until)]));
      if (!p) return; const i = $$('.prayers li').indexOf(li);
      if (b.matches('.prayed')) { count((await ask('prayer', { method: 'POST', data: { id: p.id, done: !p.done } })).prayers); p.done = !p.done; }
      else { if (await question(`<h2>Delete the request from ${esc(p.name)}?</h2><p>It’s gone for good, and you can’t get it back.</p>`, [['', 'Keep it', 'main'], ['delete', 'Delete it', 'red']]) !== 'delete') return; count((await ask('prayer?id=' + p.id, { method: 'DELETE' })).prayers); l = l.filter(x => x !== p); note('Deleted.'); }
      draw(); ($$('.prayers .prayed')[Math.min(i, l.length - 1)] || $('.view a'))?.focus();
    } catch (x) { failed(x); }
  };
}

// ---- the text: typed here as on the page, kept as blocks (js/text.js)
const NARROW = 'P,DIV,SECTION,ARTICLE,BLOCKQUOTE,PRE,TABLE,TBODY,THEAD,TR,TD,TH,ADDRESS,HEADER,FOOTER,MAIN,ASIDE,DL,DT,DD,CENTER,FORM,FIGCAPTION'.split(',');
function blocksOf(root) {
  const out = []; let cur = null;
  const end = () => { if (cur?.length) { let p = []; for (const r of cur) { const bits = r[0].split(/\n\s*\n/); bits.forEach((b, i) => { if (i) { out.push({ p }); p = []; } p.push([b, r[1], r[2]]); }); } out.push({ p }); } cur = null; };
  const runs = (n, m, a, into) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { const t = c.data.replace(/[ \t\r\n\f]+/g, ' ').replace(/\u00a0/g, ' ').replace(/\u200b/g, ''); if (t) into.push([t, m, a]); continue; }
      if (c.nodeType !== 1 || /^(STYLE|SCRIPT|TITLE|META|LINK|BUTTON|INPUT|SVG|TEMPLATE|NOSCRIPT)$/i.test(c.nodeName)) continue;
      if (c.nodeName === 'BR') { into.push(['\n', m, a]); continue; }
      const css = (c.getAttribute('data-css') ?? c.getAttribute('style') ?? '').toLowerCase(), M = new Set(m);
      if (/font-weight:\s*(bold|[6-9]00)/.test(css) || /^(B|STRONG)$/.test(c.nodeName) && !/font-weight:\s*(normal|400)/.test(css)) M.add('b'); if (/^(I|EM)$/.test(c.nodeName) || /font-style:\s*italic/.test(css)) M.add('i');
      runs(c, ['b', 'i'].filter(x => M.has(x)).join(''), c.nodeName === 'A' ? address(c.getAttribute('href')) || a : a, into);
    }
  };
  // (a list inside a list becomes part of it, in the order in which it is read)
  const list = (n, into) => {
    for (const c of n.children) {
      if (/^(UL|OL)$/.test(c.nodeName)) { list(c, into); continue; }
      let r = []; const line = () => { if (r.some(x => x[0].trim())) into.push(r); r = []; };
      for (const x of [...c.childNodes]) if (/^(UL|OL)$/.test(x.nodeName)) { line(); list(x, into); } else runs({ childNodes: [x] }, '', '', r);
      line();
    }
  };
  const walk = n => {
    for (const c of [...n.childNodes]) {
      const k = c.nodeName.toUpperCase();
      if (c.nodeType === 1 && c.dataset?.picture) { end(); out.push({ img: c.dataset.picture, words: $('input', c)?.value || '', w: +c.dataset.w || 0, h: +c.dataset.h || 0 }); }
      else if (/^H[1-6]$/.test(k)) { end(); const r = []; runs(c, '', '', r); out.push({ h: r.map(x => [x[0].replace(/\n/g, ' ')]) }); }
      else if (k === 'UL' || k === 'OL') { end(); const l = []; list(c, l); out.push({ [k.toLowerCase()]: l }); }
      else if (NARROW.includes(k)) { end(); walk(c); end(); }
      else if (c.nodeType === 1 && c.querySelector?.('p,div,h1,h2,h3,h4,ul,ol,table,[data-picture]')) walk(c);        // (a <b> or a <span> round everything, as from Google Docs)
      else { cur ??= []; runs({ childNodes: [c] }, '', '', cur); }
    }
  };
  walk(root); end(); return clean(out);
}
const figure = b => `<figure contenteditable="false" data-picture="${b.img}" data-w="${b.w || 0}" data-h="${b.h || 0}"><img src="/pictures/${b.img}" alt=""><span class="figure-tools"><input value="${esc(b.words || '')}" placeholder="Words under the picture, if you like" aria-label="Words under the picture" maxlength="300"><button type="button">Remove</button></span></figure>`;
const typed = blocks => clean(blocks).map(b => b.img ? figure(b) : toHtml([b])).join('') || '<p><br></p>';

const ICONS = { ul: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1.4"/><circle cx="4" cy="12" r="1.4"/><circle cx="4" cy="18" r="1.4"/>', ol: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="M3.2 4.8 4.8 4v4.4M3 15.6h2.6L3 19.6h2.8" stroke-width="1.5"/>', link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>', picture: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 3.5 3 3.5-3.5 4.5 4.5"/>' };
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const TOOLS = [['bold', '<b>B</b>', 'Bold'], ['italic', '<i>I</i>', 'Italic'], ['h', '<b class="h">H</b>', 'Heading'], ['ul', icon('ul'), 'List'], ['ol', icon('ol'), 'Numbered list'], ['link', icon('link'), 'Link'], ['picture', icon('picture'), 'Picture']];
const writer = hint => `<div class="writer"><div class="tools" role="toolbar" aria-label="The text">${TOOLS.map(([k, i, w]) => `<button type="button" data-do="${k}" title="${w}" aria-label="${w}">${i}</button>`).join('')}</div><div class="text paper" contenteditable="true" role="textbox" aria-multiline="true" aria-label="The text" data-hint="${esc(hint)}"></div></div>`;
function text(box, blocks) {
  const paper = $('.paper', box), tools = $('.tools', box); paper.innerHTML = typed(blocks);
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch { }
  let range = null;                                                                    // where the cursor was, for when a dialog has taken it
  const keep = () => { const s = getSelection(); if (s.rangeCount && paper.contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange(); };
  const back = () => { paper.focus(); const s = getSelection(); s.removeAllRanges(); if (range && paper.contains(range.startContainer)) s.addRange(range); else { const r = document.createRange(); r.selectNodeContents(paper); r.collapse(false); s.addRange(r); } };
  const near = sel => { const s = getSelection(); const n = s.anchorNode; const e = n && (n.nodeType === 1 ? n : n.parentElement); return e && paper.contains(e) ? e.closest(sel) : null; };
  const run = (c, v = null) => document.execCommand(c, false, v);
  const state = () => {
    if (!paper.isConnected) return document.removeEventListener('selectionchange', state);
    keep(); const inside = document.activeElement === paper, on = { bold: inside && document.queryCommandState('bold') && !near('h2'), italic: inside && document.queryCommandState('italic'), h: !!near('h2'), ul: !!near('ul'), ol: !!near('ol'), link: !!near('a') };
    $$('button', tools).forEach(b => b.setAttribute('aria-pressed', !!on[b.dataset.do]));
  };
  // When a list ends, some browsers leave its words without a paragraph: they get one, so that they can become a heading or a list again
  const neat = () => {
    const s = getSelection(), at = [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset]; let p = null, last = null;
    for (const n of [...paper.childNodes]) {
      if (n.nodeName === 'BR') { if (p) n.remove(); p = null; continue; }
      if (n.nodeType === 1 && /^(P|H[1-6]|UL|OL|DIV|FIGURE|BLOCKQUOTE|TABLE)$/.test(n.nodeName)) { p = null; continue; }
      if (!p) { if (n.nodeType === 3 && !n.data.trim()) continue; p = last = document.createElement('p'); n.before(p); } p.append(n);
    }
    if (!last) return; if (at[0] && at[0] !== paper && at[2] !== paper && paper.contains(at[0]) && paper.contains(at[2])) s.setBaseAndExtent(...at); else { s.selectAllChildren(last); s.collapseToEnd(); }
  };
  const hint = () => {
    const empty = !paper.textContent.trim() && !$('[data-picture],li,h2', paper);
    if (empty && !$('p', paper)) { paper.innerHTML = '<p><br></p>'; if (document.activeElement === paper) getSelection().collapse(paper.firstChild, 0); }
    else if ([...paper.childNodes].some(n => n.nodeType === 3 && n.data.trim())) neat();
    paper.toggleAttribute('data-empty', empty);
  };
  document.addEventListener('selectionchange', state); paper.addEventListener('input', hint); hint();

  const list = k => { if (near('h2')) run('formatBlock', 'p'); run(k === 'ul' ? 'insertUnorderedList' : 'insertOrderedList'); neat(); };
  const DO = {
    bold: () => run('bold'), italic: () => run('italic'), ul: () => list('ul'), ol: () => list('ol'),
    h: () => { if (near('li')) list(near('ol') ? 'ol' : 'ul'); run('formatBlock', near('h2') ? 'p' : 'h2'); },
    async link() {
      keep(); const a = near('a'); if (a) { range = document.createRange(); range.selectNodeContents(a); }
      const q = question(`<h2>Link</h2><label>Where does it go?<input name="to" value="${esc(a ? a.getAttribute('href').replace(/^(mailto|tel):/, '') : '')}" placeholder="www.example.org" autocapitalize="none" spellcheck="false" inputmode="url"></label><p class="small">A website, an e-mail address or a phone number.</p>`, [['ok', a ? 'Change the link' : 'Make the link', 'main'], ...(a ? [['remove', 'Remove the link']] : []), ['', 'Cancel']]), input = question.last.input, mine = range, answer = await q;
      const nothing = answer !== 'remove' && (answer !== 'ok' || !input.value.trim());
      if (nothing && document.activeElement === paper && paper.contains(getSelection().anchorNode)) return;
      range = mine; back(); if (nothing) return; if (answer === 'remove') return run('unlink');             // (closing the question moves the cursor)
      const v = input.value.trim(), to = /^[\d\s()+-]{6,}$/.test(v) ? 'tel:' + v.replace(/[^\d+]/g, '') : address(v);
      if (!to) return note('That address isn’t right. It looks like www.example.org.', true);
      if (getSelection().isCollapsed) run('insertHTML', `<a href="${esc(to)}">${esc(v)}</a>&nbsp;`); else run('createLink', to);
    },
    picture() { keep(); const mine = range; pick(async file => { const p = await upload(file); if (p) { range = mine; put(p); } }); }
  };
  const put = p => {
    back(); const here = near('.paper > *') || paper.lastElementChild, box = document.createElement('div'); box.innerHTML = figure({ img: p.id, w: p.w, h: p.h, words: '' }); const f = box.firstChild, after = document.createElement('p'); after.innerHTML = '<br>';
    let top = here; while (top && top.parentElement !== paper) top = top.parentElement; if (top) top.after(f); else paper.append(f);
    if (!f.nextElementSibling || f.nextElementSibling.matches('[data-picture]')) f.after(after); if (top && top.matches('p') && !top.textContent.trim() && !$('img', top)) top.remove();
    const r = document.createRange(); r.selectNodeContents(f.nextElementSibling); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); hint(); f.scrollIntoView({ block: 'nearest' });
  };
  tools.addEventListener('mousedown', e => e.preventDefault());                          // (the cursor stays in the text)
  tools.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.do !== 'link' && b.dataset.do !== 'picture' && !paper.contains(getSelection().anchorNode)) back(); DO[b.dataset.do](); hint(); state(); });
  paper.addEventListener('click', e => { const b = e.target.closest('[data-picture] button'); if (b) { const f = b.closest('[data-picture]'), n = f.nextElementSibling || f.previousElementSibling; f.remove(); hint(); if (n && !n.matches('[data-picture]')) { const r = document.createRange(); r.selectNodeContents(n); r.collapse(true); range = r; back(); } } else if (e.target.closest('a')) e.preventDefault(); });
  paper.addEventListener('keydown', e => {
    if (e.target !== paper) {                                                          // Enter after the words under a picture: on with the text below it
      if (e.key !== 'Enter' || e.isComposing || !e.target.matches('[data-picture] input')) return; e.preventDefault(); e.stopPropagation();
      const f = e.target.closest('[data-picture]'); let n = f.nextElementSibling; if (!n || n.matches('[data-picture]')) { n = document.createElement('p'); n.innerHTML = '<br>'; f.after(n); }
      range = document.createRange(); range.selectNodeContents(n); range.collapse(true); return back();
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); DO.link(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') e.preventDefault();
  });
  // Whatever is pasted keeps its words, headings, lists, links, bold and italic. Nothing else comes along
  paper.addEventListener('paste', async e => {
    if (e.target.closest('input')) return; e.preventDefault(); const c = e.clipboardData, files = [...c.files].filter(f => f.type.startsWith('image/')), html = c.getData('text/html');
    if (files.length && !html) { keep(); for (const f of files) { const p = await upload(f); if (p) put(p); } return; }
    let b = html ? blocksOf(new DOMParser().parseFromString(html.replace(/<style[\s\S]*?<\/style\s*>/gi, '').replace(/\sstyle\s*=/gi, ' data-css='), 'text/html').body).filter(x => !x.img) : [];
    if (!b.length) b = clean(c.getData('text/plain').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(p => ({ p: [[p]] })));
    if (!b.length) return; const one = b.length === 1 && b[0].p;
    run('insertHTML', one ? toHtml(b).replace(/^<p>|<\/p>$/g, '') : toHtml(b).replace(/\n(?=<)/g, '')); hint();
  });
  paper.addEventListener('drop', async e => { const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); if (!files.length) return; e.preventDefault(); for (const f of files) { const p = await upload(f); if (p) put(p); } });
  paper.addEventListener('dragover', e => { if ([...e.dataTransfer.items].some(i => i.kind === 'file')) e.preventDefault(); });
  return () => blocksOf(paper);
}

// ---- pictures: made smaller here, before they are sent
function pick(done) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && done(i.files[0]); i.className = 'hide'; document.body.append(i); i.click(); setTimeout(() => i.remove(), 6e5); }
async function shrink(file) {
  let im; try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { im = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Problem('This picture can’t be opened here. Save it as a JPG first, and try again.')); }; i.src = u; }); }
  const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
  const draw = async (side, q) => {
    const k = Math.min(1, side / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
    let b = await new Promise(r => c.toBlob(r, 'image/webp', q));
    if (!b || b.type !== 'image/webp') { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); }       // (a browser that can't write WebP)
    return b && { blob: b, w: c.width, h: c.height };
  };
  for (let side = 1600, q = .82; side > 300; side *= .8, q = Math.max(.6, q - .06)) { const p = await draw(side, q); if (p && p.blob.size <= 900000) return { ...p, small: Math.max(p.w, p.h) > 700 ? (await draw(W >= H ? 640 : 640 * H / W, .78))?.blob : null }; }
  throw new Problem('This picture is too big. Make it smaller first.');
}
async function upload(file) {
  document.body.classList.add('busy'); note('Adding the picture …');
  try { const p = await shrink(file), r = await ask(`picture?w=${p.w}&h=${p.h}`, { method: 'POST', file: p.blob }); if (p.small) await ask('picture?small=' + r.id, { method: 'POST', file: p.small }).catch(() => { });       // (without the small one, the lists show the big one)
    $('.note-bar')?.classList.remove('on'); return { id: r.id, w: p.w, h: p.h }; }
  catch (e) { failed(e); return null; } finally { document.body.classList.remove('busy'); }
}

// Enter, or "Go" on a phone, leads to the next field. Only a button puts something on the website
const onwards = f => f.addEventListener('keydown', k => {
  if (k.key !== 'Enter' || k.isComposing || !k.target.matches('input,textarea[name=title]')) return; k.preventDefault();
  const l = $$('input,textarea,.paper', f).filter(x => x.offsetParent && !x.closest('[data-picture]')), n = l[l.indexOf(k.target) + 1]; if (n) n.focus(); else k.target.blur();
});

// ---- a post or an event
// Registration for an event: a tick, and then the website's own form or the address of another website
const REGISTER = [['form', 'Form', 'Visitors fill in a form on this website'], ['link', 'Link', '“Register” takes them to another website']];
const registerBox = i => `<fieldset class="register"><legend>Registration</legend><label class="tick"><input type="checkbox" name="register"${i.register ? ' checked' : ''}>Registration required</label>
<div class="if-register"><div class="choice" role="radiogroup" aria-label="How people register">${REGISTER.map(([v, w, more]) => `<label><input type="radio" name="how" value="${v}"${(i.register === 'link') === (v === 'link') ? ' checked' : ''}>${w}<span>${more}</span></label>`).join('')}</div>
<p class="small if-form">The form asks for a name. Contact number, e-mail and address are optional.</p><label class="if-link">Paste the link here<input name="link" inputmode="url" maxlength="2000" value="${esc(i.link)}" placeholder="https://…" autocapitalize="none" autocomplete="off" spellcheck="false"></label>
<a class="who" href="#registration/${i.id || ''}"></a></div></fieldset>
`;
function write(item) {
  const mine = kept.get(place), e = item.kind === 'event', w = WORDS[item.kind]; let now = item; if (mine) { now = { ...item, changed: mine.changed }; item = { ...item, ...mine.data }; } let picture = item.picture;
  $('.view').innerHTML = `<form class="editor" novalidate><div class="head"><a class="up" href="#${item.kind}s">${w.many}</a><h1 class="hide">${item.id ? 'Change this ' + w.one : w.add}</h1></div>
${mine ? cameBack(mine) : ''}<div class="columns"><div class="left"><label class="title"><span class="hide">Title</span><textarea name="title" rows="1" maxlength="160" placeholder="${e ? 'What is it called?' : 'Title'}">${esc(item.title)}</textarea></label>${writer(e ? 'What is it about? Who can come? What should people bring?' : 'Write here …')}</div>
<div class="right">
<fieldset class="save"><p class="state"></p><p class="buttons"></p><p class="links"></p></fieldset>
${e ? `<fieldset><legend>When and where</legend><label>Day<input type="date" name="day" value="${item.day}" min="2000-01-01" max="2099-12-31"></label><div class="pair"><label>Starts<input type="time" name="time" value="${item.time}"></label><label>Ends<input type="time" name="until_time" value="${item.until_time}"></label></div><label>Last day, if it takes more than one<input type="date" name="until_day" value="${item.until_day}" min="2000-01-01" max="2099-12-31"></label><p class="small sum" aria-live="polite"></p><label>Where<input name="place" maxlength="200" value="${esc(item.place)}" placeholder="The place, or the address"></label></fieldset>
${registerBox(item)}` : `<fieldset><legend>Date</legend><label><span class="hide">Date</span><input type="date" name="day" value="${item.day}" min="2000-01-01" max="2099-12-31"></label><p class="small sum" aria-live="polite"></p></fieldset>`}
<fieldset class="picture"><legend>Picture</legend><div class="shot"></div><p class="buttons"><button type="button" class="choose">Choose a picture</button><button type="button" class="remove">Remove</button></p><label class="alt">What’s in the picture? For people who can’t see it<input name="words" maxlength="300" value="${esc(item.words)}"></label></fieldset>
<p class="delete"><button type="button" class="red">Delete this ${w.one}</button></p></div></div></form>`;
  const f = $('.editor'), blocks = text(f, item.body), t = f.title;
  const grow = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; t.addEventListener('input', () => { if (/\n/.test(t.value)) t.value = t.value.replace(/\n+/g, ' '); grow(); }); onwards(f); grow(); document.fonts?.ready.then(grow);
  const days = () => ({ day: f.day.value, ...(e ? { time: f.time.value, until_time: f.until_time.value, until_day: f.until_day.value, place: f.place.value.trim(), register: f.register.checked ? f.how.value : '', link: f.link.value.trim() } : {}) });
  const data = () => ({ title: f.title.value.trim(), body: blocks(), picture, words: f.words.value.trim(), ...days() });
  let saved = mine ? '' : JSON.stringify(data()); open = { unsaved: () => JSON.stringify(data()) !== saved, text: () => ({ data: data(), changed: now.changed }) }; throwAway(f);
  const sum = () => { const d = days(); $('.sum', f).textContent = !isDay(d.day) ? '' : e ? when(d, today()) + '.' + ((d.until_day || d.day) < today() ? ` This is in the past. It’s deleted by itself on ${dayWords(leaves(d), today())}.` : '') : d.day > today() ? `It appears on the website on ${dayWords(d.day, today())}.` : ''; };
  const signs = () => { if (!e) return; const n = now.signups || 0, w = $('.who', f), how = f.how.value; $('.if-register', f).hidden = !f.register.checked; $('.if-form', f).hidden = how !== 'form'; $('.if-link', f).hidden = how !== 'link'; w.hidden = !n; w.textContent = `${people(n)} registered. See the list`; w.href = '#registration/' + now.id; };
  const shot = () => { $('.shot', f).innerHTML = picture ? `<img src="/pictures/${picture}" alt="">` : ''; $('.choose', f).textContent = picture ? 'Choose another' : 'Choose a picture'; $('.remove', f).hidden = $('.alt', f).hidden = !picture; };
  const look = () => {
    const live = now.shown && (e || now.day <= today()), site = `${base()}/${now.kind}s/${now.slug}`;
    $('.state', f).innerHTML = !now.id ? 'Not saved yet' : live ? '<b class="on">On the website</b>' : now.shown ? `<b class="later">Appears on ${esc(dayWords(now.day, today()))}</b>` : '<b>Draft.</b> Visitors can’t see it.';
    $('.buttons', f).innerHTML = now.shown ? '<button class="main" value="save">Save changes</button><button type="button" class="off">Take it off the website</button>' : '<button class="main" value="publish">Publish</button><button type="button" class="draft">Save as a draft</button>';
    $('.links', f).innerHTML = now.id ? live ? `<a href="${site}" target="_blank" rel="noopener">See it on the website</a>` : `<a href="/admin/look/${now.id}" target="_blank" rel="noopener">See how it looks</a>` : ''; $('.delete', f).hidden = !now.id;
    signs(); const off = $('.off', f), draft = $('.draft', f); if (off) off.onclick = () => save(false, 'Taken off the website. It’s a draft now.'); if (draft) draft.onclick = () => save(false, 'Draft saved.');
    document.title = (now.title || w.add) + ' – Admin';
  };
  let busy = false; const save = (...how) => busy ? saving : saving = send(...how); async function send(shown, said, force = false) {
    busy = true; $$('.save button', f).forEach(b => b.disabled = true);
    const d = data(), was = JSON.stringify(d);
    try {
      if (!d.title) { t.focus(); throw new Problem('Give it a title first.'); } if (!isDay(d.day)) { f.day.focus(); throw new Problem(e ? 'Fill in the day first.' : 'Fill in the date first.'); }
      if (d.register === 'link' && !d.link) { f.link.focus(); throw new Problem('Paste the link for the registration first.'); }
      const r = await ask('item', { method: 'POST', data: { ...d, id: now.id || '', kind: now.kind, shown, changed: now.changed, force } }); now = r.item; saved = was; kept.drop(place); $('.back', f)?.remove();
      const { body, picture: p, words, first, made, starts, ...short } = now, i = all.items.findIndex(x => x.id === now.id); if (i < 0) all.items.push(short); else all.items[i] = short; all.items.sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time) || b.changed - a.changed);
      if (place !== `${now.kind}/${now.id}`) { const still = location.hash === '#' + place; place = `${now.kind}/${now.id}`; if (still) history.replaceState(null, '', '#' + place); }
      const site = `${base()}/${now.kind}s/${now.slug}`, live = now.shown && (e || now.day <= today()); note(said, false, live ? `<a href="${site}" target="_blank" rel="noopener">See it</a>` : '');
    } catch (x) {
      if (x.status === 409) { const c = x.more.item, a = await question('<h2>Somebody else changed this</h2><p>It was saved from another phone or computer while you had it open here. Which one should stay?</p>', [['mine', 'Mine', 'main'], ['theirs', 'Theirs'], ['', 'Decide later']]); busy = false; if (a === 'mine') return send(shown, said, true); if (a === 'theirs') { open = null; kept.drop(place); return write(c); } }
      else failed(x);
    }
    busy = false; if (f.isConnected) look();
  }
  f.addEventListener('submit', x => { x.preventDefault(); save(true, now.shown ? 'Saved.' : f.day.value > today() && !e ? 'Saved. It appears on that day.' : 'Published.'); });
  f.addEventListener('input', () => { sum(); signs(); });
  $('.choose', f).onclick = () => pick(async file => { const p = await upload(file); if (p) { picture = p.id; shot(); } }); $('.remove', f).onclick = () => { picture = ''; f.words.value = ''; shot(); };
  $('.delete button', f).onclick = async () => {
    if (await question(`<h2>Delete “${esc(now.title)}”?</h2><p>It’s gone for good, and you can’t get it back.${now.signups ? ` ${people(now.signups)} registered for it: that list is deleted, too.` : ''}${now.shown ? ' If you only want to hide it, take it off the website instead.' : ''}</p>`, [['', 'Keep it', 'main'], ['delete', 'Delete it', 'red']]) !== 'delete') return;
    try { await ask('item?id=' + now.id, { method: 'DELETE' }); all.items = all.items.filter(x => x.id !== now.id); open = null; kept.drop(place); note('Deleted.'); location.hash = now.kind + 's'; } catch (x) { failed(x); }
  };
  sum(); shot(); look(); if (!item.id && matchMedia('(min-width:861px)').matches) t.focus();
}

// ---- Contact us, Join us and the setup
const FORMS = { contact, join, setup };
function pageForm(name, title, inside, data) {
  const mine = kept.get(name); let page = all.pages[name]; const there = name === 'setup' ? base() || '/' : `${base()}/${name}`;
  $('.view').innerHTML = `<form class="editor single" novalidate><div class="head"><h1>${title}</h1><span class="right-links"><a href="${there}" target="_blank" rel="noopener">See it on the website</a><button class="main">Save changes</button></span></div>${mine ? cameBack(mine) : ''}${inside}${name === 'join' ? '' : '<p class="last"><button class="main">Save changes</button></p>'}</form>`;
  const f = $('.editor'), read = data(f, page); let saved = mine ? '' : JSON.stringify(read()), changed = mine ? mine.changed : page.changed || 0; open = { unsaved: () => JSON.stringify(read()) !== saved, text: () => ({ data: read(), changed }) }; throwAway(f); document.title = title + ' – Admin';
  const save = () => saving = send(); const send = async (force = false) => {
    const b = $$('button.main', f), busy = on => b.forEach(x => x.disabled = on), d = read(), was = JSON.stringify(d); busy(true);
    try { const r = await ask('page', { method: 'POST', data: { name, data: d, changed, force } }); page = all.pages[name] = r.page; changed = page.changed || 0; if (r.join) all.pages.join = r.join; saved = was; kept.drop(name); $('.back', f)?.remove(); $('.start', f)?.remove(); note('Saved.', false, `<a href="${there}" target="_blank" rel="noopener">See it</a>`); }
    catch (x) { if (x.status === 409) { const a = await question('<h2>Somebody else changed this page</h2><p>It was saved from another phone or computer while you had it open here. Which one should stay?</p>', [['mine', 'Mine', 'main'], ['theirs', 'Theirs'], ['', 'Decide later']]); if (a === 'mine') { busy(false); return send(true); } if (a === 'theirs') { all = await ask('all'); open = null; kept.drop(name); return FORMS[name](); } } else failed(x); }
    busy(false);
  };
  f.addEventListener('submit', e => { e.preventDefault(); save(); }); onwards(f);
}
function contact() {
  const c = { ...all.pages.contact, ...kept.get('contact')?.data }, field = (n, l, o = '') => `<label>${l}<input name="${n}" value="${esc(c[n] || '')}" ${o}></label>`;
  pageForm('contact', 'Contact us', `<p class="lead-in">What you leave empty isn’t shown. Everybody can read this page, so use the church’s own number and address, not somebody’s private ones.</p>
<fieldset><legend>Contact person</legend><div class="pair">${field('pastor', 'Name', 'maxlength="120"')}${field('phone', 'Phone', 'type="tel" maxlength="40"')}</div><div class="pair">${field('email', 'E-mail', 'type="email" maxlength="160" autocapitalize="none"')}${field('facebook', 'Facebook page', 'maxlength="400" placeholder="facebook.com/…" autocapitalize="none"')}</div></fieldset>
<fieldset><legend>Where we meet on Sunday</legend>${field('address', 'Address', 'maxlength="200" placeholder="Street and number, suburb"')}<label>How to find it: parking, the bus, which door<textarea name="note" rows="3" maxlength="600">${esc(c.note || '')}</textarea></label></fieldset>
<fieldset class="long"><legend>More, if you like</legend>${writer('For example, when somebody is in the office.')}</fieldset>`, f => { const body = text(f, c.body || []); return () => ({ ...Object.fromEntries(['pastor', 'phone', 'email', 'facebook', 'address', 'note'].map(k => [k, f[k].value.trim()])), body: body() }); });
}
function join() {
  const p = { ...all.pages.join, ...kept.get('join')?.data };
  pageForm('join', 'Join us', `${p.start ? '<p class="lead-in start">This is a first text, to start with. Check that it’s right, and change whatever you like.</p>' : ''}<fieldset class="long"><legend class="hide">The text</legend>${writer('How can somebody join us?')}</fieldset>`, f => { const body = text(f, p.body || []); return () => ({ body: body() }); });
}
// Everything on the front page that isn't a post, an event or Contact us
function setup() {
  const s = { ...all.pages.setup, ...kept.get('setup')?.data }, address = all.pages.contact.address, v = x => esc(x ?? '');
  const X = what => `<button type="button" class="x" aria-label="Remove ${what}" title="Remove"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  const meeting = (m, own) => `<div class="meeting"><label><span>Day</span><select data-is="day">${DAYS.map(d => `<option${d === m.day ? ' selected' : ''}>${d}</option>`).join('')}</select></label><label><span>Time</span><input data-is="time" type="time" value="${v(m.time)}"></label><label class="wide"><span>What</span><input data-is="name" maxlength="80" value="${v(m.name)}" placeholder="What it is"></label><label class="wide"><span>For whom</span><input data-is="who" maxlength="120" value="${v(m.who)}" placeholder="For whom, if you like"></label>${own ? '' : X('this meeting')}</div>`;
  const question = q => `<div class="question"><label><span>Question</span><input maxlength="160" value="${v(q.q)}" placeholder="The question"></label>${X('this question')}<label class="wide"><span>Answer</span><textarea rows="2" maxlength="1000" placeholder="The answer">${v(q.a)}</textarea></label></div>`;
  pageForm('setup', 'Setup', `<p class="lead-in">Everything on the front page that isn’t a post, an event or Contact us, and the page for prayer requests.</p>
<fieldset class="setup"><legend>The big picture</legend><label>Title<input name="title" maxlength="40" value="${v(s.title)}"></label>
<label class="tick"><input type="checkbox" name="show"${s.show ? ' checked' : ''}>Show two lines at the bottom left</label><p class="small">The day of the next service, or your own words.</p>
<div class="if-shown"><label>First line<input name="line" maxlength="60" value="${v(s.line)}" aria-describedby="by-itself"></label><p class="small" id="by-itself"></p>
<label>Second line<input name="under" maxlength="160" value="${v(s.under ?? ownLines(s.service, address).under)}"></label><div class="sample" role="img" aria-label="How it looks"><b></b><span></span></div></div></fieldset>
<fieldset class="setup"><legend>Every week</legend><p class="small">The service is always there. The website puts the meetings in order, from Sunday to Saturday.</p>
<div class="service">${meeting(s.service, true)}</div><div class="meetings rows">${s.meetings.map(m => meeting(m)).join('')}</div><button type="button" class="add">Add a meeting</button>
<label>The sentence under them<textarea name="places" rows="3" maxlength="400">${v(s.places)}</textarea></label></fieldset>
<fieldset class="setup"><legend>Join us, on the front page</legend><label class="hide-word"><span>The words under “Join us”</span><textarea name="join" rows="3" maxlength="600">${v(s.join)}</textarea></label>
<p class="small">The button “How to join us” opens the page Join us. That page has <a href="#join">its own text</a>.</p></fieldset>
<fieldset class="setup"><legend>Prayer request</legend><label class="tick"><input type="checkbox" name="prayer"${s.prayer.show ? ' checked' : ''}>Show this page on the website</label><p class="small">What people send there is in the menu, under <a href="#prayers">Prayer requests</a>.</p>
<div class="if-prayer"><label>The Bible verse<textarea name="verse" rows="3" maxlength="600">${v(s.prayer.verse)}</textarea></label><label>Where it is in the Bible<input name="from" maxlength="80" value="${v(s.prayer.from)}"></label>
<label>The words under the form<textarea name="beneath" rows="4" maxlength="1000">${v(s.prayer.under)}</textarea></label></div></fieldset>
<fieldset class="setup"><legend>Your first Sunday</legend><p class="small">These questions are on the front page as long as there are no posts. The page Join us starts with them, too, until you change its text there.</p>
<div class="questions rows">${s.first.map(question).join('')}</div><button type="button" class="add">Add a question</button></fieldset>`, f => {
    const is = (r, k) => $(`[data-is=${k}]`, r).value.trim(), row = r => Object.fromEntries(['day', 'time', 'name', 'who'].map(k => [k, is(r, k)]));
    const look = () => {
      const service = row($('.service', f)), line = f.line.value.trim(), own = isTime(service.time) ? ownLines(service, address).line : ''; $('.if-shown', f).hidden = !f.show.checked; $('.if-prayer', f).hidden = !f.prayer.checked; f.line.placeholder = own;
      $('#by-itself', f).textContent = line ? 'These are your own words, so the website doesn’t change them. Remember to change them after that day.' : 'As long as this is empty, the website writes the day of the next service here, and changes it every week by itself.';
      $('.sample b', f).textContent = times(line) || own; $('.sample span', f).textContent = times(f.under.value.trim());
    };
    f.addEventListener('input', look); look();
    f.addEventListener('click', e => {
      const x = e.target.closest('.x'), add = e.target.closest('.add'); if (x) { const r = x.parentNode, n = r.nextElementSibling || r.previousElementSibling || r.parentNode.nextElementSibling; r.remove(); (n.matches('button') ? n : $('input,select', n)).focus(); }
      if (add) { const l = add.previousElementSibling; l.insertAdjacentHTML('beforeend', l.matches('.meetings') ? meeting({ day: 'Sunday' }) : question({})); $('select,input', l.lastElementChild).focus(); }
    });
    return () => ({ title: f.title.value.trim(), show: f.show.checked, line: f.line.value.trim(), under: f.under.value.trim(), service: row($('.service', f)), meetings: $$('.meetings .meeting', f).map(row), places: f.places.value.trim(), join: f.join.value.trim(), prayer: { show: f.prayer.checked, verse: f.verse.value.trim(), from: f.from.value.trim(), under: f.beneath.value.trim() }, first: $$('.question', f).map(q => ({ q: $('input', q).value.trim(), a: $('textarea', q).value.trim() })) });
  });
}

if (app.dataset.signed === 'out') signIn(); else start();
