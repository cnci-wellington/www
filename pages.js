/* How the pages are put together. Everything that comes from the database or from details.json goes through T() or toHtml(), so it can only ever be text. */
import { esc as T, toHtml, plain, short, sizes, times } from './public/js/text.js';
import { DAYS, parts, dated, clock, hours, when, ownLines } from './public/js/dates.js';

const NAME = 'CNCI Wellington', LONG = 'Christ New Creation International';
const NAV = [['/posts', 'Posts'], ['/events', 'Events'], ['/prayer', 'Prayer<span> request</span>'], ['/join', 'Join us'], ['/contact', 'Contact us']];

export const headers = (listed, form) => ({
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-cache',                       // what has just been published has to be there at once
  'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'; base-uri 'none'; form-action " + (form ? "'self'" : "'none'") + "; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...(listed ? {} : { 'X-Robots-Tag': 'noindex' })
});

// Everything on the front page that isn't a post or an event. It starts with the texts in details.json; at /admin, under Setup, it can all be changed
export const setup = (details, saved = {}) => ({ ...details.setup, show: false, line: '', ...saved });
const set = s => s.set ??= setup(s.details, s.pages.setup);

const HEAD = (title, description, origin, more = '') => `<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T(title)}</title>
<meta name="description" content="${T(description)}">
<meta name="theme-color" content="#0a3f4b">
<meta property="og:site_name" content="${NAME}"><meta property="og:title" content="${T(title)}"><meta property="og:description" content="${T(description)}">
${more}<link rel="icon" href="/img/icon.png"><link rel="apple-touch-icon" href="/img/icon.png">
<link rel="preload" href="/fonts/marcellus-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/alegreya-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/alegreya-sans-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
</head>`;

// What visitors see until the whole website is ready: the name, and nothing that the church hasn't agreed to yet
export const placeholder = origin => `${HEAD(NAME, `${LONG}, Wellington. Our new website is on its way.`, origin, `<meta property="og:type" content="website"><meta property="og:url" content="${T(origin)}/"><meta property="og:image" content="${T(origin)}/img/logo.png">\n`)}
<body class="soon">
<main>
  <img src="/img/logo-460.webp" width="220" height="220" alt="">
  <h1>Christ New&nbsp;Creation International <span>Wellington</span></h1>
  <p>Our new website is on its way.</p>
</main>
</body>
</html>`;

// ---- the parts that every page has
const brand = s => `<a class="who" href="${s.base}/"><img src="/img/logo-192.webp" width="62" height="62" alt=""><b>${NAME}<span>${LONG}</span></b></a>`;
const nav = s => `<nav aria-label="The pages">${NAV.filter(([p]) => p !== '/prayer' || set(s).prayer.show).map(([p, w]) => `<a href="${s.base + p}"${s.path === p ? ' aria-current="page"' : s.path.startsWith(p + '/') ? ' aria-current="true"' : ''}>${w}</a>`).join('')}</nav>`;
function page(s, { title, description, picture, type = 'website', top, main, more = '' }) {
  return `${HEAD(title ? `${title} – ${NAME}` : `${NAME}: church on ${set(s).service.day} at ${clock(set(s).service.time)}`, description, s.origin,
    `<meta property="og:type" content="${type}"><meta property="og:url" content="${T(s.origin + s.base + (s.path === '/' ? '/' : s.path))}"><meta property="og:image" content="${T(s.origin + (picture ? '/pictures/' + picture : '/img/share.jpg'))}"><meta name="twitter:card" content="summary_large_image">\n${more}`)}
<body>
<a class="skip" href="#main">Go to the text</a>
${top}
<main id="main">
${main}
</main>
<footer><div class="in foot"><img src="/img/logo-192.webp" width="54" height="54" alt=""><p>${LONG}, Wellington</p></div></footer>
</body>
</html>`;
}
// The city behind the top of the front page, and its hills behind the top of the others. (AVIF where the browser knows it: less than half the weight)
const CITY = '<picture class="sky"><source media="(max-width:560px)" type="image/avif" srcset="/img/city-phone.avif"><source media="(max-width:560px)" srcset="/img/city-phone.jpg"><source type="image/avif" srcset="/img/city.avif"><img src="/img/city.jpg" width="1920" height="1080" alt="" fetchpriority="high"></picture>';
const HILLS = '<picture class="sky"><source type="image/avif" srcset="/img/band.avif"><img src="/img/band.jpg" width="1920" height="370" alt=""></picture>';
const band = (s, h1 = '') => `<header class="band">${HILLS}<div class="in top">${brand(s)}${nav(s)}</div>${h1 ? `<h1 class="in">${T(h1)}</h1>` : ''}</header>`;

