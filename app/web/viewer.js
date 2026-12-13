/* ---------- The viewer page: what a contact sees at /r/<token> ---------- */
// The reviewed prototype's viewer (prototype/src/app/6-viewer.js), on the server's answers (app/server/view.mjs):
// sign in with an email code or a TrialAgents account, then the room (or update) the link names, with every other room and
// update still shared with them. Locked documents arrive from the server as names only. PDFs and images open in the page
// (pdf.js, served from this site); a watermark is drawn over every page when the room has one; while a document is on
// screen a heartbeat every 15 s records the time spent.
let V = null;
const VS = {token: null, link: null, step: 'code', way: 'code', codeSent: false, room: null, page: null, doc: null, update: null, error: null, viewId: null};
const CV = (op, input = {}) => C.view(op, {token: VS.token, ...input});
const sizeOf = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const vIcon = d => '<span class="doc-ic t-' + E(String(d.type).toLowerCase()) + '">' + E(d.type === 'Excel' ? 'XLS' : d.type === 'Word' ? 'DOC' : d.type === 'PowerPoint' ? 'PPT' : d.type === 'Image' ? 'IMG' : String(d.type).slice(0, 4).toUpperCase()) + '</span>';

async function startContact(token) {
  S.surface = 'contact'; VS.token = token;
  document.body.classList.add('viewer-mode');
  try { VS.link = await CV('link'); }
  catch (e) { VS.error = e; return renderContact(); }
  if (VS.link.signedIn || VS.link.opensAlone) await enter(); else renderContact();
}
// Signed in: the page of this person, then what the link names.
async function enter() {
  try {
    if (VS.link.kind === 'update' && VS.link.opensAlone && !VS.link.signedIn) { VS.update = await CV('update.open'); VS.step = 'in'; return renderContact(); }
    VS.page = await CV('open', {workspace: VS.link.workspace});
    VS.step = 'in';
    if (VS.link.kind === 'share') await openRoom(VS.link.share);
    else { VS.update = await CV('update.open'); renderContact(); }
  } catch (e) {
    if (e.status === 401) { VS.step = 'code'; return renderContact(); }
    VS.error = e; renderContact();
  }
}
async function openRoom(share) {
  try { VS.room = await C.view('room.open', {workspace: VS.link.workspace, share}); VS.doc = null; VS.update = null; VS.error = null; }
  catch (e) { VS.error = e; VS.room = null; }
  renderContact(); window.scrollTo(0, 0);
}
function contactHeader() {
  const root = $('#pipeline-header')?.shadowRoot; if (!root) return;
  const nav = root.querySelector('.assistant-actions'), tg = root.querySelector('.rail-toggle');
  if (tg) tg.hidden = true;
  document.body.classList.add('rail-hidden');
  const me = VS.page?.me || VS.room?.me;
  nav.innerHTML = VS.step === 'in' && me ? '<span style="color:#d8e6dd;font-size:14px">' + E([me.first, me.last].filter(Boolean).join(' ')) + (VS.page?.me?.org ? ' · ' + E(VS.page.me.org) : '') + '</span><button type="button" class="assistant-link" data-c-signout>Sign out</button>' : '';
  nav.onclick = e => { if (e.target.closest('[data-c-signout]')) { e.preventDefault(); contactAct(null, async () => { await CV('signout', {workspace: VS.link.workspace}); location.reload(); }); } };
}
function renderContact() {
  contactHeader();
  $('#rail').innerHTML = '';
  const L = VS.link, company = L?.company || V?.company || '';
  let body;
  if (VS.error && (!L || VS.error.status === 410 || VS.error.status === 404 || VS.error.status === 403)) {
    const e = VS.error, ended = e.status === 410;
    body = '<section class="v-card"><h1>' + (ended ? E(e.message.split('. ')[0]) : 'This link does not open anything') + '</h1><p>' + (ended ? E(e.message.split('. ').slice(1).join('. ') || 'Reply to any email from the room to ask for more time.') : E(e.message)) + '</p>' +
      (VS.page?.rooms?.length ? '<h3 class="sub-h">Still shared with you</h3>' + VS.page.rooms.map(x => '<button type="button" class="text-link block" data-c-room="' + x.share + '">' + i15(I.rooms) + E(x.name) + '</button>').join('') : '') + '</section>';
  } else if (VS.step !== 'in') body = signInCard(L, company);
  else if (VS.doc) body = contactDoc();
  else if (VS.update) body = contactUpdate();
  else if (VS.room) body = contactRoom();
  else body = contactPage();
  $('#app').innerHTML = '<div class="viewer">' + body + '</div>';
  if (VS.doc?.ready) mountDocuments();
}
// Either way to sign in, on one page: a code to the address the link was sent to, or a TrialAgents account under it.
function signInCard(L, company) {
  const what = L.kind === 'share' ? E(L.what) : '“' + E(L.what) + '”';
  const back = encodeURIComponent(location.pathname);
  return '<section class="v-card"><h1>' + E(company) + ' shared ' + what + ' with you</h1>' + (VS.way === 'account'
    ? '<p>Sign in with your TrialAgents account for <strong>' + E(L.email) + '</strong>, the address it was shared with. No account yet? You can create one with that address.</p><a class="button primary block" href="/auth?mode=login&fundraise=1&return=' + back + '">Sign in with TrialAgents</a><p class="muted small">' + link('Use an email code instead', 'data-c-way="code"') + '</p>'
    : VS.codeSent
      ? '<p>We sent a 6-digit code to <strong>' + E(L.email) + '</strong>. It works for 10 minutes.</p><form data-c-verify><label class="field">Code<input inputmode="numeric" autocomplete="one-time-code" maxlength="7" class="code-input" placeholder="••••••" id="c-code"></label><button class="primary block">Open</button></form><p class="muted small">' + link('Send a new code', 'data-c-code') + '</p>'
      : '<p>To make sure it is you, we send a code to the email address it was shared with: <strong>' + E(L.email) + '</strong>.</p><button type="button" class="primary block" data-c-code>Send me a code</button><div class="v-or"><span>or</span></div><button type="button" class="block" data-c-way="account">Sign in with TrialAgents</button><p class="muted small">Either way, this device remembers you for 30 days.</p>') + '</section>';
}
function contactPage() {
  const P = VS.page;
  return '<div class="v-head"><div><small class="muted">' + E(P.company) + '</small><h1>Shared with you</h1></div></div><div class="v-grid"><div>' +
    (P.rooms.length ? '<h3 class="group-h">Data rooms</h3><div class="v-docs">' + P.rooms.map(x => '<button type="button" class="v-doc" data-c-room="' + x.share + '">' + i15(I.rooms) + '<span><strong>' + E(x.name) + '</strong><small>Until ' + dayY(x.ends) + ' · shared by ' + E(x.by) + '</small></span></button>').join('') + '</div>' : '') +
    (P.updates.length ? '<h3 class="group-h">Updates</h3><div class="v-docs">' + P.updates.map(u => '<button type="button" class="v-doc" data-c-update="' + u.update + '">' + i15(I.updates) + '<span><strong>' + E(u.title) + '</strong><small>' + dayY(u.date) + ' · ' + E(u.by) + '</small></span></button>').join('') + '</div>' : '') +
    (!P.rooms.length && !P.updates.length ? '<p class="muted">Nothing is shared with you here at the moment.</p>' : '') + '</div><aside></aside></div>';
}
function contactRoom() {
  const R = VS.room, P = VS.page || {rooms: [], updates: []};
  const groups = [...new Set([...R.items.map(i => i.folder), ...R.locked.map(i => i.folder)])];
  const step = (n, label, body, done) => '<li class="' + (done ? 'done' : '') + '"><i>' + (done ? icon(I.check, 2.4) : n) + '</i><div><strong>' + label + '</strong>' + body + '</div></li>';
  const cda = R.cda, returned = cda?.returned;
  const cdaPanel = cda ? '<section class="v-panel cda-panel"><h2>' + icon(I.sign) + ' Confidentiality agreement</h2><p class="muted">' + plural(cda.waits, 'document') + ' open once the CDA is signed and ' + E(R.company) + ' confirms it.</p><ol class="site-steps">' +
    step(1, 'Download the CDA', '<button type="button" class="text-link" data-c-cda-dl>' + i15(I.download) + E(cda.name) + ' (' + E(cda.type) + ')</button>', cda.downloaded) +
    step(2, 'Sign it', '<small class="muted">With your usual signing process.</small>', returned) +
    step(3, 'Upload the signed copy', returned ? '<small class="ok">Uploaded by ' + E(returned.by) + ' · ' + day(returned.date) + '. ' + E(R.company) + ' will confirm it.</small>' : '<label class="file-btn">' + i15(I.upload) + ' Upload<input type="file" data-c-cda-up hidden></label>', returned) + '</ol></section>' : '';
  const docs = groups.map(f => '<h3 class="group-h">' + E(f || 'Documents') + '</h3><div class="v-docs">' +
    R.items.filter(i => i.folder === f).map(i => '<button type="button" class="v-doc" data-c-doc="' + i.doc + '">' + vIcon(i) + '<span><strong>' + E(i.name) + '</strong><small>' + E(i.type) + ' · ' + sizeOf(i.size) + (!i.viewable ? ' · download to open' : !i.download ? ' · view only' : '') + '</small></span>' + (i.new ? '<em class="new">' + E(i.new) + '</em>' : '') + '</button>').join('') +
    R.locked.filter(i => i.folder === f).map(i => '<button type="button" class="v-doc locked" disabled><span class="lock">' + icon(I.lock) + '</span><span><strong>' + E(i.name) + '</strong><small>Available after CDA signature</small></span></button>').join('') + '</div>').join('');
  const others = P.rooms.filter(x => x.share !== R.share), ups = P.updates;
  return '<div class="v-head"><div><small class="muted">' + E(R.company) + '</small><h1>' + E(R.name) + '</h1>' + (R.welcome ? '<div class="v-welcome">' + SAFE(R.welcome) + '</div>' : '') + '</div><div class="v-until">' + i15(I.clock) + ' Access until <strong>' + dayY(R.ends) + '</strong><small class="muted">Shared by ' + E(R.by) + '</small></div></div>' +
    '<div class="v-grid"><div>' + cdaPanel + (docs || '<p class="muted">No documents yet.</p>') + '</div><aside>' +
    '<section class="v-panel"><h2>' + icon(I.question) + ' Ask a question</h2><p class="muted small">Only ' + E(R.company) + ' sees it, and the answer comes only to you' + (R.colleagues ? ' and the colleagues you add' : '') + '.</p><select id="c-qdoc" aria-label="About"><option value="">About the room in general</option>' + R.items.map(i => '<option value="' + i.doc + '">' + E(i.name) + '</option>').join('') + '</select><textarea rows="3" id="c-q" placeholder="Your question"></textarea><button type="button" class="primary" data-c-ask>Send question</button>' +
    (R.questions.length ? '<h3 class="sub-h">Your questions</h3>' + R.questions.map(q => '<div class="v-q"><p>' + E(q.text) + '</p>' + (q.doc ? '<small class="muted">About ' + E(q.doc) + '</small>' : '') + (q.answer ? '<div class="answer"><small class="muted">' + E(q.answer.by) + ' · ' + day(q.answer.date) + '</small><p>' + E(q.answer.text) + '</p></div>' : '<small class="muted">Asked ' + day(q.date) + (q.by !== [R.me.first, R.me.last].filter(Boolean).join(' ') ? ' by ' + E(q.by) : '') + ' · waiting for an answer</small>') + '</div>').join('') : '') + '</section>' +
    (R.colleagues ? '<section class="v-panel"><h2>' + icon(I.people) + ' Add a colleague</h2>' + (VS.colleague ? '<p class="ok small">' + E(VS.colleague) + ' can now open the room until ' + day(R.ends) + '. ' + E(R.company) + ' is told.</p>' : '<p class="muted small">Someone at your organisation with an @' + E(R.domain) + ' address. Their access ends when yours does.</p><input id="c-col-first" placeholder="First name" aria-label="First name"><input id="c-col-last" placeholder="Last name" aria-label="Last name"><input id="c-col-email" type="email" placeholder="name@' + E(R.domain) + '" aria-label="Email"><button type="button" data-c-colleague>Add</button>') + '</section>' : '') +
    (others.length || ups.length ? '<section class="v-panel"><h2>Also shared with you</h2>' + others.map(x => '<button type="button" class="text-link block" data-c-room="' + x.share + '">' + i15(I.rooms) + E(x.name) + '</button>').join('') + ups.map(u => '<button type="button" class="text-link block" data-c-update="' + u.update + '">' + i15(I.updates) + E(u.title) + '</button>').join('') + '</section>' : '') + '</aside></div>';
}
function contactDoc() {
  const R = VS.room, i = R.items.find(x => x.doc === VS.doc.id), dl = i.download;
  const body = i.viewable ? '<div class="v-pages" data-mount-url="' + E(VS.doc.url || '') + '" data-mount-type="' + E(i.type) + '" data-watermark="' + E(VS.doc.watermark || '') + '"><p class="muted pad">Opening…</p></div>'
    : '<div class="v-card nofile">' + vIcon(i) + '<h2>' + E(i.name) + '</h2><p>' + E(i.type) + ' · ' + sizeOf(i.size) + '</p><p class="muted">' + E(i.type) + ' files cannot be shown in the browser. Download it to open it on your computer.</p></div>';
  return '<div class="v-doc-head"><button type="button" class="text-link" data-c-back>' + i15(I.back) + E(R.name) + '</button><div><strong>' + E(i.name) + '</strong><small class="muted"> · v' + i.version + ' · ' + sizeOf(i.size) + '</small></div>' + (dl ? '<button type="button" data-c-download="' + i.doc + '">' + i15(I.download) + ' Download</button>' : '<span class="tag" title="View only discourages copying; it cannot stop a screenshot.">View only</span>') + '</div>' + body;
}
function contactUpdate() {
  const u = VS.update;
  return (VS.page ? '<div class="v-doc-head"><button type="button" class="text-link" data-c-back>' + i15(I.back) + 'Back</button></div>' : '') + '<article class="v-card v-update"><small class="muted">' + E(u.company) + ' · ' + dayY(u.date) + '</small><h1>' + E(u.title) + '</h1>' + SAFE(u.body) +
    (u.files.length ? '<h3 class="sub-h">Files</h3>' + u.files.map(f => '<div class="file-chip">' + vIcon(f) + '<span>' + E(f.name) + '</span><small>' + sizeOf(f.size) + '</small>' + (f.viewable ? link('View', 'data-c-ufile="' + f.doc + '|view"') : '') + link('Download', 'data-c-ufile="' + f.doc + '|download"') + '</div>').join('') : '') +
    '<p class="muted small">Reply to the email to reach ' + E(u.by) + '.</p></article>';
}

