/* The admin side of the website: www.cnciwellington.workers.dev/admin. Nothing on the website leads there, and it isn't shown to Google.
   The username is Admin. The password is the secret ADMIN_PASSWORD on Cloudflare; it is in no file. Changing it there signs everybody out. */
import * as store from './store.js';
import * as pages from './pages.js';
import { clean, address, PICTURE } from './public/js/text.js';
import { here, isDay, isTime, DAYS, ownLines, leaves } from './public/js/dates.js';

const USERNAME = /^\s*admin\s*$/i, COOKIE = '__Secure-admin', STAY = 7 * 864e5, enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function same(a, b) { const [x, y] = await Promise.all([sha(a), sha(b)]); let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i]; return d === 0; }

// (whichever way the name was typed on Cloudflare: ADMIN_PASSWORD, Admin_Password …)
function passwordOf(env) { const k = Object.keys(env).find(k => /^admin_?password$/i.test(k)); return typeof env[k] === 'string' ? env[k].trim() : ''; }
async function sign(password, until) {
  const key = await crypto.subtle.importKey('raw', await sha('cnci-wellington admin|' + password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode('admin until ' + until)));
}
const cookie = (value, seconds) => `${COOKIE}=${value}; Path=/admin; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;
async function signedIn(request, password) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)__Secure-admin=(\d{13})\.([0-9a-f]{64})(?:;|$)/);
  return m && +m[1] > Date.now() && await same(m[2], await sign(password, m[1])) ? +m[1] : 0;
}
const newCookie = async password => { const until = String(Date.now() + STAY); return cookie(until + '.' + await sign(password, until), STAY / 1000); };

const COMMON = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
const json = (o, status = 200, more = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...COMMON, ...more } });
const no = (status, say, more = {}) => json({ say, ...more }, status);
const html = (body, status = 200) => new Response(`<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Admin – CNCI Wellington</title>
<link rel="icon" href="/img/icon.png"><link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/admin/admin.css">
<link rel="modulepreload" href="/js/text.js"><link rel="modulepreload" href="/js/dates.js">
</head>
<body class="admin">
${body}
</body>
</html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...COMMON, 'Content-Security-Policy': "default-src 'none'; connect-src 'self'; img-src 'self' blob: data:; style-src 'self'; font-src 'self'; script-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
const card = (h, body) => html(`<main class="card"><img src="/img/logo-192.webp" width="84" height="84" alt=""><h1>${h}</h1>${body}</main>`);

