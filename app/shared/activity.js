// Activity, attention and engagement, worked out from the records (SCOPE › Labels the app sets). Never stored, and never
// set by an assistant. The same rules serve the prototype, the web app, the server (weekly summary) and the tools.
// D is the interface's model (prototype/src/data.js; the web client builds the same shape from the server).
(() => {
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => d ? (+d.slice(8, 10)) + ' ' + MON[+d.slice(5, 7) - 1] : '—';
const mins = s => s < 60 ? '<1 min' : Math.round(s / 60) + ' min';
const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const nameOf = c => c ? [c.first, c.last].filter(Boolean).join(' ') : '';

// Can be viewed online: PDF or an image. Everything else is downloaded (SCOPE › Downloads).
const VIEWABLE = ['PDF', 'Image'];
const viewable = type => VIEWABLE.includes(typeof type === 'string' ? type : type?.type);
// Next step: Overdue before today, due today, otherwise nothing.
const nextLabel = (next, today) => !next || !next.date ? '' : next.date < today ? 'Overdue' : next.date === today ? 'Due today' : '';
// New, New version: added, or given a new version, after a date (the team's last notice, or the contact's last visit).
const newLabel = (doc, since, added) => {
  if (!since) return '';
  const v = doc.versions[doc.versions.length - 1];
  if (added && added > since) return 'New';
  return v && v.date > since ? (doc.versions.length > 1 ? 'New version' : 'New') : '';
};

// Each event: date, kind, contact id (or ''), organisation id (or ''), text. Newest first.
function events(D) {
  const contact = id => D.contacts.find(c => c.id === id), room = id => D.rooms.find(r => r.id === id), doc = id => D.documents.find(d => d.id === id);
  const out = [], push = (date, kind, cid, text, extra) => { if (!date) return; const c = contact(cid); out.push({date, kind, cid: cid || '', oid: c?.org || extra?.oid || '', text, ...extra}); };
  for (const u of D.updates) {
    if (u.state === 'sent') u.recipients.forEach(([cid, opened]) => { push(u.shared.date, 'update', cid, 'Update sent: ' + u.title); if (opened) push(opened, 'view', cid, 'Opened update ' + u.title); });
    if (u.state === 'recorded') { (u.shared.attended || []).forEach(cid => push(u.shared.date, 'update', cid, u.shared.how + ': ' + u.title)); (u.audience.orgs || []).forEach(oid => push(u.shared.date, 'update', '', u.shared.how + ': ' + u.title, {oid})); }
  }
  for (const s of D.shares) {
    const r = room(s.room); if (!r) continue;
    const by = s.colleagueOf ? D.shares.find(x => x.id === s.colleagueOf) : null;
    push(s.from, s.colleagueOf ? 'colleague' : 'room', s.contact, (s.colleagueOf ? 'Added by ' + (by ? nameOf(contact(by.contact)) : 'a colleague') + ' to ' : 'Shared ') + r.name);
    if (s.opened) push(s.opened, 'view', s.contact, 'Opened ' + r.name);
    D.views.filter(v => v[0] === s.id).forEach(v => push(v[2], 'view', s.contact, 'Viewed ' + (doc(v[1])?.name || 'a document') + ' · ' + mins(v[3])));
    D.downloads.filter(v => v[0] === s.id).forEach(v => push(v[2], 'download', s.contact, 'Downloaded ' + (doc(v[1])?.name || 'a document')));
    if (s.revoked) push(s.revoked, 'access', s.contact, 'Access to ' + r.name + ' revoked');
    if (s.extended) push(s.extended, 'access', s.contact, 'Access to ' + r.name + ' extended to ' + day(s.ends));
  }
  for (const q of D.questions) { const s = D.shares.find(x => x.id === q.share); if (!s) continue; push(q.date, 'question', s.contact, 'Asked: ' + q.text); if (q.answer) push(q.answer.date, 'question', s.contact, 'Answered by ' + q.answer.by); }
  for (const x of D.cdas) {
    const cid = x.contact || '', extra = {oid: x.org || ''};
    if (x.returned) push(x.returned.date, 'cda', cid, 'Signed CDA returned by ' + x.returned.by, extra);
    if (x.final) push(x.final.date, 'cda', cid, 'CDA marked final by ' + x.final.by, extra);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
// Latest activity of an organisation or a contact: its newest event.
const latestOf = (D, kind, id, all) => (all || events(D)).find(e => kind === 'org' ? e.oid === id : e.cid === id);

// Needs your attention (Overview), newest first. Each item names its records; the interface draws it.
function attention(D, access) {
  const A = access || globalThis.FUNDRAISE_ACCESS, out = [];
  const room = id => D.rooms.find(r => r.id === id), doc = id => D.documents.find(d => d.id === id), today = D.today;
  for (const q of D.questions.filter(q => !q.answer && !q.closed)) { const s = D.shares.find(x => x.id === q.share); if (!s) continue;
    out.push({kind: 'question', date: q.date, contact: s.contact, what: 'Question in ' + room(q.room).name + (q.doc && doc(q.doc) ? ' · ' + doc(q.doc).name : ''), sub: q.text, action: ['Answer', 'goto-question', q.id]}); }
  for (const x of D.cdas.filter(x => x.returned && !x.final))
    out.push({kind: 'cda', date: x.returned.date, org: x.org || '', contact: x.contact || '', what: 'CDA partially signed', sub: 'Signed copy uploaded by ' + x.returned.by + ' · documents marked after CDA signature open once you mark it fully signed', action: ['Mark fully signed', 'cda-final', x.org || x.contact]});
  for (const s of D.shares) {
    const a = A.accessOf(D, s), left = daysBetween(today, s.ends);
    if (a === 'Ending soon' || (a === 'CDA pending' && left <= 7 && left >= 0))
      out.push({kind: 'access', date: s.ends, contact: s.contact, what: 'Access to ' + room(s.room).name + ' ends ' + (left === 0 ? 'today' : 'in ' + plural(left, 'day')), sub: 'Heads-up emails go 3 days and 1 day before', action: ['Extend', 'extend', s.id]});
    else if (!s.revoked && !room(s.room).closed && s.ends < today && left >= -3)
      out.push({kind: 'access', date: s.ends, contact: s.contact, what: 'Access to ' + room(s.room).name + ' ended ' + day(s.ends), sub: 'Extend it if they need more time', action: ['Extend', 'extend', s.id]});
  }
  for (const o of D.orgs.filter(o => !o.archived && o.next && o.next.date && o.next.date <= today))
    out.push({kind: 'step', date: o.next.date, org: o.id, what: 'Next step ' + (o.next.date < today ? 'overdue' : 'due today'), sub: o.next.text, action: ['Open', 'org', o.id]});
  for (const u of D.updates.filter(u => u.state === 'draft' && u.comments.some(c => !c.resolved))) { const c = u.comments.find(c => !c.resolved);
    out.push({kind: 'update', date: c.date, update: u.id, what: 'Draft with an open comment', sub: c.by + ': ' + c.text, action: ['Review', 'update', u.id]}); }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

// Most engaged, last 7 days: seconds on documents in rooms per organisation (or individual), most first.
function engagement(D) {
  const since = addDays(D.today, -7), by = {};
  for (const v of D.views) {
    if (!(v[2] > since)) continue;
    const s = D.shares.find(x => x.id === v[0]); if (!s) continue;
    const c = D.contacts.find(x => x.id === s.contact); if (!c) continue;
    const k = c.org || c.id;
    (by[k] = by[k] || {k, secs: 0, docs: {}, people: new Set(), rooms: new Set()});
    by[k].secs += v[3]; by[k].docs[v[1]] = (by[k].docs[v[1]] || 0) + v[3]; by[k].people.add(c.id); by[k].rooms.add(s.room);
  }
  return Object.values(by).sort((a, b) => b.secs - a.secs);
}

const api = {events, latestOf, attention, engagement, viewable, VIEWABLE, nextLabel, newLabel, day, mins, plural, addDays, daysBetween, nameOf};
if (typeof window !== 'undefined') window.FUNDRAISE_ACTIVITY = api;
if (typeof globalThis !== 'undefined') globalThis.FUNDRAISE_ACTIVITY = api;
})();
