// TrialAgents Fundraise — clickable interface prototype.
// Built on the TrialAgents Feasibility prototype: the same Pipeline shell (#rail, #app, #drawer, header shadow root),
// the Pipeline and Intel class names, and state in memory only. build.mjs joins src/app/*.js in order.
// Statuses, segments, labels and folders belong to the user; nothing here predefines them for a real workspace.
// Access, CDA status, latest activity and everything on Overview are computed from the records in data.js.
const D = structuredClone(window.FUNDRAISE_FIXTURE);
const AX = window.FUNDRAISE_ACCESS, AU = window.FUNDRAISE_AUDIENCE, MAIL = () => window.FUNDRAISE_EMAILS;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const E = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => d ? (+d.slice(8, 10)) + ' ' + MON[+d.slice(5, 7) - 1] : '—';
const dayY = d => d ? day(d) + ' ' + d.slice(0, 4) : '—';
const when = d => d && d.slice(0, 4) !== D.today.slice(0, 4) ? dayY(d) : day(d);
const addDays = AX.addDays, daysTo = d => AX.daysBetween(D.today, d);
const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
const mins = s => s < 60 ? '<1 min' : Math.round(s / 60) + ' min';
const icon = (d, sw) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.7) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"></path></svg>';
const i15 = d => '<svg aria-hidden="true" fill="none" height="15" viewBox="0 0 24 24" width="15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + d + '"></path></svg>';
const I = {
  overview: 'M3 4h7v16H3z M14 4h7v6h-7z M14 14h7v6h-7z',
  investors: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M16 3.5a4 4 0 0 1 0 7.5 M22 21a7 7 0 0 0-4-6.3',
  updates: 'M3 5h18v14H3z M3 6l9 7 9-7', rooms: 'M4 4h16v16H4z M4 9h16 M9 9v11 M12 14h5', documents: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7m-7 4h5',
  settings: 'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2 M11 3v6M7 9v6m8 0v6',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4', sign: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4 M14 20h6',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M16 3.5a4 4 0 0 1 0 7.5 M22 21a7 7 0 0 0-4-6.3',
  download: 'M12 3v12m0 0-4-4m4 4 4-4M4 21h16', upload: 'M12 21V9m0 0-4 4m4-4 4 4M4 3h16', file: 'M6 3h9l4 4v14H6z M14 3v5h5',
  folder: 'M3 6h6l2 2h10v11H3z', question: 'M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z M9.5 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 1.9-2.3 3.5 M12 17h.01',
  note: 'M4 4h16v12H8l-4 4z', calendar: 'M4 5h16v16H4z M4 10h16 M9 3v4 M15 3v4', eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  back: 'M19 12H5 M11 6l-6 6 6 6', check: 'M5 12l5 5L20 7', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  tag: 'M3 12V4h8l10 10-8 8z M7.5 7.5h.01', flag: 'M5 21V4 M5 4h12l-2 4 2 4H5', share: 'M4 12v8h16v-8 M12 3v12 M7 8l5-5 5 5', grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01', building: 'M3 21h18 M5 21V5h9v16 M14 9h5v12 M8 9h3 M8 13h3 M8 17h3',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
};
// One colour and icon per kind of event, used on Overview, Investors and the panels.
const KIND = {update: ['#3354ac', 'updates'], room: ['#2f8a64', 'share'], view: ['#1f7a8c', 'eye'], download: ['#1f7a8c', 'download'], question: ['#8538a4', 'question'],
  cda: ['#8a5a2b', 'sign'], access: ['#cd6835', 'clock'], change: ['#536478', 'tag'], note: ['#536478', 'note'], step: ['#536478', 'flag'], colleague: ['#536478', 'people']};
const A = window.FUNDRAISE_MARKS || {ChatGPT: '', Claude: ''};
const PAGES = [['overview', 'Overview'], ['investors', 'Investors'], ['updates', 'Updates'], ['rooms', 'Data rooms'], ['documents', 'Documents']];
const CDA_STEPS = ['Sent', 'Downloaded', 'Returned', 'Final'];
const S = {
  surface: 'team', view: 'overview', inv: 'orgs', layout: 'table', f: {q: '', status: '', segment: '', type: '', owner: ''}, sel: [],
  updateId: null, uf: {label: '', state: ''}, roomId: null, roomTab: 'documents', act: 'person', folder: 'all', settingsTab: 'App', logF: {q: '', source: '', action: ''}, logPage: 1,
  viewer: {contact: null, step: 'code', roomId: null, docId: null, updateId: null, codeSent: false, back: null},
  aud: null, editing: null, sort: {}, addTab: 'org',
};

