// TrialAgents Fundraise web app. Joined by scripts/build.mjs inside one function with app/web/viewer.js, after
// app/shared/*.js and app/web/client.js; main() starts it.
// TrialAgents Fundraise web app: the reviewed prototype's screens (prototype/src/app/*.js, joined once) with every
// in-memory change replaced by a server operation followed by a reload (client.js). Nothing is optimistic: the page
// shows the reloaded records. The same Pipeline shell (#rail, #app, #drawer, header shadow root) and class names.
// Statuses, segments, labels and folders belong to the user; nothing here predefines them.
// Access, CDA status, latest activity and everything on Overview are computed from the records (app/shared/).
const C = window.FUNDRAISE_CLIENT;
let D = null;
const AX = window.FUNDRAISE_ACCESS, AC = window.FUNDRAISE_ACTIVITY, AU = window.FUNDRAISE_AUDIENCE, MAIL = () => window.FUNDRAISE_EMAILS;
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
  external: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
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
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4', trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
};
// One colour and icon per kind of event, used on Overview, Investors and the panels.
const KIND = {update: ['#3354ac', 'updates'], room: ['#2f8a64', 'share'], view: ['#1f7a8c', 'eye'], download: ['#1f7a8c', 'download'], question: ['#8538a4', 'question'],
  cda: ['#8a5a2b', 'sign'], access: ['#cd6835', 'clock'], change: ['#536478', 'tag'], note: ['#536478', 'note'], step: ['#536478', 'flag'], colleague: ['#536478', 'people']};
const A = window.FUNDRAISE_MARKS || {};
// The website offers every assistant (scripts/build.mjs sets the list); a panel inside an assistant knows only its own
// host (window.fundraiseHost, app/web/panel-host.js): its name, its mark and nothing of the other.
const HOST = window.fundraiseHost || null;
const ASSISTANTS = HOST ? [HOST.assistant] : window.FUNDRAISE_ASSISTANTS || [];
const whoAssists = (and = ' or ') => ASSISTANTS.join(and);
// The website at the screen the panel shows (Open app), and any screen of it.
const webUrl = hash => 'https://fundraise.trialagents.com/?workspace=' + encodeURIComponent(D.workspace) + (hash ? '#' + hash : '');
const PAGES = [['overview', 'Overview'], ['investors', 'Investors'], ['updates', 'Updates'], ['rooms', 'Data rooms'], ['documents', 'Documents']];
const CDA_STEPS = ['Sent', 'Downloaded', 'Returned', 'Final'];
const S = {
  surface: 'team', view: 'overview', inv: 'orgs', layout: 'table', f: {q: '', status: '', segment: '', type: '', owner: ''}, sel: [],
  updateId: null, uf: {label: '', state: '', status: ''}, roomId: null, roomTab: 'documents', act: 'person', folder: 'all', settingsTab: 'App', logF: {q: '', source: '', action: ''}, logPage: 1,
  viewer: {contact: null, step: 'code', roomId: null, docId: null, updateId: null, codeSent: false, back: null},
  aud: null, editing: null, sort: {}, addTab: 'org', busy: false, logs: null,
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
const viewable = d => AC.viewable(d.type);
const folderOf = id => D.folders.find(f => f.id === id);
const orgStatus = id => D.orgStatuses.find(s => s.id === id);
const contactStatus = id => D.contactStatuses.find(s => s.id === id);
const labelOf = id => D.labels.find(l => l.id === id);
const paid = () => D.plan === 'premium';
const isEditor = () => D.role !== 'reader';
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

/* ---------- Activity, computed from the records (app/shared/activity.js) ---------- */
// Each event: date, kind, contact id (or ''), org id (or ''), text. Newest first.
const events = () => AC.events(D);
const eventsOfOrg = oid => events().filter(e => e.oid === oid);
const eventsOfContact = cid => events().filter(e => e.cid === cid);
const latestOfOrg = oid => eventsOfOrg(oid)[0];
const latestOfContact = cid => eventsOfContact(cid)[0];

// What needs the team, newest first: [kind, date, who (html), what, action (html)]
const ACTION_ATTR = {'goto-question': 'data-goto-question', 'cda-final': 'data-cda-final', extend: 'data-extend', org: 'data-org', update: 'data-update'};
function attention() {
  return AC.attention(D, AX).map(x => [x.kind, x.date, x.update ? '<span class="item-name">' + E(upd(x.update).title) + '</span>' : x.org ? orgLink(org(x.org)) : contactLink(contact(x.contact)), x.what, x.sub, link(x.action[0], ACTION_ATTR[x.action[1]] + '="' + x.action[2] + '"')]);
}

// Engagement over the last 7 days, per organisation (or lone contact): seconds in rooms.
const engagement = () => AC.engagement(D);

/* ---------- Small UI pieces ---------- */
const tag = (t, cls = '') => '<span class="tag ' + cls + '">' + E(t) + '</span>';
const hue = n => Math.abs([...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 360;
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const meta = (name, date, extra) => '<span class="meta">' + (A[name] ? '<i class="av ai">' + A[name] + '</i>' : '<i class="av" style="--h:' + hue(name || '?') + '">' + E(initials(name || '?')) + '</i>') + '<span>' + E(name) + (date ? ' · ' + when(date) : '') + (extra ? ' · ' + E(extra) : '') + '</span></span>';
const kindIcon = (k, cls) => '<span class="kind' + (cls ? ' ' + cls : '') + '" style="--k:' + KIND[k][0] + '">' + icon(I[KIND[k][1]], 1.9) + '</span>';
const link = (label, attrs) => '<button type="button" class="text-link" ' + attrs + '>' + label + '</button>';
const orgLink = o => '<button type="button" class="site-link" data-org="' + o.id + '">' + E(o.name) + '</button>';
const contactLink = c => '<button type="button" class="site-link" data-contact="' + c.id + '">' + E(nameOf(c)) + '</button>';
const whoLink = c => c.org ? contactLink(c) + ' <span class="muted">· ' + E(orgName(c)) + '</span>' : contactLink(c);
const panel = (heading, body, cls = '', extra = '') => '<section class="panel' + (cls ? ' ' + cls : '') + '">' + (heading ? '<div class="panel-head"><h2>' + heading + '</h2>' + extra + '</div>' : '') + body + '</section>';
const intel = html => '<div class="intel-app root combined-workspace combined-extension-surface project-scope">' + html + '</div>';
const list = (cols, heads, rows, min, cls, empty) => intel('<div class="SiteAgentWorkspace_tableViewport combined-entity-viewport' + (cls ? ' ' + cls : '') + '" tabindex="0" style="margin-top:0"><div class="SiteAgentWorkspace_tableCanvas combined-entity-canvas" style="min-width:' + min + 'px;--combined-table-width:' + min + 'px"><div class="SiteAgentWorkspace_listHeader combined-entity-header" style="' + cols + '">' + heads.map(h => '<span>' + h + '</span>').join('') + '</div><div class="SiteAgentWorkspace_resultList">' + (rows.join('') || '<p class="pad">' + (empty || 'Nothing matches.') + '</p>') + '</div></div></div>');
const row = (cols, cells, cls = '', attrs = '') => '<article class="SiteAgentWorkspace_resultRow combined-entity-row ' + cls + '" style="' + cols + '"' + attrs + '>' + cells.map(c => '<div class="cell">' + c + '</div>').join('') + '</article>';
const exampleLabel = () => D.example ? '<small class="example-label">Example data</small>' : '';
const title = (h, actions = '', sub = '', crumb = '') => '<div class="title"><div>' + (crumb ? '<small class="title-project">' + crumb + '</small>' : '') + '<h1>' + h + exampleLabel() + '</h1>' + (sub ? '<small class="title-sub">' + sub + '</small>' : '') + '</div><div class="title-actions">' + actions + '</div></div>';
const tabStrip = (tabs, current, attr) => intel('<div class="workspace-table-bar"><nav class="SiteAgentWorkspace_resultTabs" aria-label="Sections">' + tabs.map(([k, label, n]) => '<button type="button" ' + attr + '="' + E(k) + '"' + (current === k ? ' aria-current="page"' : '') + '>' + E(label) + (n ? ' <span>' + n + '</span>' : '') + '</button>').join('') + '</nav></div>');
const seg = (items, current, attr, label) => '<div class="segmented" role="group" aria-label="' + E(label) + '">' + items.map(([k, t, ic]) => '<button type="button" ' + attr + '="' + k + '" aria-pressed="' + (current === k) + '">' + (ic ? i15(I[ic]) + ' ' : '') + E(t) + '</button>').join('') + '</div>';
const sw = (attrs, on, label) => '<label class="switch-row"><span>' + label + '</span><input type="checkbox" role="switch" ' + attrs + (on ? ' checked' : '') + '></label>';
function notify(msg, error) {
  if (msg == null) return; const n = $('#notice'); n.textContent = msg; n.classList.toggle('error', !!error); clearTimeout(notify.t); notify.t = setTimeout(() => n.textContent = '', error ? 9000 : 3200); }
// A status chip opens the status picker; the same lists serve every organisation (or every contact).
// The assistants are offered in the header, and as a note in each panel that adds something.
const aiNote = (what, prompt) => '<p class="ai-note">' + i15(I.spark) + '<span>You can also ask ' + ASSISTANTS.map(n => '<button type="button" class="text-link" data-handoff="' + n + '" data-prompt="' + E(prompt) + '">' + n + '</button>').join(' or ') + ' to ' + E(what) + '.</span></p>';
// Status and segment cells open their picker; each record can have several of each.
// Lists of options a record can tick: organisation and contact statuses, update statuses, and an update's tags (labels).
const statusList = kind => ({org: D.orgStatuses, contact: D.contactStatuses, update: D.updateStatuses, label: D.labels})[kind];
const statusRec = (kind, id) => kind === 'org' ? org(id) : kind === 'contact' ? contact(id) : upd(id);
const statusField = kind => kind === 'label' ? 'labels' : 'statuses';
const statusCell = (kind, id, sids, small) => { const ss = statusList(kind).filter(s => (sids || []).includes(s.id)), what = kind === 'label' ? 'Tags' : 'Status';
  return '<button type="button" class="pick-cell' + (small ? ' small' : '') + '" data-status-pick="' + kind + '|' + id + '" aria-label="' + what + ': ' + E(ss.map(s => s.name).join(', ') || 'none') + '. Change">' + (ss.map(s => '<span class="' + (kind === 'label' ? 'label-chip' : 'status-chip' + (small ? ' small' : '')) + '" style="--s:' + s.colour + '">' + E(s.name) + '</span>').join('') || '<span class="status-chip none' + (small ? ' small' : '') + '" style="--s:#a3b1bf">' + (kind === 'label' ? '＋ Tag' : 'Set status') + '</span>') + '</button>'; };
const segCell = (kind, id) => { const whole = kind === 'org' ? segOfOrg(id) : segOfContact(contact(id)), part = kind === 'org' ? [...new Map(contactsOf(id).flatMap(segOfContact).filter(g => !whole.includes(g)).map(g => [g.id, g])).values()] : [];
  return '<button type="button" class="pick-cell" data-seg-cell="' + kind + '|' + id + '" aria-label="Segments: ' + E([...whole, ...part].map(g => g.name).join(', ') || 'none') + '. Change">' + (whole.map(g => '<span class="seg-chip">' + E(g.name) + '</span>').join('') + part.map(g => '<span class="seg-chip part" title="Some of its contacts">' + E(g.name) + '</span>').join('') || '<span class="seg-chip none">＋ Segment</span>') + '</button>'; };
// Sortable tables: S.sort[table] = [key, 1 | -1]. A heading sorts up, then down. Empty values always go last.
const sortRows = (table, items, keys) => { const [k, dir] = S.sort[table] || [], f = keys[k]; if (!f) return items; const empty = v => v == null || v === '';
  return items.map(x => [x, f(x)]).sort((a, b) => empty(a[1]) - empty(b[1]) || (typeof a[1] === 'number' && typeof b[1] === 'number' ? a[1] - b[1] : String(a[1]).localeCompare(String(b[1]), 'en', {numeric: true, sensitivity: 'base'})) * dir).map(x => x[0]); };
const sortHead = (table, key, label) => { const [k, dir] = S.sort[table] || [], on = k === key;
  return '<button type="button" class="sort-h' + (on ? ' on' : '') + '" data-sort="' + table + '|' + key + '" title="Sort by ' + E(label.toLowerCase()) + '">' + E(label) + '<i aria-hidden="true">' + (on ? (dir > 0 ? '↑' : '↓') : '↕') + '</i><span class="sr">' + (on ? (dir > 0 ? ', sorted up' : ', sorted down') : '') + '</span></button>'; };
const accessChip = s => { const a = accessOf(s); return '<span class="access-chip" style="--s:' + AX.ACCESS_COLOR[a] + '" title="' + E(room(s.room).name + ': ' + a + (isOpen(s) ? ' · until ' + dayY(s.ends) : '')) + '"><i></i>' + E(room(s.room).name) + ' · ' + E(a) + '</span>'; };
// CDA states as the team reads them: Sent (sent or downloaded), Partially signed (signed and returned by the contact),
// Fully signed (marked final by a person, or an assistant when asked).
const CDA_LABEL = {Sent: 'Sent', Downloaded: 'Sent', Returned: 'Partially signed', Final: 'Fully signed'};
const cdaTag = st => st ? tag('CDA ' + CDA_LABEL[st].toLowerCase(), {Final: 'good', Returned: 'warn', Downloaded: 'info', Sent: ''}[st]) : '';
const cdaRecord = key => D.cdas.find(c => key.org ? c.org === key.org : c.contact === key.contact) || null;
// The CDA document to name: the one set on the record, else its signed copy, else the CDA of a room shared with the holder.
const cdaDocOf = (key, c) => [c?.doc, c?.final?.doc, c?.returned?.doc, ...D.shares.filter(s => key.org ? contact(s.contact)?.org === key.org : s.contact === key.contact).map(s => room(s.room)?.cda)].find(id => id && doc(id)) || null;
const CDA_RANK = {Sent: 1, Downloaded: 1, Returned: 2, Final: 3};
const cdaCell = key => { const c = cdaRecord(key), st = cdaStatus(c), d = cdaDocOf(key, c), who = key.org ? org(key.org)?.name : nameOf(contact(key.contact));
  return '<div class="cda-cell"><button type="button" class="pick-cell" data-cda-edit="' + (key.org ? 'o|' + key.org : 'c|' + key.contact) + '" aria-label="CDA for ' + E(who) + ': ' + (st ? CDA_LABEL[st] : 'none') + '. Change">' +
    (st ? '<span class="cda-state cda-' + st.toLowerCase() + '">' + CDA_LABEL[st] + '</span>' : '<span class="muted">No CDA</span>') + '</button>' +
    (d ? '<button type="button" class="item-link cda-doc" data-doc="' + d + '" title="' + E(doc(d).name) + '">' + i15(I.file) + '<span>' + E(doc(d).name) + '</span></button>' : '') + '</div>'; };
const docIcon = d => '<span class="doc-ic t-' + E(d.type.toLowerCase()) + '">' + E(d.type === 'Excel' ? 'XLS' : d.type === 'Word' ? 'DOC' : d.type === 'PowerPoint' ? 'PPT' : d.type === 'Image' ? 'IMG' : d.type.slice(0, 4).toUpperCase()) + '</span>';
const latestCell = e => e ? '<div class="latest">' + kindIcon(e.kind) + '<div><span>' + E(e.text) + '</span><small class="row-sub">' + (e.cid ? E(nameOf(contact(e.cid))) + ' · ' : '') + when(e.date) + '</small></div></div>' : '<span class="muted">—</span>';
const nextCell = n => n ? '<span class="next' + (n.date < D.today ? ' late' : n.date === D.today ? ' due' : '') + '">' + E(n.text) + '<small class="row-sub">' + (n.date < D.today ? 'Overdue · ' : '') + when(n.date) + '</small></span>' : '<span class="muted">—</span>';

/* ---------- Header and rail ---------- */
const railHidden = () => { try { return localStorage.getItem('fundraise.rail') === 'hidden'; } catch { return false; } };
function setRail(hidden, save) {
  document.body.classList.toggle('rail-hidden', hidden);
  const tg = $('#pipeline-header')?.shadowRoot?.querySelector('.rail-toggle'); if (tg) { tg.setAttribute('aria-expanded', String(!hidden)); tg.title = hidden ? 'Show sidebar' : 'Hide sidebar'; }
  if (save) try { localStorage.setItem('fundraise.rail', hidden ? 'hidden' : 'shown'); } catch {}
}
function renderHeader() {
  const root = $('#pipeline-header').shadowRoot; if (!root) return;
  const nav = root.querySelector('.assistant-actions'), tg = root.querySelector('.rail-toggle');
  if (tg) { tg.hidden = S.surface === 'viewer'; setRail(S.surface === 'viewer' ? true : railHidden()); tg.onclick = () => setRail(!document.body.classList.contains('rail-hidden'), true); }
  const v = S.viewer, c = D && S.surface === 'viewer' ? contact(v.contact) : null;
  nav.innerHTML = S.surface === 'viewer'
    ? (v.step === 'code' ? '' : '<span style="color:#d8e6dd;font-size:14px">' + E(nameOf(c)) + (c.org ? ' · ' + E(orgName(c)) : '') + '</span><button type="button" class="assistant-link" data-v-signout>Sign out</button>')
    : HOST ? '<a class="assistant-link" href="#" data-open-app style="white-space:nowrap">' + icon(I.external, 2).replace('<svg ', '<svg class="assistant-mark" width="18" height="18" ') + '<span>Open app</span></a>' : ASSISTANTS.map(n => '<a class="assistant-link" href="#" data-handoff="' + n + '" data-prompt="">' + (A[n] || '') + '<span>Open in ' + n + '</span></a>').join('');
  nav.onclick = e => { const b = e.target.closest('[data-handoff],[data-v-signout],[data-open-app]'); if (!b) return; e.preventDefault(); if (b.dataset.openApp != null) HOST.openLink(webUrl(hashOf())).catch(err => notify(err.message, true)); else if (b.dataset.vSignout != null) { S.viewer.step = 'code'; S.viewer.codeSent = false; render(); } else handoff(b.dataset.handoff, b.dataset.prompt); };
}
function renderRail() {
  const on = k => S.view === k || (k === 'updates' && S.view === 'update') || (k === 'rooms' && S.view === 'room');
  const btn = (k, t) => '<button data-tab="' + t + '" data-nav="' + k + '" class="' + (on(k) ? 'active' : '') + '" aria-label="' + t + '" title="' + t + '">' + icon(I[k]) + '<span>' + t + '</span></button>';
  $('#rail').innerHTML = '<nav class="rail-nav" aria-label="Workspace tabs">' + PAGES.map(([k, t]) => btn(k, t)).join('') + '</nav>' +
    btn('settings', 'Settings') + '<div class="sidebar-identity" title="' + E(D.user.email) + '"><span class="account-initials" aria-hidden="true">' + D.user.initials + '</span><small>' + E(D.user.email) + '</small></div>';
}

/* ---------- Overview ---------- */
function renderOverview() {
  const att = attention(), eng = engagement().slice(0, 5), max = eng[0]?.secs || 1, ev = events().filter(e => e.date <= D.today).slice(0, 10);
  const attRows = att.map(([k, d, who, what, sub, act]) => '<div class="feed-row">' + kindIcon(k) + '<div><span class="feed-title">' + who + ' <span class="muted">·</span> ' + E(what) + '</span><small class="row-sub">' + E(sub) + '</small></div><div class="feed-end"><small class="muted">' + when(d) + '</small>' + act + '</div></div>').join('');
  const engRows = eng.map(x => { const o = org(x.k), c = o ? null : contact(x.k), top = Object.entries(x.docs).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([d, s]) => doc(d).name + ' ' + mins(s)).join(' · ');
    return '<div class="eng-row"><div class="eng-name">' + (o ? orgLink(o) : contactLink(c)) + '<small class="row-sub">' + plural(x.people.size, 'person', 'people') + ' · ' + [...x.rooms].map(r => room(r).name).join(', ') + '</small></div><div class="eng-bar"><i style="width:' + Math.max(4, Math.round(x.secs / max * 100)) + '%"></i></div><strong>' + mins(x.secs) + '</strong><small class="row-sub eng-docs">' + E(top) + '</small></div>'; }).join('');
  const byStatus = [...D.orgStatuses, {id: '', name: 'No status', colour: '#d3dbd6'}].map(s => [s, D.orgs.filter(o => !o.archived && (s.id ? o.statuses.includes(s.id) : !o.statuses.length))]).filter(([, os]) => os.length);
  const total = D.orgs.filter(o => !o.archived).length;
  const statusBlock = '<div class="seg-bar">' + byStatus.map(([s, os]) => '<i style="flex:' + os.length + ';background:' + s.colour + '" title="' + E(s.name) + ': ' + os.length + '"></i>').join('') + '</div>' +
    byStatus.map(([s, os]) => '<div class="seg-row"><i class="seg-dot" style="--s:' + s.colour + '"></i><span class="seg-name">' + E(s.name) + '</span><span class="seg-n">' + os.length + '</span><span class="seg-sites">' + os.map(orgLink).join(', ') + '</span></div>').join('');
  return title('Overview', '<button type="button" class="primary" data-new-update>＋ New update</button>', 'What needs you, who is engaged, and where your organisations stand. Everything here is worked out from the records.') +
    '<div class="ov-grid"><div class="ov-main">' + panel('Needs your attention ' + (att.length ? '<span class="count">' + att.length + '</span>' : ''), attRows || '<p class="pad muted">Nothing needs you right now.</p>', 'feed') +
    panel('Recent activity', ev.map(e => '<div class="feed-row">' + kindIcon(e.kind) + '<div><span class="feed-title">' + (e.cid ? whoLink(contact(e.cid)) : e.oid ? orgLink(org(e.oid)) : '') + '</span><small class="row-sub">' + E(e.text) + '</small></div><div class="feed-end"><small class="muted">' + when(e.date) + '</small></div></div>').join('') || '<p class="pad muted">No activity yet. It appears here as you share rooms and updates.</p>', 'feed') + '</div>' +
    '<div class="ov-side">' + panel('Most engaged · last 7 days', (engRows ? '<p class="pad-note">Time spent on documents in your rooms since ' + day(addDays(D.today, -7)) + ', most first.</p>' : '') + engRows || '<p class="pad muted">No activity in your rooms this week.</p>', 'eng') +
    panel('Organisations by status', statusBlock + '<p class="small-note">' + plural(total, 'organisation') + (byStatus.reduce((n, [, os]) => n + os.length, 0) > total ? '; some have more than one status' : '') + '. ' + link('Edit statuses', 'data-edit-statuses="org"') + '</p>', 'by-status') + '</div></div>';
}

/* ---------- Investors ---------- */
const ORG_COLS = 'grid-template-columns: 44px minmax(190px, 1.6fr) 128px minmax(128px, 1fr) minmax(190px, 1.3fr) minmax(180px, 1.5fr) minmax(180px, 1.4fr) minmax(140px, 1.1fr);';
const CON_COLS = 'grid-template-columns: 44px minmax(180px, 1.5fr) minmax(140px, 1fr) 128px minmax(128px, 1fr) minmax(190px, 1.3fr) minmax(180px, 1.5fr) minmax(180px, 1.4fr);';
const hasStatus = (x, f) => f === '-' ? !x.statuses.length : x.statuses.includes(f);
function filteredOrgs() {
  const f = S.f, q = f.q.toLowerCase();
  return D.orgs.filter(o => !o.archived && (!q || (o.name + ' ' + o.focus + ' ' + contactsOf(o.id).map(nameOf).join(' ')).toLowerCase().includes(q)) && (!f.status || hasStatus(o, f.status)) &&
    (!f.segment || segOfOrg(o.id).some(g => g.id === f.segment) || contactsOf(o.id).some(c => segOfContact(c).some(g => g.id === f.segment))) && (!f.type || o.type === f.type) && (!f.owner || o.owner === f.owner));
}
function filteredContacts() {
  const f = S.f, q = f.q.toLowerCase();
  return D.contacts.filter(c => !c.archived && (!q || (nameOf(c) + ' ' + c.title + ' ' + c.email + ' ' + orgName(c)).toLowerCase().includes(q)) && (!f.status || hasStatus(c, f.status)) &&
    (!f.segment || segOfContact(c).some(g => g.id === f.segment)) && (!f.type || (c.org && org(c.org).type === f.type)) && (!f.owner || (c.org && org(c.org).owner === f.owner)));
}
// Sort keys: the first status in the list's order, segment names, the latest event, rooms with access, the next step's date.
const statusRank = kind => x => { const i = (kind === 'org' ? D.orgStatuses : D.contactStatuses).findIndex(s => x.statuses.includes(s.id)); return i < 0 ? null : i; };
const orgSegs = o => [...new Map([...segOfOrg(o.id), ...contactsOf(o.id).flatMap(segOfContact)].map(g => [g.id, g])).values()];
const ORG_KEYS = {name: o => o.name, status: statusRank('org'), cda: o => CDA_RANK[cdaStatus(cdaRecord({org: o.id}))] ?? null, segments: o => orgSegs(o).map(g => g.name).sort().join(', '), latest: o => latestOfOrg(o.id)?.date, rooms: o => new Set(sharesOfOrg(o.id).filter(isOpen).map(s => s.room)).size || null, next: o => o.next?.date};
const CON_KEYS = {name: c => c.last + ' ' + c.first, org: c => orgName(c), status: statusRank('contact'), cda: c => CDA_RANK[cdaStatus(cdaFor(c))] ?? null, segments: c => segOfContact(c).map(g => g.name).sort().join(', '), latest: c => latestOfContact(c.id)?.date, rooms: c => sharesOf(c).filter(isOpen).length || null};
const headEdit = (attr, what) => '<button type="button" class="head-edit" ' + attr + ' aria-label="Edit ' + what + '" title="Edit ' + what + '">' + i15(I.edit) + '</button>';
function renderInvestors() {
  const orgs = S.inv === 'orgs', statuses = orgs ? D.orgStatuses : D.contactStatuses, f = S.f, kind = orgs ? 'org' : 'contact', tbl = orgs ? 'orgs' : 'contacts';
  const opt = (k, label, items) => '<label>' + label + '<select data-f="' + k + '"><option value="">All</option>' + items.map(([v, t]) => '<option value="' + E(v) + '"' + (f[k] === v ? ' selected' : '') + '>' + E(t) + '</option>').join('') + '</select></label>';
  const filters = '<div class="filters adaptive-bar"><div class="filter-line"><label style="--control-width: 190px;">Search<input type="search" data-f="q" placeholder="Name, focus, person" value="' + E(f.q) + '"></label>' +
    opt('status', 'Status', [...statuses.map(s => [s.id, s.name]), ['-', 'No status']]) + opt('segment', 'Segment', D.segments.map(g => [g.id, g.name])) + opt('type', 'Type', D.settings.orgTypes.map(t => [t, t])) + opt('owner', 'Owner', D.team.map(m => [m.id, m.name])) +
    '<button type="button" class="text-link" data-f-reset>Reset</button></div></div>';
  const rows = sortRows(tbl, orgs ? filteredOrgs() : filteredContacts(), orgs ? ORG_KEYS : CON_KEYS), ids = rows.map(r => r.id), sel = S.sel.filter(id => ids.includes(id));
  const bulk = sel.length ? '<div class="bulkbar" role="toolbar" aria-label="Selected"><strong>' + sel.length + ' selected</strong><button type="button" data-bulk="segment">' + i15(I.tag) + ' Add to segment</button><button type="button" data-bulk="status">Set status</button><button type="button" data-bulk="share">' + i15(I.share) + ' Share room</button><button type="button" data-bulk="update">' + i15(I.updates) + ' Send update</button>' + (orgs ? '<button type="button" data-bulk="owner">Set owner</button>' : '') + '<button type="button" class="text-link" data-bulk="clear">Clear</button></div>' : '';
  const chk = id => '<input type="checkbox" class="row-check" data-sel="' + id + '"' + (sel.includes(id) ? ' checked' : '') + ' aria-label="Select">';
  const all = '<input type="checkbox" class="row-check" data-sel-all' + (sel.length && sel.length === ids.length ? ' checked' : '') + ' aria-label="Select all">';
  const statusHead = sortHead(tbl, 'status', 'Status') + headEdit('data-edit-statuses="' + kind + '"', 'statuses'), segHead = sortHead(tbl, 'segments', 'Segments') + headEdit('data-edit-segments', 'segments');
  let body;
  if (S.layout === 'board') body = renderBoard(rows, orgs);
  else if (orgs) body = list(ORG_COLS, [all, sortHead(tbl, 'name', 'Organisation'), statusHead, segHead, sortHead(tbl, 'cda', 'CDA'), sortHead(tbl, 'latest', 'Latest activity'), sortHead(tbl, 'rooms', 'Data rooms'), sortHead(tbl, 'next', 'Next step')], rows.map(o => {
    const cs = contactsOf(o.id), sh_ = sharesOfOrg(o.id).filter(s => !s.revoked), byRoom = [...new Set(sh_.map(s => s.room))].map(r => { const ss = sh_.filter(s => s.room === r); const best = ss.find(s => accessOf(s) === 'Ending soon') || ss.find(s => accessOf(s) === 'CDA pending') || ss.find(s => accessOf(s) === 'Opened') || ss[0]; return accessChip(best) + (ss.length > 1 ? '<small class="row-sub">' + ss.filter(s => s.opened).length + ' of ' + ss.length + ' opened</small>' : ''); });
    return row(ORG_COLS, [chk(o.id), orgLink(o) + '<small class="row-sub">' + E(o.type) + ' · ' + E(o.location) + ' · ' + plural(cs.length, 'contact') + '</small>', statusCell('org', o.id, o.statuses), segCell('org', o.id), cdaCell({org: o.id}), latestCell(latestOfOrg(o.id)), byRoom.join('') || '<span class="muted">—</span>', nextCell(o.next) + (o.next ? '<small class="row-sub">' + E(member(o.owner)?.name || '') + '</small>' : '')], sel.includes(o.id) ? 'current' : '');
  }), 1290, '', D.orgs.length ? '' : 'No organisations yet. Add your first investor.');
  else body = list(CON_COLS, [all, sortHead(tbl, 'name', 'Contact'), sortHead(tbl, 'org', 'Organisation'), statusHead, segHead, sortHead(tbl, 'cda', 'CDA'), sortHead(tbl, 'latest', 'Latest activity'), sortHead(tbl, 'rooms', 'Data rooms')], rows.map(c => row(CON_COLS, [chk(c.id), contactLink(c) + '<small class="row-sub">' + E(c.title) + '</small>', c.org ? orgLink(org(c.org)) : '<span class="muted">Individual</span>', statusCell('contact', c.id, c.statuses), segCell('contact', c.id), cdaCell(AX.cdaKey(c)), latestCell(latestOfContact(c.id)), sharesOf(c).filter(s => !s.revoked).map(accessChip).join('') || '<span class="muted">—</span>'], sel.includes(c.id) ? 'current' : '')), 1330, '', D.contacts.length ? '' : 'No contacts yet. Add people in an organisation, or individuals such as angels and advisors.');
  return title('Investors', '<button type="button" class="primary" data-new-investor>＋ Add investor</button>', 'Everyone you share with: investors, board members, advisors, experts and grant bodies.') +
    '<div class="inv-bar">' + seg([['orgs', 'Organisations', 'building'], ['contacts', 'Contacts', 'person']], S.inv, 'data-inv', 'Show') + '<div class="layout-switch">' + seg([['table', 'Table', 'list'], ['board', 'Board', 'grid']], S.layout, 'data-layout', 'Layout') + '</div></div>' +
    filters + bulk + body;
}
// Board: one column per status. A record with several statuses shows in each of their columns.
// Dragging a card from one column to another swaps that status; dropping it on No status clears its statuses.
function renderBoard(rows, orgs) {
  const statuses = orgs ? D.orgStatuses : D.contactStatuses, kind = orgs ? 'org' : 'contact';
  const cols = [...statuses, {id: '', name: 'No status', colour: '#c9d3ce'}].map(s => { const items = rows.filter(r => s.id ? r.statuses.includes(s.id) : !r.statuses.length);
    return '<section class="board-col" data-drop-status="' + kind + '|' + s.id + '"><header><i class="seg-dot" style="--s:' + s.colour + '"></i><strong>' + E(s.name) + '</strong><span>' + items.length + '</span></header>' +
      items.map(r => '<article class="board-card" draggable="true" data-drag="' + kind + '|' + r.id + '|' + s.id + '">' + (orgs ? orgLink(r) + '<small class="row-sub">' + E(r.type) + '</small>' + (r.next ? nextCell(r.next) : '') : contactLink(r) + '<small class="row-sub">' + E(r.title) + (r.org ? ' · ' + E(orgName(r)) : '') + '</small>') +
        (r.statuses.length > 1 ? '<small class="row-sub">Also ' + E(statuses.filter(x => x.id !== s.id && r.statuses.includes(x.id)).map(x => x.name).join(', ')) + '</small>' : '') +
        '<div class="board-foot">' + [...new Map((orgs ? sharesOfOrg(r.id) : sharesOf(r)).filter(x => isOpen(x)).map(x => [x.room, x])).values()].map(accessChip).join('') + '</div></article>').join('') + '</section>'; }).join('');
  return '<div class="board">' + cols + '</div><p class="small-note">Drag a card to another column to change that status. ' + link('Edit statuses', 'data-edit-statuses="' + kind + '"') + '</p>';
}

/* ---------- Pickers (popover): statuses and segments, several per record ---------- */
// Type to find or create; Enter ticks an exact match or creates the name. The popover stays open for more ticks.
function pickPopover(anchor, o) {
  closePop();
  const pop = document.createElement('div'); pop.className = 'popover'; pop.id = 'popover'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', o.label);
  pop.innerHTML = '<input type="text" placeholder="' + E(o.placeholder) + '" aria-label="' + E(o.placeholder) + '"><div class="pop-list" role="listbox" aria-multiselectable="true"></div><div class="pop-foot">' + o.foot + '</div>';
  const input = pop.querySelector('input'), box = pop.querySelector('.pop-list');
  const draw = () => { const q = input.value.trim(), ql = q.toLowerCase(), items = o.items(), m = items.filter(x => x.name.toLowerCase().includes(ql)), exact = items.some(x => x.name.toLowerCase() === ql);
    box.innerHTML = m.map(x => '<button type="button" role="option" aria-selected="' + (x.state === 'on') + '" data-pick="' + x.id + '"><i class="pop-check ' + x.state + '">' + (x.state === 'on' ? i15(I.check) : x.state === 'part' ? '–' : '') + '</i>' + (x.colour ? '<i class="seg-dot" style="--s:' + x.colour + '"></i>' : '') + '<span>' + E(x.name) + '</span>' + (x.note ? '<small>' + E(x.note) + '</small>' : '') + '</button>').join('') +
      (q && !exact ? '<button type="button" class="create" data-pick-create>' + i15(I.plus) + ' Create “' + E(q) + '”</button>' : '') + (!items.length && !q ? '<p class="pop-empty">None yet. Type a name to create one.</p>' : ''); };
  const host = anchor.closest('dialog') || document.body, r = anchor.getBoundingClientRect(); host.append(pop);
  if (host === document.body) { pop.style.top = Math.max(8, Math.min(window.innerHeight - 340, r.bottom + 6)) + 'px'; pop.style.left = Math.max(8, Math.min(window.innerWidth - 290, r.left)) + 'px'; }
  else { const h = host.getBoundingClientRect(); pop.style.position = 'absolute'; pop.style.top = (r.bottom - h.top + host.scrollTop + 6) + 'px'; pop.style.left = Math.max(8, Math.min(h.width - 290, r.left - h.left)) + 'px'; }
  // After each change: redraw the page behind, and the cell in a panel (the panel itself stays as it is).
  const after = () => { if (!$('#popover')) return; render(); if (o.cell && anchor.closest('dialog')) { const t = document.createElement('div'); t.innerHTML = o.cell(); const n = t.firstElementChild; anchor.replaceWith(n); anchor = n; } if (!pop.isConnected) (host.append(pop)); draw(); input.focus(); };
  const toggle = async id => { await act(null, () => o.toggle(id)); after(); };
  const create = async q => { input.value = ''; await act(null, () => o.create(q)); after(); };
  draw(); input.focus();
  input.oninput = draw;
  input.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); anchor.focus(); return; } if (e.key === 'Enter') { e.preventDefault(); const q = input.value.trim(); if (!q) return; const hit = o.items().find(x => x.name.toLowerCase() === q.toLowerCase()); if (hit) { input.value = ''; toggle(hit.id); } else create(q); } };
  pop.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pick) toggle(b.dataset.pick); else if (b.dataset.pickCreate != null) create(input.value.trim()); };
}
function statusPopover(anchor, kind, ids) {
  const list = () => statusList(kind), rec = id => statusRec(kind, id), f = statusField(kind), has = (id, sid) => (rec(id)?.[f] || []).includes(sid);
  const noun = {org: 'organisation', contact: 'contact', update: 'update', label: 'update'}[kind], tags = kind === 'label';
  pickPopover(anchor, {label: tags ? 'Tags' : 'Status', placeholder: tags ? 'Find or create a tag' : 'Find or create a status',
    items: () => list().map(s => { const n = ids.filter(id => has(id, s.id)).length; return {id: s.id, name: s.name, colour: s.colour, state: n === ids.length ? 'on' : n ? 'part' : 'off'}; }),
    toggle: sid => W('status.set', {kind, ids, [ids.every(id => has(id, sid)) ? 'remove' : 'add']: [sid]}),
    create: name => W('status.set', {kind, ids, add: [name]}),
    cell: ids.length === 1 ? () => statusCell(kind, ids[0], rec(ids[0])[f], anchor.classList.contains('small')) : null,
    foot: '<small>' + (ids.length > 1 ? plural(ids.length, noun) : 'Shared by every ' + noun) + '</small>' + (isEditor() ? link(tags ? 'Edit tags' : 'Edit statuses', 'data-edit-statuses="' + kind + '"') : '')});
}
// An organisation is in a segment as a whole (contacts added later included), or some of its contacts are ("part").
const segState = (kind, id, g) => kind === 'org' ? (g.members.some(m => m.org === id) ? 'on' : contactsOf(id).some(c => segOfContact(c).includes(g)) ? 'part' : 'off') : (segOfContact(contact(id)).includes(g) ? 'on' : 'off');



