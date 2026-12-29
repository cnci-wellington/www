/* The database of the website (Cloudflare D1, linked as DB in wrangler.jsonc): posts, events and who has registered for them, Contact us, Join us, the setup, prayer requests, pictures.
   The tables are made by themselves when the admin page is opened, or a form is sent, for the first time. */
import { clean, plain } from './public/js/text.js';
import { here } from './public/js/dates.js';

const TABLES = [
  // day, time, until_day and until_time are Wellington's; starts and ends are made from them, to put events in order. intro: the first words, for the lists
  // register: how people register for an event: '' (they don't have to), 'form' (on this website) or 'link' (somewhere else, at the address in link)
  `CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, kind TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, intro TEXT NOT NULL DEFAULT '', picture TEXT NOT NULL DEFAULT '', words TEXT NOT NULL DEFAULT '',
    day TEXT NOT NULL, time TEXT NOT NULL DEFAULT '', until_day TEXT NOT NULL DEFAULT '', until_time TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', starts TEXT NOT NULL, ends TEXT NOT NULL,
    shown INTEGER NOT NULL DEFAULT 0, first INTEGER, made INTEGER NOT NULL, changed INTEGER NOT NULL, register TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', UNIQUE (kind, slug))`,
  'CREATE INDEX IF NOT EXISTS items_order ON items (kind, shown, starts)',
  'CREATE TABLE IF NOT EXISTS pages (name TEXT PRIMARY KEY, data TEXT NOT NULL, changed INTEGER NOT NULL)',
  "CREATE TABLE IF NOT EXISTS pictures (id TEXT PRIMARY KEY, type TEXT NOT NULL, w INTEGER, h INTEGER, data TEXT NOT NULL, small_type TEXT NOT NULL DEFAULT '', small TEXT NOT NULL DEFAULT '', made INTEGER NOT NULL)",
  'CREATE TABLE IF NOT EXISTS tries (who TEXT NOT NULL, at INTEGER NOT NULL)',
  "CREATE TABLE IF NOT EXISTS prayers (id TEXT PRIMARY KEY, name TEXT NOT NULL, words TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS signups (id TEXT PRIMARY KEY, item TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS signups_item ON signups (item, at)',
  'SELECT register, link FROM items LIMIT 1'       // (says whether the database is from before the registration)
];
const make = db => db.batch(TABLES.map(t => db.prepare(t)));
// What was added to posts and events later. A database that was made before gets it here, once
async function later(db, e) {
  if (!/no such column/i.test(e?.message)) throw e;
  for (const k of ['register', 'link']) await db.prepare(`ALTER TABLE items ADD COLUMN ${k} TEXT NOT NULL DEFAULT ''`).run().catch(e => { if (!/duplicate column/i.test(e?.message)) throw e; });       // (another visitor may do it in the same moment)
  return make(db);
}
const made = new WeakMap();
export async function open(env) {
  if (!env.DB) return null;
  if (!made.has(env.DB)) made.set(env.DB, make(env.DB).catch(e => later(env.DB, e)).catch(e => { made.delete(env.DB); throw e; }));
  await made.get(env.DB);
  return env.DB;
}
const all = async (q, ...v) => (await q.bind(...v).all()).results;
const item = r => r && { ...r, body: r.body ? JSON.parse(r.body) : [], shown: !!r.shown };
export const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const both = rows => { const o = { contact: {}, join: {}, setup: {} }; for (const r of rows) o[r.name] = { ...JSON.parse(r.data), changed: r.changed }; return o; };

// ---- for visitors: only what is published. A page says all that it needs, and gets it in one trip to the database
const LIST = 'SELECT id, kind, slug, title, intro, picture, words, day, time, until_day, until_time, place, register FROM items', items = rows => rows.map(item);
export const q = {
  pages: () => ({ sql: 'SELECT name, data, changed FROM pages', with: [], make: both }),
  // (a post with a later date waits for that day)
  posts: (today, limit, offset = 0) => ({ sql: LIST + " WHERE kind = 'post' AND shown = 1 AND starts < ? ORDER BY starts DESC, made DESC LIMIT ? OFFSET ?", with: [today + 'T24', limit, offset], make: items }),
  coming: (now, limit) => ({ sql: LIST + " WHERE kind = 'event' AND shown = 1 AND ends >= ? ORDER BY starts, made LIMIT ?", with: [now, limit], make: items }),
  past: (now, limit) => ({ sql: LIST + " WHERE kind = 'event' AND shown = 1 AND ends < ? ORDER BY starts DESC, made DESC LIMIT ?", with: [now, limit], make: items }),
  one: (kind, slug) => ({ sql: 'SELECT i.*, p.w, p.h FROM items i LEFT JOIN pictures p ON p.id = i.picture WHERE i.kind = ? AND i.slug = ? AND i.shown = 1', with: [kind, slug], make: rows => item(rows[0]) || null })
};
export async function read(db, asked) {
  const r = await db.batch(asked.map(a => a.with.length ? db.prepare(a.sql).bind(...a.with) : db.prepare(a.sql)));
  return asked.map((a, i) => a.make(r[i]?.results || []));
}

