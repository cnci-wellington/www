/* How the page is put together. The words that change (times, address, notices) are in details.json. */
const T = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ZONE = 'Pacific/Auckland';

// The day and time of the next service, in Wellington, whatever the server's own clock says
export function nextService(s, now) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-NZ', { timeZone: ZONE, weekday: 'long', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  let ahead = (days.indexOf(s.day) - days.indexOf(p.weekday) + 7) % 7;
  const over = +p.hour * 60 + +p.minute > s.hour * 60 + s.minute + 20;        // (twenty minutes in, it is still "today")
  if (!ahead && over) ahead = 7;
  const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day + ahead));
  const date = new Intl.DateTimeFormat('en-NZ', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(d);
  const h = s.hour % 12 || 12, time = h + (s.minute ? ':' + String(s.minute).padStart(2, '0') : '') + (s.hour < 12 ? ' am' : ' pm');
  return { ahead, words: ahead === 0 ? `today at ${time}` : ahead === 1 ? `tomorrow, ${s.day} ${date}, at ${time}` : `${s.day} ${date} at ${time}`, time };
}

// The letters on the sign. Each is a tile in its row, a little out of line, as on a real one
export function tiles(lines) {
  let n = 0;
  const rows = [0, 1, 2].map(i => lines[i] || '');
  return rows.map(l => `<span class="row">${[...l].map(c => c === ' ' ? '<i class="gap"></i>' : `<i style="--n:${n++};--y:${((n * 7) % 5 - 2) * .012}em;--r:${((n * 11) % 7 - 3) * .35}deg">${T(c)}</i>`).join('')}</span>`).join('');
}

// What visitors see until the whole page is ready: the name, and nothing that the church hasn't agreed to yet
export function placeholder(origin) {
  return `<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CNCI Wellington</title>
<meta name="description" content="Christ New Creation International, Wellington. Our new website is on its way.">
<meta name="theme-color" content="#1c3f63">
<meta property="og:type" content="website"><meta property="og:title" content="CNCI Wellington"><meta property="og:url" content="${T(origin)}/">
<meta property="og:description" content="Our new website is on its way."><meta property="og:image" content="${T(origin)}/img/logo.png">
<link rel="icon" href="/img/icon.png"><link rel="apple-touch-icon" href="/img/icon.png">
<link rel="preload" href="/fonts/league-gothic-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
</head>
<body class="soon">
<main>
  <img src="/img/logo.png" width="240" height="240" alt="">
  <h1>Christ New&nbsp;Creation International <span>Wellington</span></h1>
  <p>Our new website is on its way.</p>
</main>
</body>
</html>`;
}

export function page(d, now, draft, origin) {
  const next = nextService(d.service, now), first = d.meetings[0];
  const gap = what => draft ? `<mark class="todo">To fill in: ${T(what)}</mark>` : '';
  const ask = x => draft && x.check ? '<mark class="todo small">Is this right?</mark>' : '';
  const link = (href, words) => `<a href="${T(href)}">${T(words)}</a>`;
  const map = d.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.address) : '';
  const contact = [
    d.phone && ['Phone or text', link('tel:' + d.phone.replace(/[^\d+]/g, ''), d.phone)],
    d.email && ['E-mail', link('mailto:' + d.email, d.email)],
    d.facebook && ['Facebook', link(d.facebook, d.facebook.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))]
  ].filter(Boolean);
  const paras = t => String(t).split(/\n+/).map(p => `<p>${T(p)}</p>`).join('');
  const photos = (d.photos || []).length ? d.photos.map(p => `<figure><img src="/img/${T(p.file)}" alt="${T(p.words || '')}" loading="lazy">${p.words ? `<figcaption>${T(p.words)}</figcaption>` : ''}</figure>`).join('')
    : draft ? '<div class="frame">A photo of a Sunday goes here</div><div class="frame">And one of a Connect Group</div>' : '';
  const sec = (id, title, body) => body ? `<section class="sec" id="${id}"><h2>${title}</h2><div class="say">${body}</div></section>` : '';
  return `<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CNCI Wellington: church on Sunday at ${T(next.time)}</title>
<meta name="description" content="Christ New Creation International, Wellington. Sunday service every Sunday at ${T(next.time)}. Everyone is welcome.">
<meta name="theme-color" content="#1f4a39">
<meta property="og:type" content="website"><meta property="og:title" content="CNCI Wellington"><meta property="og:url" content="${T(origin)}/">
<meta property="og:description" content="Sunday service every Sunday at ${T(next.time)}. Everyone is welcome."><meta property="og:image" content="${T(origin)}/img/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${d.address ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Church', name: 'Christ New Creation International, Wellington', alternateName: 'CNCI Wellington', url: origin + '/', address: d.address, ...(d.phone ? { telephone: d.phone } : {}), ...(d.email ? { email: d.email } : {}) }).replace(/</g, '\\u003c')}</script>` : ''}
<link rel="icon" href="/img/icon.png"><link rel="apple-touch-icon" href="/img/icon.png">
<link rel="preload" href="/fonts/league-gothic-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
</head>
<body>
${draft ? '<p class="draft">Draft. The yellow marks show what is still needed. <a href="/draft?final">See it without them</a></p>' : ''}
<header class="top">
  <a class="name" href="#top"><img src="/img/logo-192.webp" width="56" height="56" alt=""><span><b>Christ New Creation International</b> Wellington</span></a>
  <nav aria-label="On this page"><a href="#first">Your first Sunday</a><a href="#where">Where we meet</a>${contact.length || draft ? '<a href="#hello">Say hello</a>' : ''}</nav>
