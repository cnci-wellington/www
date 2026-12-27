/* The website of CNCI Wellington.
   Posts, events, Contact us, Join us and the setup are in a database (store.js) and are written at /admin (admin.js), which nothing on the website leads to.
   The texts that the setup starts with are in details.json. How the pages are put together is in pages.js. Pictures, typefaces and styles are in the folder public. */
import details from './details.json';
import * as store from './store.js';
import * as pages from './pages.js';
import { admin } from './admin.js';
import { here } from './public/js/dates.js';

const { q } = store, PAGES = /^\/(posts|events|contact|join)(\/|$)/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let path = url.pathname;
    if (path === '/admin' || path.startsWith('/admin/')) return admin(request, env, ctx, details);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Only for reading.', { status: 405, headers: { Allow: 'GET, HEAD' } });
    const answer = (html, status = 200) => new Response(request.method === 'HEAD' ? null : html, { status, headers: pages.headers(details.ready && status === 200) });
    const go = to => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-cache' } });
    if (path.startsWith('/pictures/')) return picture(env, path.slice(10), request.method === 'HEAD');
    if (path !== '/' && path.endsWith('/')) return go((path.replace(/\/+$/, '') || '/').replace(/^\/+/, '/') + url.search);

    // Until details.json says "ready": true, visitors see the placeholder. The whole website is at /draft, for those who have to see it first
    let base = '';
    if (path === '/draft' || path.startsWith('/draft/')) {
      base = '/draft'; path = '/' + path.slice(6).replace(/^\/+/, '');                     // (never "//somewhere", which would be another website)
      if (details.ready) return go(path + url.search);
    } else if (!details.ready) return path === '/' ? answer(pages.placeholder(url.origin)) : PAGES.test(path) ? go('/') : env.ASSETS.fetch(request);

    const now = new Date(), clock = here(now), today = clock.day, at = today + 'T' + clock.time;
    const site = { origin: url.origin, base, path, details, now, today, pages: { contact: {}, join: {}, setup: {} } };
    // If the database can't be reached, or is still empty, the website shows everything else
    const read = async (...asked) => {
      if (env.DB) try { return await store.read(env.DB, asked); } catch (e) { if (!/no such table/i.test(e?.message)) console.error('The database:', e?.message); }
      return asked.map(a => a.make([]));
    };

    let m;
    if (path === '/') {
      const [words, posts, events] = await read(q.pages(), q.posts(today, 3), q.coming(at, 4)); site.pages = words;
      return answer(pages.home(site, posts, events));
    }
    if (path === '/posts') {
      const page = Math.max(1, Math.min(9999, parseInt(url.searchParams.get('page'), 10) || 1)), [posts] = await read(q.posts(today, 11, (page - 1) * 10));
      return page > 1 && !posts.length ? go(base + '/posts') : answer(pages.posts(site, posts.slice(0, 10), page, posts.length > 10));
    }
    if (path === '/events') { let coming, past; [site.pages, coming, past] = await read(q.pages(), q.coming(at, 100), q.past(at, 12)); return answer(pages.events(site, coming, past)); }
    if (path === '/contact' || path === '/join') { [site.pages] = await read(q.pages()); return answer(pages[path.slice(1)](site)); }
    if ((m = path.match(/^\/(post|event)s\/([a-z0-9-]{1,90})$/))) {
      const [item, posts] = await read(q.one(m[1], m[2]), q.posts(today, m[1] === 'post' ? 4 : 0));
      if (item && (item.kind === 'event' || item.day <= today)) return answer(item.kind === 'post' ? pages.post(site, item, posts.filter(p => p.id !== item.id).slice(0, 3)) : pages.event(site, item));
    }
    return answer(pages.missing(site), 404);
  }
};

async function picture(env, name, head) {
  const m = name.match(/^([a-z0-9]{12,40})(-small)?$/); let p = null;
  if (m && env.DB) try { p = await store.picture(env.DB, m[1], !!m[2]); } catch (e) { if (!/no such table/i.test(e?.message)) { console.error('The database:', e?.message); return new Response('Try again in a moment.', { status: 503 }); } }
  if (!p) return new Response('This picture isn’t here.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' } });
  return new Response(head ? null : store.bytes(p.data), { headers: { 'Content-Type': p.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff' } });
}