/* ---------- Lookups ---------- */
const org = id => D.orgs.find(o => o.id === id);
const contact = id => D.contacts.find(c => c.id === id);
const room = id => D.rooms.find(r => r.id === id);
const doc = id => D.documents.find(d => d.id === id);
const upd = id => D.updates.find(u => u.id === id);
const member = id => D.team.find(m => m.id === id);
const memberByName = n => D.team.find(m => m.name === n);
const nameOf = c => c ? c.first + ' ' + c.last : '';
const contactsOf = oid => D.contacts.filter(c => c.org === oid && !c.archived);
const orgName = c => c.org ? org(c.org).name : '';
const ver = d => d.versions[d.versions.length - 1];
// PDF and images open in the browser viewer. Word, Excel, PowerPoint and HTML files cannot: in a room they must be downloadable.
const viewable = d => d.type === 'PDF' || d.type === 'Image';
const folderOf = id => D.folders.find(f => f.id === id);
const orgStatus = id => D.orgStatuses.find(s => s.id === id);
const contactStatus = id => D.contactStatuses.find(s => s.id === id);
const labelOf = id => D.labels.find(l => l.id === id);
const paid = () => D.plan === 'premium';
const isEditor = () => true;
const sharesOf = c => D.shares.filter(s => s.contact === c.id);
const sharesOfOrg = oid => D.shares.filter(s => contact(s.contact)?.org === oid);
const accessOf = s => AX.accessOf(D, s);
const isOpen = s => AX.isOpenAccess(accessOf(s));
const cdaFor = c => AX.cdaFor(D, c);
const cdaOfOrg = oid => D.cdas.find(x => x.org === oid) || null;
const cdaStatus = AX.cdaStatus;
const cdaHolder = x => x.org ? org(x.org).name : nameOf(contact(x.contact));
const roomWaits = r => !!r.cda && r.items.some(i => i.wait);
const viewsOf = s => D.views.filter(v => v[0] === s.id);
const downloadsOf = s => D.downloads.filter(v => v[0] === s.id);
const secondsOf = s => viewsOf(s).reduce((n, v) => n + v[3], 0);
const openQuestions = () => D.questions.filter(q => !q.answer && !q.closed);
const segOfOrg = oid => AU.segmentsOfOrg(D, oid);
const segOfContact = c => AU.segmentsOfContact(D, c);
const recipients = aud => AU.recipientsOf(D, aud);

