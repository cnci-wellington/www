/* The text of a post, an event or a page. It is kept as a list of blocks, never as HTML: the HTML is made here, each time it is shown,
   so nothing that is typed or pasted can do anything on the website. Used by the server and by the editor.
     { p: runs } a paragraph      { h: runs } a heading      { ul: [runs, …] } or { ol: [runs, …] } a list      { img: id, words, w, h } a picture
     runs: [[text, marks, address], …]; marks is "", "b", "i" or "bi" */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const PICTURE = /^[a-z0-9]{12,40}$/;

// Only addresses that a visitor can follow: a web page, an e-mail address, a phone number, or a page of this website
export function address(a, most = 600) {
  a = String(a ?? '').trim().slice(0, most);
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(a)) return 'mailto:' + a;
  if (/^(mailto:|tel:)[^\s<>"']+$/i.test(a)) return a;
  if (/^\/(?![/\\])[^\s<>"']*$/.test(a)) return a;
  if (!/^https?:\/\//i.test(a)) { if (!/^[\w-]+(\.[\w-]+)+([/?#:]|$)/.test(a) || /\s/.test(a)) return ''; a = 'https://' + a; }
  try { const u = new URL(a); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : ''; } catch { return ''; }
}

const words = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, '').slice(0, n);
function runs(list) {
  const out = [];
  for (const r of Array.isArray(list) ? list : []) {
    let t = words(r?.[0], 6e5).replace(/[ \u00a0]+/g, ' '), before = out[out.length - 1];                     // (a web page shows several spaces as one)
    if (t[0] === ' ' && before && /[ \n]$/.test(before[0])) t = t.slice(1); if (!t) continue;
    const m = (/b/.test(r[1] ?? '') ? 'b' : '') + (/i/.test(r[1] ?? '') ? 'i' : ''), a = address(r[2]), last = out[out.length - 1];
    if (last && last[1] === m && last[2] === a) last[0] += t; else out.push([t, m, a]);
  }
  if (out.length) { out[0][0] = out[0][0].replace(/^\s+/, ''); const z = out[out.length - 1]; z[0] = z[0].replace(/\s+$/, ''); }
  return out.filter(r => r[0]).map(([t, m, a]) => a ? [t, m, a] : m ? [t, m] : [t]);
}

// What may be kept: anything else is left out
export function clean(blocks) {
  const out = [];
  for (const b of (Array.isArray(blocks) ? blocks : []).slice(0, 5000)) {
    if (!b || typeof b !== 'object') continue;
    if (b.img) { if (PICTURE.test(b.img)) out.push({ img: b.img, words: words(b.words, 300).trim(), w: Math.min(9999, Math.max(0, b.w | 0)), h: Math.min(9999, Math.max(0, b.h | 0)) }); continue; }
    for (const k of ['p', 'h']) if (b[k]) { const r = runs(b[k]); if (r.length) out.push({ [k]: r }); }
    for (const k of ['ul', 'ol']) if (Array.isArray(b[k])) { const l = b[k].slice(0, 5000).map(runs).filter(r => r.length); if (l.length) out.push({ [k]: l }); }
  }
  return out;
}

// "7:30" never stands at the end of one line with "pm" on the next
export const times = t => t.replace(/(\d) ([ap]m)\b/gi, '$1\u00a0$2');
// An address that is typed in the text becomes a link by itself
const linked = t => t.split(/((?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)\]'’”])/i).map((s, i) => { const a = i % 2 ? address(s) : ''; return a ? `<a href="${esc(a)}">${esc(s)}</a>` : esc(s); }).join('');
const inline = list => list.map(([t, m = '', a = '']) => {
  let s = times(a ? esc(t) : linked(t)).replace(/\n/g, '<br>');
  if (m.includes('i')) s = `<em>${s}</em>`;
  if (m.includes('b')) s = `<strong>${s}</strong>`;
  return a ? `<a href="${esc(a)}">${s}</a>` : s;
}).join('');
// Every picture is there twice: up to 1600 dots wide, and 640. The browser takes the one that is enough
export const sizes = (id, w, wide = '(max-width:860px) 100vw, 760px') => !w || w > 700 ? ` srcset="/pictures/${id}-small 640w, /pictures/${id} ${w || 1600}w" sizes="${wide}"` : '';
const items = l => l.map(r => `<li>${inline(r)}</li>`).join('');
export const toHtml = blocks => clean(blocks).map(b =>
  b.img ? `<figure><img src="/pictures/${b.img}"${sizes(b.img, b.w)} alt=""${b.w && b.h ? ` width="${b.w}" height="${b.h}"` : ''} loading="lazy">${b.words ? `<figcaption>${esc(b.words)}</figcaption>` : ''}</figure>`
    : b.p ? `<p>${inline(b.p)}</p>` : b.h ? `<h2>${inline(b.h)}</h2>` : b.ul ? `<ul>${items(b.ul)}</ul>` : `<ol>${items(b.ol)}</ol>`).join('\n');

// The first words, for a list or a shared link: the paragraphs, or the list if there is nothing else
export function plain(blocks, n = 190) {
  const c = clean(blocks), join = l => l.map(r => r.map(x => x[0]).join('').replace(/\s+/g, ' ').trim()).filter(Boolean).map(t => /[.!?:;…]['"’”)]?$/.test(t) ? t : t + '.').join(' ');
  const t = join(c.flatMap(b => b.p ? [b.p] : [])) || join(c.flatMap(b => b.ul || b.ol || []));
  return times(short(t, n));
}
export function short(t, n) {
  return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '').replace(/[.,;:!?–-]+$/, '') + ' …';
}
