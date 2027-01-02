/* The HymnShip website. The pages in public/ need no program: Cloudflare gives them out by itself. This file does two things:
     /video/00.mp4   a tutorial video from the storage (R2). The browser asks for it part by part, and an iPhone only plays it that way
     /check          is everything there? For you: which videos are missing in the storage, and which files the newest release has
   public/videos.json says which file belongs to which number. Nothing here writes anything, and there is no key or password. */
import LIST from './public/videos.json';

const text = (t, status, head) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...head } });

async function video(request, env, id) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return text('Only for watching.', 405, { Allow: 'GET, HEAD' });
  const v = LIST.find(x => x.id === id);
  if (!v) return text('There is no such video.', 404);
  if (!env.VIDEOS) return text('The video storage is not connected. Open /check.', 503);
  const info = await env.VIDEOS.head(v.file);
  if (!info) return text('This video is not in the storage yet: ' + v.file, 404);
  const size = info.size, head = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'ETag': info.httpEtag, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' };
  if ((request.headers.get('If-None-Match') || '').split(/,\s*/).includes(info.httpEtag)) return new Response(null, { status: 304, headers: head });
  // which part: "bytes=0-1", "bytes=5000-", "bytes=-500" (the last 500). Anything else: the whole video
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || ''), old = request.headers.get('If-Range');
  let from = 0, to = size - 1, part = !!m && !!(m[1] || m[2]) && (!old || old === info.httpEtag);
  if (part) {
    if (m[1]) { from = +m[1]; if (m[2]) to = Math.min(+m[2], size - 1); } else from = Math.max(0, size - +m[2]);
    if (from > to || from >= size) return text('This video is shorter.', 416, { 'Content-Range': 'bytes */' + size });
    head['Content-Range'] = `bytes ${from}-${to}/${size}`;
  }
  head['Content-Length'] = String(to - from + 1);
  if (request.method === 'HEAD') return new Response(null, { status: part ? 206 : 200, headers: head });
  const o = await env.VIDEOS.get(v.file, part ? { range: { offset: from, length: to - from + 1 } } : undefined);
  return o ? new Response(o.body, { status: part ? 206 : 200, headers: head }) : text('This video is not in the storage yet: ' + v.file, 404);
}

const safe = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
async function check(env) {
  const row = (ok, what, more) => `<li class="${ok ? 'yes' : 'no'}"><b>${ok ? 'Yes' : 'Not yet'}</b><div><h2>${what}</h2>${more || ''}</div></li>`;
  let rows = '', have = null, problem = '';
  if (env.VIDEOS) { try { have = new Map(); let c; do { const r = await env.VIDEOS.list({ limit: 1000, cursor: c }); r.objects.forEach(o => have.set(o.key, o.size)); c = r.truncated ? r.cursor : null; } while (c); } catch (e) { have = null; problem = e.message; } }
  rows += row(!!have, 'The video storage is connected', have ? '' : `<p>On Cloudflare, open <b>R2</b> and create the bucket <b>hymnship-videos</b>. Then open this website under <b>Workers &amp; Pages</b>, <b>Deployments</b>, and deploy it again. ${safe(problem)}</p>`);
  if (have) {
    const missing = LIST.filter(v => !have.has(v.file)), names = new Set(LIST.map(v => v.file)), extra = [...have.keys()].filter(k => !names.has(k));
    rows += row(!missing.length, `${LIST.length - missing.length} of ${LIST.length} videos are in the storage`, missing.length ? `<p>Upload ${missing.length === 1 ? 'this file' : 'these files'} to the bucket, with exactly ${missing.length === 1 ? 'this name' : 'these names'}:</p><ul>${missing.map(v => '<li>' + safe(v.file) + '</li>').join('')}</ul>` : '');
    if (extra.length) rows += `<li class="note"><b>Note</b><div><h2>In the storage, but not on the list</h2><p>Nobody sees these. A name in <b>videos.json</b> may be written differently.</p><ul>${extra.slice(0, 40).map(k => '<li>' + safe(k) + '</li>').join('')}</ul></div></li>`;
  }
  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>HymnShip website: check</title>
<link rel="icon" href="/img/icon.png">
<link rel="stylesheet" href="/css/site.css">
</head>
<body>
<header class="top"><nav class="bar in" aria-label="Main"><a class="mark" href="/"><img src="/img/icon.png" alt="" width="40" height="40">HymnShip</a><a href="/videos">Videos</a></nav></header>
<main class="in check"><h1>Is everything there?</h1><ul class="checks">${rows}<li id="rel"><b>…</b><div><h2>The newest HymnShip on GitHub</h2><p>Asking GitHub.</p></div></li></ul></main>
<script src="/js/download.js"></script>
</body>
</html>`;
  return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' } });
}

export default {
  async fetch(request, env) {
    const p = new URL(request.url).pathname, m = /^\/video\/(\d\d)\.mp4$/.exec(p);
    try {
      if (m) return await video(request, env, m[1]);
      if (p === '/check') return await check(env);
    } catch (e) { return text('Something went wrong here. Try it again in a moment.', 500); }
    return env.ASSETS.fetch(request);
  }
};