// ---- posts and events in a list
const small = i => `<img src="/pictures/${T(i.picture)}-small" alt="" loading="lazy">`;
const photo = i => i.picture ? `<figure class="photo"><img src="/pictures/${T(i.picture)}"${sizes(T(i.picture), i.w)} alt="${T(i.words)}"${i.w && i.h ? ` width="${i.w}" height="${i.h}"` : ''} fetchpriority="high"></figure>` : '';
const address = (s, i) => `${s.base}/${i.kind}s/${T(i.slug)}`;
const link2 = (s, i, inside, c = '') => `<a${c && ` class="${c}"`} href="${address(s, i)}" tabindex="-1" aria-hidden="true">${inside}</a>`;
const first = (i, n) => i.intro ? `<p>${T(short(i.intro, n))}</p>` : '';
const lead = (s, p) => `<article class="lead">${p.picture ? link2(s, p, `<img src="/pictures/${T(p.picture)}"${sizes(T(p.picture), 0, '(max-width:860px) 100vw, 640px')} alt="" loading="lazy">`) : ''}<h3><a href="${address(s, p)}">${T(p.title)}</a></h3><p class="when">${dated(p.day)}</p>${first(p, 210)}</article>`;
const row = (s, p, h = 'h3') => `<article class="post${p.picture ? '' : ' plain'}">${p.picture ? link2(s, p, small(p)) : ''}<div><${h}><a href="${address(s, p)}">${T(p.title)}</a></${h}><p class="when">${dated(p.day)}</p>${first(p, 150)}</div></article>`;
const tile = (d, extra = '') => { const p = parts(d); return `<p class="num" aria-hidden="true">${p.date}<span>${p.month}${extra}</span></p>`; };
const MUST = '<p class="must">Registration required</p>';
const event = (s, e, h = 'h3', long = false) => `<article class="ev${long && e.picture ? ' wide' : ''}">${tile(e.day)}<div><${h}><a href="${address(s, e)}">${T(e.title)}</a></${h}><p>${T(e.until_day ? when(e, s.today) : parts(e.day).weekday + (e.time ? ', ' + hours(e) : ''))}</p>${e.place ? `<p class="when">${T(e.place)}</p>` : ''}${e.register ? MUST : ''}${long ? first(e, 170) : ''}</div>${long && e.picture ? link2(s, e, small(e), 'side') : ''}</article>`;

// The week, from Sunday to Saturday. The meetings that are at the same time stand together
function week(x) {
  const at = m => DAYS.indexOf(m.day) + (m.time || '24:00'), rows = [];
  for (const m of [x.service, ...x.meetings].map((m, n) => ({ m, n })).sort((a, b) => at(a.m).localeCompare(at(b.m)) || a.n - b.n).map(x => x.m)) { const l = rows[rows.length - 1]; if (l && at(l[0]) === at(m)) l.push(m); else rows.push([m]); }
  return `<section class="week"><h2>Every week</h2><dl>${rows.map(r => `<div><dt>${T(r[0].day)}${r[0].time ? `<span>${clock(r[0].time)}</span>` : ''}</dt><dd>${r.map(m => `<p>${T(m.name)}${m.who ? `<span>${T(m.who)}</span>` : ''}</p>`).join('')}</dd></div>`).join('')}</dl>${x.places ? `<p class="where">${T(times(x.places))}</p>` : ''}</section>`;
}

