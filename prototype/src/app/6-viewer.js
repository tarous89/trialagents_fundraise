/* ---------- What a contact sees (viewer page, /r/<token>) ---------- */
// Reached through "Preview as a contact". Nothing done here is saved or sent: the preview keeps its own state in S.viewer.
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
  let body;
  // Everyone can sign in either way: a code to the email it was shared with, or a TrialAgents account under that email.
  if (v.step === 'code') body = '<section class="v-card"><h1>' + E(D.settings.sender) + ' shared ' + E(r.name) + ' with you</h1>' + (v.way === 'account'
    ? '<p>Sign in with your TrialAgents account for <strong>' + E(c.email) + '</strong>, the address it was shared with.</p><label class="field">Email<input value="' + E(c.email) + '" readonly></label><label class="field">Password<input type="password" value="••••••••••"></label><button type="button" class="primary block" data-v-in>Sign in</button><p class="muted small">No account yet? ' + link('Create one with this email', 'data-v-in') + ' · ' + link('Use an email code instead', 'data-v-way-code') + '</p>'
    : v.codeSent
      ? '<p>We sent a 6-digit code to <strong>' + E(mask(c.email)) + '</strong>. It works for 10 minutes.</p><label class="field">Code<input inputmode="numeric" maxlength="6" class="code-input" placeholder="••••••" id="v-code"></label><button type="button" class="primary block" data-v-in>Open</button><p class="muted small">' + link('Send a new code', 'data-v-code') + ' · ' + previewLink('contactCode', 'See the email') + '</p>'
      : '<p>To make sure it is you, we send a code to the email address it was shared with: <strong>' + E(mask(c.email)) + '</strong>.</p><button type="button" class="primary block" data-v-code>Send me a code</button><div class="v-or"><span>or</span></div><button type="button" class="block" data-v-account>Sign in with TrialAgents</button><p class="muted small">Either way, this device remembers you for 30 days.</p>') + '</section>';
  else if (!isOpen(s)) body = '<section class="v-card"><h1>Your access to ' + E(r.name) + ' ' + (accessOf(s) === 'Revoked' ? 'was revoked' : accessOf(s) === 'Closed' ? 'is closed' : 'ended on ' + dayY(s.ends)) + '</h1><p>Ask ' + E(s.by) + ' at ' + E(D.settings.sender) + ' if you need more time; reply to any email from the room.</p></section>';
  else if (v.docId) body = viewerDoc(v, c, s, r);
  else if (v.updateId) body = viewerUpdate(v, c);
  else body = viewerRoom(v, c, s, r);
  return bar + '<div class="viewer">' + body + '</div>';
}
function viewerRoom(v, c, s, r) {
  const cda = cdaFor(c), final = cdaStatus(cda) === 'Final' || s.skipCda, locked = i => r.cda && i.wait && !final, isNew = d => s.last && ver(d).date > s.last;
  const groups = D.folders.map(f => [f, r.items.filter(i => doc(i.doc).folder === f.id)]).filter(([, is]) => is.length);
  const step = (n, label, body, done) => '<li class="' + (done ? 'done' : '') + '"><i>' + (done ? icon(I.check, 2.4) : n) + '</i><div><strong>' + label + '</strong>' + body + '</div></li>';
  const returned = v.uploaded || (cda && cda.returned);
  const cdaPanel = r.cda && roomWaits(r) && !final ? '<section class="v-panel cda-panel"><h2>' + icon(I.sign) + ' Confidentiality agreement</h2><p class="muted">' + plural(r.items.filter(i => i.wait).length, 'document') + ' open once the CDA is signed and ' + E(D.settings.sender) + ' confirms it' + (c.org ? '. It covers everyone at ' + E(orgName(c)) : '') + '.</p><ol class="site-steps">' +
    step(1, 'Download the CDA', '<button type="button" class="text-link" data-v-dl-cda>' + i15(I.download) + E(doc(r.cda).name) + ' (Word)</button>', cda?.downloaded || v.cdaDl) +
    step(2, 'Sign it', '<small class="muted">With your usual signing process.</small>', returned) +
    step(3, 'Upload the signed copy', returned ? '<small class="ok">' + (v.uploaded ? 'Uploaded just now' : 'Uploaded by ' + E(cda.returned.by) + ' · ' + day(cda.returned.date)) + '. ' + E(D.settings.sender) + ' will confirm it.</small>' : '<label class="file-btn">' + i15(I.upload) + ' Upload<input type="file" data-v-upload hidden></label>', returned) + '</ol></section>' : '';
  const docs = groups.map(([f, is]) => '<h3 class="group-h">' + E(f.name) + '</h3><div class="v-docs">' + is.map(i => { const d = doc(i.doc), l = locked(i);
    return '<button type="button" class="v-doc' + (l ? ' locked' : '') + '"' + (l ? ' disabled' : ' data-v-doc="' + d.id + '"') + '>' + (l ? '<span class="lock">' + icon(I.lock) + '</span>' : docIcon(d)) + '<span><strong>' + E(d.name) + '</strong><small>' + (l ? 'Available after CDA signature' : E(d.type) + ' · ' + ver(d).size + (!viewable(d) ? ' · download to open' : !i.download ? ' · view only' : '')) + '</small></span>' + (isNew(d) && !l ? '<em class="new">' + (d.versions.length > 1 ? 'New version' : 'New') + '</em>' : '') + '</button>'; }).join('') + '</div>').join('');
  const qs = D.questions.filter(q => q.share === s.id), mine = [...qs, ...v.asked];
  const others = D.shares.filter(x => x.contact === c.id && x.id !== s.id && isOpen(x)), ups = D.updates.filter(u => u.state === 'sent' && u.recipients.some(x => x[0] === c.id) && !(u.revoked || []).includes(c.id));
  return '<div class="v-head"><div><small class="muted">' + E(D.settings.sender) + '</small><h1>' + E(r.name) + '</h1><p>' + E(r.welcome) + '</p></div><div class="v-until">' + i15(I.clock) + ' Access until <strong>' + dayY(s.ends) + '</strong></div></div>' +
    '<div class="v-grid"><div>' + cdaPanel + docs + '</div><aside>' +
    '<section class="v-panel"><h2>' + icon(I.question) + ' Ask a question</h2><p class="muted small">Only ' + E(D.settings.sender) + ' sees it, and the answer comes only to you.</p><select id="v-qdoc" aria-label="About"><option value="">About the room in general</option>' + r.items.filter(i => !locked(i)).map(i => '<option value="' + i.doc + '">' + E(doc(i.doc).name) + '</option>').join('') + '</select><textarea rows="3" id="v-q" placeholder="Your question"></textarea><button type="button" class="primary" data-v-ask>Send question</button>' +
    (mine.length ? '<h3 class="sub-h">Your questions</h3>' + mine.map(q => '<div class="v-q"><p>' + E(q.text) + '</p>' + (q.answer ? '<div class="answer"><small class="muted">' + E(q.answer.by) + ' · ' + day(q.answer.date) + '</small><p>' + E(q.answer.text) + '</p></div>' : '<small class="muted">Asked ' + day(q.date) + ' · waiting for an answer</small>') + '</div>').join('') : '') + '</section>' +
    (r.settings.colleagues && c.org ? '<section class="v-panel"><h2>' + icon(I.people) + ' Add a colleague</h2>' + (v.colleague ? '<p class="ok small">' + E(v.colleague) + ' can now open the room until ' + day(s.ends) + '. ' + E(D.settings.sender) + ' is told.</p>' : '<p class="muted small">Someone at ' + E(orgName(c)) + ' with an @' + E(c.email.split('@')[1]) + ' address. Their access ends when yours does.</p><input id="v-col-name" placeholder="Name"><input id="v-col-email" type="email" placeholder="name@' + E(c.email.split('@')[1]) + '"><button type="button" data-v-colleague>Add</button>') + '</section>' : '') +
    (others.length || ups.length ? '<section class="v-panel"><h2>Also shared with you</h2>' + others.map(x => '<button type="button" class="text-link block" data-v-room="' + x.id + '">' + i15(I.rooms) + E(room(x.room).name) + '</button>').join('') + ups.map(u => '<button type="button" class="text-link block" data-v-update="' + u.id + '">' + i15(I.updates) + E(u.title) + '</button>').join('') + '</section>' : '') + '</aside></div>';
}
function viewerDoc(v, c, s, r) {
  const d = doc(v.docId), item = r.items.find(i => i.doc === d.id), dl = !!item?.download, pdf = viewable(d);
  const mark = r.settings.watermark ? '<div class="wm" aria-hidden="true">' + Array(6).fill(E(nameOf(c)) + ' · ' + E(c.email) + ' · ' + dayY(D.today)).map(t => '<span>' + t + '</span>').join('') + '</div>' : '';
  const pages = pdf ? [1, 2, 3].map(n => '<div class="v-page">' + mark + '<h4>' + (n === 1 ? E(d.name) : '') + '</h4>' + Array(n === 1 ? 9 : 14).fill(0).map((_, i) => '<i style="width:' + (60 + ((i * 37 + n * 13) % 38)) + '%"></i>').join('') + '<small>' + n + ' / 3</small></div>').join('')
    : '<div class="v-card nofile">' + docIcon(d) + '<h2>' + E(d.name) + '</h2><p>' + E(d.type) + ' · ' + ver(d).size + '</p><p class="muted">' + (dl ? E(d.type) + ' files cannot be shown in the browser. Download it to open it on your computer.' : 'This file cannot be opened. Ask ' + E(D.settings.sender) + ' for a PDF.') + '</p></div>';
  return '<div class="v-doc-head"><button type="button" class="text-link" data-v-back>' + i15(I.back) + E(r.name) + '</button><div><strong>' + E(d.name) + '</strong><small class="muted"> · v' + ver(d).n + ' · ' + ver(d).size + '</small></div>' + (dl ? '<button type="button" data-v-download>' + i15(I.download) + ' Download</button>' : '<span class="tag">View only</span>') + '</div><div class="v-pages">' + pages + '</div>';
}
function viewerUpdate(v, c) {
  const u = upd(v.updateId);
  return '<div class="v-doc-head"><button type="button" class="text-link" data-v-back>' + i15(I.back) + 'Back</button></div><article class="v-card v-update"><small class="muted">' + E(D.settings.sender) + ' · ' + dayY(u.shared.date) + '</small><h1>' + E(u.title) + '</h1>' + (u.body || '') +
    (u.files.length ? '<h3 class="sub-h">Files</h3>' + u.files.map(f => '<div class="file-chip">' + docIcon(doc(f.doc)) + '<span>' + E(doc(f.doc).name) + '</span></div>').join('') : '') + '<p class="muted small">Reply to the email to reach ' + E(u.shared.by) + '.</p></article>';
}
