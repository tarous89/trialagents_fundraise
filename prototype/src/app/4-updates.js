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
    return rm.cda && roomWaits(rm) ? '<small class="aud-note">' + (st === 'Final' ? 'CDA final · sees everything' : st ? 'CDA ' + st.toLowerCase() + ' · not final yet' : 'Gets the CDA to sign') + '</small>' : '';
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
const draftMsg = (...lines) => lines.join('\n\n') + '\n\nKind regards,\n' + D.user.name + '\n' + D.settings.sender;
const greetHint = '<small class="muted field-hint">“Dear first name,” is added for each person unless your message starts with a greeting.</small>';
const fromLine = () => '<p class="muted mail-from">From <strong>' + E(MAIL().senderName(D.settings.sender, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt; · replies go to you</p>';
const previewLink = (key, label) => '<button type="button" class="text-link mail-link" data-email-preview="' + key + '">' + i15(I.eye) + (label || 'Preview the email') + '</button>';

/* ---------- Updates list ---------- */
const UCOLS = 'grid-template-columns: minmax(260px, 2.2fr) 120px minmax(200px, 1.5fr) 110px 130px 140px;';
const updDate = u => u.state === 'draft' ? u.date : u.shared.date;
const UPD_KEYS = {title: u => u.title, state: u => ['draft', 'sent', 'recorded'].indexOf(u.state), aud: u => audienceText(u.audience), date: updDate, opened: u => u.state === 'sent' ? u.recipients.filter(x => x[1]).length : u.state === 'recorded' ? (u.shared.attended || []).length : null, by: u => u.drafted || u.shared?.by || D.user.name};
const stateTag = u => u.state === 'draft' ? tag('Draft', 'warn') : u.state === 'sent' ? tag('Sent', 'good') : tag(u.shared.how, 'info');
function renderUpdates() {
  const f = S.uf, rows = sortRows('updates', D.updates.filter(u => (!f.state || u.state === f.state) && (!f.label || u.labels.includes(f.label))).sort((a, b) => updDate(b).localeCompare(updDate(a))), UPD_KEYS);
  return title('Updates', '<button type="button" class="primary" data-new-update>＋ New update</button>', 'Everything you share outside a data room: written updates, decks and files, sent via TrialAgents or shared in a meeting.') +
    '<div class="inv-bar">' + seg([['', 'All'], ['draft', 'Drafts'], ['sent', 'Sent'], ['recorded', 'Shared elsewhere']], f.state, 'data-uf-state', 'Show') +
    '<label class="inline-select">Label <select data-uf-label><option value="">All labels</option>' + D.labels.map(l => '<option value="' + l.id + '"' + (f.label === l.id ? ' selected' : '') + '>' + E(l.name) + '</option>').join('') + '</select></label>' +
    '<span class="inv-tools">' + link('Edit labels', 'data-edit-labels') + '</span></div>' +
    list(UCOLS, [sortHead('updates', 'title', 'Update'), sortHead('updates', 'state', 'State'), sortHead('updates', 'aud', 'Shared with'), sortHead('updates', 'date', 'Date'), sortHead('updates', 'opened', 'Opened'), sortHead('updates', 'by', 'By')], rows.map(u => {
      const r = u.state === 'sent' ? u.recipients : [];
      return row(UCOLS, ['<button type="button" class="item-link" data-update="' + u.id + '">' + E(u.title) + '</button><span class="row-sub">' + u.labels.map(l => labelChip(labelOf(l))).join('') + (u.files.length ? ' <small class="muted">' + i15(I.file) + ' ' + u.files.length + '</small>' : '') + '</span>',
        stateTag(u), E(audienceText(u.audience)) || '<span class="muted">Not chosen yet</span>', when(updDate(u)),
        u.state === 'sent' ? r.filter(x => x[1]).length + ' of ' + r.length : u.state === 'recorded' ? plural((u.shared.attended || []).length, 'person', 'people') : '<span class="muted">—</span>',
        u.drafted ? meta(u.drafted) : meta(u.shared?.by || D.user.name)], '', ' data-row-update="' + u.id + '"');
    }), 900, '', D.updates.length ? '' : 'No updates yet. Write your first one.');
}
const labelChip = l => l ? '<span class="label-chip" style="--s:' + l.colour + '">' + E(l.name) + '</span>' : '';
// New update: a title, then the editor. The assistants can draft it instead.
function newUpdateDrawer() {
  drawer('New update', '<label class="field">Title<input id="nu-title" placeholder="e.g. Q4 2026 investor update"></label><div class="field"><span>Labels <small class="muted">(optional)</small></span><div class="label-picks">' + D.labels.map(l => '<label class="label-pick"><input type="checkbox" data-nu-label="' + l.id + '"> ' + E(l.name) + '</label>').join('') + '</div></div>' +
    '<small class="muted field-hint">You choose who gets it, and whether to send it or record it as shared in a meeting, when it is ready.</small>' +
    aiNote('draft it from your notes and what changed in your data rooms. They save a draft here and never send it', 'Draft an investor update for ' + D.company + ' in TrialAgents Fundraise from my notes and what changed in the data rooms since the last one. Save it as a draft; do not send it.'),
    '<button type="button" class="primary" data-new-update-save>Start writing</button>');
}
function newUpdate(audience, go_ = true) {
  const u = {id: 'u' + Date.now().toString(36).slice(-5), title: '', date: D.today, labels: [], audience: {segments: [], orgs: [], contacts: [], ...(audience || {})}, state: 'draft', body: '', files: [], notes: '', recipients: [], comments: []};
  D.updates.push(u); if (go_) { go({view: 'update', updateId: u.id}); setTimeout(() => $('[data-upd-title]')?.focus()); }
  return u;
}

/* ---------- One update ---------- */
function renderUpdate(u) {
  const crumb = '<button type="button" class="text-link" data-nav="updates">Updates</button>';
  const files = u.files.map(f => { const d = f.doc ? doc(f.doc) : f; return '<span class="file-chip">' + (f.doc ? docIcon(d) : i15(I.file)) + '<button type="button" class="item-link" ' + (f.doc ? 'data-doc="' + f.doc + '"' : '') + '>' + E(d.name) + '</button><small>' + E(f.doc ? ver(d).size : d.size) + '</small>' + (u.state === 'draft' ? '<button type="button" class="x" data-upd-file-remove="' + u.id + '|' + u.files.indexOf(f) + '" aria-label="Remove">×</button>' : '') + '</span>'; }).join('');
  const comments = panel('Team comments' + (u.comments.filter(c => !c.resolved).length ? ' <span class="count">' + u.comments.filter(c => !c.resolved).length + '</span>' : ''), '<div class="pad">' + (u.comments.map((c, i) => '<div class="comment' + (c.resolved ? ' resolved' : '') + '">' + meta(c.by, c.date) + '<p>' + E(c.text) + '</p>' + (c.resolved ? '<small class="muted">Resolved</small>' : link('Resolve', 'data-resolve="' + u.id + '|' + i + '"')) + '</div>').join('') || '<p class="muted">No comments. Only your team sees them.</p>') +
    '<div class="note-input"><textarea rows="2" id="comment-text" placeholder="Comment for your team"></textarea><button type="button" data-comment="' + u.id + '">Comment</button></div></div>');
  let main, side;
  if (u.state === 'draft') {
    main = '<section class="panel upd-edit"><div class="pad"><input class="upd-title" data-upd-title="' + u.id + '" value="' + E(u.title) + '" placeholder="Title, e.g. Q4 2026 investor update" aria-label="Title">' +
      '<div class="upd-labels">' + D.labels.map(l => '<button type="button" class="label-toggle" style="--s:' + l.colour + '" data-label-toggle="' + u.id + '|' + l.id + '" aria-pressed="' + u.labels.includes(l.id) + '">' + E(l.name) + '</button>').join('') + link('Edit labels', 'data-edit-labels') + '</div>' +
      '<div class="rt-bar" role="toolbar" aria-label="Formatting"><button type="button" data-rt="formatBlock|h3">Heading</button><button type="button" data-rt="bold"><b>B</b></button><button type="button" data-rt="italic"><i>I</i></button><button type="button" data-rt="insertUnorderedList">• List</button><button type="button" data-rt="createLink">Link</button></div>' +
      '<div class="upd-body" contenteditable="true" data-upd-body="' + u.id + '" data-placeholder="Write the update, or leave it empty and share files only.">' + u.body + '</div>' +
      '<h3 class="sub-h">Files</h3><div class="files">' + files + '<button type="button" class="file-btn" data-upd-files="' + u.id + '">' + i15(I.plus) + ' Add files</button></div><small class="muted">PDF, slides, Word, Excel or HTML, from Documents or your computer.</small></div></section>' +
      '<section class="panel internal"><div class="pad"><h3 class="sub-h">Internal notes <small class="muted">only your team sees these</small></h3><textarea rows="3" data-upd-notes="' + u.id + '" placeholder="Talking points, who asked for what">' + E(u.notes) + '</textarea></div></section>';
    side = panel('Share', '<div class="pad share-card"><p>' + (audienceText(u.audience) ? 'For <strong>' + E(audienceText(u.audience)) + '</strong> · ' + plural(recipients(u.audience).to.length, 'person', 'people') : 'Choose who gets it when you send it.') + '</p>' +
      '<button type="button" class="primary block" data-send-update="' + u.id + '">' + i15(I.updates) + ' Send via TrialAgents</button><button type="button" class="block" data-record-update="' + u.id + '">' + i15(I.calendar) + ' Record as shared elsewhere</button>' +
      '<small class="muted">Shown in a meeting, on a call or by your own email? Record it, so it appears on each person’s timeline.</small></div>') + comments +
      '<p class="small-note">' + link('Delete draft', 'data-delete-update="' + u.id + '"') + '</p>';
  } else {
    main = '<section class="panel"><div class="pad upd-read">' + (u.body ? '<div class="upd-body read">' + u.body + '</div>' : '<p class="muted">No written text; files only.</p>') + (files ? '<h3 class="sub-h">Files</h3><div class="files">' + files + '</div>' : '') + '</div></section>' +
      (u.notes || u.state === 'recorded' ? '<section class="panel internal"><div class="pad"><h3 class="sub-h">Internal notes <small class="muted">only your team sees these</small></h3><textarea rows="3" data-upd-notes="' + u.id + '">' + E(u.notes) + '</textarea></div></section>' : '');
    if (u.state === 'sent') {
      const opened = u.recipients.filter(x => x[1]).length;
      side = panel('Sent ' + when(u.shared.date), '<div class="pad"><p class="muted">By ' + E(u.shared.by) + ' via TrialAgents · ' + (u.shared.inEmail ? 'full text in the email' : 'link in the email') + '<br>' + opened + ' of ' + u.recipients.length + ' opened</p>' +
        u.recipients.map(([cid, op]) => { const c = contact(cid), rv = (u.revoked || []).includes(cid); return '<div class="recip"><span>' + contactLink(c) + '<small class="row-sub">' + (c.org ? E(orgName(c)) : 'Individual') + '</small></span><small class="' + (op ? 'ok' : 'muted') + '">' + (rv ? 'Link revoked' : op ? 'Opened ' + day(op) : 'Not opened') + '</small>' + (rv ? '' : link('Revoke', 'data-upd-revoke="' + u.id + '|' + cid + '"')) + '</div>'; }).join('') +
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
  const u = upd(uid); if (!paid()) return planGate('Sending updates to investors needs Premium.');
  if (u.state === 'draft' && !u.title.trim()) { notify('Give the update a title first.'); $('[data-upd-title]')?.focus(); return; }
  if (!S.aud || S.aud.id !== uid) startAudience('update', uid, u.state === 'sent' ? {excluded: []} : u.audience, {inEmail: !!u.body, message: draftMsg('Here is our latest update: ' + u.title + '.')});
  const a = S.aud;
  drawer('Send · ' + E(u.title), (u.state === 'sent' ? '<p class="drawer-lead">Already sent to ' + plural(u.recipients.length, 'person', 'people') + '. Choose who else gets it.</p>' : '') + audienceBlock() +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(a.message) + '</textarea></label>' + greetHint +
    (u.body ? sw('data-aud-inemail', a.inEmail, 'Put the full text in the email') + '<small class="muted field-hint">' + (a.inEmail ? 'The email holds the whole update, with a View online link.' : 'The email holds your message and a View online link.') + ' Files always open online.</small>' : '') +
    '<div class="mail-actions">' + previewLink('updateShared') + '</div>' + fromLine(), goButton('Send to'));
}
function doSendUpdate() {
  const u = upd(S.aud.id), a = S.aud, to = recipients(a).to.filter(c => !u.recipients.some(x => x[0] === c.id));
  if (!to.length) return notify('Everyone chosen already has it.');
  if (u.state === 'draft') { u.audience = {segments: a.segments, orgs: a.orgs, contacts: a.contacts, excluded: a.excluded}; u.state = 'sent'; u.shared = {how: 'app', date: D.today, by: D.user.name, inEmail: a.inEmail}; }
  u.recipients.push(...to.map(c => [c.id, null]));
  D.log.unshift([D.today, D.user.name, 'App', 'Update', 'Sent ' + u.title + ' to ' + plural(to.length, 'person', 'people')]);
  S.aud = null; closeDrawer(); go({view: 'update', updateId: u.id}); notify('Sent to ' + plural(to.length, 'person', 'people') + '. Example data: no email leaves the prototype.');
}
function recordDrawer(uid) {
  const u = upd(uid), sh = u.shared && u.state === 'recorded' ? u.shared : null;
  if (!S.aud || S.aud.id !== uid) startAudience('record', uid, sh ? {contacts: sh.attended || []} : u.audience, {how: sh?.how || 'Meeting', date: sh?.date || D.today, team: sh?.team || [D.user.name]});
  const a = S.aud;
  drawer((sh ? 'Edit record · ' : 'Record as shared elsewhere · ') + E(u.title || 'New update'), (u.title ? '' : '<label class="field">Title<input id="rec-title" placeholder="e.g. Partner meeting with Northpeak"></label>') +
    '<div class="grid2"><label class="field">How<select id="rec-how">' + ['Meeting', 'Call', 'Video call', 'Conference', 'Own email', 'Other'].map(h => '<option' + (a.how === h ? ' selected' : '') + '>' + h + '</option>').join('') + '</select></label><label class="field">Date<input type="date" id="rec-date" value="' + a.date + '"></label></div>' +
    audienceBlock() + '<fieldset class="team-pick"><legend>Your team</legend>' + D.team.map(m => '<label class="toggle"><input type="checkbox" data-rec-team="' + E(m.name) + '"' + (a.team.includes(m.name) ? ' checked' : '') + '> ' + E(m.name) + '</label>').join('') + '</fieldset>' +
    '<label class="field">Notes <small class="muted">(internal)</small><textarea rows="4" id="rec-notes" placeholder="What was discussed, concerns, next steps">' + E(u.notes) + '</textarea></label><p class="small-note">Nobody is emailed. The update appears on each person’s timeline.</p>',
    '<button type="button" class="primary" data-aud-go data-label="Save for N people">' + goLabel('Save for', count()).replace('Save for', 'Save for') + '</button>');
}
function doRecord() {
  const u = upd(S.aud.id), a = S.aud, t = $('#rec-title');
  if (t) { if (!t.value.trim()) return notify('Give it a title.'); u.title = t.value.trim(); }
  u.state = 'recorded'; u.audience = {segments: a.segments, orgs: a.orgs, contacts: a.contacts, excluded: a.excluded};
  u.shared = {how: $('#rec-how').value, date: $('#rec-date').value || D.today, by: D.user.name, team: $$('[data-rec-team]').filter(x => x.checked).map(x => x.dataset.recTeam), attended: recipients(a).to.map(c => c.id)};
  u.notes = $('#rec-notes').value; u.date = u.shared.date;
  D.log.unshift([D.today, D.user.name, 'App', 'Update', 'Recorded ' + u.title]);
  S.aud = null; closeDrawer(); go({view: 'update', updateId: u.id}); notify('Recorded. It shows on ' + plural(u.shared.attended.length, 'person’s', 'people’s') + ' timeline.');
}
// Files for an update: from Documents (one tick each) or uploaded from the computer.
function filesDrawer(uid) {
  const u = upd(uid), has = new Set(u.files.map(f => f.doc).filter(Boolean));
  drawer('Add files · ' + E(u.title || 'update'), '<label class="file-btn big">' + i15(I.upload) + ' Upload from your computer<input type="file" multiple data-upd-upload="' + uid + '" hidden></label><small class="muted field-hint">Uploads are kept in Documents › Updates.</small>' +
    '<h3 class="sub-h">From Documents</h3>' + D.folders.filter(f => !f.system).map(f => { const ds = D.documents.filter(d => d.folder === f.id); return ds.length ? '<div class="pick-group"><small class="muted">' + E(f.name) + '</small>' + ds.map(d => '<label class="toggle doc-pick"><input type="checkbox" data-pick-doc="' + d.id + '"' + (has.has(d.id) ? ' checked' : '') + '> ' + docIcon(d) + ' ' + E(d.name) + ' <small class="muted">v' + ver(d).n + ' · ' + ver(d).size + '</small></label>').join('') + '</div>' : ''; }).join(''),
    '<button type="button" class="primary" data-upd-files-save="' + uid + '">Done</button>');
}
// Send an update to a selection (Investors bulk bar, panels): pick a draft or start a new one.
function chooseUpdateDrawer(audience) {
  const drafts = D.updates.filter(u => u.state === 'draft');
  S.pendingAudience = audience;
  drawer('Send an update', '<p class="drawer-lead">To ' + E(audienceText(audience)) + ' · ' + plural(recipients(audience).to.length, 'person', 'people') + '</p><fieldset class="req-pick"><legend>Which update</legend>' +
    '<label class="req-choice"><input type="radio" name="pick-upd" value="new" checked><span><span class="item-name">A new update</span><small class="row-sub">Write it, or draft it with an assistant</small></span></label>' +
    [...drafts, ...D.updates.filter(u => u.state === 'sent')].map(u => '<label class="req-choice"><input type="radio" name="pick-upd" value="' + u.id + '"><span><span class="item-name">' + E(u.title) + '</span><small class="row-sub">' + (u.state === 'draft' ? 'Draft' : 'Sent ' + day(u.shared.date) + ' · send to more people') + '</small></span></label>').join('') + '</fieldset>',
    '<button type="button" class="primary" data-pick-update>Continue</button>');
}