export async function admin(request, env, ctx, details) {
  const url = new URL(request.url), path = url.pathname, password = passwordOf(env), api = path.startsWith('/admin/api/');
  if (path === '/admin/') return new Response(null, { status: 302, headers: { Location: '/admin', ...COMMON } });
  if (path !== '/admin' && !api && !path.startsWith('/admin/look/')) return env.ASSETS.fetch(request);
  if (!password) return api ? no(503, 'The password isn’t set yet.') : card('Set the password first', `<p>The admin page opens with a password that is kept on Cloudflare. It isn’t there yet.</p>
<ol><li>On Cloudflare, open <b>Workers &amp; Pages</b>, then <b>www</b>.</li><li>Open <b>Settings</b>, and find <b>Variables and Secrets</b>. Press <b>Add</b>.</li><li>Type: <b>Secret</b>. Name: <b>ADMIN_PASSWORD</b>. Value: the password you want.</li><li>Press <b>Deploy</b>. Then open this page again.</li></ol>`);
  let db = null; try { db = await store.open(env); } catch (e) { console.error('The database:', e?.message); }
  if (!db) return api ? no(503, 'The website can’t reach its database. Try again in a moment.') : card('The database isn’t there yet', '<p>The posts and events are kept in a database on Cloudflare. It is made when the website is put online from GitHub. If this message stays, open <b>www</b> on Cloudflare, then <b>Settings</b>, then <b>Bindings</b>: there has to be a <b>D1 database</b> named <b>DB</b>.</p>');

  const until = await signedIn(request, password);
  if (path === '/admin') return request.method === 'GET' || request.method === 'HEAD' ? html(`<div id="app"${until ? '' : ' data-signed="out"'}></div>\n<noscript><main class="card"><p>The admin page needs JavaScript. Switch it on in the browser.</p></main></noscript>\n<script type="module" src="/admin/admin.js"></script>`) : no(405, 'Only for reading.');

  // How a draft looks, for whoever is signed in
  if (!api) {
    const item = until ? await store.byId(db, path.slice(12)) : null;
    if (!item) return new Response(null, { status: 302, headers: { Location: '/admin', ...COMMON } });
    const h = here(), s = { origin: url.origin, base: details.ready ? '' : '/draft', path: '/' + item.kind + 's/' + item.slug, details, now: new Date(), today: h.day, at: h.day + 'T' + h.time, look: true, pages: await store.pages(db) };
    const page = (item.kind === 'post' ? pages.post(s, item, []) : pages.event(s, item)).replace('<body>', '<body><p class="only-you">Only you can see this. Visitors see it when you publish it.</p>');
    return new Response(page, { headers: { ...pages.headers(false), ...COMMON } });
  }

  // Changes are only taken from the admin page itself, not from another website that is open in the same browser
  const what = path.slice(11), change = request.method !== 'GET';
  if (change) { const from = request.headers.get('Origin'), site = request.headers.get('Sec-Fetch-Site'); if (from ? from !== url.origin : site !== 'same-origin') return no(403, 'This has to be done on the admin page itself.'); }
  const body = async max => { const t = await request.text(); if (t.length > max) throw new Wrong(413, 'This text is too long to save.'); try { const o = JSON.parse(t); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch { } throw new Wrong(400, 'That didn’t arrive complete. Try again.'); };

  try {
    if (what === 'login' && request.method === 'POST') {
      const o = await body(4000), who = await visitor(request, env, 'who');
      if (!await store.mayTry(db, who)) return no(429, 'That was wrong too many times. Wait a quarter of an hour, and try again.');
      const right = await same(String(o.password ?? '').trim(), password) && USERNAME.test(o.username ?? '');
      if (!right) return no(401, 'The username or the password isn’t right.');
      await store.forgetTries(db, who);
      return json({ ok: true }, 200, { 'Set-Cookie': await newCookie(password) });
    }
    if (what === 'logout' && request.method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
    if (!until) return no(401, 'Sign in first.');
    const fresh = until - Date.now() < STAY - 864e5 ? { 'Set-Cookie': await newCookie(password) } : {};      // whoever keeps using it stays signed in

    if (what === 'all' && request.method === 'GET') {
      await store.expire(db).catch(e => console.error('What is too old:', e?.message));
      const p = await store.pages(db);
      p.setup = pages.setup(details, p.setup); if (!p.join.body) p.join = { body: pages.firstJoin(p.setup), start: true };
      return json({ ready: details.ready, short: password.length < 10, items: await store.list(db), pages: p, prayers: await store.newPrayers(db) }, 200, fresh);
    }
    if (what === 'item' && request.method === 'GET') { const i = await store.byId(db, url.searchParams.get('id') || ''); return i ? json({ item: i }, 200, fresh) : no(404, 'This isn’t here any more. Somebody may have deleted it.'); }
    if (what === 'item' && request.method === 'POST') {
      const o = await body(6e5), x = check(o), old = x.id ? await store.byId(db, x.id) : null;
      if (x.id && !old) return no(404, 'This was deleted in the meantime. Copy your text, and put it in a new one.');
      if (old && old.kind !== x.kind) throw new Wrong(400, 'That didn’t arrive complete. Try again.');
      if (old && !o.force && o.changed !== old.changed) return no(409, 'Somebody else changed this while you had it open.', { item: old });
      Object.assign(x, registration(o, old));
      const item = await store.save(db, x); ctx.waitUntil(store.tidy(db).catch(e => console.error('Tidying:', e?.message)));
      return json({ item }, 200, fresh);
    }
    if (what === 'item' && request.method === 'DELETE') { await store.remove(db, url.searchParams.get('id') || ''); ctx.waitUntil(store.tidy(db).catch(e => console.error('Tidying:', e?.message))); return json({ ok: true }, 200, fresh); }
    if (what === 'page' && request.method === 'POST') {
      const o = await body(6e5); if (!['contact', 'join', 'setup'].includes(o.name)) throw new Wrong(400, 'That didn’t arrive complete. Try again.');
      const p = await store.pages(db), old = p[o.name], x = o.data || {}; if (!o.force && (old.changed || 0) !== (o.changed || 0)) return no(409, 'Somebody else changed this while you had it open.', { page: old });
      const page = await store.savePage(db, o.name, o.name === 'contact' ? checkContact(x) : o.name === 'join' ? { body: clean(x.body) } : checkSetup(x, details.setup, p.contact.address, old)); ctx.waitUntil(store.tidy(db).catch(e => console.error('Tidying:', e?.message)));
      if (o.name !== 'setup') return json({ page }, 200, fresh);
      const now = pages.setup(details, page); return json({ page: now, ...(p.join.body ? {} : { join: { body: pages.firstJoin(now), start: true } }) }, 200, fresh);
    }
    if (what === 'prayers' && request.method === 'GET') { ctx.waitUntil(store.expire(db).catch(e => console.error('What is too old:', e?.message))); return json({ prayers: await store.prayers(db) }, 200, fresh); }
    if (what === 'prayer' && request.method === 'POST') { const o = await body(1000); await store.prayedFor(db, String(o.id ?? ''), o.done === true); return json({ prayers: await store.newPrayers(db) }, 200, fresh); }
    if (what === 'prayer' && request.method === 'DELETE') { await store.removePrayer(db, url.searchParams.get('id') || ''); return json({ prayers: await store.newPrayers(db) }, 200, fresh); }
    // Who has registered for the events. (The events come with it, so that everybody has a place)
    if (what === 'signups' && request.method === 'GET') { await store.expire(db).catch(e => console.error('What is too old:', e?.message)); return json({ signups: await store.signups(db), items: await store.list(db) }, 200, fresh); }
    if (what === 'signup' && request.method === 'DELETE') { await store.removeSignup(db, url.searchParams.get('id') || ''); return json({ ok: true }, 200, fresh); }
    if (what === 'picture' && request.method === 'POST') {
      if (+request.headers.get('Content-Length') > 1400000) return no(413, 'This picture is too big.');
      const b = new Uint8Array(await request.arrayBuffer()); if (b.length > 1400000) return no(413, 'This picture is too big.');
      const type = kindOf(b); if (!type) return no(415, 'This isn’t a picture that a website can show. Use a JPG, a PNG or a WebP.');
      const big = url.searchParams.get('small') || ''; if (PICTURE.test(big)) { await store.addSmall(db, big, type, store.text(b)); return json({ id: big }, 200, fresh); }
      const n = k => Math.max(0, Math.min(9999, parseInt(url.searchParams.get(k), 10) || 0));
      return json({ id: await store.addPicture(db, type, n('w'), n('h'), store.text(b)) }, 200, fresh);
    }
    return no(404, 'There’s nothing here.');
  } catch (e) {
    if (e instanceof Wrong) return no(e.status, e.message);
    console.error('Admin:', what, e?.message); return no(500, 'The website couldn’t save that. Your text is still here: try again in a moment.');
  }
}

class Wrong extends Error { constructor(status, say) { super(say); this.status = status; } }
// Who is trying: one connection. (With the newer addresses, one household has very many: the first half is the household)
function connection(request) {
  const a = request.headers.get('CF-Connecting-IP') || 'here'; if (!a.includes(':')) return a;
  const [front, back = []] = a.split('::').map(x => x ? x.split(':') : []), zeros = Array(Math.max(0, 8 - front.length - back.length)).fill('0');        // ("::" stands for zeros that are left out)
  return [...front, ...zeros, ...back].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '').toLowerCase()).join(':');
}
// (the address itself isn't kept, only a number that is made from it)
export const visitor = async (request, env, what) => hex(await sha(what + '|' + passwordOf(env) + connection(request))).slice(0, 24);
function kindOf(b) {
  const at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  return at(0, 0xff, 0xd8, 0xff) ? 'image/jpeg' : at(0, 0x89, 0x50, 0x4e, 0x47) ? 'image/png' : at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50) ? 'image/webp' : at(0, 0x47, 0x49, 0x46, 0x38) ? 'image/gif' : '';
}
export const line = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, n);
export const lines = (v, n) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, n);