/* ---------- The document viewer: pdf.js pages or an image, with the watermark drawn over each page ---------- */
let pdfjs = null;
const loadPdf = async () => {
  if (pdfjs) return pdfjs;
  pdfjs = await import('/fundraise-assets/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/fundraise-assets/pdf.worker.min.mjs';
  return pdfjs;
};
const mark = text => text ? '<div class="wm" aria-hidden="true">' + Array(6).fill('<span>' + E(text) + '</span>').join('') + '</div>' : '';
async function mountDocuments() {
  for (const box of $$('[data-mount-doc], [data-mount-url]')) {
    if (box.dataset.mounted) continue; box.dataset.mounted = '1';
    try {
      let url = box.dataset.mountUrl;
      // Inside an assistant's panel (Preview as a contact): images come through the panel; PDFs are drawn by pdf.js,
      // which only the website loads, so they open there.
      if (C.inPanel()) {
        const f = box.dataset.mountType === 'Image' ? await C.fileData((await C.query('document.ticket', {document: box.dataset.mountDoc, purpose: 'view'})).ticket).catch(() => null) : null;
        box.innerHTML = f ? '<div class="v-page img">' + mark(box.dataset.watermark || '') + '<img alt="" src="' + E(f.content) + '"></div>'
          : '<div class="v-fallback"><p>Contacts see this document here, page by page' + (box.dataset.watermark ? ', with the watermark' : '') + '. In this panel, open it on the website.</p><button type="button" data-open-web="documents">Open on the website</button></div>';
        continue;
      }
      // Preview as a contact (the team): the file through the team's own ticket.
      if (!url) url = C.fileUrl((await C.query('document.ticket', {document: box.dataset.mountDoc, purpose: 'view'})).ticket);
      const wm = box.dataset.watermark || '';
      if (box.dataset.mountType === 'Image') { box.innerHTML = '<div class="v-page img">' + mark(wm) + '<img alt="" src="' + E(url) + '"></div>'; continue; }
      const lib = await loadPdf(), pdf = await lib.getDocument({url, withCredentials: true, isEvalSupported: false}).promise;
      box.innerHTML = '';
      const width = Math.min(860, box.clientWidth || 860);
      for (let n = 1; n <= pdf.numPages; n++) {
        if (!box.isConnected) return;
        const page = await pdf.getPage(n), base = page.getViewport({scale: 1}), scale = width / base.width, vp = page.getViewport({scale: scale * (window.devicePixelRatio || 1)});
        const wrap = document.createElement('div'); wrap.className = 'v-page pdf'; wrap.style.aspectRatio = base.width + ' / ' + base.height;
        const canvas = document.createElement('canvas'); canvas.width = vp.width; canvas.height = vp.height;
        wrap.append(canvas); if (wm) wrap.insertAdjacentHTML('beforeend', mark(wm));
        wrap.insertAdjacentHTML('beforeend', '<small class="v-pageno">' + n + ' / ' + pdf.numPages + '</small>');
        box.append(wrap);
        await page.render({canvasContext: canvas.getContext('2d'), viewport: vp}).promise;
      }
    } catch (e) { box.innerHTML = '<p class="pad muted">This document could not be shown. ' + E(e.message || '') + '</p>'; }
  }
}
// While the document is on screen and the page has focus, a heartbeat every 15 s adds the time to its view.
setInterval(() => {
  if (S.surface !== 'contact' || !VS.viewId || document.hidden || !document.hasFocus()) return;
  C.view('doc.heartbeat', {workspace: VS.link.workspace, view: VS.viewId}).catch(() => {});
}, 15000);

/* ---------- Contact actions ---------- */
async function contactAct(btn, fn, done) {
  if (S.busy) return FAIL;
  S.busy = true; if (btn) btn.disabled = true;
  try { const out = await fn(); if (done) notify(done); return out; }
  catch (e) {
    if (e.status === 410) { VS.error = e; VS.room = null; VS.doc = null; renderContact(); }
    else if (e.status === 401) { VS.step = 'code'; renderContact(); }
    notify(e.message, true); return FAIL;
  }
  finally { S.busy = false; if (btn?.isConnected) btn.disabled = false; }
}
const W$ = () => ({workspace: VS.link.workspace});
document.addEventListener('click', e => {
  if (S.surface !== 'contact') return;
  const b = e.target.closest('button, a[data-c-way]'); if (!b) return;
  const d = b.dataset;
  if (b.tagName === 'A' && b.getAttribute('href') === '#') e.preventDefault();
  if (d.cWay) { VS.way = d.cWay; return renderContact(); }
  if (d.cCode != null) return contactAct(b, async () => { await CV('code.request'); VS.codeSent = true; renderContact(); setTimeout(() => $('#c-code')?.focus()); }, 'If that address can open it, a code is on its way.');
  if (d.cRoom) return openRoom(d.cRoom);
  if (d.cUpdate) return contactAct(b, async () => { VS.update = await C.view('update.open', {...W$(), update: d.cUpdate}); VS.room = null; VS.doc = null; renderContact(); window.scrollTo(0, 0); });
  if (d.cBack != null) { VS.doc = null; VS.viewId = null; if (VS.update && VS.room) VS.update = null; else if (VS.update) { VS.update = null; } return renderContact(); }
  if (d.cDoc) return contactAct(b, async () => {
    const i = VS.room.items.find(x => x.doc === d.cDoc);
    VS.doc = {id: d.cDoc, ready: true};
    if (i.viewable) { const r = await C.view('doc.view', {...W$(), share: VS.room.share, document: d.cDoc}); VS.doc.url = C.fileUrl(r.ticket); VS.doc.watermark = r.watermark; VS.viewId = r.view; }
    renderContact(); window.scrollTo(0, 0);
  });
  if (d.cDownload) return contactAct(b, async () => { const r = await C.view('doc.download', {...W$(), share: VS.room.share, document: d.cDownload}); C.download(r.ticket); }, 'Downloading' + (VS.room?.watermark ? ', with your email on every page.' : '.'));
  if (d.cUfile) { const [doc_, purpose] = d.cUfile.split('|'); return contactAct(b, async () => { const r = await C.view('update.file', {...W$(), token: VS.token, update: VS.update.update, document: doc_, purpose}); if (purpose === 'view') window.open(C.fileUrl(r.ticket), '_blank', 'noopener'); else C.download(r.ticket); }); }
  if (d.cCdaDl != null) return contactAct(b, async () => { const r = await C.view('cda.download', {...W$(), share: VS.room.share}); C.download(r.ticket); await openRoom(VS.room.share); });
  if (d.cAsk != null) {
    const t = $('#c-q').value.trim(); if (!t) return notify('Write your question first.', true);
    return contactAct(b, async () => { await C.view('ask', {...W$(), share: VS.room.share, document: $('#c-qdoc').value || undefined, text: t}); await openRoom(VS.room.share); }, 'Question sent. ' + VS.room.company + ' answers you privately.');
  }
  if (d.cColleague != null) {
    const first = $('#c-col-first').value.trim(), last = $('#c-col-last').value.trim(), email = $('#c-col-email').value.trim();
    if (!first || !email) return notify('Add their name and email.', true);
    return contactAct(b, async () => { await C.view('colleague.add', {...W$(), share: VS.room.share, firstName: first, lastName: last, email}); VS.colleague = [first, last].filter(Boolean).join(' '); await openRoom(VS.room.share); });
  }
});
document.addEventListener('change', e => {
  if (S.surface !== 'contact' || !e.target.matches('[data-c-cda-up]')) return;
  const f = e.target.files[0]; if (!f) return;
  contactAct(null, async () => {
    const up = await C.upload(f, {share: VS.room.share, token: VS.token, workspace: VS.link.workspace});
    await C.view('cda.upload', {...W$(), share: VS.room.share, file: up.id});
    await openRoom(VS.room.share);
  }, 'Uploaded. ' + VS.room.company + ' confirms the CDA.');
});
document.addEventListener('submit', e => {
  if (S.surface !== 'contact' || !e.target.matches('[data-c-verify]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const code = $('#c-code').value.replace(/\D/g, '');
  contactAct(e.target.querySelector('button'), async () => { await CV('code.verify', {code}); VS.link.signedIn = true; await enter(); });
}, true);