// Ticking a segment: the whole organisation, or this contact; unticking a contact reached through its whole organisation
// excludes it (store.mjs segment.add and segment.drop).
function segPopover(anchor, kind, id) {
  const who = kind === 'org' ? {orgs: [{id}]} : {contacts: [id]};
  pickPopover(anchor, {label: 'Segments', placeholder: 'Find or create a segment',
    items: () => D.segments.map(g => { const st = segState(kind, id, g); return {id: g.id, name: g.name, state: st, note: st === 'part' ? 'some contacts' : ''}; }),
    toggle: gid => W(segState(kind, id, D.segments.find(x => x.id === gid)) === 'on' ? 'segment.drop' : 'segment.add', {segment: gid, ...who}),
    create: n => W('segment.add', {name: n, ...who}),
    cell: () => segCell(kind, id),
    foot: '<small>' + (kind === 'org' ? 'Ticks the whole organisation' : 'For this contact only') + '</small>' + link('Edit segments', 'data-edit-segments')});
}
const PALETTE = ['#5b7bd0', '#2f8a64', '#8a5a2b', '#1f7a8c', '#8538a4', '#cd6835', '#c8553f', '#536478', '#e0a72e', '#7fb89c'];
const freeColour = list => PALETTE.find(c => !list.some(s => s.colour.toLowerCase() === c)) || PALETTE[list.length % PALETTE.length];
const closePop = () => $('#popover')?.remove();
// A short menu under a button (move a document to a folder): items [[value, label, icon?]]; pick(value) runs on click.
function menuPopover(anchor, label, items, pick) {
  closePop();
  const pop = document.createElement('div'); pop.className = 'popover menu'; pop.id = 'popover'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', label);
  pop.innerHTML = '<p class="pop-title">' + E(label) + '</p><div class="pop-list">' + items.map(([v, t, ic, on]) => '<button type="button" role="menuitem" data-menu="' + E(v) + '"' + (on ? ' aria-current="true"' : '') + '>' + (ic ? i15(ic) : '') + '<span>' + E(t) + '</span>' + (on ? '<small>here</small>' : '') + '</button>').join('') + '</div>';
  document.body.append(pop);
  const r = anchor.getBoundingClientRect(); pop.style.top = Math.max(8, Math.min(window.innerHeight - pop.offsetHeight - 8, r.bottom + 6)) + 'px'; pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.right - pop.offsetWidth)) + 'px';
  pop.onclick = e => { const b = e.target.closest('[data-menu]'); if (!b || b.getAttribute('aria-current')) return; closePop(); pick(b.dataset.menu); };
  pop.onkeydown = e => { if (e.key === 'Escape') { closePop(); anchor.focus(); } };
  pop.querySelector('button:not([aria-current])')?.focus();
}
// Text edited where it is shown: the pen appears on hover; a click (or Enter) turns it into a field. Enter or leaving the
// field saves; Escape cancels. data-inline="<kind>|<ids>"; inlineSave runs the change.
const inlineText = (attr, value, placeholder, max) => '<span class="inline-edit' + (value ? '' : ' empty') + '" ' + attr + ' data-max="' + max + '" data-value="' + E(value || '') + '" data-placeholder="' + E(placeholder) + '" tabindex="0" role="button" title="Click to edit" aria-label="' + E((value || placeholder) + '. Edit') + '"><span class="ie-text">' + E(value || placeholder) + '</span>' + i15(I.edit) + '</span>';
function inlineStart(el) {
  if (!isEditor()) return notify('Read-only workspace access', true);
  const input = document.createElement('input'); input.className = 'inline-input'; input.value = el.dataset.value; input.maxLength = +el.dataset.max || 120; input.placeholder = el.dataset.placeholder; input.setAttribute('aria-label', el.getAttribute('aria-label').replace(/\. Edit$/, ''));
  let done = false;
  const finish = async save => { if (done) return; done = true; const v = input.value.trim();
    if (save && v !== el.dataset.value) await inlineSave(el.dataset.inline, v);
    render(); };
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); } };
  input.onblur = () => finish(true);
  el.replaceWith(input); input.focus(); input.select();
}
async function inlineSave(spec, v) {
  const [kind, a, b] = spec.split('|');
  if (kind === 'room-desc') return run(null, 'room.save', {room: a, description: v}, null, room(a).revision);
  if (!v) return notify('A folder needs a name.', true);
  if (kind === 'room-folder') return run(null, 'room.save', {room: a, renameFolder: {id: b, name: v}}, null, room(a).revision);
  if (kind === 'lib-folder') return run(null, 'folder.save', {folder: a, name: v});
}
document.addEventListener('click', e => { const el = e.target.closest('[data-inline]'); if (el && D) { e.preventDefault(); e.stopPropagation(); inlineStart(el); } }, true);
document.addEventListener('keydown', e => { const el = e.target.closest?.('[data-inline]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); inlineStart(el); } });
document.addEventListener('mousedown', e => { if ($('#popover') && !e.target.closest('#popover') && !e.target.closest('[data-status-pick],[data-seg-cell],[data-bulk]')) closePop(); });

/* ---------- Segments: add many at once (selection bar), and edit the list ---------- */
// Add the selected organisations (whole, or some contacts) and contacts to existing or new segments.
function segmentDrawer(orgIds, contactIds) {
  S.segDraft = {orgs: Object.fromEntries(orgIds.map(id => [id, {whole: true, picked: contactsOf(id).map(c => c.id)}])), contacts: contactIds, segs: [], fresh: ''};
  drawSegments();
}
function drawSegments() {
  const d = S.segDraft, n = Object.keys(d.orgs).length + d.contacts.length;
  drawer('Add to segment', '<p class="drawer-lead">' + plural(n, 'selection') + '. Pick segments, or type a new one.</p>' +
    '<div class="seg-picks">' + D.segments.map(g => '<label class="seg-pick"><input type="checkbox" data-seg-pick="' + g.id + '"' + (d.segs.includes(g.id) ? ' checked' : '') + '> ' + E(g.name) + ' <small class="muted">' + AU.membersOf(D, g).length + '</small></label>').join('') + '</div>' +
    '<label class="field">New segment<input id="seg-new" placeholder="e.g. Class A shareholders" value="' + E(d.fresh) + '"></label>' +
    (Object.keys(d.orgs).length ? '<h3 class="sub-h">Organisations</h3>' + Object.entries(d.orgs).map(([oid, x]) => '<div class="seg-org"><strong>' + E(org(oid).name) + '</strong>' + seg([['whole', 'Whole organisation'], ['some', 'Some contacts']], x.whole ? 'whole' : 'some', 'data-seg-whole="' + oid + '" data-v', 'Members') +
      (x.whole ? '<small class="row-sub">All ' + contactsOf(oid).length + ' contacts, and anyone you add to ' + E(org(oid).name) + ' later.</small>' : contactsOf(oid).map(c => '<label class="toggle"><input type="checkbox" data-seg-contact="' + oid + '|' + c.id + '"' + (x.picked.includes(c.id) ? ' checked' : '') + '> ' + E(nameOf(c)) + ' <small class="muted">' + E(c.title) + '</small></label>').join('')) + '</div>').join('') : '') +
    (d.contacts.length ? '<h3 class="sub-h">Contacts</h3><p class="small-note">' + d.contacts.map(id => E(nameOf(contact(id)))).join(', ') + ' · each added individually</p>' : ''),
    '<button type="button" class="primary" data-seg-save>Add to segments</button>');
}
async function saveSegments(btn) {
  const d = S.segDraft, fresh = ($('#seg-new')?.value || '').trim(), targets = [...d.segs.map(id => ({segment: id})), ...(fresh ? [{name: fresh}] : [])];
  if (!targets.length) return notify('Pick a segment or type a new one.');
  const orgs = Object.entries(d.orgs).filter(([, x]) => x.whole).map(([oid]) => ({id: oid})), people = [...Object.entries(d.orgs).filter(([, x]) => !x.whole).flatMap(([, x]) => x.picked), ...d.contacts];
  await act(btn, async () => { for (const t of targets) await C.write('segment.add', {...t, orgs, contacts: people}); await reload(); S.sel = []; closeDrawer(); render(); }, 'Added to segments.');
}
function editSegmentsDrawer() {
  drawer('Edit segments', '<p class="drawer-lead">Rename a segment to the name of another to merge them. Deleting a segment never deletes anyone. You can also tick segments straight in any Segments cell.</p>' +
    D.segments.map(g => '<div class="list-edit"><input data-seg-name="' + g.id + '" value="' + E(g.name) + '" aria-label="Segment name"><small class="muted">' + plural(AU.membersOf(D, g).length, 'contact') + '</small><button type="button" class="icon-btn" data-seg-delete="' + g.id + '" aria-label="Delete ' + E(g.name) + '">' + i15(I.x) + '</button></div>').join('') +
    '<label class="field">New segment<input id="seg-add" placeholder="Name"></label>', '<button type="button" class="primary" data-seg-edits>Save</button>');
}
async function saveSegmentEdits(btn) {
  await act(btn, async () => {
    for (const inp of $$('[data-seg-name]')) {
      const g = D.segments.find(x => x.id === inp.dataset.segName), name = inp.value.trim();
      if (g && name && name !== g.name) { const r = await C.write('segment.rename', {segment: g.id, name}); if (r.merged) notify(g.name + ' merged.'); }
    }
    const add = $('#seg-add')?.value.trim(); if (add && !D.segments.some(g => g.name.toLowerCase() === add.toLowerCase())) await C.write('segment.create', {name: add});
    await reload(); closeDrawer(); render();
  });
}
/* ---------- Statuses, labels and types: one list editor ---------- */
const LISTS = {org: ['Organisation statuses', () => D.orgStatuses, 'os', id => D.orgs.filter(o => o.statuses.includes(id))],
  contact: ['Contact statuses', () => D.contactStatuses, 'cs', id => D.contacts.filter(c => c.statuses.includes(id))],
  update: ['Update statuses', () => D.updateStatuses, 'us', id => D.updates.filter(u => (u.statuses || []).includes(id))],
  label: ['Update tags', () => D.labels, 'l', id => D.updates.filter(u => u.labels.includes(id))]};
// Saves a list in its new order, with options merged into others or removed (their records moved).
const saveList = (kind, list, change = {}) => act(null, () => W(kind === 'label' ? 'label.lists' : 'status.lists', {kind, list: list.map(({id, name, colour}) => ({id, name, colour})), ...change})).then(() => refreshList(kind));
function listEditor(kind) {
  const [name, items, , usedBy] = LISTS[kind];
  return '<div class="list-editor" data-list="' + kind + '">' + items().map((s, i) => '<div class="list-edit"><input type="color" value="' + s.colour + '" data-li-colour="' + kind + '|' + s.id + '" aria-label="Colour"><input data-li-name="' + kind + '|' + s.id + '" value="' + E(s.name) + '" aria-label="Name"><small class="muted">' + usedBy(s.id).length + '</small>' +
    '<button type="button" class="icon-btn" data-li-move="' + kind + '|' + s.id + '|-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">↑</button><button type="button" class="icon-btn" data-li-move="' + kind + '|' + s.id + '|1"' + (i < items().length - 1 ? '' : ' disabled') + ' aria-label="Move down">↓</button><button type="button" class="icon-btn" data-li-delete="' + kind + '|' + s.id + '" aria-label="Delete ' + E(s.name) + '">' + i15(I.x) + '</button></div>').join('') +
    '<div class="list-edit add"><input data-li-add="' + kind + '" placeholder="Add ' + (kind === 'label' ? 'a tag' : 'a status') + ' and press Enter" aria-label="Add"></div></div>';
}
function listDrawer(kind) { drawer(LISTS[kind][0], '<p class="drawer-lead">' + (kind === 'label' ? 'Tags are yours; every update can have any of them. Rename to an existing name to merge. You can also tick or type a new tag straight in any Tags cell.' : 'One list for every ' + ({org: 'organisation', contact: 'contact', update: 'update'})[kind] + ' in the workspace; each can have several. Rename to an existing name to merge. You can also tick or type a new status straight in any Status cell.') + '</p>' + listEditor(kind) + '<div class="btn-row"><button type="button" class="primary" data-close>Done</button></div>'); }
function listChange(kind, id, field, value) {
  const [, items] = LISTS[kind], list = items().map(x => ({...x})), s = list.find(x => x.id === id); if (!s) return;
  if (field === 'colour') { s.colour = value; return saveList(kind, list); }
  if (field === 'name') {
    const v = value.trim(), other = list.find(x => x !== s && x.name.toLowerCase() === v.toLowerCase());
    if (other) { notify(s.name + ' merged into ' + other.name + '.'); return saveList(kind, list.filter(x => x !== s), {merge: {[s.id]: other.id}}); }
    if (!v) return refreshList(kind);
    s.name = v; return saveList(kind, list);
  }
  if (field === 'move') { const i = list.indexOf(s), j = i + value; [list[i], list[j]] = [list[j], list[i]]; return saveList(kind, list); }
}
function listDelete(kind, id) {
  const [, items, , usedBy] = LISTS[kind], list = items(), s = list.find(x => x.id === id), used = usedBy(id), rest = list.filter(x => x !== s);
  if (!used.length) return saveList(kind, rest, {remove: {[id]: null}});
  ask('Delete ' + E(s.name) + '?', '<p>' + plural(used.length, ({label: 'update', update: 'update', org: 'organisation', contact: 'contact'})[kind]) + ' ' + (used.length === 1 ? 'has' : 'have') + ' it. Move them to:</p><select id="move-to"><option value="">' + (kind === 'label' ? 'No tag' : 'No status') + '</option>' + rest.map(x => '<option value="' + x.id + '">' + E(x.name) + '</option>').join('') + '</select>', 'Delete', () => saveList(kind, rest, {remove: {[id]: $('#move-to').value || null}}));
}
function refreshList(kind) { const el = $('[data-list="' + kind + '"]'); if (el) el.outerHTML = listEditor(kind); if (!$('#drawer').open || S.view === 'settings') render(); }

/* ---------- Organisation and contact panels ---------- */
function orgDrawer(oid) {
  const o = org(oid), cs = contactsOf(oid), cda = cdaOfOrg(oid), sh = sharesOfOrg(oid), ev = eventsOfOrg(oid).slice(0, 12);
  const roomsHtml = [...new Set(sh.map(s => s.room))].map(rid => { const r = room(rid); return '<div class="room-access"><div class="ra-head"><button type="button" class="item-link" data-room="' + rid + '">' + E(r.name) + '</button>' + (r.cda ? cdaTag(cdaStatus(cda)) : '') + '</div>' +
    sh.filter(s => s.room === rid).map(s => '<div class="ra-row"><span>' + E(nameOf(contact(s.contact))) + '</span>' + accessChip(s) + '<small class="muted">' + (s.last ? 'Last visit ' + when(s.last) + ' · ' + mins(secondsOf(s)) : 'Not opened') + (isOpen(s) ? ' · until ' + day(s.ends) : '') + '</small></div>').join('') + '</div>'; }).join('');
  const sources = o.suggested ? '<p class="small-note suggested">' + i15(I.spark) + ' Suggested by ' + E(o.suggested.by) + ' · ' + day(o.suggested.date) + '. Sources: ' + o.suggested.sources.map(x => /^https:\/\/[^\s"<>]+$/.test(x) ? '<a href="' + E(x) + '" target="_blank" rel="noopener noreferrer">' + E(x.replace(/^https:\/\/(www\.)?/, '')) + '</a>' : E(x)).join(' · ') + '</p>' : '';
  drawer(E(o.name), '<p class="drawer-lead">' + E(o.type) + ' · ' + E(o.location) + ' · ' + E(o.website) + '<br>' + E(o.focus) + '</p>' + sources +
    '<div class="org-actions"><button type="button" data-share-to="org|' + oid + '">' + i15(I.share) + ' Share room</button><button type="button" data-update-to="org|' + oid + '">' + i15(I.updates) + ' Send update</button><button type="button" data-record-to="org|' + oid + '">' + i15(I.calendar) + ' Record update</button></div>' +
    '<dl class="facts"><dt>Status</dt><dd>' + statusCell('org', oid, o.statuses) + '</dd><dt>Segments</dt><dd>' + segCell('org', oid) + '</dd>' +
    '<dt>Owner</dt><dd><select data-owner="' + oid + '">' + D.team.map(m => '<option value="' + m.id + '"' + (o.owner === m.id ? ' selected' : '') + '>' + E(m.name) + '</option>').join('') + '</select></dd>' +
    '<dt>Next step</dt><dd class="next-edit"><input data-next-text="' + oid + '" value="' + E(o.next?.text || '') + '" placeholder="What happens next"><input type="date" data-next-date="' + oid + '" value="' + E(o.next?.date || '') + '"></dd></dl>' +
    '<h3 class="sub-h">Contacts <small class="muted">' + cs.length + '</small></h3><div class="contact-list">' + cs.map(c => '<div class="contact-line"><div>' + contactLink(c) + '<small class="row-sub">' + E(c.title) + ' · ' + E(c.email) + '</small></div>' + statusCell('contact', c.id, c.statuses, true) + '</div>').join('') + link('＋ Add contact', 'data-new-investor="person|' + oid + '"') + '</div>' +
    (cda ? '<h3 class="sub-h">CDA</h3>' + cdaSteps(cda) + (cda.final ? '<p class="small-note">Counts for every room shared with ' + E(o.name) + '. ' + link('Undo fully signed', 'data-cda-undo="' + oid + '"') + '</p>' : cda.returned ? '<button type="button" class="primary" data-cda-final="' + oid + '">Confirm CDA</button>' : '<p class="small-note">' + link('Mark fully signed', 'data-cda-final="' + oid + '"') + ' if it was signed outside the app.</p>') : '') +
    (roomsHtml ? '<h3 class="sub-h">Data rooms</h3>' + roomsHtml : '') +
    '<h3 class="sub-h">Activity</h3><div class="timeline">' + (ev.map(e => '<div class="tl-row">' + kindIcon(e.kind, 'sm') + '<span>' + E(e.text) + (e.cid ? ' <span class="muted">· ' + E(nameOf(contact(e.cid))) + '</span>' : '') + '</span><small class="muted">' + when(e.date) + '</small></div>').join('') || '<p class="muted">No activity yet.</p>') + '</div>' +
    '<div class="internal"><h3 class="sub-h">Notes and private files <small class="muted">never shared</small></h3>' + o.notes.map(n => '<div class="note-entry">' + E(n.text) + '<br>' + meta(n.by, n.date) + '</div>').join('') +
    '<div class="note-input"><textarea rows="2" id="note-text" placeholder="Add a note"></textarea><button type="button" data-note="' + oid + '">Add note</button></div>' +
    '<div class="files">' + o.files.map(f => '<span class="file-chip">' + i15(I.file) + '<button type="button" class="item-link" data-file-get="' + f.id + '">' + E(f.name) + '</button><small>' + E(f.size) + '</small><button type="button" class="x" data-org-file-remove="' + oid + '|' + f.id + '" aria-label="Remove ' + E(f.name) + '">×</button></span>').join('') + '<label class="file-btn">' + i15(I.upload) + ' Add file<input type="file" data-org-file="' + oid + '" hidden></label></div></div>' +
    '<p class="small-note">' + link('Archive organisation', 'data-archive-org="' + oid + '"') + '</p>', '', 'wide');
}
// Every detail is edited in place: each change saves on its own.
function contactDrawer(cid) {
  const c = contact(cid), sh = sharesOf(c), ev = eventsOfContact(cid).slice(0, 12), cda = !c.org ? cdaFor(c) : null;
  const inp = (f, v, extra = '') => '<input data-c-edit="' + cid + '|' + f + '" value="' + E(v || '') + '"' + extra + '>';
  drawer(E(nameOf(c)), '<p class="drawer-lead">' + (c.title ? E(c.title) + ' · ' : '') + (c.org ? orgLink(org(c.org)) : 'Individual') + '</p>' +
    '<div class="org-actions"><button type="button" data-share-to="contact|' + cid + '">' + i15(I.share) + ' Share room</button><button type="button" data-update-to="contact|' + cid + '">' + i15(I.updates) + ' Send update</button><button type="button" data-record-to="contact|' + cid + '">' + i15(I.calendar) + ' Record update</button></div>' +
    '<dl class="facts contact-facts"><dt>Status</dt><dd>' + statusCell('contact', cid, c.statuses) + '</dd><dt>Segments</dt><dd>' + segCell('contact', cid) + '</dd>' +
    '<dt><label for="ce-org">Organisation</label></dt><dd><select id="ce-org" data-c-edit="' + cid + '|org"><option value="">Individual</option>' + D.orgs.filter(o => !o.archived || o.id === c.org).map(o => '<option value="' + o.id + '"' + (c.org === o.id ? ' selected' : '') + '>' + E(o.name) + '</option>').join('') + '</select></dd>' +
    '<dt><label for="ce-email">Email</label></dt><dd>' + inp('email', c.email, ' id="ce-email" type="email"') + '</dd>' +
    '<dt><label for="ce-title">Title</label></dt><dd>' + inp('title', c.title, ' id="ce-title" placeholder="Partner, board member, KOL…"') + '</dd>' +
    '<dt><label for="ce-phone">Phone</label></dt><dd>' + inp('phone', c.phone, ' id="ce-phone"') + '</dd>' +
    '<dt><label for="ce-first">Name</label></dt><dd class="name-edit">' + inp('first', c.first, ' id="ce-first" aria-label="First name"') + inp('last', c.last, ' aria-label="Last name"') + '</dd>' +
    (cda ? '<dt>CDA</dt><dd>' + cdaTag(cdaStatus(cda)) + (cda.returned && !cda.final ? ' ' + link('Mark fully signed', 'data-cda-final="' + cid + '"') : '') + '</dd>' : '') + '</dl>' +
    (sh.length ? '<h3 class="sub-h">Data rooms</h3>' + sh.map(s => '<div class="ra-row"><button type="button" class="item-link" data-room="' + s.room + '">' + E(room(s.room).name) + '</button>' + accessChip(s) + '<small class="muted">' + (s.last ? 'Last visit ' + when(s.last) + ' · ' + mins(secondsOf(s)) + ' · ' + plural(downloadsOf(s).length, 'download') : 'Not opened') + '</small></div>').join('') : '') +
    '<h3 class="sub-h">Activity</h3><div class="timeline">' + (ev.map(e => '<div class="tl-row">' + kindIcon(e.kind, 'sm') + '<span>' + E(e.text) + '</span><small class="muted">' + when(e.date) + '</small></div>').join('') || '<p class="muted">No activity yet.</p>') + '</div>' +
    '<p class="small-note">' + link('Archive contact', 'data-archive-contact="' + cid + '"') + '</p>', '', 'wide');
}
const cdaSteps = (c, noFile) => { const info = {Sent: [c.sent], Downloaded: [c.downloaded], Returned: [c.returned?.date, c.returned?.by], Final: [c.final?.date, c.final?.by]}, at = CDA_STEPS.indexOf(cdaStatus(c));
  return '<ol class="cda-steps">' + CDA_STEPS.map((k, i) => { const [d, by] = info[k]; return '<li class="' + (d ? 'done' : i === at + 1 ? 'next' : '') + (k === 'Final' ? ' final' : '') + '"><i>' + (d ? icon(I.check, 2.4) : '') + '</i><span>' + ({Downloaded: 'Downloaded', Returned: 'Partially signed', Final: 'Fully signed'}[k] || k) + '</span><small>' + (d ? day(d) : k === 'Returned' && c.final ? 'Skipped' : '—') + (by ? '<br>' + E(by) : '') + '</small></li>'; }).join('') + '</ol>' +
    (c.final?.note ? '<p class="small-note">' + E(c.final.note) + '</p>' : '') + (noFile ? '' : c.returned?.doc ? '<div class="files"><span class="file-chip">' + i15(I.file) + '<span>' + E(doc(c.returned.doc).name) + '</span><small>Documents › CDAs</small></span></div>' : c.returned?.file ? '<div class="files"><span class="file-chip">' + i15(I.file) + '<span>' + E(c.returned.file) + '</span><small>Documents › CDAs</small></span></div>' : ''); };
// One way to add: an organisation (with an optional first contact) or a person (in an organisation, or an individual).
function addInvestorDrawer(tab, oid) {
  S.addTab = tab || S.addTab || 'org'; const isOrg = S.addTab === 'org';
  const form = isOrg ? '<label class="field">Name<input id="no-name" placeholder="e.g. Harbour Life Sciences"></label><div class="grid2"><label class="field">Type<select id="no-type">' + D.settings.orgTypes.map(t => '<option>' + E(t) + '</option>').join('') + '</select></label><label class="field">Status<select id="no-status"><option value="">No status</option>' + D.orgStatuses.map(s => '<option value="' + s.id + '">' + E(s.name) + '</option>').join('') + '</select></label></div>' +
    '<div class="grid2"><label class="field">Website<input id="no-web"></label><label class="field">Location<input id="no-loc"></label></div><label class="field">Focus<input id="no-focus" placeholder="What they invest in, or why they matter"></label>' +
    '<h3 class="sub-h">First contact <small class="muted">optional</small></h3><div class="grid2"><label class="field">First name<input id="no-cf"></label><label class="field">Last name<input id="no-cl"></label></div><div class="grid2"><label class="field">Title<input id="no-ct"></label><label class="field">Email<input id="no-ce" type="email"></label></div>'
    : '<p class="drawer-lead">A person in an organisation, or an individual such as an angel, an advisor or a board member.</p>' + contactForm(null, oid);
  drawer('Add investor', '<div class="add-tabs">' + seg([['org', 'Organisation', 'building'], ['person', 'Individual', 'person']], S.addTab, 'data-add-tab', 'What to add') + '</div>' + form +
    aiNote('add investors for you: from a spreadsheet or a list of names, or by finding organisations that fit your round, with sources. They ask you before adding anyone', 'Add investors to TrialAgents Fundraise from the list I give you. Match existing organisations and contacts, and ask me before adding anyone.'),
    isOrg ? '<button type="button" class="primary" data-save-org>Add organisation</button>' : '<button type="button" class="primary" data-save-contact>Add individual</button>');
}
function contactForm(c, oid) {
  return '<div class="grid2"><label class="field">First name<input id="nc-f" value="' + E(c?.first || '') + '"></label><label class="field">Last name<input id="nc-l" value="' + E(c?.last || '') + '"></label></div><div class="grid2"><label class="field">Title<input id="nc-t" value="' + E(c?.title || '') + '" placeholder="Partner, board member, KOL…"></label><label class="field">Email<input id="nc-e" type="email" value="' + E(c?.email || '') + '"></label></div>' +
    '<div class="grid2"><label class="field">Organisation<select id="nc-o"><option value="">Individual</option>' + D.orgs.filter(o => !o.archived).map(o => '<option value="' + o.id + '"' + ((c?.org || oid) === o.id ? ' selected' : '') + '>' + E(o.name) + '</option>').join('') + '</select></label><label class="field">Phone<input id="nc-p" value="' + E(c?.phone || '') + '"></label></div>';
}

/* ---------- Audience picker: used to send an update, share a room and record who attended ---------- */
// S.aud = {mode: 'update' | 'room' | 'record', id, segments, orgs, contacts, excluded, q, message, inEmail, until, how, date, team}
const audienceText = a => [...(a.segments || []).map(id => D.segments.find(g => g.id === id)?.name), ...(a.orgs || []).map(id => org(id)?.name), ...(a.contacts || []).map(id => nameOf(contact(id)))].filter(Boolean).join(', ');
function startAudience(mode, id, preset, extra) {
  const a = preset || {};
  S.aud = {mode, id, segments: [...(a.segments || [])], orgs: [...(a.orgs || [])], contacts: [...(a.contacts || [])], excluded: [...(a.excluded || [])], q: '', message: '', inEmail: true, ...extra};
}
// Room shares that already give this contact open access to the room: they are skipped, not shared twice.
const openShare = (rid, cid) => D.shares.find(s => s.room === rid && s.contact === cid && isOpen(s));
function audienceBlock() {
  const a = S.aud, r = recipients(a), q = a.q.trim().toLowerCase();
  const chip = (kind, id, label, ic) => '<span class="aud-chip">' + i15(I[ic]) + E(label) + '<button type="button" data-aud-remove="' + kind + '|' + id + '" aria-label="Remove ' + E(label) + '">×</button></span>';
  const chosen = [...a.segments.map(id => chip('segments', id, D.segments.find(g => g.id === id).name, 'tag')), ...a.orgs.map(id => chip('orgs', id, org(id).name, 'building')), ...a.contacts.map(id => chip('contacts', id, nameOf(contact(id)), 'person'))].join('');
  const sugg = q ? [...D.segments.filter(g => g.name.toLowerCase().includes(q) && !a.segments.includes(g.id)).map(g => ['segments', g.id, g.name, 'Segment · ' + plural(AU.membersOf(D, g).length, 'person', 'people'), 'tag']),
    ...D.orgs.filter(o => !o.archived && o.name.toLowerCase().includes(q) && !a.orgs.includes(o.id)).map(o => ['orgs', o.id, o.name, 'Organisation · ' + plural(contactsOf(o.id).length, 'contact'), 'building']),
    ...D.contacts.filter(c => !c.archived && (nameOf(c) + ' ' + c.email).toLowerCase().includes(q) && !a.contacts.includes(c.id)).map(c => ['contacts', c.id, nameOf(c), (c.org ? orgName(c) + ' · ' : '') + c.email, 'person'])].slice(0, 8)
    : D.segments.filter(g => !a.segments.includes(g.id)).map(g => ['segments', g.id, g.name, plural(AU.membersOf(D, g).length, 'person', 'people'), 'tag']);
  const suggHtml = '<div class="aud-sugg' + (q ? ' list' : '') + '">' + (q ? '' : '<small class="muted">Segments</small>') + sugg.map(([k, id, label, sub, ic]) => '<button type="button" data-aud-add="' + k + '|' + id + '">' + i15(I[ic]) + '<span>' + E(label) + '<small>' + E(sub) + '</small></span></button>').join('') + (q && !sugg.length ? '<p class="muted">No segment, organisation or contact matches.</p>' : '') + '</div>';
  const people = [...r.to, ...D.contacts.filter(c => a.excluded.includes(c.id))].sort((x, y) => (orgName(x) || 'zz').localeCompare(orgName(y) || 'zz') || nameOf(x).localeCompare(nameOf(y)));
  const note = c => {
    if (a.mode !== 'room') return '';
    const s = openShare(a.id, c.id); if (s) return '<small class="aud-note">Already has access until ' + day(s.ends) + ' · skipped</small>';
    const rm = room(a.id), st = rm.cda && roomWaits(rm) ? cdaStatus(cdaFor(c)) : null;
    return rm.cda && roomWaits(rm) ? '<small class="aud-note">' + (st === 'Final' ? 'CDA fully signed · sees everything' : st ? 'CDA ' + CDA_LABEL[st].toLowerCase() + ' · not fully signed yet' : 'Gets the CDA to sign') + '</small>' : '';
  };
  const list = people.map(c => '<label class="aud-person"><input type="checkbox" data-aud-exclude="' + c.id + '"' + (a.excluded.includes(c.id) ? '' : ' checked') + '><span>' + E(nameOf(c)) + '<small>' + (c.org ? E(orgName(c)) + ' · ' : '') + E(c.email) + '</small></span>' + note(c) + '</label>').join('');
  const n = count();
  return '<div class="aud" data-aud>' + '<label class="field aud-search">' + (a.mode === 'record' ? 'Who was there' : 'To') + '<div class="aud-box">' + chosen + '<input id="aud-q" type="text" autocomplete="off" placeholder="' + (chosen ? 'Add more' : 'Segment, organisation or person') + '" value="' + E(a.q) + '"></div></label>' + suggHtml +
    (people.length ? '<details class="aud-list"' + (people.length <= 8 ? ' open' : '') + '><summary><strong>' + plural(n, 'person', 'people') + '</strong>' + (a.excluded.length ? ' · ' + a.excluded.length + ' left out' : '') + (r.left.length ? ' · ' + plural(r.left.length, 'contact') + ' without an email left out' : '') + ' <span class="muted">· untick anyone to leave them out</span></summary>' + list + '</details>' : '') + '</div>';
}
// People who will actually get it: recipients minus exclusions and, for a room, minus those who already have access.
const count = () => { const a = S.aud, to = recipients(a).to; return a.mode === 'room' ? to.filter(c => !openShare(a.id, c.id)).length : to.length; };
function redrawAudience(focus) {
  const box = $('[data-aud]'); if (!box) return; box.outerHTML = audienceBlock();
  const n = count(), go = $('[data-aud-go]'); if (go) { go.disabled = !n; go.textContent = go.dataset.label.replace('N', n).replace(/ 1 people/, ' 1 person'); }
  if (focus) { const i = $('#aud-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
const goLabel = (verb, n) => verb + ' ' + (n === 1 ? '1 person' : n + ' people');
const goButton = verb => '<button type="button" class="primary" data-aud-go data-label="' + verb + ' N people"' + (count() ? '' : ' disabled') + '>' + goLabel(verb, count()) + '</button>';
// Every email message starts written, as the email would read; a greeting is added for each person.
const draftMsg = (...lines) => lines.join('\n\n') + '\n\nKind regards,\n' + D.user.name + '\n' + draftSender();
const greetHint = '<small class="muted field-hint">“Dear first name,” is added for each person unless your message starts with a greeting.</small>';
const fromLine = () => '<p class="muted mail-from">From <strong>' + E(MAIL().senderName(D.settings.sender, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt; · replies go to you</p>';
const draftSender = () => D.settings.sender || D.company;
const previewLink = (key, label) => '<button type="button" class="text-link mail-link" data-email-preview="' + key + '">' + i15(I.eye) + (label || 'Preview the email') + '</button>';

/* ---------- Updates list ---------- */
const UCOLS = 'grid-template-columns: minmax(190px, 1.7fr) minmax(120px, 1fr) minmax(120px, 1fr) 96px minmax(140px, 1.2fr) 82px 82px 120px;';
const optRank = kind => x => { const f = statusField(kind), i = statusList(kind).findIndex(s => (x[f] || []).includes(s.id)); return i < 0 ? null : i; };
const updDate = u => u.state === 'draft' ? u.date : u.shared.date;
const UPD_KEYS = {title: u => u.title, status: optRank('update'), tags: optRank('label'), state: u => ['draft', 'sent', 'recorded'].indexOf(u.state), aud: u => audienceText(u.audience), date: updDate, opened: u => u.state === 'sent' ? u.recipients.filter(x => x[1]).length : u.state === 'recorded' ? (u.shared.attended || []).length : null, by: u => u.drafted || u.shared?.by || D.user.name};
const stateTag = u => u.state === 'draft' ? tag('Draft', 'warn') : u.state === 'sent' ? tag('Sent', 'good') : tag(u.shared.how, 'info');
function renderUpdates() {
  const f = S.uf, rows = sortRows('updates', D.updates.filter(u => (!f.state || u.state === f.state) && (!f.label || u.labels.includes(f.label)) && (!f.status || (f.status === '-' ? !(u.statuses || []).length : (u.statuses || []).includes(f.status)))).sort((a, b) => updDate(b).localeCompare(updDate(a))), UPD_KEYS);
  return title('Updates', '<button type="button" class="primary" data-new-update>＋ New update</button>', 'Everything you share outside a data room: written updates, decks and files, sent via TrialAgents or shared in a meeting.') +
    '<div class="inv-bar">' + seg([['', 'All'], ['draft', 'Drafts'], ['sent', 'Sent'], ['recorded', 'Shared elsewhere']], f.state, 'data-uf-state', 'Show') +
    '<label class="inline-select">Status <select data-uf-status><option value="">All statuses</option>' + D.updateStatuses.map(l => '<option value="' + l.id + '"' + (f.status === l.id ? ' selected' : '') + '>' + E(l.name) + '</option>').join('') + '<option value="-"' + (f.status === '-' ? ' selected' : '') + '>No status</option></select></label>' +
    '<label class="inline-select">Tag <select data-uf-label><option value="">All tags</option>' + D.labels.map(l => '<option value="' + l.id + '"' + (f.label === l.id ? ' selected' : '') + '>' + E(l.name) + '</option>').join('') + '</select></label></div>' +
    list(UCOLS, [sortHead('updates', 'title', 'Update'), sortHead('updates', 'status', 'Status') + headEdit('data-edit-statuses="update"', 'statuses'), sortHead('updates', 'tags', 'Tags') + headEdit('data-edit-statuses="label"', 'tags'), sortHead('updates', 'state', 'State'), sortHead('updates', 'aud', 'Shared with'), sortHead('updates', 'date', 'Date'), sortHead('updates', 'opened', 'Opened'), sortHead('updates', 'by', 'By')], rows.map(u => {
      const r = u.state === 'sent' ? u.recipients : [];
      return row(UCOLS, ['<button type="button" class="item-link" data-update="' + u.id + '">' + E(u.title || 'Untitled') + '</button>' + (u.files.length ? '<small class="row-sub">' + i15(I.file) + ' ' + plural(u.files.length, 'file') + '</small>' : ''),
        statusCell('update', u.id, u.statuses || [], true), statusCell('label', u.id, u.labels, true), stateTag(u), E(audienceText(u.audience)) || '<span class="muted">Not chosen yet</span>', when(updDate(u)),
        u.state === 'sent' ? r.filter(x => x[1]).length + ' of ' + r.length : u.state === 'recorded' ? plural((u.shared.attended || []).length, 'person', 'people') : '<span class="muted">—</span>',
        u.drafted ? meta(u.drafted) : meta(u.shared?.by || D.user.name)], '', ' data-row-update="' + u.id + '"');
    }), 1060, '', D.updates.length ? '' : 'No updates yet. Write your first one.');
}
const labelChip = l => l ? '<span class="label-chip" style="--s:' + l.colour + '">' + E(l.name) + '</span>' : '';
// New update: a title, then the editor. The assistants can draft it instead.
function newUpdateDrawer() {
  drawer('New update', '<label class="field">Title<input id="nu-title" placeholder="e.g. Q4 2026 investor update"></label><div class="field"><span>Tags <small class="muted">(optional)</small></span><div class="label-picks">' + D.labels.map(l => '<label class="label-pick"><input type="checkbox" data-nu-label="' + l.id + '"> ' + E(l.name) + '</label>').join('') + '</div></div>' +
    '<small class="muted field-hint">You choose who gets it, and whether to send it or record it as shared in a meeting, when it is ready.</small>' +
    aiNote('draft it from your notes and what changed in your data rooms. They save a draft here and never send it', 'Draft an investor update for ' + D.company + ' in TrialAgents Fundraise from my notes and what changed in the data rooms since the last one. Save it as a draft; do not send it.'),
    '<button type="button" class="primary" data-new-update-save>Start writing</button>');
}
// A new draft on the server, then its page.
async function newUpdate(audience, extra = {}) {
  const r = await act(null, () => W('update.save', {title: '', audience: {segments: [], orgs: [], contacts: [], excluded: [], ...(audience || {})}, ...extra}));
  if (r === FAIL) return null;
  const u = upd(r.id); if (u) Object.assign(u, {body: '', notes: '', loaded: true});
  go({view: 'update', updateId: r.id}); setTimeout(() => $('[data-upd-title]')?.focus());
  return u;
}
/* ---------- One update ---------- */
function renderUpdate(u) {
  if (!u.loaded) { if (!u.loading) { u.loading = true; C.readUpdate(u.id).then(() => { u.loading = false; if (S.view === 'update' && S.updateId === u.id) render(); }, e => { u.loading = false; notify(e.message, true); }); } return title(E(u.title || 'Update'), '', 'Loading…', '<button type="button" class="text-link" data-nav="updates">Updates</button>'); }
  const crumb = '<button type="button" class="text-link" data-nav="updates">Updates</button>';
  const files = u.files.map(f => { const d = f.doc ? doc(f.doc) : f; return '<span class="file-chip">' + (f.doc ? docIcon(d) : i15(I.file)) + '<button type="button" class="item-link" ' + (f.doc ? 'data-doc="' + f.doc + '"' : '') + '>' + E(d.name) + '</button><small>' + E(f.doc ? ver(d).size : d.size) + '</small>' + (u.state === 'draft' ? '<button type="button" class="x" data-upd-file-remove="' + u.id + '|' + u.files.indexOf(f) + '" aria-label="Remove">×</button>' : '') + '</span>'; }).join('');
  const comments = panel('Team comments' + (u.comments.filter(c => !c.resolved).length ? ' <span class="count">' + u.comments.filter(c => !c.resolved).length + '</span>' : ''), '<div class="pad">' + (u.comments.map((c, i) => '<div class="comment' + (c.resolved ? ' resolved' : '') + '">' + meta(c.by, c.date) + '<p>' + E(c.text) + '</p>' + (c.resolved ? '<small class="muted">Resolved</small>' : link('Resolve', 'data-resolve="' + u.id + '|' + i + '"')) + '</div>').join('') || '<p class="muted">No comments. Only your team sees them.</p>') +
    '<div class="note-input"><textarea rows="2" id="comment-text" placeholder="Comment for your team"></textarea><button type="button" data-comment="' + u.id + '">Comment</button></div></div>');
  let main, side;
  if (u.state === 'draft') {
    main = '<section class="panel upd-edit"><div class="pad"><input class="upd-title" data-upd-title="' + u.id + '" value="' + E(u.title) + '" placeholder="Title, e.g. Q4 2026 investor update" aria-label="Title">' +
      '<div class="upd-labels">' + D.labels.map(l => '<button type="button" class="label-toggle" style="--s:' + l.colour + '" data-label-toggle="' + u.id + '|' + l.id + '" aria-pressed="' + u.labels.includes(l.id) + '">' + E(l.name) + '</button>').join('') + link('Edit tags', 'data-edit-labels') + '</div>' +
      '<div class="rt-bar" role="toolbar" aria-label="Formatting"><button type="button" data-rt="formatBlock|h3">Heading</button><button type="button" data-rt="bold"><b>B</b></button><button type="button" data-rt="italic"><i>I</i></button><button type="button" data-rt="insertUnorderedList">• List</button><button type="button" data-rt="createLink">Link</button></div>' +
      '<div class="upd-body" contenteditable="true" data-upd-body="' + u.id + '" data-placeholder="Write the update, or leave it empty and share files only.">' + SAFE(u.body) + '</div>' +
      '<h3 class="sub-h">Files</h3><div class="files">' + files + '<button type="button" class="file-btn" data-upd-files="' + u.id + '">' + i15(I.plus) + ' Add files</button></div><small class="muted">PDF, slides, Word, Excel or HTML, from Documents or your computer.</small></div></section>' +
      '<section class="panel internal"><div class="pad"><h3 class="sub-h">Internal notes <small class="muted">only your team sees these</small></h3><textarea rows="3" data-upd-notes="' + u.id + '" placeholder="Talking points, who asked for what">' + E(u.notes) + '</textarea></div></section>';
    side = panel('Share', '<div class="pad share-card"><p>' + (audienceText(u.audience) ? 'For <strong>' + E(audienceText(u.audience)) + '</strong> · ' + plural(recipients(u.audience).to.length, 'person', 'people') : 'Choose who gets it when you send it.') + '</p>' +
      '<button type="button" class="primary block" data-send-update="' + u.id + '">' + i15(I.updates) + ' Send via TrialAgents</button><button type="button" class="block" data-record-update="' + u.id + '">' + i15(I.calendar) + ' Record as shared elsewhere</button>' +
      '<small class="muted">Shown in a meeting, on a call or by your own email? Record it, so it appears on each person’s timeline.</small></div>') + comments +
      '<p class="small-note">' + link('Delete draft', 'data-delete-update="' + u.id + '"') + ' · <span class="muted" data-save-state>' + (S.dirty ? 'Unsaved changes' : 'Saved') + '</span></p>';
  } else {
    main = '<section class="panel"><div class="pad upd-read">' + (u.body ? '<div class="upd-body read">' + SAFE(u.body) + '</div>' : '<p class="muted">No written text; files only.</p>') + (files ? '<h3 class="sub-h">Files</h3><div class="files">' + files + '</div>' : '') + '</div></section>' +
      (u.notes || u.state === 'recorded' ? '<section class="panel internal"><div class="pad"><h3 class="sub-h">Internal notes <small class="muted">only your team sees these</small></h3><textarea rows="3" data-upd-notes="' + u.id + '">' + E(u.notes) + '</textarea></div></section>' : '');
    if (u.state === 'sent') {
      const opened = u.recipients.filter(x => x[1]).length;
      side = panel('Sent ' + when(u.shared.date), '<div class="pad"><p class="muted">By ' + E(u.shared.by) + ' via TrialAgents · ' + (u.shared.inEmail ? 'full text in the email' : 'link in the email') + '<br>' + opened + ' of ' + u.recipients.length + ' opened</p>' +
        u.recipients.filter(([cid]) => contact(cid)).map(([cid, op]) => { const c = contact(cid), rv = (u.revoked || []).includes(cid); return '<div class="recip"><span>' + contactLink(c) + '<small class="row-sub">' + (c.org ? E(orgName(c)) : 'Individual') + '</small></span><small class="' + (op ? 'ok' : 'muted') + '">' + (rv ? 'Link revoked' : op ? 'Opened ' + day(op) : 'Not opened') + '</small>' + (rv ? '' : link('Revoke', 'data-upd-revoke="' + u.id + '|' + cid + '"')) + '</div>'; }).join('') +
        '<div class="btn-row"><button type="button" data-send-update="' + u.id + '">Send to more people</button><button type="button" data-copy-update="' + u.id + '">Copy as new draft</button></div></div>') + comments;
    } else {
      const sh = u.shared;
      side = panel(E(sh.how) + ' · ' + when(sh.date), '<div class="pad"><dl class="facts"><dt>Recorded by</dt><dd>' + E(sh.by) + '</dd><dt>Who was there</dt><dd>' + ((sh.attended || []).map(id => contactLink(contact(id))).join(', ') || '<span class="muted">Not recorded</span>') + '</dd><dt>Your team</dt><dd>' + E((sh.team || []).join(', ') || '—') + '</dd></dl>' +
        '<div class="btn-row"><button type="button" data-record-update="' + u.id + '">Edit record</button><button type="button" data-copy-update="' + u.id + '">Copy as new draft</button></div></div>') + comments;
    }
  }
  return title(u.state === 'draft' ? 'Draft update' : E(u.title), '', u.state === 'draft' ? (u.drafted ? 'Drafted by ' + E(u.drafted) + '. ' : '') + 'Not shared with anyone yet.' : u.labels.map(l => E(labelOf(l)?.name)).join(', '), crumb) +
    '<div class="upd-grid"><div class="upd-main">' + main + '</div><div class="upd-side">' + side + '</div></div>';
}

/* ---------- Send, record, files ---------- */
function sendUpdateDrawer(uid) {
  const u = upd(uid); if (u.example) return exampleGate(); if (!paid()) return planGate('Sending updates to investors needs Premium.');
  if (u.state === 'draft' && !u.title.trim()) { notify('Give the update a title first.'); $('[data-upd-title]')?.focus(); return; }
  if (!S.aud || S.aud.id !== uid) startAudience('update', uid, u.state === 'sent' ? {excluded: []} : u.audience, {inEmail: !!u.body, message: draftMsg('Here is our latest update: ' + u.title + '.')});
  const a = S.aud;
  drawer('Send · ' + E(u.title), (u.state === 'sent' ? '<p class="drawer-lead">Already sent to ' + plural(u.recipients.length, 'person', 'people') + '. Choose who else gets it.</p>' : '') + audienceBlock() +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(a.message) + '</textarea></label>' + greetHint +
    (u.body ? sw('data-aud-inemail', a.inEmail, 'Put the full text in the email') + '<small class="muted field-hint">' + (a.inEmail ? 'The email holds the whole update, with a View online link.' : 'The email holds your message and a View online link.') + ' Files always open online.</small>' : '') +
    '<div class="mail-actions">' + previewLink('updateShared') + '</div>' + fromLine(), goButton('Send to'));
}
async function doSendUpdate(btn) {
  const u = upd(S.aud.id), a = S.aud, to = recipients(a).to.filter(c => !u.recipients.some(x => x[0] === c.id));
  if (!to.length) return notify('Everyone chosen already has it.');
  await act(btn, async () => {
    await saveDraftNow();
    const res = await W('update.send', {update: u.id, audience: {segments: a.segments, orgs: a.orgs, contacts: a.contacts, excluded: a.excluded}, message: $('#aud-msg')?.value ?? a.message, inEmail: a.inEmail});
    S.aud = null; closeDrawer(); go({view: 'update', updateId: u.id}); notify('Sent to ' + plural(res.sent, 'person', 'people') + '.');
  });
}
function recordDrawer(uid) {
  const u = upd(uid) || S.recTemp, sh = u.shared && u.state === 'recorded' ? u.shared : null;
  if (!S.aud || S.aud.id !== uid) startAudience('record', uid, sh ? {contacts: sh.attended || []} : u.audience, {how: sh?.how || 'Meeting', date: sh?.date || D.today, team: sh?.team || [D.user.name]});
  const a = S.aud;
  drawer((sh ? 'Edit record · ' : 'Record as shared elsewhere · ') + E(u.title || 'New update'), (u.title ? '' : '<label class="field">Title<input id="rec-title" placeholder="e.g. Partner meeting with Northpeak"></label>') +
    '<div class="grid2"><label class="field">How<select id="rec-how">' + ['Meeting', 'Call', 'Video call', 'Conference', 'Own email', 'Other'].map(h => '<option' + (a.how === h ? ' selected' : '') + '>' + h + '</option>').join('') + '</select></label><label class="field">Date<input type="date" id="rec-date" value="' + a.date + '"></label></div>' +
    audienceBlock() + '<fieldset class="team-pick"><legend>Your team</legend>' + D.team.map(m => '<label class="toggle"><input type="checkbox" data-rec-team="' + E(m.name) + '"' + (a.team.includes(m.name) ? ' checked' : '') + '> ' + E(m.name) + '</label>').join('') + '</fieldset>' +
    '<label class="field">Notes <small class="muted">(internal)</small><textarea rows="4" id="rec-notes" placeholder="What was discussed, concerns, next steps">' + E(u.notes) + '</textarea></label><p class="small-note">Nobody is emailed. The update appears on each person’s timeline.</p>',
    '<button type="button" class="primary" data-aud-go data-label="Save for N people">' + goLabel('Save for', count()).replace('Save for', 'Save for') + '</button>');
}
async function doRecord(btn) {
  const u = upd(S.aud.id) || S.recTemp, a = S.aud, t = $('#rec-title'), title_ = t ? t.value.trim() : u.title;
  if (!title_) return notify('Give it a title.');
  await act(btn, async () => {
    await saveDraftNow();
    const res = await W('update.record', {update: u.id || undefined, title: title_, how: $('#rec-how').value, date: $('#rec-date').value || D.today, audience: {segments: a.segments, orgs: a.orgs, contacts: a.contacts, excluded: a.excluded},
      team: $$('[data-rec-team]').filter(x => x.checked).map(x => x.dataset.recTeam), notes: $('#rec-notes').value, ...(u.id ? {} : {labels: u.labels})});
    S.aud = null; S.recTemp = null; closeDrawer(); go({view: 'update', updateId: res.id}); notify('Recorded. It shows on ' + plural(res.attended, 'person’s', 'people’s') + ' timeline.');
  });
}
// Files for an update: from Documents (one tick each) or uploaded from the computer.
function filesDrawer(uid) {
  const u = upd(uid), has = new Set(u.files.map(f => f.doc).filter(Boolean));
  drawer('Add files · ' + E(u.title || 'update'), '<label class="file-btn big">' + i15(I.upload) + ' Upload from your computer<input type="file" multiple data-upd-upload="' + uid + '" hidden></label><small class="muted field-hint">Uploads are kept in Documents › Updates.</small>' +
    '<h3 class="sub-h">From Documents</h3>' + libGroups().map(([f, ds]) => { return ds.length ? '<div class="pick-group"><small class="muted">' + E(f.name) + '</small>' + ds.map(d => '<label class="toggle doc-pick"><input type="checkbox" data-pick-doc="' + d.id + '"' + (has.has(d.id) ? ' checked' : '') + '> ' + docIcon(d) + ' ' + E(d.name) + ' <small class="muted">v' + ver(d).n + ' · ' + ver(d).size + '</small></label>').join('') + '</div>' : ''; }).join(''),
    '<button type="button" class="primary" data-upd-files-save="' + uid + '">Done</button>');
}
// Send an update to a selection (Investors bulk bar, panels): pick a draft or start a new one.
function chooseUpdateDrawer(audience) {
  const drafts = D.updates.filter(u => u.state === 'draft' && !u.example);
  S.pendingAudience = audience;
  drawer('Send an update', '<p class="drawer-lead">To ' + E(audienceText(audience)) + ' · ' + plural(recipients(audience).to.length, 'person', 'people') + '</p><fieldset class="req-pick"><legend>Which update</legend>' +
    '<label class="req-choice"><input type="radio" name="pick-upd" value="new" checked><span><span class="item-name">A new update</span><small class="row-sub">Write it, or draft it with an assistant</small></span></label>' +
    [...drafts, ...D.updates.filter(u => u.state === 'sent' && !u.example)].map(u => '<label class="req-choice"><input type="radio" name="pick-upd" value="' + u.id + '"><span><span class="item-name">' + E(u.title) + '</span><small class="row-sub">' + (u.state === 'draft' ? 'Draft' : 'Sent ' + day(u.shared.date) + ' · send to more people') + '</small></span></label>').join('') + '</fieldset>',
    '<button type="button" class="primary" data-pick-update>Continue</button>');
}

/* ---------- Documents: one library, in folders. Rooms and updates use documents from here. ---------- */
// The library by folder for the pickers: its folders (not CDAs), then documents in no folder.
const libGroups = () => [...D.folders.filter(f => !f.system).map(f => [f, D.documents.filter(d => d.folder === f.id)]), [{id: '', name: 'Not in a folder'}, D.documents.filter(d => !folderOf(d.folder))]];
const usedIn = id => [...D.rooms.filter(r => r.items.some(i => i.doc === id)).map(r => ['room', r]), ...D.updates.filter(u => u.files.some(f => f.doc === id)).map(u => ['update', u])];
const DCOLS = 'grid-template-columns: minmax(260px, 2.2fr) minmax(200px, 1.8fr) 90px 130px 44px;';
const DOC_KEYS = {name: d => d.name, used: d => usedIn(d.id).length || null, version: d => ver(d).n, updated: d => ver(d).at};
// Shown wherever a file that cannot be viewed online appears.
const offlineTag = d => viewable(d) ? '' : ' <span class="tag warn" title="' + E(d.type) + ' files cannot be shown in the browser. In a data room, people can only download them.">Can’t be viewed online</span>';
function renderDocuments() {
  const loose = D.documents.filter(d => !folderOf(d.folder)), f = S.folder === 'none' && !loose.length ? 'all' : S.folder, fs = D.folders;
  const docs = sortRows('documents', D.documents.filter(d => f === 'all' || (f === 'none' ? !folderOf(d.folder) : d.folder === f)).sort((a, b) => ver(b).at.localeCompare(ver(a).at)), DOC_KEYS);
  const nav = '<nav class="folder-nav" aria-label="Folders"><button type="button" data-folder="all"' + (f === 'all' ? ' aria-current="page"' : '') + '>' + i15(I.documents) + '<span>All documents</span><small>' + D.documents.length + '</small></button>' +
    fs.map(x => '<button type="button" data-folder="' + x.id + '"' + (f === x.id ? ' aria-current="page"' : '') + '>' + i15(x.system ? I.sign : I.folder) + '<span>' + E(x.name) + '</span><small>' + D.documents.filter(d => d.folder === x.id).length + '</small></button>').join('') +
    (loose.length ? '<button type="button" data-folder="none"' + (f === 'none' ? ' aria-current="page"' : '') + '>' + i15(I.file) + '<span>Not in a folder</span><small>' + loose.length + '</small></button>' : '') +
    '<button type="button" class="text-link add-folder" data-new-folder>＋ New folder</button></nav>';
  const cur = folderOf(f);
  return title('Documents', '<button type="button" class="primary" data-upload-docs>' + i15(I.upload) + ' Upload</button>', 'Your library. Data rooms and updates show documents from here, so a new version reaches every room at once.') +
    '<div class="docs-grid">' + nav + '<div>' + (cur?.system ? '<div class="banner info"><span>Signed CDAs land here when a contact uploads one, or when you upload one while marking a CDA fully signed.</span></div>' : '') +
    (cur && !cur.system ? '<div class="docs-bar folder-head">' + i15(I.folder) + '<h2>' + (isEditor() ? inlineText('data-inline="lib-folder|' + cur.id + '"', cur.name, 'Folder name', 120) : E(cur.name)) + '</h2>' + (isEditor() ? '<button type="button" class="icon-btn folder-del" data-delete-folder="' + cur.id + '" aria-label="Delete folder ' + E(cur.name) + '" title="Delete folder">' + i15(I.trash) + '</button>' : '') + '</div>' : f === 'none' ? '<div class="docs-bar folder-head">' + i15(I.file) + '<h2>Not in a folder</h2></div>' : '') +
    list(DCOLS, [sortHead('documents', 'name', 'Document'), sortHead('documents', 'used', 'Used in'), sortHead('documents', 'version', 'Version'), sortHead('documents', 'updated', 'Updated'), ''], docs.map(d => { const u = usedIn(d.id);
      return row(DCOLS, ['<div class="doc-cell">' + docIcon(d) + '<div><button type="button" class="item-link" data-doc="' + d.id + '">' + E(d.name) + '</button><small class="row-sub">' + (f === 'all' && folderOf(d.folder) ? E(folderOf(d.folder).name) + ' · ' : '') + E(d.type) + ' · ' + ver(d).size + '</small>' + offlineTag(d) + '</div></div>',
        u.map(([k, x]) => k === 'room' ? '<button type="button" class="used-chip" data-room="' + x.id + '">' + i15(I.rooms) + E(x.name) + '</button>' : '<button type="button" class="used-chip" data-update="' + x.id + '">' + i15(I.updates) + E(x.title) + '</button>').join('') || '<span class="muted">—</span>', 'v' + ver(d).n, when(ver(d).date) + '<small class="row-sub">' + E(ver(d).by) + '</small>', folderOf(d.folder)?.system || !isEditor() ? '' : '<button type="button" class="icon-btn" data-doc-move="' + d.id + '" aria-label="Move ' + E(d.name) + ' to another folder" title="Move to folder">' + i15(I.folder) + '</button>']); }), 800, '', D.documents.length ? '' : 'No documents yet. Upload your deck, financials and the rest; rooms and updates use them from here.') + '</div></div>';
}
function docDrawer(id) {
  const d = doc(id), u = usedIn(id), rooms = u.filter(x => x[0] === 'room');
  drawer(E(d.name), '<div class="doc-head">' + docIcon(d) + '<span>' + E(d.type) + ' · v' + ver(d).n + ' · ' + ver(d).size + '</span>' + offlineTag(d) + '</div>' + (viewable(d) ? '' : '<p class="small-note">' + E(d.type) + ' files cannot be viewed online, so in a data room people can only download it. For view only, upload a PDF version.</p>') +
    '<label class="field">Name<input id="doc-name" value="' + E(d.name) + '"></label><label class="field">Folder<select id="doc-folder">' + D.folders.map(f => '<option value="' + f.id + '"' + (d.folder === f.id ? ' selected' : '') + '>' + E(f.name) + '</option>').join('') + '<option value=""' + (folderOf(d.folder) ? '' : ' selected') + '>Not in a folder</option></select></label>' +
    '<h3 class="sub-h">Versions</h3><div class="versions">' + [...d.versions].reverse().map((v, i) => '<div class="ver-row"><strong>v' + v.n + '</strong>' + meta(v.by, v.date) + '<small class="muted">' + v.size + (i ? '' : ' · current') + '</small><span class="ver-acts">' + (viewable(d) ? link('View', 'data-doc-get="' + id + '|' + v.n + '|view"') : '') + link('Download', 'data-doc-get="' + id + '|' + v.n + '|download"') + '</span></div>').join('') + '</div>' +
    '<label class="file-btn">' + i15(I.upload) + ' Upload a new version<input type="file" data-new-version="' + id + '" hidden></label>' + (rooms.length ? '<small class="muted field-hint">People in ' + rooms.map(x => E(x[1].name)).join(', ') + ' see the new version at once. You choose whether to email them.</small>' : '') +
    '<h3 class="sub-h">Used in</h3>' + (u.length ? u.map(([k, x]) => '<div class="ver-row">' + i15(k === 'room' ? I.rooms : I.updates) + (k === 'room' ? '<button type="button" class="item-link" data-room="' + x.id + '">' + E(x.name) + '</button>' : '<button type="button" class="item-link" data-update="' + x.id + '">' + E(x.title) + '</button>') + '</div>').join('') : '<p class="muted">Not in any room or update.</p>') +
    '<p class="small-note">' + (rooms.length ? 'To delete it, remove it from ' + rooms.map(x => E(x[1].name)).join(' and ') + ' first.' : link('Delete document', 'data-delete-doc="' + id + '"')) + '</p>', '<button type="button" class="primary" data-save-doc="' + id + '">Save</button>');
}
const fileSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function uploadDrawer() {
  const fs = D.folders.filter(f => !f.system), cur = fs.find(f => f.id === S.folder) || fs[0];
  drawer('Upload documents', '<label class="field">Folder<select id="up-folder">' + (fs.length ? fs.map(f => '<option value="' + f.id + '"' + (f === cur ? ' selected' : '') + '>' + E(f.name) + '</option>').join('') : '<option value="">General (new folder)</option>') + '</select></label>' +
    '<label class="file-btn big">' + i15(I.upload) + ' Choose files<input type="file" multiple data-upload hidden></label>' +
    '<small class="muted field-hint">Up to ' + Math.round(D.limits.file / 1048576) + ' MB each. PDF and images open in the browser viewer. Word, Excel, PowerPoint and HTML files cannot be viewed online: in a data room, people can only download them. SVG files are not accepted.</small>' +
    aiNote('sort your library into folders, or name and file what you upload', 'Look at the documents in my TrialAgents Fundraise library and suggest a folder structure for a biotech data room. Move them once I approve.'));
}
// Uploads files to the library: each is streamed to storage, then becomes a document in the folder.
async function addDocs(files, folder) {
  const ids = [];
  for (const f of [...files]) {
    notify('Uploading ' + f.name + '…');
    const up = await C.upload(f, {workspace: D.workspace});
    ids.push((await C.write('document.save', {name: f.name.replace(/\.[^.]+$/, '') || f.name, folder: folder || undefined, file: up.id})).id);
  }
  await reload();
  return ids.map(doc).filter(Boolean);
}
/* ---------- Data rooms ---------- */
const RCOLS = 'grid-template-columns: minmax(180px, 1.3fr) minmax(220px, 2fr) 96px 150px 90px minmax(110px, .9fr) 96px;';
const roomShares = r => D.shares.filter(s => s.room === r.id);
const roomQs = r => D.questions.filter(q => q.room === r.id);
// What changed in a room since people were last told: documents added or with a new version.
const roomChanges = r => r.items.map(i => { const d = doc(i.doc); if (!d) return null; return (i.added || '') > r.notifiedAt ? ['Added', d] : ver(d).at > r.notifiedAt && d.versions.length > 1 ? ['New version', d] : null; }).filter(Boolean);
const ROOM_KEYS = {name: r => r.name, description: r => r.description, docs: r => r.items.length, people: r => roomShares(r).filter(isOpen).length, opened: r => roomShares(r).filter(s => s.opened).length, last: r => roomShares(r).map(s => s.last).filter(Boolean).sort().pop(), questions: r => roomQs(r).filter(x => !x.answer).length || null};
function renderRooms() {
  return title('Data rooms', '<button type="button" class="primary" data-new-room>＋ New room</button>', 'Each room is a set of documents from your library, shared with people for a limited time.') +
    list(RCOLS, [sortHead('rooms', 'name', 'Room'), sortHead('rooms', 'description', 'Description'), sortHead('rooms', 'docs', 'Documents'), sortHead('rooms', 'people', 'People with access'), sortHead('rooms', 'opened', 'Opened'), sortHead('rooms', 'last', 'Last activity'), sortHead('rooms', 'questions', 'Questions')], sortRows('rooms', D.rooms, ROOM_KEYS).map(r => { const sh = roomShares(r), open = sh.filter(isOpen), last = sh.map(s => s.last).filter(Boolean).sort().pop(), q = roomQs(r).filter(x => !x.answer).length;
      return row(RCOLS, ['<button type="button" class="item-link" data-room="' + r.id + '">' + E(r.name) + '</button><small class="row-sub">' + [r.closed ? 'Closed' : '', r.cda ? 'CDA required' : '', r.settings.watermark ? 'Watermark' : ''].filter(Boolean).join(' · ') + '</small>',
        isEditor() ? inlineText('data-inline="room-desc|' + r.id + '" data-wrap', r.description, 'Add a description', 200) : E(r.description) || '<span class="muted">—</span>',
        String(r.items.length), String(open.length), sh.filter(s => s.opened).length + ' of ' + sh.length, last ? when(last) : '<span class="muted">—</span>', q ? tag(q + ' open', 'warn') : '<span class="muted">—</span>'], r.closed ? 'is-closed' : ''); }), 1040, '', 'No data rooms yet. Create one from documents in your library.');
}
function renderRoom(r) {
  const sh = roomShares(r), qOpen = roomQs(r).filter(q => !q.answer).length, tab = S.roomTab, ch = roomChanges(r), open = sh.filter(isOpen);
  const tabs = tabStrip([['documents', 'Documents', r.items.length], ['people', 'People', open.length], ['activity', 'Activity'], ['questions', 'Questions', qOpen || ''], ['setup', 'Settings']], tab, 'data-room-tab');
  const banner = r.closed ? '<div class="banner warn"><span><strong>Closed ' + day(r.closed) + '.</strong> Nobody can open it. Reopening gives back access until the dates you choose.</span><button type="button" data-reopen-room="' + r.id + '">Reopen</button></div>'
    : ch.length && open.length ? '<div class="banner info"><span><strong>' + plural(ch.length, 'change') + ' since you last told people</strong> (' + day(r.notifiedAt) + '): ' + ch.map(([k, d]) => E(d.name) + ' <small>(' + k.toLowerCase() + ')</small>').join(', ') + '</span><button type="button" data-notify-room="' + r.id + '">Tell ' + plural(open.length, 'person', 'people') + '</button></div>' : '';
  const body = {documents: roomDocs, people: roomPeople, activity: roomActivity, questions: roomQuestions, setup: roomSetup}[tab](r);
  return title(E(r.name), '<button type="button" data-preview-room="' + r.id + '">' + i15(I.eye) + ' Preview as a contact</button><button type="button" class="primary" data-share-room="' + r.id + '"' + (r.closed ? ' disabled' : '') + '>' + i15(I.share) + ' Share</button>', E(r.welcome), '<button type="button" class="text-link" data-nav="rooms">Data rooms</button>') + banner + tabs + body;
}
const RD_KEYS = {name: i => doc(i.doc).name, wait: i => i.wait ? 1 : 0, download: i => i.download ? 1 : 0, version: i => ver(doc(i.doc)).date};
// The room's own folders, in order, then documents in no folder. Renaming or deleting a room folder never touches the library.
const roomGroups = r => [...r.folders.map(f => [f, r.items.filter(i => doc(i.doc) && i.folder === f.id)]), [{id: '', name: 'Not in a folder'}, r.items.filter(i => doc(i.doc) && !r.folders.some(f => f.id === i.folder))]];
function roomCdaSection(r) {
  const cdaDoc = r.cda && doc(r.cda), waits = r.items.filter(i => i.wait).length;
  return r.cda
    ? '<section class="cda-section on" aria-label="CDA"><span class="kind" style="--k:' + KIND.cda[0] + '">' + icon(I.sign, 1.9) + '</span><div class="cda-main"><h2>CDA required</h2><p><strong>' + E(cdaDoc?.name || 'A document no longer in your library') + '</strong>' + (cdaDoc ? ' <small class="muted">' + E(cdaDoc.type) + ' · v' + ver(cdaDoc).n + '</small>' : '') + '</p>' +
      '<small class="muted">People download it, sign it and upload the signed copy. ' + plural(waits, 'document') + ' ' + (waits === 1 ? 'opens' : 'open') + ' only once you confirm the signed CDA; the others open at once.</small></div>' +
      '<div class="cda-acts"><button type="button" data-room-tab="setup">Change CDA</button></div></section>'
    : '<section class="cda-section off" aria-label="CDA"><span class="kind" style="--k:#8a9aa8">' + icon(I.sign, 1.9) + '</span><div class="cda-main"><h2>No CDA required</h2><small class="muted">Everyone you share this room with opens every document at once. Require a CDA to keep chosen documents locked until a signed copy is confirmed.</small></div>' +
      '<div class="cda-acts"><button type="button" class="primary" data-require-cda="' + r.id + '">' + i15(I.sign) + ' Require a CDA</button></div></section>';
}
function roomDocs(r) {
  const ICOLS = 'grid-template-columns: minmax(260px, 2.4fr) ' + (r.cda ? '180px ' : '') + '120px 110px 84px;';
  const groups = roomGroups(r).filter(([f, is]) => f.id || is.length);
  // Room actions sit at the upper right, beside the first folder's All / None (as a row of their own in an empty room).
  const tools = isEditor() ? '<span class="room-tools"><button type="button" data-add-docs="' + r.id + '">＋ Add documents</button><button type="button" data-room-folder-new="' + r.id + '">' + i15(I.folder) + ' New folder</button></span>' : '';
  return roomCdaSection(r) + (groups.length ? '' : '<div class="room-tools-row">' + tools + '</div>') + groups.map(([f, is], gi) => { const w = is.filter(i => i.wait).length;
    const name = f.id ? (isEditor() ? inlineText('data-inline="room-folder|' + r.id + '|' + f.id + '"', f.name, 'Folder name', 120) : E(f.name)) : '<span>' + E(f.name) + '</span>';
    return '<div class="group-h room-folder">' + i15(I.folder) + '<h3>' + name + '</h3><small class="muted">' + is.length + '</small>' +
      (f.id && isEditor() ? '<button type="button" class="icon-btn folder-del" data-room-folder-delete="' + r.id + '|' + f.id + '" aria-label="Delete folder ' + E(f.name) + '" title="Delete folder">' + i15(I.trash) + '</button>' : '') +
      (r.cda && is.length ? '<span class="group-acts"><small class="muted">' + w + ' of ' + is.length + ' only after CDA signature ·</small>' + link('All', 'data-wait-folder="' + r.id + '|' + f.id + '|1" aria-label="Every document in ' + E(f.name) + ' only after CDA signature"') + link('None', 'data-wait-folder="' + r.id + '|' + f.id + '|0" aria-label="No document in ' + E(f.name) + ' waits for CDA signature"') + '</span>' : '') + (gi === 0 ? tools : '') + '</div>' +
    (is.length ? list(ICOLS, [sortHead('roomdocs', 'name', 'Document'), ...(r.cda ? [sortHead('roomdocs', 'wait', 'After CDA signature')] : []), sortHead('roomdocs', 'download', 'Download'), sortHead('roomdocs', 'version', 'Version'), ''], sortRows('roomdocs', is, RD_KEYS).map(i => { const d = doc(i.doc);
      return row(ICOLS, ['<div class="doc-cell">' + docIcon(d) + '<div><button type="button" class="item-link" data-doc="' + d.id + '">' + E(d.name) + '</button><small class="row-sub">' + E(d.type) + ' · ' + ver(d).size + '</small>' + offlineTag(d) + '</div></div>',
        ...(r.cda ? [sw('data-item-wait="' + r.id + '|' + d.id + '"', i.wait, '<span class="sr">Only available after CDA signature</span>')] : []), sw('data-item-download="' + r.id + '|' + d.id + '"', i.download, '<span class="sr">Download</span>'),
        'v' + ver(d).n + (ver(d).at > r.notifiedAt && d.versions.length > 1 ? ' ' + tag('New', 'info') : ''),
        '<div class="row-icons"><button type="button" class="icon-btn" data-item-move="' + r.id + '|' + d.id + '" aria-label="Move ' + E(d.name) + ' to another folder" title="Move to folder">' + i15(I.folder) + '</button><button type="button" class="icon-btn" data-item-remove="' + r.id + '|' + d.id + '" aria-label="Remove ' + E(d.name) + ' from the room" title="Remove from room">' + i15(I.x) + '</button></div>']); }), 680)
      : '<p class="folder-empty">Empty. Move documents here with ' + i15(I.folder) + ' on a row.</p>'); }).join('') +
    '<p class="small-note">Download off means view only, in the browser. Files that can’t be viewed online must stay downloadable. Room folders are this room’s own: renaming one here does not change your library.</p>';
}
function addDocsDrawer(rid) {
  const r = room(rid), has = new Set(r.items.map(i => i.doc));
  drawer('Add documents · ' + E(r.name), '<label class="file-btn big">' + i15(I.upload) + ' Upload from your computer<input type="file" multiple data-room-upload="' + rid + '" hidden></label><small class="muted field-hint">Uploads go to your library too.</small>' +
    libGroups().map(([f, all]) => { const ds = all.filter(d => !has.has(d.id)); return ds.length ? '<div class="pick-group"><small class="muted">' + E(f.name) + '</small>' + ds.map(d => '<label class="toggle doc-pick"><input type="checkbox" data-pick-doc="' + d.id + '"> ' + docIcon(d) + ' ' + E(d.name) + ' <small class="muted">v' + ver(d).n + '</small>' + offlineTag(d) + '</label>').join('') + '</div>' : ''; }).join('') +
    (r.cda ? '<label class="toggle outcome-opt"><input type="checkbox" id="add-wait" checked> New documents are only available after CDA signature</label>' : '') +
    '<label class="toggle outcome-opt"><input type="checkbox" id="add-offline"> Let people download files that can’t be viewed online</label><small class="muted field-hint">Needed for Word, Excel, PowerPoint and HTML files: people cannot open them any other way. Other documents follow the room’s setting: ' + (r.settings.downloads ? 'downloadable' : 'view only') + '.</small>' +
    aiNote('choose the documents for this room and which are only available after CDA signature', 'Suggest which documents from my library belong in the data room “' + r.name + '”, and which should only be available after CDA signature. Change it once I approve.'), '<button type="button" class="primary" data-add-docs-save="' + rid + '">Add to room</button>');
}
const PCOLS = 'grid-template-columns: minmax(220px, 1.8fr) 150px 150px minmax(150px, 1.1fr) 110px 150px;';
function roomPeople(r) {
  const sh = roomShares(r), order = ['Ending soon', 'CDA pending', 'Opened', 'Invited', 'Ended', 'Revoked', 'Closed'];
  const rows = sortRows('people', [...sh].sort((a, b) => order.indexOf(accessOf(a)) - order.indexOf(accessOf(b)) || a.ends.localeCompare(b.ends)), {person: s => nameOf(contact(s.contact)), access: s => order.indexOf(accessOf(s)), cda: s => r.cda ? CDA_STEPS.indexOf(cdaStatus(cdaFor(contact(s.contact)))) : s.from, visits: s => s.visits || null, time: s => secondsOf(s) || null});
  if (!rows.length) return '<section class="panel empty"><div class="pad"><p>Nobody has access yet.</p><button type="button" class="primary" data-share-room="' + r.id + '">Share</button></div></section>';
  return list(PCOLS, [sortHead('people', 'person', 'Person'), sortHead('people', 'access', 'Access'), sortHead('people', 'cda', r.cda ? 'CDA' : 'Shared'), sortHead('people', 'visits', 'Visits'), sortHead('people', 'time', 'Time'), ''], rows.map(s => { const c = contact(s.contact), a = accessOf(s), cda = r.cda ? cdaFor(c) : null, key = c.org || c.id;
    const acts = AX.isOpenAccess(a) ? link('Extend', 'data-extend="' + s.id + '"') + (a === 'Invited' || a === 'CDA pending' ? link('Remind', 'data-remind="' + s.id + '"') : '') + link('Revoke', 'data-revoke="' + s.id + '"') : a === 'Closed' ? '' : link('Share again', 'data-extend="' + s.id + '"');
    return row(PCOLS, [whoLink(c) + '<small class="row-sub">' + (s.colleagueOf ? 'Added by ' + E(nameOf(contact(D.shares.find(x => x.id === s.colleagueOf).contact))) : 'Shared by ' + E(s.by)) + ' · ' + day(s.from) + '</small>',
      '<span class="access-chip" style="--s:' + AX.ACCESS_COLOR[a] + '"><i></i>' + E(a) + '</span><small class="row-sub">' + (s.revoked ? 'Revoked ' + day(s.revoked) : r.closed ? 'Room closed' : (a === 'Ended' ? 'Ended ' : 'Until ') + day(s.ends)) + '</small>',
      r.cda ? (cda ? cdaTag(cdaStatus(cda)) : tag('Not sent')) + (cda && cda.returned && !cda.final ? '<br>' + link('Mark fully signed', 'data-cda-final="' + key + '"') : !cda?.final ? '<br>' + link('Mark fully signed', 'data-cda-final="' + key + '"') : '') : when(s.from),
      s.opened ? plural(s.visits, 'visit') + '<small class="row-sub">Last ' + when(s.last) + '</small>' : '<span class="muted">Not opened</span>', s.opened ? mins(secondsOf(s)) + '<small class="row-sub">' + plural(downloadsOf(s).length, 'download') + '</small>' : '—', '<div class="row-acts">' + acts + '</div>']); }), 980) +
    '<p class="small-note">Everyone gets a heads-up email 3 days and 1 day before their access ends. ' + (r.closed ? '' : link('Close the room for everyone', 'data-close-room="' + r.id + '"')) + '</p>';
}
function roomActivity(r) {
  const sh = roomShares(r).filter(s => s.opened);
  const by = seg([['person', 'By person'], ['document', 'By document']], S.act, 'data-act', 'Group');
  if (!sh.length) return by + '<p class="pad muted">Nobody has opened this room yet.</p>';
  if (S.act === 'person') return by + '<div class="act-list">' + sh.sort((a, b) => secondsOf(b) - secondsOf(a)).map(s => { const vs = viewsOf(s), dl = downloadsOf(s), max = Math.max(...vs.map(v => v[3]), 1);
    return panel(whoLink(contact(s.contact)) + ' <small class="muted">' + plural(s.visits, 'visit') + ' · ' + mins(secondsOf(s)) + ' · last ' + when(s.last) + '</small>', '<div class="pad">' + (vs.length ? vs.sort((a, b) => b[3] - a[3]).map(v => '<div class="act-row"><span>' + E(doc(v[1]).name) + '</span><div class="eng-bar"><i style="width:' + Math.round(v[3] / max * 100) + '%"></i></div><strong>' + mins(v[3]) + '</strong><small class="muted">' + (dl.some(x => x[1] === v[1]) ? i15(I.download) + ' downloaded' : '') + '</small></div>').join('') : '<p class="muted">Opened the room; no document viewed yet.</p>') + '</div>'); }).join('') + '</div>';
  const inRoom = v => roomShares(r).some(s => s.id === v[0]), stat = i => { const vs = D.views.filter(v => v[1] === i.doc && inRoom(v)), dl = D.downloads.filter(v => v[1] === i.doc && inRoom(v)); return {vs, dl, who: [...new Set([...vs, ...dl].map(v => D.shares.find(s => s.id === v[0]).contact))]}; };
  return by + list('grid-template-columns: minmax(240px, 2fr) 110px 110px 110px minmax(200px, 2fr);', [sortHead('actdocs', 'doc', 'Document'), sortHead('actdocs', 'people', 'People'), sortHead('actdocs', 'time', 'Time'), sortHead('actdocs', 'dl', 'Downloads'), 'Who'], sortRows('actdocs', r.items, {doc: i => doc(i.doc).name, people: i => stat(i).who.length || null, time: i => stat(i).vs.reduce((n, v) => n + v[3], 0) || null, dl: i => stat(i).dl.length || null}).map(i => { const {vs, dl, who} = stat(i);
    return row('grid-template-columns: minmax(240px, 2fr) 110px 110px 110px minmax(200px, 2fr);', ['<div class="doc-cell">' + docIcon(doc(i.doc)) + '<span>' + E(doc(i.doc).name) + '</span></div>', String(who.length), vs.length ? mins(vs.reduce((n, v) => n + v[3], 0)) : viewable(doc(i.doc)) ? '—' : '<small class="muted">Download only</small>', String(dl.length || '—'), who.map(id => E(nameOf(contact(id)))).join(', ') || '<span class="muted">Nobody yet</span>']); }), 860);
}
function roomQuestions(r) {
  const qs = roomQs(r).sort((a, b) => (!!a.answer - !!b.answer) || b.date.localeCompare(a.date));
  if (!qs.length) return '<p class="pad muted">No questions yet. People ask from the room; only your team sees them, and the answer goes only to the person who asked.</p>';
  return '<p class="small-note">Questions are private: the answer goes only to the person who asked.</p>' + qs.map(q => { const s = D.shares.find(x => x.id === q.share), c = contact(s.contact);
    return '<section class="panel question' + (q.answer ? ' answered' : '') + '" id="q-' + q.id + '"><div class="pad"><div class="q-head">' + kindIcon('question') + '<div>' + whoLink(c) + '<small class="row-sub">' + when(q.date) + (q.doc ? ' · about ' + E(doc(q.doc).name) : '') + '</small></div>' +
      '<label class="inline-select">Assigned to <select data-assign="' + q.id + '"><option value="">Nobody</option>' + D.team.map(m => '<option value="' + m.id + '"' + (q.assignee === m.id ? ' selected' : '') + '>' + E(m.name) + '</option>').join('') + '</select></label></div><p class="q-text">' + E(q.text) + '</p>' +
      (q.answer ? '<div class="answer">' + meta(q.answer.by, q.answer.date) + '<p>' + E(q.answer.text) + '</p></div>'
        : '<label class="field">Answer<textarea rows="3" id="ans-' + q.id + '" placeholder="Only ' + E(c.first) + ' gets this"></textarea></label><div class="btn-row">' + previewLink('questionAnswer') + '<button type="button" class="primary" data-answer="' + q.id + '">Send answer</button></div>') + '</div></section>'; }).join('');
}
function roomSetup(r) {
  const s = r.settings, f = (label, ctl, hint) => '<label class="field">' + label + ctl + '</label>' + (hint ? '<small class="muted field-hint">' + hint + '</small>' : '');
  return '<form class="setup-form" data-room-settings="' + r.id + '">' + panel('Room', '<div class="pad">' + f('Name', '<input name="name" value="' + E(r.name) + '">') + f('Short description <small class="muted">optional</small>', '<input name="description" maxlength="200" value="' + E(r.description) + '" placeholder="e.g. Full diligence for Series A leads">', 'For your team, in the Data rooms list. Contacts do not see it.') + f('Welcome message', '<textarea name="welcome" rows="3">' + E(r.welcome) + '</textarea>', 'Shown to contacts at the top of the room.') + '</div>') +
    panel('Access', '<div class="pad">' +
      f('Default access', '<select name="days">' + [7, 14, 30, 60, 90, 180].map(n => '<option value="' + n + '"' + (s.accessDays === n ? ' selected' : '') + '>' + n + ' days</option>').join('') + '</select>', 'You can pick another end date for each share, and extend it. People sign in with a code sent to their email, or a TrialAgents account under that email.') +
      f('CDA', cdaPicker('name="cda"', r.cda), 'The CDA people download, sign and upload. Leave empty for no CDA. Mark the documents that are only available after CDA signature on the Documents tab.') + '</div>') +
    panel('Protection', '<div class="pad">' + sw('name="downloads"', s.downloads, 'New documents can be downloaded <small class="muted">(each document has its own Download switch)</small>') + sw('name="watermark"', s.watermark, 'Watermark pages with the viewer’s name, email and date') + sw('name="colleagues"', s.colleagues, 'Let people add colleagues from their organisation') +
      '<p class="small-note">View only and the watermark discourage sharing; they cannot stop a screenshot. Downloaded PDFs carry the watermark; other files download as they are.</p></div>') +
    '<div class="btn-row"><button type="submit" class="primary">Save settings</button></div></form>' + roomDeleteSection(r);
}
// Contacts who can open the room now: deleting it ends their access at once.
const roomOpenContacts = r => [...new Set(roomShares(r).filter(isOpen).map(s => s.contact))];
function roomDeleteSection(r) {
  const n = roomOpenContacts(r).length;
  return '<section class="panel danger-zone" aria-labelledby="del-' + r.id + '"><div class="pad"><div><h2 id="del-' + r.id + '">Delete this room</h2><p class="muted">' + (n ? plural(n, 'contact') + ' can open it now. Deleting it ends their access at once: their links stop working and nothing in it can be viewed or downloaded any more. Nobody is emailed.' : 'Nobody can open it now. ') + ' Its documents stay in your library.</p></div>' +
    '<button type="button" class="danger" data-delete-room="' + r.id + '">' + i15(I.trash) + ' Delete room</button></div></section>';
}
// The CDA: type to search your documents, or open the list. Signed CDAs (Documents › CDAs) are not offered.
const cdaChoices = () => D.documents.filter(d => !folderOf(d.folder)?.system);
const cdaPicker = (attrs, id) => '<span class="combo"><input ' + attrs + ' role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off" placeholder="No CDA · type to search your documents" value="' + E(id ? doc(id)?.name : '') + '"><button type="button" class="combo-toggle" tabindex="-1" aria-label="Show documents">' + i15('M6 9l6 6 6-6') + '</button><span class="combo-list" role="listbox" hidden></span></span>';
// The list under a CDA field: No CDA, then the documents whose name, type or folder matches what is typed.
function drawCombo(input, all) {
  const box = input.parentNode.querySelector('.combo-list'), q = all ? '' : input.value.trim().toLowerCase(), folder = d => D.folders.find(f => f.id === d.folder)?.name || '';
  const ds = cdaChoices().filter(d => !q || (d.name + ' ' + d.type + ' ' + folder(d)).toLowerCase().includes(q));
  box.innerHTML = '<button type="button" role="option" data-combo-pick="">No CDA</button>' + ds.map(d => '<button type="button" role="option" data-combo-pick="' + E(d.name) + '"' + (d.name === input.value ? ' aria-selected="true"' : '') + '>' + docIcon(d) + '<span>' + E(d.name) + '<small>' + E(folder(d)) + '</small></span></button>').join('') + (ds.length ? '' : '<p class="pop-empty">No document matches “' + E(input.value.trim()) + '”.</p>');
  box.hidden = false; input.setAttribute('aria-expanded', 'true');
}
const closeCombos = except => $$('.combo-list:not([hidden])').forEach(b => { if (b.parentNode !== except) { b.hidden = true; b.parentNode.querySelector('input').setAttribute('aria-expanded', 'false'); } });
// Empty means no CDA; a name that is not a document is refused (undefined).
const cdaFromName = v => { v = v.trim(); return !v ? null : cdaChoices().find(d => d.name.toLowerCase() === v.toLowerCase())?.id; };
function newRoomDrawer() {
  drawer('New data room', '<label class="field">Name<input id="nr-name" placeholder="e.g. Series A diligence"></label><label class="field">Start from<select id="nr-from"><option value="">Empty room</option>' + D.rooms.map(r => '<option value="' + r.id + '">A copy of ' + E(r.name) + ' (documents and settings)</option>').join('') + '</select></label>' +
    '<label class="field">CDA <small class="muted">(optional)</small>' + cdaPicker('id="nr-cda"', null) + '</label><small class="muted field-hint">Access lasts ' + D.settings.accessDays + ' days by default. Change it in the room’s settings.</small>' +
    aiNote('build the room from your library: the documents, their folders and which are only available after CDA signature. They never share it', 'Create a data room in TrialAgents Fundraise for my Series A from my library: pick the documents and which are only available after CDA signature. Do not share it.'), '<button type="button" class="primary" data-save-room>Create room</button>');
}

/* ---------- Share, extend, revoke, remind, close, notify, CDA ---------- */
const roomMsg = r => draftMsg('We have shared our ' + r.name + ' data room with you.' + (r.cda ? ' Some documents are available after CDA signature: you can download our CDA and upload the signed copy in the room.' : ''));
function shareDrawer(rid, preset) {
  const rooms = D.rooms.filter(r => !r.closed && !r.example); rid = rid || rooms[0]?.id;
  if (rid && room(rid).example) return exampleGate();
  if (!rid) return notify(D.rooms.some(r => !r.closed) ? 'The example rooms never email anyone. Create a room to share it.' : 'Create a data room first.', true);
  if (!paid()) return planGate('Sharing data rooms needs Premium.');
  if (!S.aud || S.aud.mode !== 'room' || S.aud.id !== rid) startAudience('room', rid, preset || S.aud, {until: addDays(D.today, room(rid).settings.accessDays), message: S.aud?.msgEdited ? S.aud.message : roomMsg(room(rid)), msgEdited: !!S.aud?.msgEdited});
  const a = S.aud, r = room(rid);
  drawer('Share a data room', (preset || S.pickRoom ? '<label class="field">Room<select data-share-pick>' + rooms.map(x => '<option value="' + x.id + '"' + (x.id === rid ? ' selected' : '') + '>' + E(x.name) + '</option>').join('') + '</select></label>' : '<p class="drawer-lead"><strong>' + E(r.name) + '</strong> · ' + plural(r.items.length, 'document') + (r.cda ? ' · CDA required' : '') + '</p>') +
    audienceBlock() + '<label class="field">Access until<input type="date" id="share-until" value="' + a.until + '" min="' + addDays(D.today, 1) + '"></label><small class="muted field-hint">' + r.settings.accessDays + ' days from today by default. Heads-up emails go 3 days and 1 day before. You can extend it any time.</small>' +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(a.message) + '</textarea></label>' + greetHint +
    '<div class="mail-actions">' + previewLink('roomShared') + '</div>' + fromLine(), goButton('Share with'));
  S.pickRoom = !!(preset || S.pickRoom);
}
async function doShare(btn) {
  const a = S.aud, r = room(a.id), until = $('#share-until').value || a.until, to = recipients(a).to.filter(c => !openShare(r.id, c.id));
  if (!to.length) return notify('Everyone chosen already has access.');
  await act(btn, async () => {
    const res = await W('room.share', {room: r.id, audience: {segments: a.segments, orgs: a.orgs, contacts: a.contacts, excluded: a.excluded}, endsOn: until, message: $('#aud-msg')?.value ?? a.message});
    S.aud = null; S.pickRoom = false; closeDrawer(); go({view: 'room', roomId: r.id, roomTab: 'people'}); notify('Shared with ' + plural(res.shared, 'person', 'people') + '.');
  });
}
function extendDrawer(sid) {
  const s = D.shares.find(x => x.id === sid), c = contact(s.contact), r = room(s.room), again = !isOpen(s), base = s.ends > D.today ? s.ends : D.today;
  drawer((again ? 'Share again · ' : 'Extend access · ') + E(nameOf(c)), '<p class="drawer-lead">' + E(r.name) + ' · ' + (s.revoked ? 'revoked ' + day(s.revoked) : (s.ends < D.today ? 'ended ' : 'until ') + dayY(s.ends)) + '</p>' +
    '<div class="preset-row">' + [7, 14, 30].map(n => '<button type="button" data-ext-preset="' + addDays(base, n) + '">+' + n + ' days</button>').join('') + '</div><label class="field">New end date<input type="date" id="ext-date" value="' + addDays(base, again ? r.settings.accessDays : 14) + '" min="' + addDays(D.today, 1) + '"></label>' +
    '<label class="toggle outcome-opt"><input type="checkbox" id="ext-email" checked> Email ' + E(c.first) + ' the new date</label>' + previewLink(again ? 'roomShared' : 'accessExtended') + (r.closed ? '<p class="small-note">' + E(r.name) + ' is closed. Reopen it to give access again.</p>' : ''), '<button type="button" class="primary" data-ext-save="' + sid + '"' + (r.closed ? ' disabled' : '') + '>' + (again ? 'Share again' : 'Extend') + '</button>');
}
function revokeDrawer(sid) {
  const s = D.shares.find(x => x.id === sid), c = contact(s.contact);
  drawer('Revoke access · ' + E(nameOf(c)), '<p class="drawer-lead">' + E(nameOf(c)) + ' can no longer open ' + E(room(s.room).name) + ', from now. Their activity stays here. You can share again later.</p><label class="toggle outcome-opt"><input type="checkbox" id="rev-email"> Tell ' + E(c.first) + ' by email</label>' + previewLink('accessRevoked'), '<button type="button" class="primary danger" data-rev-save="' + sid + '">Revoke</button>');
}
function remindDrawer(sid) {
  const s = D.shares.find(x => x.id === sid), c = contact(s.contact), r = room(s.room), cda = accessOf(s) === 'CDA pending';
  if (r.example) return exampleGate();
  if (!paid()) return planGate('Reminders email contacts, so they need Premium.');
  drawer('Remind · ' + E(nameOf(c)), '<p class="drawer-lead">' + (cda ? 'The CDA for ' + E(c.org ? orgName(c) : nameOf(c)) + ' is ' + E((cdaStatus(cdaFor(c)) || 'not sent').toLowerCase()) + '. Some documents are only available after CDA signature.' : E(c.first) + ' has not opened ' + E(r.name) + ' yet.') + '</p>' +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(cda ? draftMsg('A reminder that some documents in our ' + r.name + ' data room are available after CDA signature. You can download the CDA and upload the signed copy in the room.') : draftMsg('A reminder that our ' + r.name + ' data room is open to you until ' + dayY(s.ends) + '.')) + '</textarea></label>' + greetHint + previewLink(cda ? 'roomCdaReminder' : 'roomReminder') + fromLine() +
    (cda ? '<p class="small-note">CDA reminders also go automatically ' + D.settings.cdaRemindDays + ' days after sharing. Settings › App.</p>' : ''), '<button type="button" class="primary" data-remind-send="' + sid + '">Send reminder</button>');
}
function closeRoomDrawer(rid) {
  const r = room(rid), n = roomShares(r).filter(isOpen).length;
  drawer('Close ' + E(r.name), '<p class="drawer-lead">Nobody can open the room, from now. ' + plural(n, 'person', 'people') + ' lose access. Documents, activity and questions stay here, and you can reopen it.</p>' + (r.example ? '' : '<label class="toggle outcome-opt"><input type="checkbox" id="close-email" checked> Tell them by email</label><label class="field">Message<textarea rows="5" id="aud-msg">' + E(draftMsg('We have closed our ' + r.name + ' data room. Thank you for your time.')) + '</textarea></label>' + previewLink('roomClosed')), '<button type="button" class="primary danger" data-close-save="' + rid + '">Close room</button>');
}
// Reopen: a new end date for the people whose access was closed, with an email (ticked by default).
function reopenDrawer(rid) {
  const r = room(rid), n = roomShares(r).filter(s => s.closedAt && !s.revoked).length;
  drawer('Reopen ' + E(r.name), '<p class="drawer-lead">' + plural(n, 'person', 'people') + ' whose access was closed can open it again until the date you choose.</p><label class="field">Access until<input type="date" id="reopen-date" value="' + addDays(D.today, r.settings.accessDays) + '" min="' + addDays(D.today, 1) + '"></label>' +
    (r.example ? '' : '<label class="toggle outcome-opt"><input type="checkbox" id="reopen-email" checked> Email them the new date</label><label class="field">Message<textarea rows="5" id="aud-msg">' + E(draftMsg('We have reopened our ' + r.name + ' data room for you.')) + '</textarea></label>' + previewLink('accessExtended')), '<button type="button" class="primary" data-reopen-save="' + rid + '">Reopen</button>');
}
function notifyDrawer(rid) {
  const r = room(rid), ch = roomChanges(r), people = roomShares(r).filter(isOpen);
  if (r.example) return exampleGate();
  if (!paid()) return planGate('Telling people about changes emails them, so it needs Premium.');
  drawer('Tell people what changed · ' + E(r.name), '<h3 class="sub-h">Changes</h3>' + ch.map(([k, d], i) => '<label class="toggle"><input type="checkbox" data-change="' + i + '" checked> ' + E(d.name) + ' <small class="muted">' + k.toLowerCase() + (k === 'New version' ? ' · v' + ver(d).n : '') + '</small></label>').join('') +
    '<h3 class="sub-h">To</h3>' + people.map(s => { const c = contact(s.contact), lock = accessOf(s) === 'CDA pending'; return '<label class="toggle"><input type="checkbox" data-notify-to="' + s.id + '" checked> ' + E(nameOf(c)) + ' <small class="muted">' + (c.org ? E(orgName(c)) : '') + (lock ? ' · CDA pending: documents marked after CDA signature stay closed' : '') + '</small></label>'; }).join('') +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(draftMsg('We have updated our ' + r.name + ' data room. What is new is listed below.')) + '</textarea></label>' + greetHint + previewLink('roomUpdated') + fromLine(), '<button type="button" class="primary" data-notify-send="' + rid + '">Send</button>');
}
// CDA: per organisation (or an individual contact). Only a person marks it final; an assistant can when the user asks.
function cdaFinalDrawer(key) {
  const o = org(key), c = o ? null : contact(key), name = o ? o.name : nameOf(c), rec = D.cdas.find(x => o ? x.org === key : x.contact === key) || {sent: null};
  S.cdaWaiting = 0;
  const waiting = D.shares.filter(s => isOpen(s) && (o ? contact(s.contact).org === key : s.contact === key) && accessOf(s) === 'CDA pending');
  const file = rec.returned ? (rec.returned.doc && doc(rec.returned.doc) ? doc(rec.returned.doc).name : rec.returned.file || 'Signed copy') : null;
  drawer('CDA fully signed · ' + E(name), cdaSteps(rec, true) + (file ? '<h3 class="sub-h">Signed copy</h3><div class="files"><span class="file-chip">' + i15(I.file) + '<span>' + E(file) + '</span><small>uploaded by ' + E(rec.returned.by) + ' · ' + day(rec.returned.date) + '</small></span></div><small class="muted field-hint">Saved to Documents › CDAs when you confirm.</small>'
    : '<div class="banner info"><span>No signed copy uploaded. You can still mark it final, for example when it was signed outside the app.</span></div><label class="file-btn">' + i15(I.upload) + ' Upload the signed copy <small class="muted">(optional)</small><input type="file" id="cda-file" hidden></label>') +
    '<label class="field">Note <small class="muted">(optional, kept in the log)</small><input id="cda-note" placeholder="e.g. Signed outside the app on 2 Dec"></label>' +
    (waiting.length && !(o || c).example ? '<label class="toggle outcome-opt"><input type="checkbox" id="cda-email" checked> Email ' + E(waiting.map(s => contact(s.contact).first).join(', ')) + ' that ' + E([...new Set(waiting.map(s => room(s.room).name))].join(' and ')) + ' is fully open</label>' + previewLink('roomCdaFinal') : '') +
    '<p class="small-note">It counts for every room shared with ' + E(name) + '. You can undo it from their panel.</p>', '<button type="button" class="primary" data-cda-save="' + key + '">Mark final</button>');
}

/* ---------- Preview as a contact ---------- */
// The room as one contact sees it today, from the team's records. Nothing done here is saved or sent: the preview keeps
// its own state in S.viewer. The real page for contacts is in viewer.js.
function previewPicker(rid) {
  const r = room(rid), sh = roomShares(r).filter(s => !s.colleagueOf || true);
  if (!sh.length) return notify('Share the room with someone first; the preview shows it as they see it.');
  drawer('Preview as a contact · ' + E(r.name), '<p class="drawer-lead">See the room as this person sees it today: their CDA, what they can open, their access and their questions.</p>' +
    sh.map(s => { const c = contact(s.contact); return '<button type="button" class="pick-person" data-preview-as="' + s.id + '"><span>' + E(nameOf(c)) + '<small>' + (c.org ? E(orgName(c)) + ' · ' : '') + E(accessOf(s)) + '</small></span>' + i15(I.eye) + '</button>'; }).join(''));
}
function startPreview(sid) {
  const s = D.shares.find(x => x.id === sid), r = room(s.room);
  S.viewer = {contact: s.contact, share: sid, roomId: s.room, docId: null, updateId: null, step: 'code', codeSent: false, way: 'code', uploaded: false, asked: [], colleague: null, back: {view: S.view, roomId: S.roomId, roomTab: S.roomTab, updateId: S.updateId}};
  closeDrawer(); S.surface = 'viewer'; render(); window.scrollTo(0, 0);
}
function endPreview() { const b = S.viewer.back || {view: 'rooms'}; S.surface = 'team'; Object.assign(S, b); render(); }
const mask = e => e.replace(/^(.)[^@]*(@.*)$/, (m, a, b) => a + '•••' + b);
function renderViewer() {
  const v = S.viewer, c = contact(v.contact), s = D.shares.find(x => x.id === v.share), r = room(v.roomId);
  const bar = '<div class="preview-bar"><span>' + i15(I.eye) + ' Previewing as <strong>' + E(nameOf(c)) + '</strong>' + (c.org ? ' · ' + E(orgName(c)) : '') + '. Nothing here is saved or sent.</span><button type="button" data-end-preview>Return to the app</button></div>';
  const sender = D.settings.sender || D.company;
  let body;
  // Everyone can sign in either way: a code to the email it was shared with, or a TrialAgents account under that email.
  if (v.step === 'code') body = '<section class="v-card"><h1>' + E(sender) + ' shared ' + E(r.name) + ' with you</h1>' + (v.way === 'account'
    ? '<p>Sign in with your TrialAgents account for <strong>' + E(c.email) + '</strong>, the address it was shared with.</p><label class="field">Email<input value="' + E(c.email) + '" readonly></label><label class="field">Password<input type="password" value="••••••••••"></label><button type="button" class="primary block" data-v-in>Sign in</button><p class="muted small">No account yet? ' + link('Create one with this email', 'data-v-in') + ' · ' + link('Use an email code instead', 'data-v-way-code') + '</p>'
    : v.codeSent
      ? '<p>We sent a 6-digit code to <strong>' + E(mask(c.email)) + '</strong>. It works for 10 minutes.</p><label class="field">Code<input inputmode="numeric" maxlength="6" class="code-input" placeholder="••••••" id="v-code"></label><button type="button" class="primary block" data-v-in>Open</button><p class="muted small">' + link('Send a new code', 'data-v-code') + ' · ' + previewLink('contactCode', 'See the email') + '</p>'
      : '<p>To make sure it is you, we send a code to the email address it was shared with: <strong>' + E(mask(c.email)) + '</strong>.</p><button type="button" class="primary block" data-v-code>Send me a code</button><div class="v-or"><span>or</span></div><button type="button" class="block" data-v-account>Sign in with TrialAgents</button><p class="muted small">Either way, this device remembers you for 30 days.</p>') + '</section>';
  else if (!isOpen(s)) body = '<section class="v-card"><h1>Your access to ' + E(r.name) + ' ' + (accessOf(s) === 'Revoked' ? 'was revoked' : accessOf(s) === 'Closed' ? 'is closed' : 'ended on ' + dayY(s.ends)) + '</h1><p>Ask ' + E(s.by) + ' at ' + E(sender) + ' if you need more time; reply to any email from the room.</p></section>';
  else if (v.docId) body = viewerDoc(v, c, s, r);
  else if (v.updateId) body = viewerUpdate(v, c);
  else body = viewerRoom(v, c, s, r);
  return bar + '<div class="viewer">' + body + '</div>';
}
function viewerRoom(v, c, s, r) {
  const sender = D.settings.sender || D.company, cda = cdaFor(c), final = AX.cdaOpens(cda, s) || s.skipCda, locked = i => r.cda && i.wait && !final, isNew = d => s.last && ver(d).date > s.last;
  const groups = roomGroups(r).map(([f, is]) => [f.id ? f : {id: '', name: 'Documents'}, is]).filter(([, is]) => is.length);
  const step = (n, label, body, done) => '<li class="' + (done ? 'done' : '') + '"><i>' + (done ? icon(I.check, 2.4) : n) + '</i><div><strong>' + label + '</strong>' + body + '</div></li>';
  const returned = v.uploaded || (cda && cda.returned);
  const cdaPanel = r.cda && roomWaits(r) && !final ? '<section class="v-panel cda-panel"><h2>' + icon(I.sign) + ' Confidentiality agreement</h2><p class="muted">' + plural(r.items.filter(i => i.wait).length, 'document') + ' open once the CDA is signed and ' + E(sender) + ' confirms it' + (c.org ? '. It covers everyone at ' + E(orgName(c)) : '') + '.</p><ol class="site-steps">' +
    step(1, 'Download the CDA', '<button type="button" class="text-link" data-v-dl-cda>' + i15(I.download) + E(doc(r.cda)?.name || 'CDA') + ' (' + E(doc(r.cda)?.type || 'file') + ')</button>', cda?.downloaded || v.cdaDl) +
    step(2, 'Sign it', '<small class="muted">With your usual signing process.</small>', returned) +
    step(3, 'Upload the signed copy', returned ? '<small class="ok">' + (v.uploaded ? 'Uploaded just now' : 'Uploaded by ' + E(cda.returned.by) + ' · ' + day(cda.returned.date)) + '. ' + E(sender) + ' will confirm it.</small>' : '<label class="file-btn">' + i15(I.upload) + ' Upload<input type="file" data-v-upload hidden></label>', returned) + '</ol></section>' : '';
  const docs = groups.map(([f, is]) => '<h3 class="group-h">' + E(f.name) + '</h3><div class="v-docs">' + is.map(i => { const d = doc(i.doc), l = locked(i);
    return '<button type="button" class="v-doc' + (l ? ' locked' : '') + '"' + (l ? ' disabled' : ' data-v-doc="' + d.id + '"') + '>' + (l ? '<span class="lock">' + icon(I.lock) + '</span>' : docIcon(d)) + '<span><strong>' + E(d.name) + '</strong><small>' + (l ? 'Available after CDA signature' : E(d.type) + ' · ' + ver(d).size + (!viewable(d) ? ' · download to open' : !i.download ? ' · view only' : '')) + '</small></span>' + (isNew(d) && !l ? '<em class="new">' + (d.versions.length > 1 ? 'New version' : 'New') + '</em>' : '') + '</button>'; }).join('') + '</div>').join('');
  const qs = D.questions.filter(q => q.share === s.id), mine = [...qs, ...v.asked];
  const others = D.shares.filter(x => x.contact === c.id && x.id !== s.id && isOpen(x)), ups = D.updates.filter(u => u.state === 'sent' && u.recipients.some(x => x[0] === c.id) && !(u.revoked || []).includes(c.id));
  return '<div class="v-head"><div><small class="muted">' + E(sender) + '</small><h1>' + E(r.name) + '</h1><p>' + E(r.welcome) + '</p></div><div class="v-until">' + i15(I.clock) + ' Access until <strong>' + dayY(s.ends) + '</strong></div></div>' +
    '<div class="v-grid"><div>' + cdaPanel + docs + '</div><aside>' +
    '<section class="v-panel"><h2>' + icon(I.question) + ' Ask a question</h2><p class="muted small">Only ' + E(sender) + ' sees it, and the answer comes only to you.</p><select id="v-qdoc" aria-label="About"><option value="">About the room in general</option>' + r.items.filter(i => !locked(i)).map(i => '<option value="' + i.doc + '">' + E(doc(i.doc).name) + '</option>').join('') + '</select><textarea rows="3" id="v-q" placeholder="Your question"></textarea><button type="button" class="primary" data-v-ask>Send question</button>' +
    (mine.length ? '<h3 class="sub-h">Your questions</h3>' + mine.map(q => '<div class="v-q"><p>' + E(q.text) + '</p>' + (q.answer ? '<div class="answer"><small class="muted">' + E(q.answer.by) + ' · ' + day(q.answer.date) + '</small><p>' + E(q.answer.text) + '</p></div>' : '<small class="muted">Asked ' + day(q.date) + ' · waiting for an answer</small>') + '</div>').join('') : '') + '</section>' +
    (r.settings.colleagues && c.org ? '<section class="v-panel"><h2>' + icon(I.people) + ' Add a colleague</h2>' + (v.colleague ? '<p class="ok small">' + E(v.colleague) + ' can now open the room until ' + day(s.ends) + '. ' + E(sender) + ' is told.</p>' : '<p class="muted small">Someone at ' + E(orgName(c)) + ' with an @' + E(c.email.split('@')[1]) + ' address. Their access ends when yours does.</p><input id="v-col-name" placeholder="Name"><input id="v-col-email" type="email" placeholder="name@' + E(c.email.split('@')[1]) + '"><button type="button" data-v-colleague>Add</button>') + '</section>' : '') +
    (others.length || ups.length ? '<section class="v-panel"><h2>Also shared with you</h2>' + others.map(x => '<button type="button" class="text-link block" data-v-room="' + x.id + '">' + i15(I.rooms) + E(room(x.room).name) + '</button>').join('') + ups.map(u => '<button type="button" class="text-link block" data-v-update="' + u.id + '">' + i15(I.updates) + E(u.title) + '</button>').join('') + '</section>' : '') + '</aside></div>';
}
function viewerDoc(v, c, s, r) {
  const d = doc(v.docId), item = r.items.find(i => i.doc === d.id), dl = !!item?.download || !viewable(d), sender = D.settings.sender || D.company;
  const mark = r.settings.watermark ? nameOf(c) + ' · ' + c.email + ' · ' + dayY(D.today) : '';
  const body = viewable(d) ? '<div class="v-pages" data-mount-doc="' + d.id + '" data-mount-type="' + E(d.type) + '" data-watermark="' + E(mark) + '"><p class="muted pad">Opening…</p></div>'
    : '<div class="v-card nofile">' + docIcon(d) + '<h2>' + E(d.name) + '</h2><p>' + E(d.type) + ' · ' + ver(d).size + '</p><p class="muted">' + E(d.type) + ' files cannot be shown in the browser. Download it to open it on your computer.</p></div>';
  return '<div class="v-doc-head"><button type="button" class="text-link" data-v-back>' + i15(I.back) + E(r.name) + '</button><div><strong>' + E(d.name) + '</strong><small class="muted"> · v' + ver(d).n + ' · ' + ver(d).size + '</small></div>' + (dl ? '<button type="button" data-v-download>' + i15(I.download) + ' Download</button>' : '<span class="tag">View only</span>') + '</div>' + body;
}
function viewerUpdate(v, c) {
  const u = upd(v.updateId);
  if (!u.loaded) { C.readUpdate(u.id).then(render, () => {}); return '<p class="pad muted">Opening…</p>'; }
  return '<div class="v-doc-head"><button type="button" class="text-link" data-v-back>' + i15(I.back) + 'Back</button></div><article class="v-card v-update"><small class="muted">' + E(D.settings.sender || D.company) + ' · ' + dayY(u.shared.date) + '</small><h1>' + E(u.title) + '</h1>' + SAFE(u.body || '') +
    (u.files.length ? '<h3 class="sub-h">Files</h3>' + u.files.filter(f => doc(f.doc)).map(f => '<div class="file-chip">' + docIcon(doc(f.doc)) + '<span>' + E(doc(f.doc).name) + '</span></div>').join('') : '') + '<p class="muted small">Reply to the email to reach ' + E(u.shared.by) + '.</p></article>';
}

/* ---------- Settings ---------- */
const SETTINGS = ['Personal', 'App', 'Team', 'Logs', 'Billing', 'Notifications', 'Support'];
const SETTINGS_ICONS = {Personal: 'M3 21h18 M6 21V7l6-4 6 4v14 M9 9h1 M14 9h1 M9 13h1 M14 13h1 M10 21v-4h4v4', App: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.9l-2.8 2.8a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6h-4a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3L4.2 17a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14v-4a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L7 4.2a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3h4a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3L19.8 7a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1.1v4a1.7 1.7 0 0 0-1.6 1z',
  Team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3.5 20a5.5 5.5 0 0 1 11 0 M16 5.5a3 3 0 0 1 0 5.8 M18 20a5 5 0 0 0-3.2-4.7', Logs: 'M3 12h4l2-7 4 14 2-7h6', Billing: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  Notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', Support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9a2.7 2.7 0 0 1 5.2 1c0 2-2.7 2.2-2.7 4 M12 18h.01'};
const PLANS = [{name: 'Free', price: '€0', note: 'Build your list, rooms and updates', features: ['Organisations, contacts, statuses and segments', 'Documents, data rooms and update drafts', 'Record updates shared in meetings', 'Preview anything as a contact', 'Works with ' + (whoAssists(' and ') || 'your assistant')]},
  {name: 'Premium', price: '€249', note: 'Share and send, with your team', features: ['Everything in Free', 'Share data rooms, with CDA, watermark and time limits', 'Send updates, reminders and answers', 'Who opened what, and for how long', 'Unlimited team members', 'Team audit log']}];
// Team emails: each member chooses which they get. There are no room owners; every member can switch any of these on.
const PREFS = [['question', 'teamQuestion'], ['cda', 'teamCdaReturned'], ['colleague', 'teamColleague'], ['firstOpen', 'teamFirstOpen'], ['accessEnded', 'teamAccessEnded'], ['nextStep', 'teamNextStep'], ['comment', 'teamComment'], ['weekly', 'teamWeekly']];
const CONTACT_MAILS = ['contactCode', 'roomShared', 'roomUpdated', 'roomReminder', 'roomCdaReminder', 'roomCdaFinal', 'accessEnding', 'accessExtended', 'roomClosed', 'accessRevoked', 'questionReceipt', 'questionAnswer', 'colleagueAdded', 'updateShared'];
const LOG_PAGE = 10;
const field = (label, input, hint) => '<label class="field">' + label + input + '</label>' + (hint ? '<small class="muted field-hint">' + hint + '</small>' : '');
function planCard(pl) {
  const cur = (pl.name === 'Premium') === paid(), up = pl.name === 'Premium', owner = D.role === 'owner';
  return '<div class="plan-card' + (cur ? ' current' : '') + (up ? ' featured' : '') + '"><span class="plan-head"><span class="combined-premium-eyebrow">' + E(pl.name) + '</span>' + (cur ? '<span class="tag good">Current plan</span>' : up ? '<span class="tag info">Needed to share and send</span>' : '') + '</span><strong>' + E(pl.price) + ' <small>/ month</small></strong><p>' + E(pl.note) + '</p><ul>' + pl.features.map(x => '<li>' + icon(I.check) + E(x) + '</li>').join('') + '</ul>' +
    (cur ? '<button type="button" disabled>Your plan</button>' : up ? (owner ? '<button type="button" class="primary" data-checkout>Upgrade to Premium</button>' : '<button type="button" disabled>Ask the workspace owner</button>') : (owner && D.billing?.customer ? '<button type="button" data-billing-portal>Change in Manage billing</button>' : '<button type="button" disabled>Free</button>')) + '</div>';
}
function planGate(what) {
  // Inside an assistant the plan is stated, never sold: the owner manages it on the website.
  // Inside an assistant no plan is named or offered, as in Feasibility's panels: what is not included, and who manages it.
  if (HOST) return drawer('Not included in this plan', '<p class="drawer-lead">This workspace’s plan does not include emailing contacts: sending updates, sharing rooms, reminders, answers and access notices. Your list, documents, rooms and drafts stay available, and you can preview anything as a contact. ' + PLAN_OWNER + '</p>', '<button type="button" class="primary" data-open-web="setup/billing">See current subscription</button>');
  drawer('This needs Premium', '<p class="drawer-lead">' + E(what) + ' Your list, documents, rooms and drafts stay free, and you can preview anything as a contact.</p><div class="plan-grid compact">' + planCard(PLANS[1]) + '</div>', '<button type="button" data-settings-go="Billing">See plans in Billing</button>');
}
const PLAN_OWNER = 'The workspace owner manages the plan in the Fundraise web app.';
function renderSettings() {
  const tab = S.settingsTab, si = d => '<svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + d + '"></path></svg>';
  const menu = '<div class="pipeline-settings"><nav class="settings-tabs" aria-label="Settings sections">' + SETTINGS.map(n => '<button type="button" data-settings-section="' + n + '" aria-pressed="' + (tab === n) + '" class="' + (tab === n ? 'active' : '') + '">' + si(SETTINGS_ICONS[n]) + n + '</button>').join('') + '</nav></div>';
  let body = '';
  if ((tab === 'Personal' || tab === 'Support') && !HOST) body = '<iframe class="account-frame" title="' + tab + '" src="/pipeline-account?tab=' + (tab === 'Support' ? 'support' : 'account') + '"></iframe>';
  // Inside a panel the website's account page cannot be framed: the same details and support form, through the panel.
  if (tab === 'Personal' && HOST) {
    if (!S.account) { S.account = {}; C.query('account.read').then(x => { S.account = x; render(); }, e => notify(e.message, true)); }
    const x = S.account;
    body = panel('Your details', '<form class="pad gearform" data-save-account>' + field('First name', '<input name="first" value="' + E(x.firstName || '') + '" required>') + field('Last name', '<input name="last" value="' + E(x.lastName || '') + '" required>') +
      field('Organization', '<input name="org" value="' + E(x.organization || '') + '">') + '<p class="muted">Signed in as ' + E(x.email || D.user.email) + '.</p><button class="primary">Save</button></form>') +
      panel('Password and sign-in', '<div class="pad"><p class="drawer-lead">Change your password or email on the website.</p><button type="button" data-open-web="setup/personal">Open on fundraise.trialagents.com</button></div>');
  }
  if (tab === 'Support' && HOST) {
    const lk = (url, label) => '<button type="button" data-open-link="' + E(url) + '">' + E(label) + '</button>';
    body = panel('Write to TrialAgents support', '<form class="pad gearform" data-send-support>' + field('Message', '<textarea name="message" rows="6" required></textarea>') + '<p class="muted">We answer at ' + E(D.user.email) + '.</p><button class="primary">Send</button></form>') +
      panel('Legal', '<div class="pad"><p class="drawer-lead">TrialAgents policies for Fundraise.</p><div class="example-actions">' + lk('https://fundraise.trialagents.com/privacy', 'Privacy Policy') + lk('https://fundraise.trialagents.com/terms', 'Terms of Service') + lk('https://fundraise.trialagents.com/support', 'Help and support') + lk('mailto:contact@trialagents.com', 'contact@trialagents.com') + '</div></div>');
  }
  if (tab === 'App') {
    const st = D.settings;
    body = panel('Sender', '<form class="pad gearform" data-save-sender>' + field('Company name', '<input name="org" value="' + E(st.sender) + '" placeholder="' + E(D.company) + '">') + '<p class="muted mail-from">Emails come from <strong>' + E(MAIL().senderName(st.sender, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Replies go to the team member who sent them.</p><button class="primary">Save</button></form>') +
      panel('Organisation statuses', '<div class="pad"><p class="muted panel-lead">One list for every organisation. Type a new status straight into any Status cell, or ask an assistant.</p>' + listEditor('org') + '</div>') +
      panel('Contact statuses', '<div class="pad"><p class="muted panel-lead">One list for every contact, separate from the organisation’s.</p>' + listEditor('contact') + '</div>') +
      panel('Update statuses', '<div class="pad"><p class="muted panel-lead">Your own statuses for updates, such as To review or Approved. Set them straight in the Status cell of the Updates list.</p>' + listEditor('update') + '</div>') +
      panel('Update tags', '<div class="pad">' + listEditor('label') + '</div>') +
      panel('Organisation types', '<div class="pad"><div class="type-chips">' + st.orgTypes.map(t => '<span class="seg-chip">' + E(t) + '<button type="button" data-type-remove="' + E(t) + '" aria-label="Remove ' + E(t) + '">×</button></span>').join('') + '</div><div class="inline-add"><input id="type-add" placeholder="Add a type"><button type="button" data-type-add>Add</button></div></div>') +
      panel('Defaults for new rooms', '<form class="pad gearform" data-save-settings>' + field('Access lasts', '<select name="days">' + [7, 14, 30, 60, 90].map(n => '<option value="' + n + '"' + (st.accessDays === n ? ' selected' : '') + '>' + n + ' days</option>').join('') + '</select>', 'Everyone gets a heads-up 3 days and 1 day before it ends.') +
        sw('name="downloads"', st.downloads, 'Allow downloads') + sw('name="watermark"', st.watermark, 'Watermark pages') +
        field('Remind about an unreturned CDA after', '<select name="cda">' + [0, 3, 7, 14].map(n => '<option value="' + n + '"' + (st.cdaRemindDays === n ? ' selected' : '') + '>' + (n ? n + ' days' : 'Never') + '</option>').join('') + '</select>') +
        sw('name="updateLinkOpens"', st.updateLinkOpens, 'View online opens updates without an email code <small class="muted">(rooms always ask)</small>') + '<button class="primary">Save</button></form>') +
      (D.example && D.role === 'owner' ? panel('Example data', '<div class="pad"><p>This workspace starts with Lumen Bio, a fictional company, so you can try everything. Example data never emails anyone.</p><button type="button" data-delete-example>Delete example data</button></div>') : '') +
      '<div class="assistant-settings-cards">' + (HOST ? panel(HOST.assistant, '<div class="pad"><p>You are using Fundraise inside ' + E(HOST.assistant) + ', signed in as ' + E(D.user.email) + '. ' + E(HOST.assistant) + ' does what you can do here, with your role, asks before anything is sent to a contact, and reads the log but never changes it.</p><p class="muted">To disconnect it, use ' + E(HOST.assistant) + '’s own connector settings.</p></div>') : '') + (HOST ? [] : ASSISTANTS).map(n => panel(n, '<div class="pad"><p>With your permission, ' + n + ' does everything you can do here, with your role: import and tidy your list, set statuses and segments, organise documents, build rooms, draft updates and answers. It asks you before anything is sent to a contact, and it reads the log but never changes it.</p>' + connection(n) + '<button type="button" class="assistant-btn" data-handoff="' + n + '" data-prompt="">' + (A[n] || '') + '<span>Open in ' + n + '</span></button></div>')).join('') + '</div>';
  }
  if (tab === 'Team') {
    if (!S.teamLoaded) { S.teamLoaded = true; C.team().then(render, e => notify(e.message, true)); }
    const owner = D.role === 'owner';
    // On the website, a workspace without Premium sees the whole Premium card (every benefit, and Upgrade for the owner).
    const premiumCard = '<div class="pad team-premium"><p class="drawer-lead">Invite editors and read-only members with Premium.</p><div class="plan-grid compact">' + planCard(PLANS[1]) + '</div></div>';
    const invite = !paid() && !HOST ? premiumCard : !owner ? '<div class="pad"><p class="muted">The workspace owner invites team members.</p></div>' : paid() ? '<form class="pad gearform" data-invite>' + field('Email', '<input type="email" name="email" required>') + field('Access', '<select name="role"><option value="editor">Editor</option><option value="reader">Read only</option></select>') + '<div class="composer-row">' + previewLink('teamInvite') + '<button class="primary">Send invitation</button></div></form>'
      : HOST ? '<div class="pad"><p>Inviting editors and read-only members is not included in this workspace’s plan. ' + PLAN_OWNER + '</p></div>'
      : premiumCard;
    body = panel('Members', '<div class="pad">' + D.team.map(m => '<div class="member-row">' + meta(m.name) + '<small class="muted">' + E(m.email) + '</small>' + (m.key === 'owner' ? '<span class="tag">Owner</span>' : owner ? '<select aria-label="Access" data-member="' + E(m.id) + '"><option value="editor"' + (m.key === 'editor' ? ' selected' : '') + '>Editor</option><option value="reader"' + (m.key === 'reader' ? ' selected' : '') + '>Read only</option><option value="remove">Remove member</option></select>' : '<span class="tag">' + E(m.role) + '</span>') + '</div>').join('') +
      (D.invitations || []).map(i => '<div class="member-row"><span class="meta"><span>' + E(i.email) + '</span></span><small class="muted">Invited as ' + E(i.role) + ' · until ' + dayY(i.expires) + '</small>' + (owner ? link('Revoke', 'data-invite-revoke="' + i.id + '"') : '') + '</div>').join('') +
      '<p class="muted small">Everyone on the team sees every organisation, room and update. Editors change and send; read-only members look. Each member chooses their own email notifications.</p></div>') + panel('Invite team members', invite);
  }
  // Logs: the server's audit history, filtered and paged (10 a page). Nobody can edit or delete an entry.
  if (tab === 'Logs') {
    const f = S.logF, L = S.logs;
    if (!L || L.key !== JSON.stringify([f, S.logPage])) { if (!S.logsLoading) { S.logsLoading = true; C.query('logs', {search: f.q, source: f.source, action: f.action, page: S.logPage}).then(x => { S.logs = {...x, key: JSON.stringify([f, S.logPage])}; S.logsLoading = false; if (S.view === 'settings' && S.settingsTab === 'Logs') render(); }, e => { S.logsLoading = false; notify(e.message, true); }); } }
    const SOURCE = {web: 'App', viewer: 'Contact', email: 'Email', system: 'System'}, src = x => SOURCE[x] || x;
    const pick = (k, items, label) => '<label>' + label + '<select data-logf="' + k + '"><option value="">All</option>' + items.map(x => '<option value="' + E(x) + '"' + (x === f[k] ? ' selected' : '') + '>' + E(k === 'source' ? src(x) : x) + '</option>').join('') + '</select></label>';
    const describe = e => { const d = e.details || {}; return d.text || [d.name, d.title, d.room, d.holder, d.organisation, d.contact, d.to, d.record, d.segment, d.question, d.template && 'email ' + d.template].filter(Boolean).join(' · ') || ''; };
    body = '<p class="small-note">The app writes an entry for every change, made by a person or an assistant. Nobody can edit or delete an entry, on the team or through ' + (whoAssists() || 'an assistant') + '.</p><div class="filters adaptive-bar"><div class="filter-line"><label>Search<input type="search" data-logf="q" value="' + E(f.q) + '" placeholder="Member, action or record"></label>' + pick('source', L?.facets.sources || [], 'Source') + pick('action', (L?.facets.actions || []).sort(), 'Action') + '</div></div>' +
      panel('Audit history ' + (L ? '<span class="count">' + L.total + '</span>' : ''), !L ? '<p class="pad muted">Loading…</p>' : '<div class="log-list">' + (L.entries.map(e => '<div class="log-row"><small class="muted">' + dayY(e.happened_at.slice(0, 10)) + '</small><span>' + E(e.actor_name) + '</span>' + (['web', 'viewer', 'email', 'system'].includes(e.source) ? '<small class="muted">' + src(e.source) + '</small>' : tag(e.source, 'ai')) + '<strong>' + E(e.action) + '</strong><span>' + E(describe(e)) + '</span></div>').join('') || '<p class="pad muted">No entries match.</p>') + '</div>' +
        (L.pages > 1 ? '<nav class="pager" aria-label="Log pages">' + [...Array(L.pages)].map((_, i) => i + 1).filter(n => n === 1 || n === L.pages || Math.abs(n - L.page) <= 2).map(n => '<button type="button" data-log-page="' + n + '"' + (n === L.page ? ' class="on" aria-current="page"' : '') + '>' + n + '</button>').join('') + '</nav>' : ''), 'audit-panel');
  }
  if (tab === 'Billing' && HOST) body = panel('Plan', '<div class="pad"><p class="drawer-lead">This workspace is on ' + (paid() ? 'Fundraise Premium' : 'Free') + '.</p><p>' + (paid() ? 'Its plan includes sharing rooms, sending updates and inviting your team.' : 'Its plan does not include emailing contacts or inviting your team.') + ' ' + PLAN_OWNER + '</p></div>');
  else if (tab === 'Billing') body = (paid() ? '<section class="sub-card" aria-label="Your subscription"><div class="sub-main"><span class="sub-eyebrow">' + icon(I.check) + ' Current plan</span><h2>Fundraise Premium</h2><p class="sub-price"><strong>€249</strong><span>/ month · billed monthly</span></p><dl class="sub-facts"><div><dt>Paid through</dt><dd>' + (D.billing?.paidThrough ? dayY(D.billing.paidThrough.slice(0, 10)) : '—') + '</dd></div><div><dt>Team</dt><dd>' + plural(D.team.length, 'member') + ' · unlimited</dd></div></dl></div>' +
      '<div class="sub-side"><ul class="sub-incl">' + PLANS[1].features.slice(1).map(x => '<li>' + icon(I.check) + E(x) + '</li>').join('') + '</ul>' + (D.role === 'owner' && D.billing?.customer ? '<div class="sub-actions"><button type="button" class="primary" data-billing-portal>Manage billing</button></div>' : '') + '</div></section>' : '') +
    panel('Plans', '<p class="pad muted panel-lead">Everything that emails a contact needs Premium. Prices exclude VAT where it applies.</p><div class="plan-grid two">' + PLANS.map(planCard).join('') + '</div>');
  if (tab === 'Notifications') {
    const T = MAIL().T, mrow = (key, ctrl) => '<div class="mail-pref"><span><strong>' + E(T[key].label) + '</strong><small>' + E(T[key].when) + '</small></span><span class="mail-ctrl">' + previewLink(key, 'Preview') + ctrl + '</span></div>';
    body = '<section class="panel"><p class="pad mail-sender">' + icon(I.updates) + '<span>Every email comes from <strong>' + E(MAIL().senderName(D.settings.sender, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Emails to contacts reply to the team member who sent them.</span></p></section>' +
      panel('Email me when', '<form class="pad gearform" data-save-prefs>' + PREFS.map(([k, key]) => mrow(key, '<input type="checkbox" role="switch" data-pref="' + k + '"' + (D.prefs[k] ? ' checked' : '') + ' aria-label="' + E(T[key].label) + '">')).join('') + '<p class="muted small">These are yours. Each team member chooses their own.</p><button type="submit" class="primary">Save preferences</button></form>') +
      panel('Emails to contacts', '<p class="pad muted panel-lead">You see and can edit each message before it goes, except the automatic ones: codes, question receipts, CDA reminders and access heads-ups.</p><div class="pad gearform mail-list">' + CONTACT_MAILS.map(k => mrow(k, '')).join('') + '</div>');
  }
  return '<div class="title"><h1>Settings' + exampleLabel() + '</h1></div><div class="settings-page">' + menu + '<div class="settings-sections">' + body + '</div></div>';
}

/* ---------- Email previews ---------- */
function mailCtx(key) {
  const a = S.aud, r = room(a?.mode === 'room' ? a.id : S.roomId) || D.rooms[0] || {id: '', name: 'Series A diligence', items: [], cda: null, settings: {}}, u = (a?.mode === 'update' ? upd(a.id) : upd(S.updateId)) || D.updates[0] || {title: 'Q1 investor update', body: ''};
  const first = a ? recipients(a).to[0] : null, c = first || (S.surface === 'viewer' ? contact(S.viewer.contact) : D.contacts[0]) || {first: 'Elena', last: 'Marsh', email: 'elena@northpeak.example', org: ''};
  const msg = $('#drawer[open] #aud-msg')?.value || '', q = D.questions.find(x => x.room === r.id) || D.questions[0] || {text: 'Which CDMO is lined up for the GMP batch?', share: '', doc: ''};
  const s = D.shares.find(x => x.room === r.id && x.contact === c.id);
  const until = $('#drawer[open] #share-until')?.value || $('#drawer[open] #ext-date')?.value || s?.ends || addDays(D.today, D.settings.accessDays);
  return {org: D.settings.sender || D.company, user: D.user.name, userEmail: D.user.email, contact: c.first, contactOrg: c.org ? orgName(c) : '', room: r.name, until: dayY(until), previous: s ? dayY(s.ends) : '', contact: [c.first, c.last].filter(Boolean).join(' '), cda: r.cda ? (cdaStatus(cdaFor(c)) === 'Final' ? 'Final · everything is open to you' : 'Sign our CDA first; ' + plural(r.items.filter(i => i.wait).length, 'document') + ' open once it is final') : '',
    message: msg, link: 'https://fundraise.trialagents.com/r/' + (s?.id || 'example'), update: u.title, full: a?.mode === 'update' && !a.inEmail ? '' : u.body, changes: roomChanges(r).map(([k, d]) => d.name + ' (' + k.toLowerCase() + ')'),
    question: q.text, answer: $('#ans-' + q.id)?.value.trim() || q.answer?.text || 'Two CDMOs are qualified.', asked: q.share ? nameOf(contact(D.shares.find(x => x.id === q.share)?.contact)) : 'Elena Marsh', doc: q.doc && doc(q.doc) ? doc(q.doc).name : '', code: '482 913',
    colleague: 'Sara Lind', role: 'Editor', step: 'Partner meeting with full team', items: key === 'teamAccessEnded' ? ['Ravi Patel · Halden Bio Partners', 'Julia Novak · Halden Bio Partners'] : [['Open questions', String(openQuestions().length)], ['Signed CDAs to confirm', String(D.cdas.filter(x => x.returned && !x.final).length)], ['Access ending this week', String(D.shares.filter(x => accessOf(x) === 'Ending soon').length)], ['Next steps due', String(D.orgs.filter(o => o.next && o.next.date <= addDays(D.today, 7)).length)]]};
}
function emailPreview(key) {
  const m = MAIL().render(key, mailCtx(key), $('link[rel=icon]')?.href || ''), t = MAIL().T[key];
  let dlg = $('#mailpreview');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'mailpreview'; dlg.className = 'mail-preview'; document.body.append(dlg); dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-mail-close]')) dlg.close(); }); }
  const to = t.audience === 'team' ? D.user : (S.aud && recipients(S.aud).to[0]) || D.contacts[0] || {first: 'Elena', last: 'Marsh', email: 'elena@northpeak.example'};
  dlg.innerHTML = '<div class="mail-head"><div class="line"><h2>' + E(m.subject) + '</h2><button type="button" data-mail-close aria-label="Close">✕</button></div><dl class="mail-meta"><dt>From</dt><dd>' + E(m.from.replace(/"/g, '')) + '</dd>' + (m.replyTo ? '<dt>Reply to</dt><dd>' + E(m.replyTo) + '</dd>' : '') + '<dt>To</dt><dd>' + E((to.first ? nameOf(to) : to.name) + ' <' + to.email + '>') + (S.aud && t.audience === 'contact' && count() > 1 ? ' and ' + (count() - 1) + ' more, each sent individually' : '') + '</dd><dt>Sent</dt><dd>' + E(t.when) + '</dd></dl></div><iframe title="Email preview" sandbox=""></iframe>';
  dlg.querySelector('iframe').srcdoc = m.html;
  if (!dlg.open) dlg.showModal();
}

/* ---------- Drawers, dialogs, assistants ---------- */
function drawer(heading, body, actions, cls) {
  const d = $('#drawer'); d.className = 'drawer' + (cls ? ' ' + cls : '');
  d.innerHTML = '<div class="grip"></div><form id="editform"><div class="line"><h2>' + heading + '</h2><button type="button" data-close aria-label="Close">✕</button></div>' + body + (actions ? '<div class="save"><button type="button" class="cancel" data-close>Cancel</button>' + actions + '</div>' : '') + '</form>';
  if (!d.open) d.showModal();
}
const closeDrawer = () => { if ($('#drawer').open) $('#drawer').close(); };
// A small confirmation dialog in the page (no browser confirm()).
function ask(heading, body, okLabel, fn) {
  let dlg = $('#ask'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'ask'; dlg.className = 'ask'; document.body.append(dlg); }
  dlg.innerHTML = '<h2>' + heading + '</h2>' + body + '<div class="save"><button type="button" class="cancel" data-ask-no>Cancel</button><button type="button" class="primary" data-ask-yes>' + E(okLabel) + '</button></div>';
  dlg.onclick = e => { if (e.target.closest('[data-ask-no]') || e.target === dlg) dlg.close(); if (e.target.closest('[data-ask-yes]')) { fn(); dlg.close(); } };
  dlg.showModal();
}
const ASSISTANT_URL = window.FUNDRAISE_ASSISTANT_URLS || {};
// Each assistant's connection to Fundraise on the website (Intel's /api/account/<assistant>?product=
// fundraise): its status, and Disconnect, which revokes that assistant's access to Fundraise only. Nothing shows if it
// cannot load. As Feasibility's Settings › App.
const CONN = {};
function connection(n) {
  if (!(n in CONN)) {
    CONN[n] = null;
    fetch('/api/account/' + n.toLowerCase() + '?product=fundraise', {credentials: 'same-origin'}).then(r => r.ok ? r.json() : null)
      .then(j => { CONN[n] = typeof j?.connected === 'boolean' ? j.connected : undefined; if (S.view === 'settings') render(); }, () => { CONN[n] = undefined; });
  }
  return CONN[n] === true ? '<p class="muted conn-line">Connected · <button type="button" class="text-link" data-disconnect="' + E(n) + '">Disconnect</button></p>'
    : CONN[n] === false ? '<p class="muted conn-line">Not connected</p>' : '';
}
function disconnect(t, n) {
  ask('Disconnect ' + E(n) + '?', '<p>' + E(n) + ' will need your permission again before it can use your Fundraise workspace. Nothing in the workspace changes.</p>', 'Disconnect', () => act(t, async () => {
    const r = await fetch('/api/account/' + n.toLowerCase() + '?product=fundraise', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({confirm: true})});
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Disconnection could not be completed. Try again.');
    CONN[n] = false; render();
  }, n + ' disconnected'));
}
function handoff(name, prompt) {
  const text = prompt || 'Help me with ' + D.company + ' in TrialAgents Fundraise.';
  if (HOST) return HOST.ask(text).catch(() => notify('Copy this into the chat: ' + text));
  drawer('Continue in ' + E(name), '<p class="drawer-lead">' + E(name) + ' opens in a new tab with this request. Until the TrialAgents Fundraise connection for ' + E(name) + ' is ready, it works from what you paste or upload there; bring drafts back here yourself. Nothing goes to a contact without your approval.</p><label class="field">Prepared request<textarea rows="5" id="handoff-text">' + E(text) + '</textarea></label>',
    '<button type="button" data-copy-handoff>Copy</button><button type="button" class="primary" data-open-assistant="' + E(name) + '">Open ' + E(name) + '</button>');
}

/* ---------- Render and navigation ---------- */
function render() {
  if (!D) return;
  document.body.classList.toggle('viewer-mode', S.surface === 'viewer');
  renderHeader();
  if (S.surface === 'viewer') { $('#rail').innerHTML = ''; $('#app').innerHTML = renderViewer(); mountDocuments(); return; }
  renderRail();
  const views = {overview: renderOverview, investors: renderInvestors, updates: renderUpdates, update: () => upd(S.updateId) ? renderUpdate(upd(S.updateId)) : renderUpdates(), rooms: renderRooms, room: () => room(S.roomId) ? renderRoom(room(S.roomId)) : renderRooms(), documents: renderDocuments, settings: renderSettings};
  $('#app').innerHTML = (views[S.view] || renderOverview)();
  if (!isEditor()) $$('#app [contenteditable]').forEach(x => x.removeAttribute('contenteditable'));
  try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]section=[^&]*/, '').replace(/^&/, '?') + '#' + hashOf()); } catch {}
}
function go(patch) { closePop(); Object.assign(S, patch); if (patch.view && patch.view !== 'investors') S.sel = []; render(); $('#app').scrollTop = 0; window.scrollTo(0, 0); }
// Links: #overview #investors #contacts #board #org/<id> #updates #update/<id> #documents #rooms #room/<id>/<tab> #setup/<section> #viewer/<share>
const hashOf = () => S.surface === 'viewer' ? 'viewer/' + S.viewer.share : S.view === 'update' ? 'update/' + S.updateId : S.view === 'room' ? 'room/' + S.roomId + '/' + S.roomTab : S.view === 'settings' ? 'setup/' + S.settingsTab.toLowerCase() : S.view === 'investors' && S.inv === 'contacts' ? 'contacts' : S.view;
// The organisation or contact panel stays open while you change things in it.
function refreshPanel() { if (!$('#drawer').open || !S.panel) return; const panel = S.panel, [k, id] = panel, top = $('#drawer').scrollTop; if (!(k === 'org' ? org(id) : contact(id))) return closeDrawer(); (k === 'org' ? orgDrawer : contactDrawer)(id); S.panel = panel; $('#drawer').scrollTop = top; }
const openOrg = id => { if (!org(id)) return; orgDrawer(id); S.panel = ['org', id]; };
const openContact = id => { if (!contact(id)) return; contactDrawer(id); S.panel = ['contact', id]; };
const selection = () => { const ids = S.sel; return S.inv === 'orgs' ? {orgs: ids} : {contacts: ids}; };
const inputDrawer = (heading, label, value, okLabel, fn) => ask(heading, '<label class="field">' + label + '<input id="ask-input" value="' + E(value || '') + '"></label>', okLabel, () => { const v = $('#ask-input').value.trim(); if (v) fn(v); });
const SAFE = html => window.FUNDRAISE_SANITIZE.sanitize(html || '');

/* ---------- Server calls ---------- */
const FAIL = Symbol('failed');
// One server call at a time, its button disabled; nothing is optimistic: the page shows the reloaded records. On failure
// the error shows and the page is left as it was.
async function act(btn, fn, done) {
  if (S.busy && btn) return FAIL;
  for (const end = Date.now() + 60000; S.busy && Date.now() < end;) await new Promise(r => setTimeout(r, 50));
  S.busy = true; if (btn) btn.disabled = true;
  try { const out = await fn(); if (done) notify(typeof done === 'function' ? done(out) : done); return out; }
  catch (e) { notify(e.message, true); if (e.status === 409 && /Reload/.test(e.message)) { await reload().catch(() => {}); render(); refreshPanel(); } return FAIL; }
  finally { S.busy = false; if (btn?.isConnected) btn.disabled = false; }
}
async function reload() { D = await C.load(D.workspace); }
// A write, then the workspace reread.
const W = async (op, input, revision) => { const out = await C.write(op, input, revision); await reload(); return out; };
// The same, then the page and an open panel redrawn.
const run = (btn, op, input, done, revision) => act(btn, async () => { const out = await W(op, input, revision); render(); refreshPanel(); return out; }, done);
function exampleGate() {
  drawer('The example data never emails', '<p class="drawer-lead">Everything in the example data can be changed, but it never emails anyone: Lumen Bio and its investors are fictional. Add your own investors, documents and rooms to share and send.</p>', '<button type="button" class="primary" data-new-investor>＋ Add investor</button>');
}
// The draft update being edited: title, text and notes are saved when the field is left, before sending, and before leaving.
async function saveDraftNow() {
  const u = upd(S.updateId); if (!u || u.state !== 'draft' || !S.dirty || !isEditor()) return;
  const t = $('[data-upd-title]'), b = $('[data-upd-body]'), n = $('[data-upd-notes]');
  const patch = {...(t ? {title: t.value} : {}), ...(b ? {body: b.innerHTML} : {}), ...(n ? {notes: n.value} : {})};
  S.dirty = false;
  const r = await C.write('update.save', {update: u.id, ...patch}, u.revision);
  Object.assign(u, patch, {revision: r.revision});
  const st = $('[data-save-state]'); if (st) st.textContent = 'Saved';
}
const autosave = () => { clearTimeout(autosave.t); autosave.t = setTimeout(() => act(null, saveDraftNow), 1200); };
// A document's file: view in a new tab, or download (a short-lived ticket each time).
async function openFile(op, input, purpose) {
  const r = await act(null, () => C.query(op, {...input, purpose}));
  if (r === FAIL) return;
  if (HOST) return panelFile(r, purpose);
  if (purpose === 'view') window.open(C.fileUrl(r.ticket), '_blank', 'noopener'); else C.download(r.ticket);
}
// In a panel, files up to 8 MB come through the panel itself: an image is shown, anything else is saved; larger ones
// open on the website.
async function panelFile(r, purpose) {
  const f = await act(null, () => C.fileData(r.ticket));
  if (f === FAIL) return drawer(E(r.name), '<p class="drawer-lead">Files over 8 MB open on the website.</p>', '<button type="button" class="primary" data-open-web="documents">Open on the website</button>');
  if (purpose === 'view' && f.type === 'Image') return drawer(E(f.name), '<div class="v-page img"><img alt="" src="' + E(f.content) + '" style="max-width:100%"></div>');
  try { await (HOST.download ? HOST.download(f) : (() => { const a = document.createElement('a'); a.href = f.content; a.download = f.name; document.body.append(a); a.click(); a.remove(); })()); notify(f.name + ' saved.'); }
  catch (e) { notify(e.message, true); }
}
const uploadOne = async (file, folderName) => {
  let folder = folderName ? D.folders.find(f => !f.system && f.name === folderName)?.id : undefined;
  if (folderName && !folder) folder = (await C.write('folder.save', {name: folderName})).id;
  const up = await C.upload(file, {workspace: D.workspace});
  return (await C.write('document.save', {name: file.name.replace(/\.[^.]+$/, '') || file.name, folder, file: up.id})).id;
};

// Editing a CDA from the Investors table: its status, then (optionally) the document it names. Nothing is emailed.
function cdaPopover(b, spec) {
  if (!isEditor()) return notify('Read-only workspace access', true);
  const [t, id] = spec.split('|'), key = t === 'o' ? {org: id} : {contact: id}, input = t === 'o' ? {organisation: id} : {contact: id};
  const c = cdaRecord(key), cur = !c ? 'none' : c.final ? 'full' : c.returned ? 'partial' : 'sent', who = t === 'o' ? org(id).name : nameOf(contact(id));
  menuPopover(b, 'CDA for ' + who, [['none', 'No CDA', null, cur === 'none'], ['sent', 'Sent', null, cur === 'sent'], ['partial', 'Partially signed', null, cur === 'partial'], ['full', 'Fully signed', null, cur === 'full'], ['doc', 'Choose the CDA document…', I.file]], v => {
    if (v !== 'doc') return run(null, 'cda.set', {...input, status: v}, out => 'CDA for ' + who + ': ' + {none: 'none', sent: 'sent', partial: 'partially signed', full: 'fully signed'}[v] + (out?.opened ? '. Documents waiting for it are open to ' + who + '.' : '.'));
    const cur_ = c?.doc, looks = d => /cda|nda|confidential/i.test(d.name) || folderOf(d.folder)?.system === 'cdas';
    const docs = [...D.documents.filter(looks), ...D.documents.filter(d => !looks(d))].slice(0, 40);
    menuPopover(b, 'CDA document for ' + who, [...docs.map(d => [d.id, d.name, I.file, d.id === cur_]), ['', 'No document', null, !cur_]], v2 => run(null, 'cda.set', {...input, document: v2 || null}, v2 ? 'CDA document set.' : 'CDA document removed.'));
  });
}

/* ---------- Clicks ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button, a[data-handoff], [data-folder]'); if (!b || b.closest('#popover') || b.closest('#ask') || !D) return;
  if (b.tagName === 'A') e.preventDefault();
  onClick(b, b.dataset).catch(err => notify(err.message, true));
});
async function onClick(b, d) {
  if (d.close != null) return closeDrawer();
  if (d.done != null) { closeDrawer(); return notify(d.done); }
  if (d.handoff) return handoff(d.handoff, d.prompt);
  if (d.copyHandoff != null) { await navigator.clipboard?.writeText($('#handoff-text').value).then(() => notify('Copied.'), () => notify('Select the text and copy it.')); return; }
  if (d.openAssistant) { const text = $('#handoff-text').value; window.open(ASSISTANT_URL[d.openAssistant] + encodeURIComponent(text), '_blank', 'noopener'); navigator.clipboard?.writeText(text).catch(() => {}); return closeDrawer(); }
  if ((d.nav || d.settingsSection || d.settingsGo) && S.dirty) await act(null, saveDraftNow);
  if (d.nav) { closeDrawer(); return go({view: d.nav}); }
  if (d.emailPreview) return emailPreview(d.emailPreview);
  // Overview, panels and links
  if (d.org) { if (S.surface !== 'team') return; return openOrg(d.org); }
  if (d.contact) return openContact(d.contact);
  if (d.update) { closeDrawer(); return go({view: 'update', updateId: d.update}); }
  if (d.room) { closeDrawer(); return go({view: 'room', roomId: d.room, roomTab: 'documents'}); }
  if (d.doc) return docDrawer(d.doc);
  if (d.docGet) { const [id, n, p] = d.docGet.split('|'); return openFile('document.ticket', {document: id, version: +n}, p); }
  if (d.fileGet) return openFile('file.ticket', {file: d.fileGet}, 'download');
  if (d.gotoQuestion) { const q = D.questions.find(x => x.id === d.gotoQuestion); go({view: 'room', roomId: q.room, roomTab: 'questions'}); setTimeout(() => { $('#q-' + q.id)?.scrollIntoView({block: 'center'}); $('#ans-' + q.id)?.focus(); }); return; }
  if (d.newUpdate != null) return newUpdateDrawer();
  if (d.newUpdateSave != null) { const title_ = $('#nu-title').value.trim(), labels = $$('[data-nu-label]').filter(x => x.checked).map(x => x.dataset.nuLabel); closeDrawer(); const u = await newUpdate(null, {title: title_, labels}); if (u) setTimeout(() => $(title_ ? '[data-upd-body]' : '[data-upd-title]')?.focus()); return; }
  if (d.editStatuses) { closePop(); return listDrawer(d.editStatuses); }
  if (d.editLabels != null) return listDrawer('label');
  if (d.editSegments != null) return editSegmentsDrawer();
  // Investors
  if (d.inv) return go({inv: d.inv, sel: [], f: {...S.f, status: ''}});
  if (d.layout) return go({layout: d.layout});
  if (d.fReset != null) return go({f: {q: '', status: '', segment: '', type: '', owner: ''}});
  if (d.statusPick) { const [k, id] = d.statusPick.split('|'); return statusPopover(b, k, [id]); }
  if (d.cdaEdit) return cdaPopover(b, d.cdaEdit);
  if (d.segCell) { const [k, id] = d.segCell.split('|'); return segPopover(b, k, id); }
  if (d.sort) { const [tb, k] = d.sort.split('|'), cur = S.sort[tb]; S.sort[tb] = [k, cur && cur[0] === k ? -cur[1] : 1]; return render(); }
  if (d.bulk) {
    const kind = S.inv === 'orgs' ? 'org' : 'contact';
    if (d.bulk === 'clear') return go({sel: []});
    if (d.bulk === 'status') return statusPopover(b, kind, S.sel);
    if (d.bulk === 'segment') return kind === 'org' ? segmentDrawer(S.sel, []) : segmentDrawer([], S.sel);
    if (d.bulk === 'share') return shareDrawer(null, selection());
    if (d.bulk === 'update') return chooseUpdateDrawer(selection());
    if (d.bulk === 'owner') return drawer('Set owner · ' + plural(S.sel.length, 'organisation'), '<label class="field">Owner<select id="bulk-owner">' + D.team.filter(m => m.key !== 'reader').map(m => '<option value="' + m.id + '">' + E(m.name) + '</option>').join('') + '</select></label><p class="small-note">The owner gets the next-step reminders, if they keep that email on.</p>', '<button type="button" class="primary" data-bulk-owner>Set owner</button>');
  }
  if (d.bulkOwner != null) { const r = await run(b, 'owner.set', {organisations: S.sel, owner: $('#bulk-owner').value}, 'Owner set.'); if (r !== FAIL) { closeDrawer(); go({sel: []}); } return; }
  if (d.segPick) return;
  if (d.segWhole) { S.segDraft.fresh = $('#seg-new')?.value || ''; S.segDraft.orgs[d.segWhole].whole = d.v === 'whole'; return drawSegments(); }
  if (d.segSave != null) return saveSegments(b);
  if (d.segDelete) { const g = D.segments.find(x => x.id === d.segDelete); return ask('Delete ' + E(g.name) + '?', '<p>Nobody is deleted; they just leave the segment.</p>', 'Delete', () => run(null, 'segment.remove', {segment: g.id}).then(() => editSegmentsDrawer())); }
  if (d.segEdits != null) return saveSegmentEdits(b);
  if (d.liMove) { const [k, id, n] = d.liMove.split('|'); return listChange(k, id, 'move', +n); }
  if (d.liDelete) { const [k, id] = d.liDelete.split('|'); return listDelete(k, id); }
  if (d.newInvestor != null) { const [tab, oid] = d.newInvestor.split('|'); S.returnTo = S.panel; S.addOid = oid || ''; return addInvestorDrawer(tab || 'org', oid); }
  if (d.addTab) { const r = S.returnTo; addInvestorDrawer(d.addTab, S.addOid); S.returnTo = r; return; }
  if (d.saveOrg != null) {
    const name = $('#no-name').value.trim(); if (!name) return notify('Give the organisation a name.', true);
    const first = $('#no-cf').value.trim();
    const res = await run(b, 'organisation.save', {name, type: $('#no-type').value, website: $('#no-web').value, location: $('#no-loc').value, focus: $('#no-focus').value,
      statuses: $('#no-status').value ? [$('#no-status').value] : [], ...(first ? {contact: {firstName: first, lastName: $('#no-cl').value.trim(), title: $('#no-ct').value, email: $('#no-ce').value.trim()}} : {})});
    if (res === FAIL) return;
    closeDrawer(); go({view: 'investors', inv: 'orgs'}); return setTimeout(() => openOrg(res.id), 50);
  }
  if (d.saveContact != null) {
    if (!$('#nc-f').value.trim()) return notify('Add a first name.', true);
    const res = await run(b, 'contact.save', {firstName: $('#nc-f').value.trim(), lastName: $('#nc-l').value.trim(), title: $('#nc-t').value, email: $('#nc-e').value.trim(), organisation: $('#nc-o').value || null, phone: $('#nc-p').value});
    if (res === FAIL) return;
    const c = contact(res.id), r = S.returnTo; S.returnTo = null; return r && r[0] === 'org' && c?.org === r[1] ? openOrg(r[1]) : openContact(res.id);
  }
  if (d.note) { const t = $('#note-text').value.trim(); if (!t) return; return run(b, 'note.add', {organisation: d.note, text: t}); }
  if (d.archiveOrg) { const o = org(d.archiveOrg); return ask('Archive ' + E(o.name) + '?', '<p>It leaves your lists and audiences, and its history stays. Open shares are not revoked.</p>', 'Archive', () => run(null, 'organisation.archive', {organisation: o.id}, o.name + ' archived.').then(() => closeDrawer())); }
  if (d.archiveContact) { const c = contact(d.archiveContact); return ask('Archive ' + E(nameOf(c)) + '?', '<p>They no longer get updates sent to their segments. Their history stays.</p>', 'Archive', () => run(null, 'contact.archive', {contact: c.id}, nameOf(c) + ' archived.').then(() => closeDrawer())); }
  if (d.orgFileRemove) { const [oid, fid] = d.orgFileRemove.split('|'); return run(b, 'orgfile.remove', {organisation: oid, file: fid}); }
  if (d.shareTo) { const [k, id] = d.shareTo.split('|'); return shareDrawer(null, k === 'org' ? {orgs: [id]} : {contacts: [id]}); }
  if (d.updateTo) { const [k, id] = d.updateTo.split('|'); return chooseUpdateDrawer(k === 'org' ? {orgs: [id]} : {contacts: [id]}); }
  if (d.recordTo) { const [k, id] = d.recordTo.split('|'); S.recTemp = {id: '', title: '', labels: D.labels.filter(l => l.name === 'Meeting').map(l => l.id), audience: k === 'org' ? {segments: [], orgs: [id], contacts: []} : {segments: [], orgs: [], contacts: [id]}, notes: '', state: 'draft', files: [], comments: [], recipients: []}; S.aud = null; return recordDrawer(''); }
  if (d.cdaFinal) { if (!paid()) return planGate('Confirming CDAs is part of sharing rooms, so it needs Premium.'); return cdaFinalDrawer(d.cdaFinal); }
  if (d.cdaUndo) { const key = d.cdaUndo, isOrg = Boolean(org(key)); return ask('Undo the final CDA?', '<p>Documents marked “Only after CDA signature” close again for them until you mark it final.</p>', 'Undo', () => run(null, 'cda.undo', isOrg ? {organisation: key} : {contact: key}, 'The CDA is no longer final.')); }
  if (d.cdaSave) {
    const key = d.cdaSave, isOrg = Boolean(org(key)), file = $('#cda-file')?.files?.[0], email = Boolean($('#cda-email')?.checked);
    return act(b, async () => {
      const up = file ? await C.upload(file, {workspace: D.workspace}) : null;
      await W('cda.final', {...(isOrg ? {organisation: key} : {contact: key}), note: $('#cda-note').value.trim(), email, ...(up ? {file: up.id} : {})});
      closeDrawer(); render(); refreshPanel();
    }, 'CDA fully signed. ' + (email ? 'They are told the room is fully open.' : 'Everything is open to them.'));
  }
  // Updates
  if (d.ufState != null) return go({uf: {...S.uf, state: d.ufState}});
  if (d.labelToggle) { const [uid, l] = d.labelToggle.split('|'), u = upd(uid); await act(null, saveDraftNow); return run(b, 'update.save', {update: uid, labels: u.labels.includes(l) ? u.labels.filter(x => x !== l) : [...u.labels, l]}, null, upd(uid).revision); }
  if (d.rt) { const [cmd, arg] = d.rt.split('|'); $('[data-upd-body]')?.focus(); if (cmd === 'createLink') { const sel = getSelection(), range = sel.rangeCount ? sel.getRangeAt(0) : null; return inputDrawer('Add a link', 'Address', 'https://', 'Add link', url => { $('[data-upd-body]').focus(); if (range) { sel.removeAllRanges(); sel.addRange(range); } document.execCommand('createLink', false, url); S.dirty = true; autosave(); }); } document.execCommand(cmd, false, arg ? '<' + arg + '>' : null); S.dirty = true; return autosave(); }
  if (d.updFiles) return filesDrawer(d.updFiles);
  if (d.updFilesSave) { const u = upd(d.updFilesSave), picked = $$('[data-pick-doc]').filter(x => x.checked).map(x => x.dataset.pickDoc); await act(null, saveDraftNow); const r = await run(b, 'update.save', {update: u.id, files: picked.map(doc_ => ({doc: doc_}))}, null, upd(u.id).revision); if (r !== FAIL) closeDrawer(); return; }
  if (d.updFileRemove) { const [uid, i] = d.updFileRemove.split('|'), u = upd(uid); await act(null, saveDraftNow); return run(b, 'update.save', {update: uid, files: u.files.filter((_, j) => j !== +i)}, null, upd(uid).revision); }
  if (d.sendUpdate) { await act(null, saveDraftNow); return sendUpdateDrawer(d.sendUpdate); }
  if (d.recordUpdate) { await act(null, saveDraftNow); S.aud = null; return recordDrawer(d.recordUpdate); }
  if (d.resolve) { const [uid, i] = d.resolve.split('|'); return run(b, 'update.resolve', {update: uid, comment: upd(uid).comments[+i].id}); }
  if (d.comment) { const t = $('#comment-text').value.trim(); if (!t) return; await act(null, saveDraftNow); return run(b, 'update.comment', {update: d.comment, text: t}); }
  if (d.deleteUpdate) return ask('Delete this draft?', '', 'Delete', async () => { S.dirty = false; const r = await run(null, 'update.remove', {update: d.deleteUpdate}); if (r !== FAIL) go({view: 'updates'}); });
  if (d.updRevoke) { const [uid, cid] = d.updRevoke.split('|'); return ask('Revoke ' + E(nameOf(contact(cid))) + '’s link?', '<p>View online stops working for them. An email they already have stays in their inbox.</p>', 'Revoke', () => run(null, 'update.revoke', {update: uid, contact: cid}, 'Link revoked.')); }
  if (d.copyUpdate) { const s = upd(d.copyUpdate); if (!s.loaded) await C.readUpdate(s.id); return newUpdate(s.audience, {title: 'Copy of ' + s.title, body: s.body || '', labels: [...s.labels], files: s.files.map(f => ({doc: f.doc}))}); }
  if (d.pickUpdate != null) {
    const v = $('[name=pick-upd]:checked').value, aud = S.pendingAudience; closeDrawer(); S.sel = [];
    if (v === 'new') return newUpdate(aud);
    const u = upd(v);
    if (u.state === 'draft') { const merged = {segments: [...new Set([...u.audience.segments, ...(aud.segments || [])])], orgs: [...new Set([...u.audience.orgs, ...(aud.orgs || [])])], contacts: [...new Set([...u.audience.contacts, ...(aud.contacts || [])])], excluded: u.audience.excluded || []}; const r = await run(null, 'update.save', {update: u.id, audience: merged}, null, u.revision); if (r !== FAIL) go({view: 'update', updateId: u.id}); return; }
    go({view: 'update', updateId: u.id}); startAudience('update', u.id, aud, {inEmail: u.shared.inEmail}); return setTimeout(() => sendUpdateDrawer(u.id), 30);
  }
  // Audience picker
  if (d.audAdd) { const [k, id] = d.audAdd.split('|'); S.aud[k].push(id); S.aud.q = ''; return redrawAudience(true); }
  if (d.audRemove) { const [k, id] = d.audRemove.split('|'); S.aud[k] = S.aud[k].filter(x => x !== id); return redrawAudience(true); }
  if (d.audGo != null) return S.aud.mode === 'room' ? doShare(b) : S.aud.mode === 'update' ? doSendUpdate(b) : doRecord(b);
  // Documents
  if (d.folder) return go({folder: d.folder});
  if (d.newFolder != null) return inputDrawer('New folder', 'Name', '', 'Create', v => run(null, 'folder.save', {name: v}).then(r => r !== FAIL && go({folder: r.id})));
  if (d.deleteFolder) { const f = folderOf(d.deleteFolder), n = D.documents.filter(x => x.folder === f.id).length;
    const go_ = () => run(null, 'folder.remove', {folder: f.id}).then(r => { if (r !== FAIL) { notify('Folder ' + f.name + ' deleted' + (n ? '; its ' + plural(n, 'document') + ' are now in Not in a folder.' : '.')); go({folder: n ? 'none' : 'all'}); } });
    return n ? ask('Delete the folder ' + E(f.name) + '?', '<p>Its ' + plural(n, 'document') + ' stay in your library, under Not in a folder. Data rooms and updates do not change.</p>', 'Delete folder', go_) : go_(); }
  if (d.docMove) { const x = doc(d.docMove), fs = D.folders.filter(f => !f.system);
    return menuPopover(b, 'Move ' + x.name + ' to', [...fs.map(f => [f.id, f.name, I.folder, f.id === x.folder]), ['', 'Not in a folder', I.file, !folderOf(x.folder)], ['+', 'New folder…', I.plus]], v => {
      if (v === '+') return inputDrawer('New folder', 'Name', '', 'Create and move', async n => { const r = await run(null, 'folder.save', {name: n}); if (r !== FAIL) await run(null, 'document.move', {document: x.id, folder: r.id}, 'Moved to ' + n + '.'); });
      return run(null, 'document.move', {document: x.id, folder: v || null}, 'Moved to ' + (v ? folderOf(v).name : 'Not in a folder') + '.'); }); }
  if (d.renameFolder) { const f = folderOf(d.renameFolder); return inputDrawer('Rename folder', 'Name', f.name, 'Rename', v => run(null, 'folder.save', {folder: f.id, name: v})); }
  if (d.saveDoc) { const x = doc(d.saveDoc), to = $('#doc-folder').value || null, r = await run(b, 'document.save', {document: x.id, name: $('#doc-name').value.trim() || x.name, folder: to || undefined}, to === (folderOf(x.folder) ? x.folder : null) ? 'Saved.' : null); if (r !== FAIL && !to && folderOf(x.folder)) await run(null, 'document.move', {document: x.id, folder: null}, 'Saved.'); if (r !== FAIL) closeDrawer(); return; }
  if (d.deleteDoc) return ask('Delete this document?', '<p>It leaves your library and draft updates. Updates already shared keep their history.</p>', 'Delete', () => run(null, 'document.remove', {document: d.deleteDoc}).then(r => r !== FAIL && closeDrawer()));
  // Rooms
  if (d.newRoom != null) return newRoomDrawer();
  if (d.saveRoom != null) {
    const name = $('#nr-name').value.trim(); if (!name) return notify('Give the room a name.', true);
    const from = room($('#nr-from').value), cda = cdaFromName($('#nr-cda').value);
    if (cda === undefined) return notify('“' + $('#nr-cda').value.trim() + '” is not in your documents. Choose the CDA from the list, or leave it empty.', true);
    const res = await act(b, async () => {
      if (from) { const c = await C.write('room.copy', {room: from.id, name}); if (cda) await C.write('room.save', {room: c.id, cda}, c.revision); await reload(); return c; }
      return W('room.save', {name, cda, settings: {downloads: D.settings.downloads, watermark: D.settings.watermark, colleagues: true, accessDays: D.settings.accessDays}});
    });
    if (res === FAIL) return;
    closeDrawer(); return go({view: 'room', roomId: res.id, roomTab: 'documents'});
  }
  if (d.roomTab) { closeDrawer(); return go({roomTab: d.roomTab}); }
  if (d.previewRoom) return previewPicker(d.previewRoom);
  if (d.previewAs) return startPreview(d.previewAs);
  if (d.shareRoom) return shareDrawer(d.shareRoom);
  if (d.notifyRoom) return notifyDrawer(d.notifyRoom);
  if (d.notifySend) { const r = room(d.notifySend), shares = $$('[data-notify-to]').filter(x => x.checked).map(x => x.dataset.notifyTo); if (!shares.length) return notify('Tick at least one person.', true); const res = await run(b, 'room.notify', {room: r.id, shares, message: $('#aud-msg').value}, x => 'Sent to ' + plural(x.sent, 'person', 'people') + '.'); if (res !== FAIL) closeDrawer(); return; }
  if (d.waitFolder) { const [rid, fid, v] = d.waitFolder.split('|'); return run(b, 'room.save', {room: rid, waitFolder: {folder: fid || null, value: v === '1'}}, null, room(rid).revision); }
  if (d.itemRemove) { const [rid, did] = d.itemRemove.split('|'), name = doc(did).name, rname = room(rid).name; return run(b, 'room.save', {room: rid, remove: [did]}, name + ' removed from ' + rname + '. It stays in Documents.', room(rid).revision); }
  if (d.addDocs) return addDocsDrawer(d.addDocs);
  if (d.addDocsSave) { const r = room(d.addDocsSave), ids = $$('[data-pick-doc]').filter(x => x.checked).map(x => x.dataset.pickDoc); if (!ids.length) return notify('Tick the documents to add.', true); const res = await addToRoom(r, ids, b); if (res !== FAIL) { closeDrawer(); notify(plural(ids.length, 'document') + ' added.'); } return; }
  if (d.uploadDocs != null) return uploadDrawer();
  if (d.extend) return extendDrawer(d.extend);
  if (d.extPreset) { $('#ext-date').value = d.extPreset; return; }
  if (d.extSave) {
    const s = D.shares.find(x => x.id === d.extSave), email = $('#ext-email').checked;
    if (email && room(s.room).example) return exampleGate();
    if (email && !paid()) return planGate('Extending access emails the contact, so it needs Premium.');
    const res = await run(b, 'access.extend', {share: s.id, endsOn: $('#ext-date').value, email}, 'Access until ' + dayY($('#ext-date').value) + '.');
    if (res !== FAIL) closeDrawer(); return;
  }
  if (d.revoke) return revokeDrawer(d.revoke);
  if (d.revSave) {
    const s = D.shares.find(x => x.id === d.revSave), email = $('#rev-email').checked;
    if (email && room(s.room).example) return exampleGate();
    if (email && !paid()) return planGate('A revocation notice emails the contact, so it needs Premium.');
    const res = await run(b, 'access.revoke', {share: s.id, email}, 'Access revoked.'); if (res !== FAIL) closeDrawer(); return;
  }
  if (d.remind) return remindDrawer(d.remind);
  if (d.remindSend) { const res = await run(b, 'room.remind', {share: d.remindSend, message: $('#aud-msg').value}, 'Reminder sent.'); if (res !== FAIL) closeDrawer(); return; }
  if (d.closeRoom) return closeRoomDrawer(d.closeRoom);
  if (d.closeSave) {
    const r = room(d.closeSave), email = Boolean($('#close-email')?.checked);
    if (email && !paid()) return planGate('A closing email goes to everyone with access, so it needs Premium.');
    const res = await run(b, 'room.close', {room: r.id, email, message: $('#aud-msg')?.value || ''}, 'Room closed.'); if (res !== FAIL) closeDrawer(); return;
  }
  if (d.reopenRoom) return reopenDrawer(d.reopenRoom);
  if (d.reopenSave) {
    const r = room(d.reopenSave), email = Boolean($('#reopen-email')?.checked);
    if (email && !paid()) return planGate('The reopening email needs Premium.');
    const res = await run(b, 'room.reopen', {room: r.id, endsOn: $('#reopen-date').value, email, message: $('#aud-msg')?.value || ''}, 'Reopened.'); if (res !== FAIL) closeDrawer(); return;
  }
  if (d.deleteRoom) { const r = room(d.deleteRoom), who = roomOpenContacts(r), shared = roomShares(r).length;
    return ask('Delete ' + E(r.name) + '?', (who.length ? '<p><strong>' + plural(who.length, 'contact') + ' will lose access at once.</strong> Their links stop working, and nobody can view or download anything from this room any more. Nobody is emailed.</p><ul class="affected">' + who.slice(0, 8).map(id => '<li>' + E(nameOf(contact(id))) + (contact(id).org ? ' <small class="muted">' + E(orgName(contact(id))) + '</small>' : '') + '</li>').join('') + (who.length > 8 ? '<li class="muted">and ' + (who.length - 8) + ' more</li>' : '') + '</ul>' : '<p>Nobody can open this room now.</p>') +
      '<p class="muted">Its documents stay in your library. ' + (shared ? 'Its activity, questions and emails still waiting to go are deleted; the log keeps its entries.' : '') + ' This cannot be undone.</p>', who.length ? 'Delete and end ' + plural(who.length, 'access', 'accesses') : 'Delete room', async () => { const res = await run(null, 'room.remove', {room: r.id}, null); if (res !== FAIL) { notify(r.name + ' deleted' + (res.contacts ? '. ' + plural(res.contacts, 'contact') + ' lost access.' : '.')); go({view: 'rooms'}); } }); }
  if (d.requireCda) { go({roomTab: 'setup'}); const x = $('[data-room-settings] [name=cda]'); x?.scrollIntoView({block: 'center'}); x?.focus(); return; }
  if (d.roomFolderNew) { const r = room(d.roomFolderNew); return inputDrawer('New folder in ' + E(r.name), 'Name', '', 'Create', v => run(null, 'room.save', {room: r.id, addFolder: v}, 'Folder created. Move documents into it with the folder button on a row.', r.revision)); }
  if (d.roomFolderDelete) { const [rid, fid] = d.roomFolderDelete.split('|'), r = room(rid), f = r.folders.find(x => x.id === fid), n = r.items.filter(i => i.folder === fid).length;
    const go_ = () => run(null, 'room.save', {room: rid, removeFolder: fid}, 'Folder ' + f.name + ' deleted' + (n ? '; its documents are now in Not in a folder.' : '.'), r.revision);
    return n ? ask('Delete the folder ' + E(f.name) + '?', '<p>Its ' + plural(n, 'document') + ' stay in the room, under Not in a folder. Your library does not change.</p>', 'Delete folder', go_) : go_(); }
  if (d.itemMove) { const [rid, did] = d.itemMove.split('|'), r = room(rid), cur = r.items.find(i => i.doc === did)?.folder || '';
    return menuPopover(b, 'Move ' + doc(did).name + ' to', [...r.folders.map(f => [f.id, f.name, I.folder, f.id === cur]), ['', 'Not in a folder', null, !r.folders.some(f => f.id === cur)], ['+', 'New folder…', I.plus]], v => {
      if (v === '+') return inputDrawer('New folder in ' + E(r.name), 'Name', '', 'Create and move', async n => { const res = await run(null, 'room.save', {room: rid, addFolder: n}, null, room(rid).revision); if (res !== FAIL) await run(null, 'room.save', {room: rid, moveItems: {docs: [did], folder: res.folder}}, 'Moved to ' + n + '.', room(rid).revision); });
      return run(null, 'room.save', {room: rid, moveItems: {docs: [did], folder: v || null}}, 'Moved to ' + (v ? r.folders.find(f => f.id === v).name : 'Not in a folder') + '.', r.revision); }); }
  if (d.act) return go({act: d.act});
  if (d.answer) {
    const q = D.questions.find(x => x.id === d.answer), t = $('#ans-' + q.id).value.trim(); if (!t) return notify('Write the answer first.', true);
    if (room(q.room).example) return exampleGate();
    if (!paid()) return planGate('Answers are emailed to the person who asked, so they need Premium.');
    const c = contact(D.shares.find(s => s.id === q.share).contact);
    return run(b, 'question.answer', {question: q.id, text: t}, 'Answer sent to ' + nameOf(c) + (D.shares.some(s => s.colleagueOf === q.share) ? ' and the colleagues they added' : ' only') + '.');
  }
  // Preview as a contact: nothing is saved or sent.
  if (d.endPreview != null) return endPreview();
  if (d.vAccount != null) { S.viewer.way = 'account'; return render(); }
  if (d.vWayCode != null) { S.viewer.way = 'code'; return render(); }
  if (d.vCode != null) { S.viewer.codeSent = true; render(); notify('Preview: a code would be emailed. Type any 6 digits.'); return setTimeout(() => $('#v-code')?.focus()); }
  if (d.vIn != null) { S.viewer.step = 'room'; return render(); }
  if (d.vDlCda != null) { S.viewer.cdaDl = true; render(); return notify('Preview: the CDA would download.'); }
  if (d.vDoc) { S.viewer.docId = d.vDoc; render(); return window.scrollTo(0, 0); }
  if (d.vBack != null) { S.viewer.docId = null; S.viewer.updateId = null; return render(); }
  if (d.vDownload != null) return notify('Preview: the file would download' + (room(S.viewer.roomId).settings.watermark ? ', watermarked with their email.' : '.'));
  if (d.vAsk != null) { const t = $('#v-q').value.trim(); if (!t) return; S.viewer.asked.push({text: t, date: D.today}); render(); return notify('Preview: nothing is sent.'); }
  if (d.vColleague != null) { const n = $('#v-col-name').value.trim(), m = $('#v-col-email').value.trim(), c = contact(S.viewer.contact); if (!n || !m) return notify('Add their name and email.', true); if (m.split('@')[1] !== c.email.split('@')[1]) return notify('Use an @' + c.email.split('@')[1] + ' address.', true); S.viewer.colleague = n; return render(); }
  if (d.vRoom) { const s = D.shares.find(x => x.id === d.vRoom); Object.assign(S.viewer, {share: s.id, roomId: s.room, docId: null, updateId: null}); return render(); }
  if (d.vUpdate) { S.viewer.updateId = d.vUpdate; return render(); }
  // Settings
  // Inside an assistant, Billing and Team (plans, members and invitations) open the website's page in a new tab: no panel
  // page, notice or extra button in between (as Feasibility's panels).
  if (HOST && ['Billing', 'Team'].includes(d.settingsSection || d.settingsGo)) { closeDrawer(); return HOST.openLink(webUrl('setup/' + (d.settingsSection || d.settingsGo).toLowerCase())); }
  if (d.settingsSection) return go({view: 'settings', settingsTab: d.settingsSection});
  if (d.settingsGo) { closeDrawer(); return go({view: 'settings', settingsTab: d.settingsGo}); }
  if (HOST && (d.checkout != null || d.billingPortal != null)) { closeDrawer(); return HOST.openLink(webUrl('setup/billing')); }
  if (d.openWeb != null) return HOST ? HOST.openLink(webUrl(d.openWeb)) : window.open(webUrl(d.openWeb), '_blank', 'noopener');
  if (d.openLink) return HOST ? HOST.openLink(d.openLink).catch(e => notify(e.message, true)) : window.open(d.openLink, '_blank', 'noopener');
  if (d.checkout != null) { const r = await act(b, () => C.query('billing.checkout', {plan: 'premium'})); if (r !== FAIL) location.assign(r.url); return; }
  if (d.billingPortal != null) { const r = await act(b, () => C.query('billing.portal')); if (r !== FAIL) location.assign(r.url); return; }
  if (d.typeRemove) return run(b, 'orgtype.lists', {list: D.settings.orgTypes.filter(t => t !== d.typeRemove)});
  if (d.typeAdd != null) { const v = $('#type-add').value.trim(); if (v && !D.settings.orgTypes.some(t => t.toLowerCase() === v.toLowerCase())) return run(b, 'orgtype.lists', {list: [...D.settings.orgTypes, v]}); return; }
  if (d.logPage) { S.logPage = +d.logPage; return render(); }
  if (d.inviteRevoke) return act(b, async () => { await C.write('team.revoke', {id: d.inviteRevoke}); await C.team(); render(); }, 'Invitation revoked.');
  if (d.disconnect) return disconnect(b, d.disconnect);
  if (d.deleteExample != null) return ask('Delete the example data?', '<p>Lumen Bio’s organisations, contacts, segments, statuses, labels, documents, rooms and updates are deleted, and you start empty. The log keeps its entries.</p>', 'Delete example data', async () => {
    const r = await run(null, 'example.remove', {}, 'Example data deleted.'); if (r !== FAIL) { S.folder = 'all'; S.logs = null; go({view: 'overview'}); } });
}
// Adding documents to a room. A file that cannot be viewed online is added only when downloads of such files are allowed.
function addToRoom(r, ids, btn) {
  return run(btn, 'room.save', {room: r.id, add: ids, wait: !!$('#add-wait')?.checked, allowOffline: !!$('#add-offline')?.checked}, null, r.revision);
}

/* ---------- Typing and changes ---------- */
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!D) return;
  if (d.f === 'q') { S.f.q = t.value; const pos = t.selectionStart; render(); const i = $('[data-f="q"]'); i.focus(); i.setSelectionRange(pos, pos); return; }
  if (d.logf === 'q') { S.logF.q = t.value; S.logPage = 1; clearTimeout(S.logT); S.logT = setTimeout(() => { const pos = $('[data-logf="q"]')?.selectionStart; render(); const i = $('[data-logf="q"]'); i?.focus(); i?.setSelectionRange(pos, pos); }, 350); return; }
  if (t.id === 'aud-q') { S.aud.q = t.value; return redrawAudience(true); }
  if (t.id === 'aud-msg' && S.aud) { S.aud.message = t.value; S.aud.msgEdited = true; }
  if (t.id === 'seg-new' && S.segDraft) S.segDraft.fresh = t.value;
  if (d.updTitle || d.updBody || (d.updNotes && upd(d.updNotes)?.state === 'draft')) { S.dirty = true; const st = $('[data-save-state]'); if (st) st.textContent = 'Unsaved changes'; autosave(); }
});
document.addEventListener('focusout', e => { const d = e.target.dataset || {}; if ((d.updTitle || d.updBody || d.updNotes) && S.dirty) act(null, saveDraftNow); });
document.addEventListener('keydown', e => {
  const t = e.target; if (!D) return;
  if (t.id === 'aud-q' && e.key === 'Enter') { e.preventDefault(); $('[data-aud-add]')?.click(); }
  if (t.id === 'aud-q' && e.key === 'Backspace' && !t.value && S.aud) { const k = ['contacts', 'orgs', 'segments'].find(k => S.aud[k].length); if (k) { S.aud[k].pop(); redrawAudience(true); } }
  if (t.dataset.liAdd && e.key === 'Enter') {
    e.preventDefault(); const k = t.dataset.liAdd, v = t.value.trim(), list_ = LISTS[k][1](); if (!v) return;
    if (list_.some(s => s.name.toLowerCase() === v.toLowerCase())) return notify(v + ' is already in the list.', true);
    saveList(k, [...list_, {id: LISTS[k][2] + Math.random().toString(36).slice(2, 10), name: v, colour: freeColour(list_)}]).then(() => $('[data-li-add="' + k + '"]')?.focus());
  }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset; if (!D) return;
  onChange(t, d).catch(err => notify(err.message, true));
});
async function onChange(t, d) {
  if (d.f && d.f !== 'q') { S.f[d.f] = t.value; return render(); }
  if (d.logf && d.logf !== 'q') { S.logF[d.logf] = t.value; S.logPage = 1; return render(); }
  if (d.sel) { S.sel = t.checked ? [...S.sel, d.sel] : S.sel.filter(x => x !== d.sel); return render(); }
  if (d.selAll != null) { S.sel = t.checked ? (S.inv === 'orgs' ? filteredOrgs() : filteredContacts()).map(x => x.id) : []; return render(); }
  if (d.segPick) { const s = S.segDraft.segs; S.segDraft.segs = t.checked ? [...s, d.segPick] : s.filter(x => x !== d.segPick); return; }
  if (d.segContact) { const [oid, cid] = d.segContact.split('|'), x = S.segDraft.orgs[oid]; x.picked = t.checked ? [...x.picked, cid] : x.picked.filter(y => y !== cid); return; }
  if (d.liColour) { const [k, id] = d.liColour.split('|'); return listChange(k, id, 'colour', t.value); }
  if (d.liName) { const [k, id] = d.liName.split('|'); return listChange(k, id, 'name', t.value); }
  if (d.owner) return run(null, 'owner.set', {organisations: [d.owner], owner: t.value}, 'Owner set.');
  if (d.cEdit) { // A contact's details, edited in its panel: each field saves on its own.
    const [cid, f] = d.cEdit.split('|'), c = contact(cid), v = t.value.trim(), was = c[f] || '';
    if (f === 'first' && !v) { t.value = was; return notify('A contact needs a first name.', true); }
    if (f === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { t.value = was; return notify(v + ' is not an email address. The email stays ' + (was || 'empty') + '.', true); }
    if (v === was) return;
    const field = {first: 'firstName', last: 'lastName', org: 'organisation'}[f] || f;
    const r = await act(null, async () => { await C.write('contact.save', {contact: cid, [field]: f === 'org' ? (v || null) : v}); await reload(); });
    if (r === FAIL) { t.value = was; return; }
    const n = contact(cid);
    if (f === 'org') { notify(v ? nameOf(n) + ' is now in ' + org(v).name + '. Segments and the CDA follow the organisation.' : nameOf(n) + ' is now an individual, with their own CDA.'); render(); return refreshPanel(); }
    notify('Saved.'); render();
    // Typing on to the next field keeps its focus: only the heading and the lead change.
    const h = $('#drawer .line h2'); if (h) h.textContent = nameOf(n); const lead = $('#drawer .drawer-lead'); if (lead) lead.innerHTML = (n.title ? E(n.title) + ' · ' : '') + (n.org ? orgLink(org(n.org)) : 'Individual'); return;
  }
  if (d.nextText || d.nextDate) { const id = d.nextText || d.nextDate, text = $('[data-next-text="' + id + '"]').value.trim(), date = $('[data-next-date="' + id + '"]').value; return run(null, 'nextstep.set', {organisation: id, text, date: date || undefined}, text ? 'Next step saved.' : 'Next step cleared.'); }
  if (d.orgFile) { const f = t.files[0]; if (!f) return; return act(null, async () => { const up = await C.upload(f, {workspace: D.workspace}); await W('orgfile.add', {organisation: d.orgFile, file: up.id}); render(); refreshPanel(); }, 'File added. Only your team sees it.'); }
  if (d.ufLabel != null) return go({uf: {...S.uf, label: t.value}});
  if (d.ufStatus != null) return go({uf: {...S.uf, status: t.value}});
  if (d.audExclude) { const ex = S.aud.excluded; S.aud.excluded = t.checked ? ex.filter(x => x !== d.audExclude) : [...ex, d.audExclude]; return redrawAudience(false); }
  if (d.audInemail != null) { S.aud.inEmail = t.checked; S.aud.message = $('#aud-msg')?.value ?? S.aud.message; return sendUpdateDrawer(S.aud.id); }
  if (d.sharePick) return shareDrawer(t.value);
  if (d.updUpload) { const files = [...t.files], uid = d.updUpload; return act(null, async () => { await saveDraftNow(); const ids = []; for (const f of files) { notify('Uploading ' + f.name + '…'); ids.push(await uploadOne(f, 'Updates')); } await reload(); const u = upd(uid); await W('update.save', {update: uid, files: [...u.files, ...ids.map(id => ({doc: id}))]}, u.revision); closeDrawer(); render(); }, 'Uploaded to Documents › Updates.'); }
  if (d.upload != null) {
    const files = [...t.files], fid = $('#up-folder')?.value || null;
    return act(null, async () => {
      let folder = fid; if (!folder) folder = (await C.write('folder.save', {name: 'General'})).id;
      const ds = await addDocs(files, folder), off = ds.filter(x => !viewable(x));
      closeDrawer(); go({folder});
      notify(plural(ds.length, 'document') + ' uploaded' + (off.length ? '. ' + off.map(x => x.name).join(', ') + ' can’t be viewed online: in a room, people can only download ' + (off.length > 1 ? 'them' : 'it') : '') + '.');
    });
  }
  if (d.newVersion) { const f = t.files[0], id = d.newVersion; if (!f) return; return act(null, async () => { const up = await C.upload(f, {workspace: D.workspace}); const r = await W('document.version', {document: id, file: up.id}); docDrawer(id); render(); notify('Version ' + r.version + ' added. Rooms show it now; tell people from each room.'); }); }
  if (d.roomUpload) {
    const r = room(d.roomUpload), files = [...t.files];
    return act(null, async () => {
      const folder = D.folders.find(f => !f.system)?.id || (await C.write('folder.save', {name: 'General'})).id;
      const ids = []; for (const f of files) { notify('Uploading ' + f.name + '…'); const up = await C.upload(f, {workspace: D.workspace}); ids.push((await C.write('document.save', {name: f.name.replace(/\.[^.]+$/, '') || f.name, folder, file: up.id})).id); }
      await reload();
      try { await C.write('room.save', {room: r.id, add: ids, wait: !!$('#add-wait')?.checked, allowOffline: !!$('#add-offline')?.checked}, room(r.id).revision); }
      catch (e) { await reload(); render(); t.value = ''; throw Object.assign(new Error('Uploaded to your library but not added: ' + e.message), {status: e.status}); }
      await reload(); closeDrawer(); render(); notify(plural(ids.length, 'document') + ' uploaded and added.');
    });
  }
  if (d.itemWait) { const [rid, did] = d.itemWait.split('|'); return run(null, 'room.save', {room: rid, item: {doc: did, wait: t.checked}}, null, room(rid).revision); }
  if (d.itemDownload) {
    const [rid, did] = d.itemDownload.split('|'), x = doc(did);
    if (!t.checked && !viewable(x)) { t.checked = true; return notify('Download stays on for ' + x.name + ': ' + x.type + ' files can’t be viewed online, so nobody could open it. Upload a PDF version for view only, or take it out of the room.', true); }
    return run(null, 'room.save', {room: rid, item: {doc: did, download: t.checked}}, null, room(rid).revision);
  }
  if (d.assign != null) { const who = t.value; return run(null, 'question.assign', {question: d.assign, assignee: who || null}, who ? member(who)?.name + ' is told, if they keep that email on.' : 'Unassigned.'); }
  if (d.member) {
    if (t.value === 'remove' && !await askFirst('Remove this member from the workspace?', 'Remove member')) return render();
    return act(null, async () => { await C.write('team.member', {user: d.member, role: t.value}); await C.team(); render(); }, 'Access updated.');
  }
  if (d.vUpload != null) { S.viewer.uploaded = true; render(); return notify('Preview: nothing is uploaded.'); }
  if (t.id === 'cda-file' && t.files[0]) t.closest('label').querySelector('small').textContent = '· ' + t.files[0].name;
}
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target; if (!D) return;
  onSubmit(f).catch(err => notify(err.message, true));
});
async function onSubmit(f) {
  if (f.matches('[data-room-settings]')) {
    const r = room(f.dataset.roomSettings), x = f.elements, cda = cdaFromName(x.cda.value);
    if (cda === undefined) { x.cda.focus(); return notify('“' + x.cda.value.trim() + '” is not in your documents. Choose the CDA from the list, or leave it empty for no CDA.', true); }
    return run(f.querySelector('[type=submit]'), 'room.save', {room: r.id, name: x.name.value.trim() || r.name, welcome: x.welcome.value, description: x.description.value, cda, settings: {accessDays: +x.days.value, downloads: x.downloads.checked, watermark: x.watermark.checked, colleagues: x.colleagues.checked}}, 'Room settings saved.', r.revision);
  }
  if (f.matches('[data-save-account]')) return act(f.querySelector('button'), async () => { S.account = await C.write('account.save', {firstName: f.first.value.trim(), lastName: f.last.value.trim(), organization: f.org.value.trim()}); }, 'Saved.');
  if (f.matches('[data-send-support]')) return act(f.querySelector('button'), async () => { await C.write('support.send', {message: f.message.value.trim()}); f.reset(); }, 'Sent. We answer by email.');
  if (f.matches('[data-save-sender]')) return run(f.querySelector('button'), 'settings.save', {orgName: f.org.value.trim()}, 'Saved.');
  if (f.matches('[data-save-settings]')) { const x = f.elements; return run(f.querySelector('button'), 'settings.save', {settings: {accessDays: +x.days.value, downloads: x.downloads.checked, watermark: x.watermark.checked, cdaRemindDays: +x.cda.value, updateLinkOpens: x.updateLinkOpens.checked}}, 'Saved. New rooms use these.'); }
  if (f.matches('[data-save-prefs]')) { const p = {}; f.querySelectorAll('[data-pref]').forEach(x => p[x.dataset.pref] = x.checked); return run(f.querySelector('[type=submit]'), 'preferences.save', p, 'Preferences saved.'); }
  if (f.matches('[data-invite]')) return act(f.querySelector('button.primary'), async () => { await C.write('team.invite', {email: f.email.value.trim(), role: f.role.value}); await C.team(); render(); }, 'Invitation sent.');
}

/* ---------- CDA field: type to search, or open the whole list ---------- */
document.addEventListener('focusin', e => { if (e.target.matches?.('.combo input')) drawCombo(e.target, true); else if (!e.target.closest?.('.combo')) closeCombos(); });
document.addEventListener('input', e => { if (e.target.matches?.('.combo input')) drawCombo(e.target); });
document.addEventListener('mousedown', e => {
  const t = e.target.closest?.('.combo-toggle, [data-combo-pick]'), combo = e.target.closest?.('.combo'); if (!combo) return closeCombos();
  if (!t) return; e.preventDefault(); const input = combo.querySelector('input');
  if (t.matches('.combo-toggle')) { const open = !combo.querySelector('.combo-list').hidden; if (open) closeCombos(); else { input.focus(); drawCombo(input, true); } return; }
  input.value = t.dataset.comboPick; closeCombos(); input.focus();
});
document.addEventListener('keydown', e => {
  const input = e.target.matches?.('.combo input') ? e.target : null; if (!input) return; const box = input.parentNode.querySelector('.combo-list'), opts = [...box.querySelectorAll('[data-combo-pick]')], at = opts.findIndex(o => o.classList.contains('active'));
  if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); return closeCombos(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (box.hidden) drawCombo(input, true); const list = [...box.querySelectorAll('[data-combo-pick]')], i = Math.max(0, Math.min(list.length - 1, (at < 0 ? (e.key === 'ArrowDown' ? -1 : list.length) : at) + (e.key === 'ArrowDown' ? 1 : -1))); list.forEach((o, j) => o.classList.toggle('active', j === i)); list[i]?.scrollIntoView({block: 'nearest'}); return; }
  if (e.key === 'Enter' && !box.hidden) { e.preventDefault(); const pick = opts[at] || (opts.length === 2 && input.value.trim() ? opts[1] : null); if (pick) input.value = pick.dataset.comboPick; closeCombos(); }
}, true);

/* ---------- A column's edit pen shows while the pointer is anywhere in that column ---------- */
document.addEventListener('mouseover', e => {
  const cell = e.target.closest?.('.combined-entity-row > .cell, .combined-entity-header > *'), canvas = cell?.closest('.combined-entity-canvas');
  const head = canvas ? canvas.querySelector('.combined-entity-header')?.children[[...cell.parentNode.children].indexOf(cell)] : null, on = head?.querySelector('.head-edit') ? head : null;
  $$('.col-hover').forEach(x => x !== on && x.classList.remove('col-hover')); on?.classList.add('col-hover');
});

/* ---------- Board: drag a card to another status ---------- */
document.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-drag]'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.drag); c.classList.add('dragging'); } });
document.addEventListener('dragend', e => e.target.closest?.('[data-drag]')?.classList.remove('dragging'));
document.addEventListener('dragover', e => { const col = e.target.closest?.('[data-drop-status]'); if (col) { e.preventDefault(); $$('.board-col.over').forEach(x => x !== col && x.classList.remove('over')); col.classList.add('over'); } });
document.addEventListener('drop', e => {
  const col = e.target.closest?.('[data-drop-status]'); if (!col) return; e.preventDefault();
  const [kind, id, from] = e.dataTransfer.getData('text/plain').split('|'), sid = col.dataset.dropStatus.split('|')[1];
  if (from === sid) return render();
  run(null, 'status.set', {kind, ids: [id], replace: {from: from || null, to: sid || null}});
});

/* ---------- Drawer lifecycle ---------- */
$('#drawer').addEventListener('click', e => { if (e.target === $('#drawer')) closeDrawer(); });
$('#drawer').addEventListener('close', () => {
  if ($('#drawer').open) return;
  closePop(); S.aud = null; S.pickRoom = false; S.panel = null; S.segDraft = null; S.returnTo = null; S.recTemp = null;
  if (S.surface === 'team' && D) render();
});
// Opening a drawer that is not a panel forgets the panel; openOrg and openContact set it again.
const _drawer = drawer; drawer = function (...a) { S.panel = null; return _drawer(...a); };
window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

function fromHash(h = decodeURIComponent(location.hash.slice(1))) {
  if (!h) return;
  const [a, b, c] = h.split('/');
  S.surface = 'team';
  if (a === 'viewer' && D.shares.find(s => s.id === b)) { S.view = 'rooms'; startPreview(b); return; }
  if (a === 'contacts') return Object.assign(S, {view: 'investors', inv: 'contacts'});
  if (a === 'board') return Object.assign(S, {view: 'investors', layout: 'board'});
  if (a === 'update' && upd(b)) return Object.assign(S, {view: 'update', updateId: b});
  if (a === 'room' && room(b)) return Object.assign(S, {view: 'room', roomId: b, roomTab: ['documents', 'people', 'activity', 'questions', 'setup'].includes(c) ? c : 'documents'});
  if (a === 'setup') return Object.assign(S, {view: 'settings', settingsTab: SETTINGS.find(n => n.toLowerCase() === b) || 'App'});
  if (a === 'org' && org(b)) { S.view = 'investors'; return setTimeout(() => openOrg(b)); }
  if (a === 'contact' && contact(b)) { S.view = 'investors'; S.inv = 'contacts'; return setTimeout(() => openContact(b)); }
  if (a === 'doc' && doc(b)) { S.view = 'documents'; return setTimeout(() => docDrawer(b)); }
  if (['overview', 'investors', 'updates', 'documents', 'rooms'].includes(a)) S.view = a;
}
window.addEventListener('hashchange', () => { if (!D || S.surface === 'contact' || location.hash.slice(1) === hashOf()) return; closeDrawer(); fromHash(); render(); });

/* ---------- Account frame ---------- */
// Settings › Personal and Support show Intel's account page in a same-origin frame, sized to its content.
document.addEventListener('load', e => {
  const frame = e.target;
  if (!frame.classList?.contains('account-frame')) return;
  let content; try { content = frame.contentDocument?.querySelector('.pipeline-account') || frame.contentDocument?.body; } catch { return; }
  if (!content) return;
  const fit = () => { frame.style.height = Math.max(320, Math.ceil(content.getBoundingClientRect().height)) + 'px'; };
  const watch = new ResizeObserver(fit); watch.observe(content); fit();
  frame.contentWindow.addEventListener('pagehide', () => watch.disconnect(), {once: true});
}, true);

// Live updates (server/live.mjs): the server pushes the workspace's newest audit ID when any change commits (a teammate,
// a contact, an email, billing). A new ID reloads the data, at once or as soon as the user stops editing; this tab's own
// writes already show and are ignored for 2.5 s. Returning to the tab also checks, in case a push was missed.
function live() {
  let seen = null, pending = false, timer = null, source = null, ws = null;
  const editing = () => { const a = document.activeElement; return $('#drawer').open || $('#ask')?.open || $('#mailpreview')?.open || $('#popover') || S.busy || S.dirty || (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && a.closest('main, #drawer')); };
  const apply = async () => {
    if (!pending) return;
    if (editing()) { timer ??= setInterval(apply, 1500); return; }
    clearInterval(timer); timer = null; pending = false;
    try { await reload(); if (S.view === 'settings' && S.settingsTab === 'Logs') S.logs = null; render(); } catch {}
  };
  const saw = id => {
    if (seen === null || id === seen) { seen = id; return; }
    seen = id;
    if (C.writing || Date.now() - C.wrote < 2500) return;
    pending = true; apply();
  };
  const connect = () => {
    if (ws === D.workspace && source) return;
    source?.close(); ws = D.workspace; seen = null;
    if (!window.EventSource || HOST) return;
    source = new EventSource('/api/fundraise/events?workspace=' + encodeURIComponent(ws));
    source.addEventListener('latest', e => saw(e.data));
  };
  const check = async () => {
    if (document.hidden || !D) return;
    if (ws !== D.workspace) return connect();
    try { saw((await C.query('activity.latest')).latest); } catch {}
  };
  connect();
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
}

/* ---------- Start ---------- */
// Asks in the page itself (never the browser's confirm). Resolves true for the second button.
function askFirst(text, ok = 'Continue') {
  let dlg = $('#confirm-dialog');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'confirm-dialog'; dlg.className = 'confirm-dialog ask'; document.body.append(dlg); }
  dlg.innerHTML = '<p>' + E(text) + '</p><div class="save"><button type="button" class="cancel" value="no">Cancel</button><button type="button" class="primary" value="yes">' + E(ok) + '</button></div>';
  return new Promise(done => {
    const end = yes => { dlg.onclick = dlg.oncancel = null; if (dlg.open) dlg.close(); done(yes); };
    dlg.onclick = e => { const b = e.target.closest('button'); if (b) end(b.value === 'yes'); else if (e.target === dlg) end(false); };
    dlg.oncancel = () => end(false);
    dlg.showModal();
  });
}
// The team opens https://fundraise.trialagents.com/ (emails add ?workspace and a #link; Stripe returns with
// ?section=Billing; invitations carry ?invite). Contacts open /r/<token> (viewer.js). Signed-out team members are sent to
// sign in by client.js and come back here.
async function main() {
  const params = new URLSearchParams(location.search), token = (location.pathname.match(/^\/r\/([\w-]{20,64})\/?$/) || [])[1];
  if (token) await startContact(token);
  else {
    try {
      let workspace = params.get('workspace');
      if (HOST) workspace = (await HOST.start)?.workspace || null;
      else if (params.get('invite')) { workspace = (await C.accept(params.get('invite'))).workspace; notify('Welcome to the team'); }
      D = await C.load(workspace);
    } catch (e) {
      if (e.status !== 401) { renderHeader(); $('#app').innerHTML = '<section class="panel empty-panel"><div class="pad"><h2>Fundraise could not open</h2><p>' + E(e.message) + '</p><a class="button primary" href="/">Try again</a></div></section>'; }
      return;
    }
    if (HOST) { const first = await HOST.start; fromHash(first?.hash || ''); render(); if (first?.drawer) openDraft(first.drawer); return; }
    if (params.get('section')) Object.assign(S, {view: 'settings', settingsTab: params.get('section')});
    history.replaceState(null, '', '/' + (D.workspaces.length > 1 && params.get('workspace') ? '?workspace=' + encodeURIComponent(D.workspace) : '') + location.hash);
    fromHash();
    render();
    live();
  }
}
/* ---------- Assistant panel ---------- */
// Where a tool result points: another workspace, a screen (an in-app link, as fromHash reads) and a send drawer with the
// assistant's draft.
async function navigate(t) {
  if (!D) return;
  if (t.workspace && t.workspace !== D.workspace) D = await C.load(t.workspace);
  else if (t.refresh) await reload();
  closeDrawer();
  if (t.hash) fromHash(t.hash);
  render();
  if (t.drawer) openDraft(t.drawer);
}
async function refresh(draw = true) { await reload(); if (S.view === 'settings' && S.settingsTab === 'Logs') S.logs = null; if (draw) render(); }
// The assistant's draft in the send drawer, for the user to edit and send (opening it sends nothing).
function openDraft(x) {
  const aud = x.audience ? {segments: x.audience.segments || [], orgs: x.audience.orgs || [], contacts: x.audience.contacts || [], excluded: x.audience.excluded || []} : null;
  const fill = (sel, text) => { const el = $(sel); if (el && text) { el.value = text; el.dispatchEvent(new Event('input', {bubbles: true})); el.focus(); } };
  const s = x.share && D.shares.find(v => v.id === x.share);
  if (x.kind === 'send_update' && upd(x.update)) { const u = upd(x.update); S.aud = null; startAudience('update', u.id, aud || (u.state === 'sent' ? {excluded: []} : u.audience), {inEmail: !!u.body || u.hasBody, message: x.message || draftMsg('Here is our latest update: ' + u.title + '.')}); go({view: 'update', updateId: u.id}); sendUpdateDrawer(u.id); }
  else if (x.kind === 'share_room' && room(x.room)) { go({view: 'room', roomId: x.room, roomTab: 'people'}); S.aud = null; startAudience('room', x.room, aud || {}, {until: x.endsOn || addDays(D.today, room(x.room).settings.accessDays), message: x.message || roomMsg(room(x.room)), msgEdited: Boolean(x.message)}); shareDrawer(x.room); }
  else if (x.kind === 'remind' && s) { remindDrawer(s.id); fill('#aud-msg', x.message); }
  else if (x.kind === 'notify_room' && room(x.room)) { notifyDrawer(x.room); fill('#aud-msg', x.message); }
  else if (x.kind === 'extend_access' && s) { extendDrawer(s.id); fill('#ext-date', x.endsOn); }
  else if (x.kind === 'revoke_access' && s) { revokeDrawer(s.id); const e = $('#rev-email'); if (e) e.checked = true; }
  else if (x.kind === 'close_room' && room(x.room)) closeRoomDrawer(x.room);
  else if (x.kind === 'answer_question') { const q = D.questions.find(v => v.id === x.question); if (q) { go({view: 'room', roomId: q.room, roomTab: 'questions'}); fill('#ans-' + q.id, x.message); } }
}
// What the user is looking at, for the assistant: the screen, its selection and filters, and an open drawer's draft.
function screen() {
  if (!D) return {loading: true};
  const dr = $('#drawer'), fields = {};
  if (dr.open) for (const e of dr.querySelectorAll('textarea[id],input[id],select[id]')) fields[e.id] = e.type === 'checkbox' ? e.checked : e.value;
  for (const e of $$('#app textarea[id]')) if (e.value) fields[e.id] = e.value;
  return {workspace: D.workspace, company: D.company, screen: S.view, link: hashOf(),
    room: S.view === 'room' ? {id: S.roomId, name: room(S.roomId)?.name, tab: S.roomTab} : undefined,
    update: S.view === 'update' ? {id: S.updateId, title: upd(S.updateId)?.title} : undefined,
    investors: S.view === 'investors' ? {showing: S.inv, layout: S.layout, filters: S.f, selected: S.sel} : undefined,
    folder: S.view === 'documents' ? S.folder : undefined, settings: S.view === 'settings' ? S.settingsTab : undefined,
    drawer: dr.open ? {title: dr.querySelector('h2')?.textContent || '', audience: S.aud ? {segments: S.aud.segments, orgs: S.aud.orgs, contacts: S.aud.contacts, excluded: S.aud.excluded} : undefined} : null,
    text: Object.keys(fields).length ? fields : undefined};
}
window.fundraise = {S, get D() { return D; }, render, go, reload, navigate, refresh, screen};