// How to reach the church: what has been filled in at /admin (the contact person is kept as "pastor"). Before that, it says that it will follow
const link = (href, words) => `<a href="${T(href)}">${T(words)}</a>`;
const map = a => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(/wellington|hutt|porirua/i.test(a) ? a : a + ', Wellington');
function rows(c, day) {
  const r = [
    c.pastor && ['Contact person', T(c.pastor)],
    c.phone && ['Phone', link('tel:' + c.phone.replace(/[^\d+]/g, ''), c.phone)],
    c.email && ['E-mail', link('mailto:' + c.email, c.email)],
    c.facebook && ['Facebook', link(c.facebook, c.facebook.replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/\/$/, ''))],
    c.address && [`On ${T(day)}s`, `${T(c.address)} <a class="map" href="${T(map(c.address))}">Map</a>`]
  ].filter(Boolean);
  return r.length ? r : [['Contact person', 'Name to follow'], ['Phone', 'To follow'], ['E-mail', 'To follow']];
}
const list = s => `<dl class="reach">${rows(s.pages.contact, set(s).service.day).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

// Join us starts with the questions of somebody who comes for the first time. At /admin it can be changed, or taken away
export const firstJoin = x => [...(x.join ? [{ p: [[x.join]] }] : []), ...(x.first.length ? [{ h: [['Your first Sunday']] }, ...x.first.map(x => ({ p: [[x.q, 'b'], ['\n' + x.a]] }))] : [])];

// The two lines on the big picture are hidden until somebody switches them on. What isn't written there, the website writes by itself: the day of the next service
function onPicture(s) {
  const x = set(s), own = ownLines(x.service, s.pages.contact.address, s.now); if (!x.show) return '';
  return `<p><b>${T(times(x.line || own.line))}</b>${T(times(x.under ?? own.under))}</p>`;
}
const broken = t => T(times(t)).replace(/\n/g, '<br>');

// ---- the pages
export function home(s, posts, events) {
  const x = set(s), c = s.pages.contact, words = onPicture(s), all = (p, w) => `<a href="${s.base + p}">${w}</a>`;
  const church = c.address ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Church', name: `${LONG}, Wellington`, alternateName: NAME, url: s.origin + '/', address: c.address, ...(c.phone ? { telephone: c.phone } : {}), ...(c.email ? { email: c.email } : {}) }).replace(/</g, '\\u003c')}</script>\n` : '';
  const P = posts.length ? `<section class="posts"><h2>Latest posts${all('/posts', 'All posts')}</h2>${lead(s, posts[0])}${posts.slice(1).map(p => row(s, p)).join('')}</section>` : '';
  const E = events.length ? `<section class="events"><h2>Coming up${all('/events', 'All events')}</h2>${events.map(e => event(s, e)).join('')}</section>` : '';
  const Q = x.first.length ? `<section class="ask"><h2>Your first Sunday</h2><dl>${x.first.map(x => `<div><dt>${T(x.q)}</dt><dd>${broken(x.a)}</dd></div>`).join('')}</dl></section>` : '', left = P || Q || E;
  // Posts on the left; the events and the week on the right. As long as there are no posts, the first Sunday has their place
  return page(s, {
    description: `${LONG}, Wellington. ${x.service.name} every ${x.service.day} at ${clock(x.service.time)}. Everyone is welcome.`, more: church,
    top: `<header class="hero">${CITY}
<div class="in top">${brand(s)}${nav(s)}</div>
<h1 class="in">${T(x.title)}</h1>
<div class="in next${words ? '' : ' only'}">${words}<a class="btn" href="${s.base}/join">Come and join us</a></div>
</header>`,
    main: `<div class="in ${left ? 'two' : 'one'}">${left}<div class="more">${left === E ? '' : E}${week(x)}</div></div>
<div class="meet"><div class="in">
<section><h2>Join us</h2>${x.join ? `<p>${broken(x.join)}</p>` : ''}<a class="btn" href="${s.base}/join">How to join us</a></section>
<section><h2>Contact us</h2>${list(s)}</section>
</div></div>`
  });
}
export const posts = (s, list, n, older) => page(s, {
  title: 'Posts', description: `News from ${LONG}, Wellington.`, top: band(s, 'Posts'),
  main: `<div class="in one">${list.length ? list.map(p => row(s, p, 'h2')).join('') : '<p class="none">There are no posts yet. The first one will follow soon.</p>'}
${n > 1 || older ? `<p class="pages">${n > 1 ? `<a href="${s.base}/posts${n > 2 ? '?page=' + (n - 1) : ''}">Newer posts</a>` : '<span></span>'}${older ? `<a href="${s.base}/posts?page=${n + 1}">Older posts</a>` : ''}</p>` : ''}</div>`
});
export const events = (s, coming, past) => page(s, {
  title: 'Events', description: `What’s coming up at ${LONG}, Wellington.`, top: band(s, 'Events'),
  main: `<div class="in two events-page"><section><h2 class="hide">Coming up</h2>${coming.length ? coming.map(e => event(s, e, 'h3', true)).join('') : '<p class="none">Nothing special is planned right now. We meet every week, and you’re welcome.</p>'}
${past.length ? `<section class="past"><h2>Past events</h2><ul>${past.map(e => `<li><a href="${address(s, e)}">${T(e.title)}</a> <span>${dated(e.day)}</span></li>`).join('')}</ul></section>` : ''}</section><div class="more">${week(set(s))}</div></div>`
});
export const post = (s, p, others) => page(s, {
  title: p.title, description: plain(p.body, 190) || p.title, picture: p.picture, type: 'article', top: band(s),
  main: `<article class="in read"><h1>${T(p.title)}</h1><p class="when">${dated(p.day)}</p>${photo(p)}${p.body.length ? `<div class="text">${toHtml(p.body)}</div>` : ''}</article>
${others.length ? `<section class="in others"><h2>More posts</h2><div>${others.map(o => `<article><h3><a href="${address(s, o)}">${T(o.title)}</a></h3><p class="when">${dated(o.day)}</p></article>`).join('')}</div></section>` : ''}`
});
// The two forms, for a registration and for a prayer request. x: what was typed, wrong: what isn't right yet. That field is marked, and the cursor stands in it
const STAR = ' <i>*</i>', FREE = ' <span>(optional)</span>';
function fields(x, wrong) {
  const bad = k => wrong?.field === k ? ' aria-invalid="true" aria-describedby="wrong" autofocus' : '';
  return { bad, field: (k, label, more) => `<label>${label}<input name="${k}" value="${T(x[k] || '')}" ${more}${bad(k)}></label>`, say: wrong ? `<p class="wrong" id="wrong" role="alert">${T(wrong.say)}</p>` : '' };
}
const NAME_FIELD = 'required maxlength="120" autocomplete="name"', EMAIL_FIELD = 'type="email" maxlength="160" autocomplete="email"', PHONE_FIELD = 'type="tel" maxlength="40" autocomplete="tel"';
// (a field that nobody sees, for programs that fill in everything, and when the page was made)
const trap = at => `<p class="trap" aria-hidden="true"><label>Leave this empty<input name="leave_empty" tabindex="-1" autocomplete="off"></label></p><input type="hidden" name="at" value="${Number(at) || 0}">`;