// Pictures are kept as text (base64): the database gives that back much faster than bytes
export const picture = (db, id, small) => db.prepare(small ? "SELECT CASE small WHEN '' THEN type ELSE small_type END AS type, CASE small WHEN '' THEN data ELSE small END AS data FROM pictures WHERE id = ?" : 'SELECT type, data FROM pictures WHERE id = ?').bind(id).first();
export function bytes(t) { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t); const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
export function text(b) { if (b.toBase64) return b.toBase64(); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }

// ---- for the admin page
export const pages = async db => both(await all(db.prepare('SELECT name, data, changed FROM pages')));
export const list = async db => (await all(db.prepare('SELECT id, kind, slug, title, day, time, until_day, until_time, place, ends, shown, changed, register FROM items ORDER BY starts DESC, made DESC'))).map(r => ({ ...r, shown: !!r.shown }));
export const byId = async (db, id) => item(await db.prepare('SELECT i.*, p.w, p.h, (SELECT COUNT(*) FROM signups s WHERE s.item = i.id) AS signups FROM items i LEFT JOIN pictures p ON p.id = i.picture WHERE i.id = ?').bind(id).first());

const slugOf = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(.{20,60})-.*$/, (all, start) => all.length > 60 ? start : all).slice(0, 60);        // (a long title is cut between two words)
// (not with LIKE: Cloudflare's database allows only 50 letters in it, and a title can be longer. A full stop comes right after a hyphen)
async function freeSlug(db, kind, title, id) {
  const base = slugOf(title) || kind, taken = new Set((await all(db.prepare('SELECT slug FROM items WHERE kind = ? AND id != ? AND (slug = ? OR (slug > ? AND slug < ?))'), kind, id, base, base + '-', base + '.')).map(r => r.slug));
  let s = base, n = 2; while (taken.has(s)) s = base + '-' + n++;
  return s;
}
export async function save(db, x, again = 6) {
  const now = Date.now(), old = x.id ? await byId(db, x.id) : null, id = old ? old.id : newId(), body = clean(x.body);
  // the address of a post stays the same once it has been on the website, so that links to it go on working
  const slug = old && old.first ? old.slug : await freeSlug(db, x.kind, x.title, id) + (again < 3 ? '-' + id.slice(0, 4) : '');
  const v = {
    id, kind: x.kind, slug, title: x.title, body: JSON.stringify(body), intro: plain(body, 240), picture: x.picture, words: x.words, day: x.day, time: x.time, until_day: x.until_day, until_time: x.until_time, place: x.place,
    starts: x.day + 'T' + (x.time || '00:00'), ends: (x.until_day || x.day) + 'T' + (x.until_time || '23:59'), shown: x.shown ? 1 : 0, first: old?.first ?? (x.shown ? now : null), made: old ? old.made : now, changed: old && old.changed >= now ? old.changed + 1 : now, register: x.register, link: x.link
  }, k = Object.keys(v);
  try {
    await db.prepare(`INSERT INTO items (${k}) VALUES (${k.map(() => '?')}) ON CONFLICT (id) DO UPDATE SET ${k.filter(n => !['id', 'kind', 'made'].includes(n)).map(n => `${n} = excluded.${n}`)}`).bind(...Object.values(v)).run();
  } catch (e) {
    if (again && /UNIQUE/i.test(e?.message)) return save(db, x, again - 1);       // somebody else took that address in the same moment
    throw e;
  }
  return byId(db, id);
}
export const remove = (db, id) => db.batch([db.prepare('DELETE FROM items WHERE id = ?').bind(id), db.prepare('DELETE FROM signups WHERE item = ?').bind(id)]);
export async function savePage(db, name, data) {
  const now = Date.now();
  await db.prepare('INSERT INTO pages (name, data, changed) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET data = excluded.data, changed = excluded.changed').bind(name, JSON.stringify(data), now).run();
  return { ...data, changed: now };
}
export async function addPicture(db, type, w, h, data) {
  const id = newId(); await db.prepare('INSERT INTO pictures (id, type, w, h, data, made) VALUES (?, ?, ?, ?, ?, ?)').bind(id, type, w, h, data, Date.now()).run(); return id;
}
// The same picture once more, small, for the lists. It can't be changed afterwards: browsers keep pictures for a year
export const addSmall = (db, id, type, data) => db.prepare("UPDATE pictures SET small_type = ?, small = ? WHERE id = ? AND small = ''").bind(type, data, id).run();
// Pictures that nothing shows any more go after a day (a post that is being written may still need one)
export async function tidy(db) {
  const old = await all(db.prepare('SELECT id FROM pictures WHERE made < ?'), Date.now() - 864e5); if (!old.length) return;
  const used = new Set(), inside = t => { for (const m of t.matchAll(/"img":"([a-z0-9]+)"/g)) used.add(m[1]); };
  for (const r of await all(db.prepare(`SELECT picture, CASE WHEN instr(body, '{"img":') THEN body ELSE '' END AS body FROM items`))) { used.add(r.picture); inside(r.body); }
  for (const r of await all(db.prepare('SELECT data FROM pages'))) inside(r.data);
  const gone = old.filter(r => !used.has(r.id)).slice(0, 50);
  if (gone.length) await db.batch(gone.map(r => db.prepare('DELETE FROM pictures WHERE id = ?').bind(r.id)));
}

