/* What is sent with the form on the page of an event. It goes into the database; only whoever is signed in at /admin can read it. */
import * as store from './store.js';
import { line, PHONE, EMAIL, visitor } from './admin.js';
import { typed } from './prayer.js';

// Gives back { sent: true }, or what isn't right, with everything that was typed (as in prayer.js)
export async function register(request, env, event) {
  const { f, at, ours } = await typed(request), x = { name: line(f.get('name'), 120), phone: line(f.get('phone'), 40), email: line(f.get('email'), 160), address: line(f.get('address'), 200) };
  const not = (say, field = '', status = 422) => ({ wrong: { say, field }, x, at, status });
  if (!ours) return not('That didn’t arrive. Press “Register” once more.', '', 403);
  if (!x.name) return not('Please fill in your name.', 'name');
  if (x.phone && !PHONE(x.phone)) return not('The contact number can only have digits, spaces, brackets and a +. You can also leave it empty.', 'phone');
  if (x.email && !EMAIL.test(x.email)) return not('The e-mail address isn’t complete. You can also leave it empty.', 'email');
  // Programs that fill in every form they find: they fill in the field that nobody sees, or are ready after a moment
  if (f.get('leave_empty')) return { sent: true };
  if (Date.now() - at < 2000) return not('That was very quick. Please press “Register” once more.');
  try {
    const db = await store.open(env); if (!db) throw new Error('no database');
    // (a whole church in the same Wi-Fi is one connection, and everybody may register right after the service)
    if (!await store.mayTry(db, await visitor(request, env, 'register'), 300) || await store.signupsFor(db, event.id) >= 3000) return not('Too many people are registering just now. Please try again later.', '', 429);
    await store.addSignup(db, event.id, x); return { sent: true };
  } catch (e) { console.error('A registration:', e?.message); return not('That didn’t arrive: the website has a problem at the moment. What you typed is still here. Please try again later.', '', 503); }
}