/* ---------- Activity, computed from the records ---------- */
// Each event: date, kind, contact id (or ''), org id (or ''), text. Newest first.
function events() {
  const out = [], push = (date, kind, cid, text, extra) => { const c = contact(cid); out.push({date, kind, cid, oid: c?.org || extra?.oid || '', text, ...extra}); };
  for (const u of D.updates) {
    if (u.state === 'sent') u.recipients.forEach(([cid, opened]) => { push(u.shared.date, 'update', cid, 'Update sent: ' + u.title); if (opened) push(opened, 'view', cid, 'Opened update ' + u.title); });
    if (u.state === 'recorded') { (u.shared.attended || []).forEach(cid => push(u.shared.date, 'update', cid, u.shared.how + ': ' + u.title)); (u.audience.orgs || []).forEach(oid => push(u.shared.date, 'update', '', u.shared.how + ': ' + u.title, {oid})); }
  }
  for (const s of D.shares) {
    const r = room(s.room);
    push(s.from, s.colleagueOf ? 'colleague' : 'room', s.contact, (s.colleagueOf ? 'Added by ' + nameOf(contact(D.shares.find(x => x.id === s.colleagueOf).contact)) + ' to ' : 'Shared ') + r.name);
    if (s.opened) push(s.opened, 'view', s.contact, 'Opened ' + r.name);
    viewsOf(s).forEach(v => push(v[2], 'view', s.contact, 'Viewed ' + doc(v[1]).name + ' · ' + mins(v[3])));
    downloadsOf(s).forEach(v => push(v[2], 'download', s.contact, 'Downloaded ' + doc(v[1]).name));
    if (s.revoked) push(s.revoked, 'access', s.contact, 'Access to ' + r.name + ' revoked');
    if (s.extended) push(s.extended, 'access', s.contact, 'Access to ' + r.name + ' extended to ' + day(s.ends));
  }
  for (const q of D.questions) { const s = D.shares.find(x => x.id === q.share); push(q.date, 'question', s.contact, 'Asked: ' + q.text); if (q.answer) push(q.answer.date, 'question', s.contact, 'Answered by ' + q.answer.by); }
  for (const x of D.cdas) {
    const cid = x.contact || '', extra = {oid: x.org || ''};
    if (x.returned) push(x.returned.date, 'cda', cid, 'Signed CDA returned by ' + x.returned.by, extra);
    if (x.final) push(x.final.date, 'cda', cid, 'CDA marked final by ' + x.final.by, extra);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
const eventsOfOrg = oid => events().filter(e => e.oid === oid);
const eventsOfContact = cid => events().filter(e => e.cid === cid);
const latestOfOrg = oid => eventsOfOrg(oid)[0];
const latestOfContact = cid => eventsOfContact(cid)[0];

// What needs the team, newest first: [kind, date, who (html), what, action (html)]
function attention() {
  const out = [];
  openQuestions().forEach(q => { const s = D.shares.find(x => x.id === q.share), c = contact(s.contact); out.push(['question', q.date, contactLink(c), 'Question in ' + room(q.room).name + (q.doc ? ' · ' + doc(q.doc).name : ''), q.text, link('Answer', 'data-goto-question="' + q.id + '"')]); });
  D.cdas.filter(x => x.returned && !x.final).forEach(x => out.push(['cda', x.returned.date, x.org ? orgLink(org(x.org)) : contactLink(contact(x.contact)), 'Signed CDA returned', 'Uploaded by ' + x.returned.by + ' · documents marked after CDA signature open once you confirm it', link('Confirm CDA', 'data-cda-final="' + (x.org || x.contact) + '"')]));
  D.shares.filter(s => accessOf(s) === 'Ending soon' || (accessOf(s) === 'CDA pending' && daysTo(s.ends) <= 7 && daysTo(s.ends) >= 0)).forEach(s => out.push(['access', s.ends, contactLink(contact(s.contact)), 'Access to ' + room(s.room).name + ' ends ' + (daysTo(s.ends) === 0 ? 'today' : 'in ' + plural(daysTo(s.ends), 'day')), 'Heads-up emails go 3 days and 1 day before', link('Extend', 'data-extend="' + s.id + '"')]));
  D.shares.filter(s => !s.revoked && s.ends < D.today && daysTo(s.ends) >= -3).forEach(s => out.push(['access', s.ends, contactLink(contact(s.contact)), 'Access to ' + room(s.room).name + ' ended ' + day(s.ends), 'Extend it if they need more time', link('Extend', 'data-extend="' + s.id + '"')]));
  D.orgs.filter(o => o.next && o.next.date <= D.today).forEach(o => out.push(['step', o.next.date, orgLink(o), 'Next step ' + (o.next.date < D.today ? 'overdue' : 'due today'), o.next.text, link('Open', 'data-org="' + o.id + '"')]));
  D.updates.filter(u => u.state === 'draft' && u.comments.some(c => !c.resolved)).forEach(u => out.push(['update', u.comments.find(c => !c.resolved).date, '<span class="item-name">' + E(u.title) + '</span>', 'Draft with an open comment', u.comments.find(c => !c.resolved).by + ': ' + u.comments.find(c => !c.resolved).text, link('Review', 'data-update="' + u.id + '"')]));
  return out.sort((a, b) => b[1].localeCompare(a[1]));
}

// Engagement over the last 7 days, per organisation (or lone contact): seconds in rooms and updates opened.
function engagement() {
  const since = addDays(D.today, -7), by = {};
  for (const v of D.views) if (v[2] > since) { const s = D.shares.find(x => x.id === v[0]), c = contact(s.contact), k = c.org || c.id; (by[k] = by[k] || {k, secs: 0, docs: {}, people: new Set(), rooms: new Set()}); by[k].secs += v[3]; by[k].docs[v[1]] = (by[k].docs[v[1]] || 0) + v[3]; by[k].people.add(c.id); by[k].rooms.add(s.room); }
  return Object.values(by).sort((a, b) => b.secs - a.secs);
}