// ---- prayer requests: they come from the website, and only whoever is signed in can read them. After four weeks they are deleted
export const FOUR_WEEKS = 28 * 864e5;
export const prayersToday = async db => (await db.prepare('SELECT COUNT(*) AS n FROM prayers WHERE at > ?').bind(Date.now() - 864e5).first()).n;
// (pressing "Send" twice doesn't make two)
export const addPrayer = (db, x) => db.prepare('INSERT INTO prayers (id, name, words, email, phone, address, at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM prayers WHERE name = ? AND words = ? AND at > ?)').bind(newId(), x.name, x.words, x.email, x.phone, x.address, Date.now(), x.name, x.words, Date.now() - 36e5).run();
export const prayers = async db => (await all(db.prepare('SELECT * FROM prayers WHERE at > ? ORDER BY done, at DESC'), Date.now() - FOUR_WEEKS)).map(r => ({ ...r, done: !!r.done, until: r.at + FOUR_WEEKS }));
export const newPrayers = async db => (await db.prepare('SELECT COUNT(*) AS n FROM prayers WHERE done = 0 AND at > ?').bind(Date.now() - FOUR_WEEKS).first()).n;
export const prayedFor = (db, id, done) => db.prepare('UPDATE prayers SET done = ? WHERE id = ?').bind(done ? 1 : 0, id).run();
export const removePrayer = (db, id) => db.prepare('DELETE FROM prayers WHERE id = ?').bind(id).run();

// ---- who has registered for an event, with the form on its page. Only whoever is signed in can read it, and it is deleted together with the event
export const signupsFor = async (db, item) => (await db.prepare('SELECT COUNT(*) AS n FROM signups WHERE item = ?').bind(item).first()).n;
// (pressing "Register" twice doesn't make two)
export const addSignup = (db, item, x) => db.prepare('INSERT INTO signups (id, item, name, phone, email, address, at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM signups WHERE item = ? AND name = ? AND phone = ? AND email = ? AND address = ? AND at > ?)').bind(newId(), item, x.name, x.phone, x.email, x.address, Date.now(), item, x.name, x.phone, x.email, x.address, Date.now() - 36e5).run();
export const signups = db => all(db.prepare('SELECT * FROM signups ORDER BY at DESC'));
export const removeSignup = (db, id) => db.prepare('DELETE FROM signups WHERE id = ?').bind(id).run();

// ---- what goes by itself, every night: prayer requests after four weeks, events (with everybody who registered) one month after they are over, and then the pictures that nothing shows any more
export async function expire(db) {
  await db.batch([
    db.prepare('DELETE FROM prayers WHERE at <= ?').bind(Date.now() - FOUR_WEEKS), db.prepare('DELETE FROM tries WHERE at < ?').bind(Date.now() - 864e5),
    db.prepare("DELETE FROM items WHERE kind = 'event' AND date(substr(ends, 1, 10), '+1 month') <= ?").bind(here().day),
    db.prepare('DELETE FROM signups WHERE item NOT IN (SELECT id FROM items)')
  ]);
}

// ---- signing in: eight tries from one connection, then it has to wait a quarter of an hour. The right password makes them forgotten
const triesSince = (db, who) => db.prepare('SELECT COUNT(*) AS n FROM tries WHERE who = ? AND at > ?').bind(who, Date.now() - 9e5);
// A try is written down first and counted then, so that a hundred in the same moment don't get through either
export async function mayTry(db, who, most = 8) {
  if ((await triesSince(db, who).first()).n >= most) return false;
  const r = await db.batch([db.prepare('DELETE FROM tries WHERE at < ?').bind(Date.now() - 864e5), db.prepare('INSERT INTO tries (who, at) VALUES (?, ?)').bind(who, Date.now()), triesSince(db, who)]);
  return r[2].results[0].n <= most;
}
export const forgetTries = (db, who) => db.prepare('DELETE FROM tries WHERE who = ?').bind(who).run();
