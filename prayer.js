/* What is sent with the form for prayer requests. It goes into the database; only whoever is signed in at /admin can read it. */
import * as store from './store.js';
import { line, lines, PHONE, EMAIL, visitor } from './admin.js';

// What was typed into a form of this website (also the one for an event, in register.js). ours: it was sent from this website, and not from another one
export async function typed(request) {
  const from = request.headers.get('Origin'), site = request.headers.get('Sec-Fetch-Site');
  let f = new URLSearchParams(); if (!(+request.headers.get('Content-Length') > 90000)) { const t = await request.text(); if (t.length <= 90000) f = new URLSearchParams(t); }
  return { f, at: +f.get('at') || 0, ours: !from || from === new URL(request.url).origin || site === 'same-origin' };
}

// Gives back { sent: true }, or what isn't right, with everything that was typed, so that nobody has to write it twice
export async function receive(request, env) {
  const { f, at, ours } = await typed(request);
  const x = { name: line(f.get('name'), 120), words: lines(f.get('words'), 5000), email: line(f.get('email'), 160), phone: line(f.get('phone'), 40), address: line(f.get('address'), 200) };
  const not = (say, field = '', status = 422) => ({ wrong: { say, field }, x, at, status });
  if (!ours) return not('That didn’t arrive. Press “Send” once more.', '', 403);
  if (!x.name) return not('Please fill in your name.', 'name');
  if (!x.words) return not('Please write what we can pray for.', 'words');
  if (x.email && !EMAIL.test(x.email)) return not('The e-mail address isn’t complete. You can also leave it empty.', 'email');
  if (x.phone && !PHONE(x.phone)) return not('The phone number can only have digits, spaces, brackets and a +. You can also leave it empty.', 'phone');
  // Programs that fill in every form they find: they fill in the field that nobody sees, or are ready after a moment
  if (f.get('leave_empty')) return { sent: true };
  if (Date.now() - at < 2500) return not('That was very quick. Please press “Send” once more.');
  try {
    const db = await store.open(env); if (!db) throw new Error('no database');
    // (forty from one connection in a quarter of an hour: a whole church in the same Wi-Fi is one connection)
    if (!await store.mayTry(db, await visitor(request, env, 'prayer'), 40) || await store.prayersToday(db) >= 500) return not('Too many requests have arrived just now. Please try again later.', '', 429);
    await store.expire(db); await store.addPrayer(db, x); return { sent: true };
  } catch (e) { console.error('A prayer request:', e?.message); return not('That didn’t arrive: the website has a problem at the moment. Your text is still here. Please try again later, or talk to us on Sunday.', '', 503); }
}
