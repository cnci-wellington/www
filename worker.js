/* The website of CNCI Wellington. There is one page. What it says comes from details.json; how it is put together is in page.js.
   Cloudflare gives out the pictures, the typefaces and the style by itself (the folder public). There is no password and no key here. */
import details from './details.json';
import { page, placeholder } from './page.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const draft = url.pathname === '/draft';
    if (url.pathname !== '/' && !draft) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Only for reading.', { status: 405, headers: { Allow: 'GET, HEAD' } });
    // Until details.json says "ready": true, visitors see the placeholder. The whole page is at /draft, for those who have to
    // see it first: with yellow marks where something is missing, or without them at /draft?final. Once it is ready, /draft is gone.
    if (draft && details.ready) return Response.redirect(url.origin + '/', 302);
    const html = draft || details.ready ? page(details, new Date(), draft && !url.searchParams.has('final'), url.origin) : placeholder(url.origin);
    return new Response(request.method === 'HEAD' ? null : html, { headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300',          // the date of the next service has to stay right
      'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...(details.ready ? {} : { 'X-Robots-Tag': 'noindex' })
    } });
  }
};