</header>
<main id="top">
<div class="scene">
  <img class="view" src="/img/harbour.svg" alt="">
  <h1 class="unseen">Christ New Creation International, Wellington. Sunday service every Sunday at ${T(next.time)}. All welcome.</h1>
  <div class="board" aria-hidden="true">
    <div class="face"><p class="head"><img src="/img/logo-192.webp" width="60" height="60" alt="">CNCI Wellington</p><p class="letters" id="letters">${tiles(first.sign)}</p></div>
    <div class="posts"></div>
  </div>
</div>
<div class="ground">
  <p class="next"><span>The next service is <b>${T(next.words)}</b>.</span> <a class="btn" href="#first">Coming for the first time?</a></p>
  <h2 class="unseen">Our week</h2>
  <ul class="week" id="week">${d.meetings.map((m, i) => `
    <li><button type="button" aria-pressed="${i === 0}" data-sign="${T(JSON.stringify(m.sign))}"><span class="day">${T(m.day)}</span><span class="time">${T(m.time)}</span><b>${T(m.name)}</b><span class="who">${T(m.who)}</span></button></li>`).join('')}
  </ul>
  <p class="hint" id="hint" hidden>Press one, and the sign changes.</p>
</div>
${(d.notices || []).length ? sec('news', 'Notices', d.notices.map(n => `<article class="news"><h3>${T(n.title)}</h3>${n.when ? `<p class="when">${T(n.when)}</p>` : ''}<p>${T(n.text)}</p></article>`).join('')) : ''}
${sec('first', 'Your first Sunday', d.first_visit.map(x => `<h3>${T(x.q)}</h3><p>${T(x.a)} ${ask(x)}</p>`).join(''))}
<section class="verse" id="name"><div><h2>Why “New Creation”?</h2>
  <blockquote><p>Therefore if anyone is in Christ, he is a new creation. The old things have passed away. Behold, all things have become new.</p></blockquote>
  <p class="ref">2 Corinthians 5:17, World English Bible. It is the verse on our logo.</p></div></section>
${sec('about', 'Who we are', (d.about ? paras(d.about) : gap('a few sentences about the church: how it began, and who comes')) + (d.pastor ? `<h3>Our pastor</h3>${paras(d.pastor)}` : draft ? `<p>${gap('the pastor’s name, and a few words of welcome')}</p>` : ''))}
${photos ? `<div class="photos">${photos}</div>` : ''}
${sec('believe', 'What we believe', d.believe ? paras(d.believe) : gap('what we believe, in the church’s own words'))}
${sec('where', 'Where we meet', `<h3>On Sunday</h3>${d.address ? `<p class="big">${T(d.address)}</p><p>${link(map, 'Open it in Google Maps')}</p>` : draft ? gap('the address of the Sunday service') : '<p>Get in touch, and we’ll tell you how to find us.</p>'}${d.address_note ? `<p>${T(d.address_note)}</p>` : draft ? `<p>${gap('parking, the nearest bus or train, which door')}</p>` : ''}
  <h3>During the week</h3><p>${T(d.week_places)} ${ask({ check: true })}</p>`)}
${sec('hello', 'Say hello', !contact.length && !draft ? '' : `<p>Do you have a question, or would you like someone to look out for you on Sunday? Get in touch.</p>${contact.length ? `<dl class="contact">${contact.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>` : ''}${contact.length < 3 && draft ? `<p>${gap([!d.phone && 'a phone number', !d.email && 'an e-mail address', !d.facebook && 'the Facebook page'].filter(Boolean).join(', '))}</p>` : ''}`)}
</main>
<footer class="foot"><p>Christ New Creation International, Wellington</p>${d.members_site ? `<p>Are you one of us? ${link(d.members_site, 'Rosters and songs')}</p>` : ''}</footer>
<script src="/js/sign.js" defer></script>
</body>
</html>`;
}