// Whether somebody can register now: until the event is over
export const registers = (s, e) => e.register && e.ends >= s.at ? e.register : '';
// sent: somebody has registered. closed: too late. wrong: what isn't right yet, with everything that was typed; then the form is all there is, so that it's in sight
function eventPage(s, e, { sent = false, closed = false, wrong = null, x = {}, at = Date.now() } = {}) {
  const over = (e.until_day || e.day) < s.today, how = registers(s, e), here = address(s, e), h = wrong ? 'h1' : 'h2', { field, say } = fields(x, wrong);
  if (sent) return page(s, {
    title: e.title, description: e.title, top: band(s),
    main: `<div class="in read thanks"><h1 class="big">Thank you. You’re registered for ${T(e.title)}.</h1><p class="at">${T(when(e, s.today))}</p>${e.place ? `<p class="at">${T(e.place)}</p>` : ''}
<p class="back"><a class="btn" href="${here}#register">Register somebody else</a></p><p class="back"><a href="${s.base}/events">All events</a></p></div>`
  });
  const sign = over ? '<p class="when">This event is over.</p>' : !e.register ? '' : !how ? '<p class="when">Registration is closed.</p>' : `${MUST}<p class="go"><a class="btn" href="${how === 'link' ? T(e.link) : '#register'}">Register</a></p>${how === 'link' ? `<p class="leads">This takes you to ${T(new URL(e.link).hostname.replace(/^www\./, ''))}</p>` : ''}`;
  const form = how !== 'form' ? '' : `<form class="send" id="register" method="post" action="${here}">
<${h}>Register for ${T(e.title)}</${h}>${say}<p class="small">Please fill in the field with a <i>*</i>.</p>
${field('name', 'Name' + STAR, NAME_FIELD)}
${field('phone', 'Contact number' + FREE, PHONE_FIELD)}
${field('email', 'E-mail' + FREE, EMAIL_FIELD)}
${field('address', 'Address' + FREE, 'maxlength="200" autocomplete="street-address"')}
${trap(at)}
<button class="btn"${s.look ? ' disabled' : ''}>Register</button>
<p class="small last">Only the church can see this. It’s deleted one month after the event.</p>
</form>`;
  if (wrong) return page(s, { title: e.title, description: e.title, top: band(s), main: `<div class="in read event">${form}<p class="back"><a href="${here}">See the event again</a></p></div>` });
  return page(s, {
    title: e.title, description: [when(e, s.today), e.place, plain(e.body, 130)].filter(Boolean).join('. '), picture: e.picture, type: 'article', top: band(s),
    main: `<article class="in read event">${tile(e.day)}<div class="about"><h1>${T(e.title)}</h1><p class="at">${T(when(e, s.today))}</p>${e.place ? `<p class="at">${T(e.place)} <a class="map" href="${T(map(e.place))}">Map</a></p>` : ''}${closed ? '<p class="must" role="alert">That didn’t arrive: this form is closed now.</p>' : ''}${sign}</div>${photo(e)}${e.body.length ? `<div class="text">${toHtml(e.body)}</div>` : ''}${form}<p class="back"><a href="${s.base}/events">All events</a></p></article>`
  });
}
export { eventPage as event };
export function contact(s) {
  const c = s.pages.contact, any = ['pastor', 'phone', 'email', 'facebook'].some(k => c[k]), t = set(s).service;
  return page(s, {
    title: 'Contact us', description: `How to reach ${LONG}, Wellington.`, top: band(s, 'Contact us'),
    main: `<div class="in read contact">${any ? '' : `<p class="big">Our contact details will follow soon. Until then, come and talk to us on ${T(t.day)} at ${clock(t.time)}.</p>`}${any || c.address ? list(s) : ''}${c.note ? `<p class="note">${T(c.note).replace(/\n/g, '<br>')}</p>` : ''}${c.body?.length ? `<div class="text">${toHtml(c.body)}</div>` : ''}</div>`
  });
}
// The form for a prayer request. sent: it has arrived. wrong: what isn't right yet, with everything that was typed
export function prayer(s, { sent = false, wrong = null, x = {}, at = Date.now() } = {}) {
  const p = set(s).prayer, { field, bad, say } = fields(x, wrong);
  return page(s, {
    title: 'Prayer request', description: `Send ${LONG}, Wellington, a prayer request.`, top: band(s, 'Prayer request'),
    main: sent ? `<div class="in read"><p class="big">Thank you. Your prayer request has arrived, and we’ll pray for you.</p><p class="back"><a class="btn" href="${s.base}/">Go to the front page</a></p></div>` : `<div class="in read prayer">
${p.verse ? `<blockquote><p>${broken(p.verse)}</p>${p.from ? `<cite>${T(p.from)}</cite>` : ''}</blockquote>` : ''}
<form class="send" method="post" action="${s.base}/prayer">
${say}<p class="small">Please fill in the fields with a <i>*</i>.</p>
${field('name', 'Name' + STAR, NAME_FIELD)}
<label>Prayer request${STAR}<textarea name="words" rows="8" required maxlength="5000"${bad('words')}>${T(x.words || '')}</textarea></label>
<h2>Stay connected</h2>
<p>Fill these in if you’d like us to contact you.</p>
${field('email', 'E-mail' + FREE, EMAIL_FIELD)}
${field('phone', 'Phone' + FREE, PHONE_FIELD)}
${field('address', 'Address' + FREE, 'maxlength="200"')}
${trap(at)}
<button class="btn">Send</button>
</form>
${p.under ? `<p class="under">${broken(p.under)}</p>` : ''}</div>`
  });
}
export const join = s => page(s, {
  title: 'Join us', description: set(s).join || `How to join ${LONG}, Wellington.`, top: band(s, 'Join us'),
  main: `<div class="in read"><div class="text">${toHtml(s.pages.join.body || firstJoin(set(s))) || '<p>How to join us will follow soon.</p>'}</div></div>`
});
export const missing = s => page(s, {
  title: 'This page isn’t here', description: 'This page isn’t here.', top: band(s, 'This page isn’t here'),
  main: `<div class="in read"><div class="text"><p>It may have been taken off the website, or there’s a typing mistake in the address.</p></div><p class="back"><a class="btn" href="${s.base}/">Go to the front page</a></p></div>`
});
