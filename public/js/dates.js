/* Days and times, always as they are in Wellington. A day is '2027-01-03', a time is '16:30'. Used by the server and by the editor. */
const ZONE = 'Pacific/Auckland';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function here(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-NZ', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && +d.slice(0, 4) >= 1900 && !isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
export const isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const parts = d => ({ year: +d.slice(0, 4), month: MONTHS[+d.slice(5, 7) - 1], date: +d.slice(8), weekday: DAYS[new Date(d + 'T00:00:00Z').getUTCDay()] });

// 3 January 2027 (for a post)
export const dated = d => { const p = parts(d); return `${p.date} ${p.month} ${p.year}`; };
// Sunday 3 January, with the year only when it isn't this year or the next few months
export function dayWords(d, today) {
  const p = parts(d), far = Math.abs(Date.parse(d) - Date.parse(today)) > 300 * 864e5;
  return `${p.weekday} ${p.date} ${p.month}${far ? ' ' + p.year : ''}`;
}
export function clock(t) { const h = +t.slice(0, 2), m = t.slice(3); return `${h % 12 || 12}${m === '00' ? '' : ':' + m}\u00a0${h < 12 ? 'am' : 'pm'}`; }        // (never "6" on one line and "pm" on the next)

// From when to when: 4:30 pm to 6 pm
export const hours = e => clock(e.time) + (e.until_time ? ' to ' + clock(e.until_time) : '');

// When an event is, in one line
export function when(e, today) {
  const a = dayWords(e.day, today), end = e.until_day && e.until_day !== e.day ? e.until_day : '';
  if (end) {
    if (e.time || e.until_time) return `${a}${e.time ? ', ' + clock(e.time) : ''}, to ${dayWords(end, today)}${e.until_time ? ', ' + clock(e.until_time) : ''}`;
    const p = parts(e.day), q = parts(end);
    return p.month === q.month && p.year === q.year ? `${p.weekday} ${p.date} to ${dayWords(end, today)}` : `${a} to ${dayWords(end, today)}`;
  }
  return a + (e.time ? ', ' + hours(e) : '');
}