function check(o) {
  const kind = o.kind === 'post' || o.kind === 'event' ? o.kind : null; if (!kind) throw new Wrong(400, 'That didn’t arrive complete. Try again.');
  const x = { id: PICTURE.test(o.id ?? '') ? o.id : '', kind, title: line(o.title, 160), body: clean(o.body), picture: PICTURE.test(o.picture ?? '') ? o.picture : '', words: line(o.words, 300), day: String(o.day ?? ''), time: '', until_day: '', until_time: '', place: '', shown: o.shown === true };
  if (!x.title) throw new Wrong(400, 'Give it a title first.');
  if (!isDay(x.day)) throw new Wrong(400, kind === 'event' ? 'Fill in the day first.' : 'The date isn’t right.');
  if (kind === 'event') {
    x.time = isTime(o.time ?? '') ? o.time : ''; x.until_time = isTime(o.until_time ?? '') ? o.until_time : ''; x.place = line(o.place, 200);
    x.until_day = isDay(o.until_day ?? '') && o.until_day !== x.day ? o.until_day : '';
    if (x.until_day && x.until_day < x.day) throw new Wrong(400, 'The last day is before the first day.');
    if (!x.until_day && x.time && x.until_time && x.until_time <= x.time) throw new Wrong(400, 'It ends before it starts. Check the two times.');
    if (leaves(x) <= here().day) throw new Wrong(400, 'This was over more than a month ago, and an event is deleted one month after it’s over. Check the day.');
  }
  return x;
}
// How people register for an event: not at all, with the form on this website, or on another website
function registration(o, old) {
  if (o.kind !== 'event') return { register: '', link: '' };
  if (o.register === undefined) return { register: old?.register || '', link: old?.link || '' };       // (a window that was opened before the website had this doesn't know about it: then it stays as it was)
  const register = ['form', 'link'].includes(o.register) ? o.register : '', typed = line(o.link, 3000), a = typed.length > 2000 ? '' : address(typed, 2000), link = /^https?:/i.test(a) ? a : '';
  if (register === 'link' && !link) throw new Wrong(400, typed ? 'The link for the registration isn’t right. It looks like https://forms.gle/…' : 'Paste the link for the registration first.');
  return { register, link };
}
function checkSetup(o, start, address, old) {
  const list = v => Array.isArray(v) ? v.slice(0, 40).map(x => x || {}) : [];
  const meeting = m => {
    const x = { day: DAYS.includes(m.day) ? m.day : '', time: isTime(m.time ?? '') ? m.time : '', name: line(m.name, 80), who: line(m.who, 120) };
    if (!x.name) throw new Wrong(400, 'One of the meetings has no name. Fill in what it is, or remove it.');
    if (!x.day) throw new Wrong(400, `Choose the day of “${x.name}”.`);
    return x;
  };
  const x = {
    title: line(o.title, 40) || start.title, show: o.show === true, line: line(o.line, 60), service: meeting(o.service || {}), meetings: list(o.meetings).map(meeting), places: line(o.places, 400), join: lines(o.join, 600),
    first: list(o.first).map(x => ({ q: line(x.q, 160), a: lines(x.a, 1000) })).filter(x => x.q || x.a)
  }, under = line(o.under, 400), y = o.prayer;
  // (a window that was opened before the website had this page doesn't know about it: then it stays as it was)
  if (y && typeof y === 'object') x.prayer = { show: y.show === true, verse: lines(y.verse, 600), from: line(y.from, 80), under: lines(y.under, 1000) }; else if (old.prayer) x.prayer = old.prayer;
  if (!x.service.time) throw new Wrong(400, 'Fill in the time of the service.');
  if (x.first.some(x => !x.q || !x.a)) throw new Wrong(400, 'One of the questions has no answer, or an answer has no question.');
  if (under !== line(ownLines(x.service, address).under, 400)) x.under = under.slice(0, 160).trim();       // (otherwise it goes on following the address in Contact us)
  return x;
}
export const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;.]{2,}$/, PHONE = t => t.replace(/\D/g, '').length >= 6 && !/[^\d\s()+.-]/.test(t);
function checkContact(o) {
  const c = { pastor: line(o.pastor, 120), phone: line(o.phone, 40), email: line(o.email, 160), facebook: line(o.facebook, 400), address: line(o.address, 200), note: lines(o.note, 600), body: clean(o.body) };
  if (c.phone && !PHONE(c.phone)) throw new Wrong(400, 'The phone number can only have digits, spaces, brackets and a +.');
  if (c.email && !EMAIL.test(c.email)) throw new Wrong(400, 'The e-mail address isn’t complete.');
  if (c.facebook) { const f = address(/^[\w-]+$/.test(c.facebook) ? 'facebook.com/' + c.facebook : c.facebook); if (!/^https?:\/\/([a-z-]+\.)?(facebook\.com|fb\.(com|me))\//i.test(f)) throw new Wrong(400, 'The Facebook address isn’t right. It looks like facebook.com/yourpage.'); c.facebook = f; }
  return c;
}
