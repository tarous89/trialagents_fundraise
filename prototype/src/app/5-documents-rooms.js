/* ---------- Documents: one library, in folders. Rooms and updates use documents from here. ---------- */
const usedIn = id => [...D.rooms.filter(r => r.items.some(i => i.doc === id)).map(r => ['room', r]), ...D.updates.filter(u => u.files.some(f => f.doc === id)).map(u => ['update', u])];
const DCOLS = 'grid-template-columns: minmax(260px, 2.2fr) minmax(200px, 1.8fr) 90px 130px;';
const DOC_KEYS = {name: d => d.name, used: d => usedIn(d.id).length || null, version: d => ver(d).n, updated: d => ver(d).date};
// Shown wherever a file that cannot be viewed online appears.
const offlineTag = d => viewable(d) ? '' : ' <span class="tag warn" title="' + E(d.type) + ' files cannot be shown in the browser. In a data room, people can only download them.">Can’t be viewed online</span>';
function renderDocuments() {
  const f = S.folder, fs = D.folders, docs = sortRows('documents', D.documents.filter(d => f === 'all' || d.folder === f).sort((a, b) => ver(b).date.localeCompare(ver(a).date)), DOC_KEYS);
  const nav = '<nav class="folder-nav" aria-label="Folders"><button type="button" data-folder="all"' + (f === 'all' ? ' aria-current="page"' : '') + '>' + i15(I.documents) + '<span>All documents</span><small>' + D.documents.length + '</small></button>' +
    fs.map(x => '<button type="button" data-folder="' + x.id + '"' + (f === x.id ? ' aria-current="page"' : '') + '>' + i15(x.system ? I.sign : I.folder) + '<span>' + E(x.name) + '</span><small>' + D.documents.filter(d => d.folder === x.id).length + '</small></button>').join('') +
    '<button type="button" class="text-link add-folder" data-new-folder>＋ New folder</button></nav>';
  const cur = folderOf(f);
  return title('Documents', '<button type="button" class="primary" data-upload-docs>' + i15(I.upload) + ' Upload</button>', 'Your library. Data rooms and updates show documents from here, so a new version reaches every room at once.') +
    '<div class="docs-grid">' + nav + '<div>' + (cur?.system ? '<div class="banner info"><span>Signed CDAs land here when a contact uploads one, or when you upload one while marking a CDA final.</span></div>' : '') +
    '<div class="docs-bar">' + (cur && !cur.system ? '<strong>' + E(cur.name) + '</strong> ' + link('Rename', 'data-rename-folder="' + cur.id + '"') : '') + '</div>' +
    list(DCOLS, [sortHead('documents', 'name', 'Document'), sortHead('documents', 'used', 'Used in'), sortHead('documents', 'version', 'Version'), sortHead('documents', 'updated', 'Updated')], docs.map(d => { const u = usedIn(d.id);
      return row(DCOLS, ['<div class="doc-cell">' + docIcon(d) + '<div><button type="button" class="item-link" data-doc="' + d.id + '">' + E(d.name) + '</button><small class="row-sub">' + (f === 'all' ? E(folderOf(d.folder).name) + ' · ' : '') + E(d.type) + ' · ' + ver(d).size + '</small>' + offlineTag(d) + '</div></div>',
        u.map(([k, x]) => k === 'room' ? '<button type="button" class="used-chip" data-room="' + x.id + '">' + i15(I.rooms) + E(x.name) + '</button>' : '<button type="button" class="used-chip" data-update="' + x.id + '">' + i15(I.updates) + E(x.title) + '</button>').join('') || '<span class="muted">—</span>', 'v' + ver(d).n, when(ver(d).date) + '<small class="row-sub">' + E(ver(d).by) + '</small>']); }), 760, '', D.documents.length ? '' : 'No documents yet. Upload your deck, financials and the rest; rooms and updates use them from here.') + '</div></div>';
}
function docDrawer(id) {
  const d = doc(id), u = usedIn(id), rooms = u.filter(x => x[0] === 'room');
  drawer(E(d.name), '<div class="doc-head">' + docIcon(d) + '<span>' + E(d.type) + ' · v' + ver(d).n + ' · ' + ver(d).size + '</span>' + offlineTag(d) + '</div>' + (viewable(d) ? '' : '<p class="small-note">' + E(d.type) + ' files cannot be viewed online, so in a data room people can only download it. For view only, upload a PDF version.</p>') +
    '<label class="field">Name<input id="doc-name" value="' + E(d.name) + '"></label><label class="field">Folder<select id="doc-folder">' + D.folders.map(f => '<option value="' + f.id + '"' + (d.folder === f.id ? ' selected' : '') + '>' + E(f.name) + '</option>').join('') + '</select></label>' +
    '<h3 class="sub-h">Versions</h3><div class="versions">' + [...d.versions].reverse().map((v, i) => '<div class="ver-row"><strong>v' + v.n + '</strong>' + meta(v.by, v.date) + '<small class="muted">' + v.size + (i ? '' : ' · current') + '</small></div>').join('') + '</div>' +
    '<label class="file-btn">' + i15(I.upload) + ' Upload a new version<input type="file" data-new-version="' + id + '" hidden></label>' + (rooms.length ? '<small class="muted field-hint">People in ' + rooms.map(x => E(x[1].name)).join(', ') + ' see the new version at once. You choose whether to email them.</small>' : '') +
    '<h3 class="sub-h">Used in</h3>' + (u.length ? u.map(([k, x]) => '<div class="ver-row">' + i15(k === 'room' ? I.rooms : I.updates) + (k === 'room' ? '<button type="button" class="item-link" data-room="' + x.id + '">' + E(x.name) + '</button>' : '<button type="button" class="item-link" data-update="' + x.id + '">' + E(x.title) + '</button>') + '</div>').join('') : '<p class="muted">Not in any room or update.</p>') +
    '<p class="small-note">' + (rooms.length ? 'To delete it, remove it from ' + rooms.map(x => E(x[1].name)).join(' and ') + ' first.' : link('Delete document', 'data-delete-doc="' + id + '"')) + '</p>', '<button type="button" class="primary" data-save-doc="' + id + '">Save</button>');
}
const fileType = n => /\.pdf$/i.test(n) ? 'PDF' : /\.(png|jpe?g|gif|webp)$/i.test(n) ? 'Image' : /\.(docx?|rtf)$/i.test(n) ? 'Word' : /\.(xlsx?|csv)$/i.test(n) ? 'Excel' : /\.(pptx?|key)$/i.test(n) ? 'PowerPoint' : /\.html?$/i.test(n) ? 'HTML' : 'PDF';
const fileSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function uploadDrawer() {
  const fs = D.folders.filter(f => !f.system), cur = fs.find(f => f.id === S.folder) || fs[0];
  drawer('Upload documents', '<label class="field">Folder<select id="up-folder">' + (fs.length ? fs.map(f => '<option value="' + f.id + '"' + (f === cur ? ' selected' : '') + '>' + E(f.name) + '</option>').join('') : '<option value="">General (new folder)</option>') + '</select></label>' +
    '<label class="file-btn big">' + i15(I.upload) + ' Choose files<input type="file" multiple data-upload hidden></label>' +
    '<small class="muted field-hint">PDF and images open in the browser viewer. Word, Excel, PowerPoint and HTML files cannot be viewed online: in a data room, people can only download them.</small>' +
    aiNote('sort your library into folders, or name and file what you upload', 'Look at the documents in my TrialAgents Fundraise library and suggest a folder structure for a biotech data room. Move them once I approve.'));
}
function addDocs(files, folder) {
  return [...files].map(f => { const d = {id: 'd' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4), folder: folder || 'f1', name: f.name.replace(/\.[^.]+$/, ''), type: fileType(f.name), versions: [{n: 1, size: fileSize(f.size), by: D.user.name, date: D.today}]}; D.documents.push(d); return d; });
}

/* ---------- Data rooms ---------- */
const RCOLS = 'grid-template-columns: minmax(240px, 2fr) 110px 150px 150px minmax(160px, 1.2fr) 110px;';
const roomShares = r => D.shares.filter(s => s.room === r.id);
const roomQs = r => D.questions.filter(q => q.room === r.id);
// What changed in a room since people were last told: documents added or with a new version.
const roomChanges = r => r.items.map(i => { const d = doc(i.doc); return (i.added || '') > r.notifiedAt ? ['Added', d] : ver(d).date > r.notifiedAt && d.versions.length > 1 ? ['New version', d] : null; }).filter(Boolean);
const ROOM_KEYS = {name: r => r.name, docs: r => r.items.length, people: r => roomShares(r).filter(isOpen).length, opened: r => roomShares(r).filter(s => s.opened).length, last: r => roomShares(r).map(s => s.last).filter(Boolean).sort().pop(), questions: r => roomQs(r).filter(x => !x.answer).length || null};
function renderRooms() {
  return title('Data rooms', '<button type="button" class="primary" data-new-room>＋ New room</button>', 'Each room is a set of documents from your library, shared with people for a limited time.') +
    list(RCOLS, [sortHead('rooms', 'name', 'Room'), sortHead('rooms', 'docs', 'Documents'), sortHead('rooms', 'people', 'People with access'), sortHead('rooms', 'opened', 'Opened'), sortHead('rooms', 'last', 'Last activity'), sortHead('rooms', 'questions', 'Questions')], sortRows('rooms', D.rooms, ROOM_KEYS).map(r => { const sh = roomShares(r), open = sh.filter(isOpen), last = sh.map(s => s.last).filter(Boolean).sort().pop(), q = roomQs(r).filter(x => !x.answer).length;
      return row(RCOLS, ['<button type="button" class="item-link" data-room="' + r.id + '">' + E(r.name) + '</button><small class="row-sub">' + [r.closed ? 'Closed' : '', r.cda ? 'CDA required' : '', r.settings.watermark ? 'Watermark' : ''].filter(Boolean).join(' · ') + '</small>',
        String(r.items.length), String(open.length), sh.filter(s => s.opened).length + ' of ' + sh.length, last ? when(last) : '<span class="muted">—</span>', q ? tag(q + ' open', 'warn') : '<span class="muted">—</span>'], r.closed ? 'is-closed' : ''); }), 900, '', 'No data rooms yet. Create one from documents in your library.');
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
function roomDocs(r) {
  const cdaDoc = r.cda && doc(r.cda);
  const cda = r.cda ? '<section class="panel cda-card"><div class="pad"><span class="kind" style="--k:' + KIND.cda[0] + '">' + icon(I.sign, 1.9) + '</span><div><strong>CDA: ' + E(cdaDoc.name) + '</strong><small class="row-sub">Documents marked “Only after CDA signature” open once you confirm the signed CDA.</small></div></div></section>'
    : '<p class="small-note">No CDA for this room. ' + link('Require a CDA', 'data-room-tab="setup"') + '</p>';
  const groups = D.folders.map(f => [f, r.items.filter(i => doc(i.doc).folder === f.id)]).filter(([, is]) => is.length);
  const ICOLS = 'grid-template-columns: minmax(260px, 2.4fr) ' + (r.cda ? '180px ' : '') + '120px 110px 44px;';
  return cda + groups.map(([f, is]) => { const w = is.filter(i => i.wait).length;
    return '<h3 class="group-h">' + i15(I.folder) + E(f.name) + ' <small class="muted">' + is.length + '</small>' + (r.cda ? '<span class="group-acts"><small class="muted">' + w + ' of ' + is.length + ' only after CDA signature ·</small>' + link('All', 'data-wait-folder="' + r.id + '|' + f.id + '|1" aria-label="Every document in ' + E(f.name) + ' only after CDA signature"') + link('None', 'data-wait-folder="' + r.id + '|' + f.id + '|0" aria-label="No document in ' + E(f.name) + ' waits for CDA signature"') + '</span>' : '') + '</h3>' +
    list(ICOLS, [sortHead('roomdocs', 'name', 'Document'), ...(r.cda ? [sortHead('roomdocs', 'wait', 'After CDA signature')] : []), sortHead('roomdocs', 'download', 'Download'), sortHead('roomdocs', 'version', 'Version'), ''], sortRows('roomdocs', is, RD_KEYS).map(i => { const d = doc(i.doc);
      return row(ICOLS, ['<div class="doc-cell">' + docIcon(d) + '<div><button type="button" class="item-link" data-doc="' + d.id + '">' + E(d.name) + '</button><small class="row-sub">' + E(d.type) + ' · ' + ver(d).size + '</small>' + offlineTag(d) + '</div></div>',
        ...(r.cda ? [sw('data-item-wait="' + r.id + '|' + d.id + '"', i.wait, '<span class="sr">Only available after CDA signature</span>')] : []), sw('data-item-download="' + r.id + '|' + d.id + '"', i.download, '<span class="sr">Download</span>'),
        'v' + ver(d).n + (ver(d).date > r.notifiedAt && d.versions.length > 1 ? ' ' + tag('New', 'info') : ''), '<button type="button" class="icon-btn" data-item-remove="' + r.id + '|' + d.id + '" aria-label="Remove ' + E(d.name) + ' from the room">' + i15(I.x) + '</button>']); }), 640); }).join('') +
    '<p class="small-note">Download off means view only, in the browser. Files that can’t be viewed online must stay downloadable.</p>' +
    '<div class="btn-row"><button type="button" data-add-docs="' + r.id + '">＋ Add documents</button></div>';
}
function addDocsDrawer(rid) {
  const r = room(rid), has = new Set(r.items.map(i => i.doc));
  drawer('Add documents · ' + E(r.name), '<label class="file-btn big">' + i15(I.upload) + ' Upload from your computer<input type="file" multiple data-room-upload="' + rid + '" hidden></label><small class="muted field-hint">Uploads go to your library too.</small>' +
    D.folders.filter(f => !f.system).map(f => { const ds = D.documents.filter(d => d.folder === f.id && !has.has(d.id)); return ds.length ? '<div class="pick-group"><small class="muted">' + E(f.name) + '</small>' + ds.map(d => '<label class="toggle doc-pick"><input type="checkbox" data-pick-doc="' + d.id + '"> ' + docIcon(d) + ' ' + E(d.name) + ' <small class="muted">v' + ver(d).n + '</small>' + offlineTag(d) + '</label>').join('') + '</div>' : ''; }).join('') +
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
      r.cda ? (cda ? cdaTag(cdaStatus(cda)) : tag('Not sent')) + (cda && cda.returned && !cda.final ? '<br>' + link('Confirm', 'data-cda-final="' + key + '"') : !cda?.final ? '<br>' + link('Mark final', 'data-cda-final="' + key + '"') : '') : when(s.from),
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
  return '<form class="setup-form" data-room-settings="' + r.id + '">' + panel('Room', '<div class="pad">' + f('Name', '<input name="name" value="' + E(r.name) + '">') + f('Welcome message', '<textarea name="welcome" rows="3">' + E(r.welcome) + '</textarea>', 'Shown at the top of the room.') + '</div>') +
    panel('Access', '<div class="pad">' +
      f('Default access', '<select name="days">' + [7, 14, 30, 60, 90, 180].map(n => '<option value="' + n + '"' + (s.accessDays === n ? ' selected' : '') + '>' + n + ' days</option>').join('') + '</select>', 'You can pick another end date for each share, and extend it. People sign in with a code sent to their email, or a TrialAgents account under that email.') +
      f('CDA', cdaPicker('name="cda"', r.cda), 'The CDA people download, sign and upload. Leave empty for no CDA. Mark the documents that are only available after CDA signature on the Documents tab.') + '</div>') +
    panel('Protection', '<div class="pad">' + sw('name="downloads"', s.downloads, 'New documents can be downloaded <small class="muted">(each document has its own Download switch)</small>') + sw('name="watermark"', s.watermark, 'Watermark pages with the viewer’s name, email and date') + sw('name="colleagues"', s.colleagues, 'Let people add colleagues from their organisation') + '</div>') +
    '<div class="btn-row"><button type="submit" class="primary">Save settings</button></div></form><p class="small-note">' + link('Delete room', 'data-delete-room="' + r.id + '"') + '</p>';
}
// The CDA: type to search your documents, or open the list. Signed CDAs (Documents › CDAs) are not offered.
const cdaChoices = () => D.documents.filter(d => d.folder !== 'fcda');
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
  if (!paid()) return planGate('Sharing data rooms needs Premium.');
  const rooms = D.rooms.filter(r => !r.closed); rid = rid || rooms[0].id;
  if (!S.aud || S.aud.mode !== 'room' || S.aud.id !== rid) startAudience('room', rid, preset || S.aud, {until: addDays(D.today, room(rid).settings.accessDays), message: S.aud?.msgEdited ? S.aud.message : roomMsg(room(rid)), msgEdited: !!S.aud?.msgEdited});
  const a = S.aud, r = room(rid);
  drawer('Share a data room', (preset || S.pickRoom ? '<label class="field">Room<select data-share-pick>' + rooms.map(x => '<option value="' + x.id + '"' + (x.id === rid ? ' selected' : '') + '>' + E(x.name) + '</option>').join('') + '</select></label>' : '<p class="drawer-lead"><strong>' + E(r.name) + '</strong> · ' + plural(r.items.length, 'document') + (r.cda ? ' · CDA required' : '') + '</p>') +
    audienceBlock() + '<label class="field">Access until<input type="date" id="share-until" value="' + a.until + '" min="' + addDays(D.today, 1) + '"></label><small class="muted field-hint">' + r.settings.accessDays + ' days from today by default. Heads-up emails go 3 days and 1 day before. You can extend it any time.</small>' +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(a.message) + '</textarea></label>' + greetHint +
    '<div class="mail-actions">' + previewLink('roomShared') + '</div>' + fromLine(), goButton('Share with'));
  S.pickRoom = !!(preset || S.pickRoom);
}
function doShare() {
  const a = S.aud, r = room(a.id), until = $('#share-until').value || a.until, to = recipients(a).to.filter(c => !openShare(r.id, c.id));
  for (const c of to) {
    const old = D.shares.find(s => s.room === r.id && s.contact === c.id);
    if (old) Object.assign(old, {revoked: null, ends: until, from: D.today, by: D.user.name}); else D.shares.push({id: 's' + Date.now().toString(36).slice(-4) + c.id, room: r.id, contact: c.id, by: D.user.name, from: D.today, ends: until, opened: null, last: null, visits: 0});
    if (r.cda && !cdaFor(c)) D.cdas.push({...AX.cdaKey(c), sent: D.today, downloaded: null, returned: null, final: null});
  }
  D.log.unshift([D.today, D.user.name, 'App', 'Room', 'Shared ' + r.name + ' with ' + plural(to.length, 'person', 'people') + ' until ' + day(until)]);
  S.aud = null; S.pickRoom = false; closeDrawer(); go({view: 'room', roomId: r.id, roomTab: 'people'}); notify('Shared with ' + plural(to.length, 'person', 'people') + '. Example data: no email leaves the prototype.');
}
function extendDrawer(sid) {
  const s = D.shares.find(x => x.id === sid), c = contact(s.contact), r = room(s.room), again = !isOpen(s), base = s.ends > D.today ? s.ends : D.today;
  drawer((again ? 'Share again · ' : 'Extend access · ') + E(nameOf(c)), '<p class="drawer-lead">' + E(r.name) + ' · ' + (s.revoked ? 'revoked ' + day(s.revoked) : (s.ends < D.today ? 'ended ' : 'until ') + dayY(s.ends)) + '</p>' +
    '<div class="preset-row">' + [7, 14, 30].map(n => '<button type="button" data-ext-preset="' + addDays(base, n) + '">+' + n + ' days</button>').join('') + '</div><label class="field">New end date<input type="date" id="ext-date" value="' + addDays(base, again ? r.settings.accessDays : 14) + '" min="' + addDays(D.today, 1) + '"></label>' +
    '<label class="toggle outcome-opt"><input type="checkbox" id="ext-email" checked> Email ' + E(c.first) + ' the new date</label>' + previewLink(again ? 'roomShared' : 'accessExtended'), '<button type="button" class="primary" data-ext-save="' + sid + '">' + (again ? 'Share again' : 'Extend') + '</button>');
}
function revokeDrawer(sid) {
  const s = D.shares.find(x => x.id === sid), c = contact(s.contact);
  drawer('Revoke access · ' + E(nameOf(c)), '<p class="drawer-lead">' + E(nameOf(c)) + ' can no longer open ' + E(room(s.room).name) + ', from now. Their activity stays here. You can share again later.</p><label class="toggle outcome-opt"><input type="checkbox" id="rev-email"> Tell ' + E(c.first) + ' by email</label>' + previewLink('accessRevoked'), '<button type="button" class="primary danger" data-rev-save="' + sid + '">Revoke</button>');
}
function remindDrawer(sid) {
  if (!paid()) return planGate('Reminders email contacts, so they need Premium.');
  const s = D.shares.find(x => x.id === sid), c = contact(s.contact), r = room(s.room), cda = accessOf(s) === 'CDA pending';
  drawer('Remind · ' + E(nameOf(c)), '<p class="drawer-lead">' + (cda ? 'The CDA for ' + E(c.org ? orgName(c) : nameOf(c)) + ' is ' + E((cdaStatus(cdaFor(c)) || 'not sent').toLowerCase()) + '. Some documents are only available after CDA signature.' : E(c.first) + ' has not opened ' + E(r.name) + ' yet.') + '</p>' +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(cda ? draftMsg('A reminder that some documents in our ' + r.name + ' data room are available after CDA signature. You can download the CDA and upload the signed copy in the room.') : draftMsg('A reminder that our ' + r.name + ' data room is open to you until ' + dayY(s.ends) + '.')) + '</textarea></label>' + greetHint + previewLink(cda ? 'roomCdaReminder' : 'roomReminder') + fromLine() +
    (cda ? '<p class="small-note">CDA reminders also go automatically ' + D.settings.cdaRemindDays + ' days after sharing. Settings › App.</p>' : ''), '<button type="button" class="primary" data-remind-send="' + sid + '">Send reminder</button>');
}
function closeRoomDrawer(rid) {
  const r = room(rid), n = roomShares(r).filter(isOpen).length;
  drawer('Close ' + E(r.name), '<p class="drawer-lead">Nobody can open the room, from now. ' + plural(n, 'person', 'people') + ' lose access. Documents, activity and questions stay here, and you can reopen it.</p><label class="toggle outcome-opt"><input type="checkbox" id="close-email" checked> Tell them by email</label>' + previewLink('roomClosed'), '<button type="button" class="primary danger" data-close-save="' + rid + '">Close room</button>');
}
function notifyDrawer(rid) {
  if (!paid()) return planGate('Telling people about changes emails them, so it needs Premium.');
  const r = room(rid), ch = roomChanges(r), people = roomShares(r).filter(isOpen);
  drawer('Tell people what changed · ' + E(r.name), '<h3 class="sub-h">Changes</h3>' + ch.map(([k, d], i) => '<label class="toggle"><input type="checkbox" data-change="' + i + '" checked> ' + E(d.name) + ' <small class="muted">' + k.toLowerCase() + (k === 'New version' ? ' · v' + ver(d).n : '') + '</small></label>').join('') +
    '<h3 class="sub-h">To</h3>' + people.map(s => { const c = contact(s.contact), lock = accessOf(s) === 'CDA pending'; return '<label class="toggle"><input type="checkbox" data-notify-to="' + s.id + '" checked> ' + E(nameOf(c)) + ' <small class="muted">' + (c.org ? E(orgName(c)) : '') + (lock ? ' · CDA pending: documents marked after CDA signature stay closed' : '') + '</small></label>'; }).join('') +
    '<label class="field">Message<textarea rows="6" id="aud-msg">' + E(draftMsg('We have updated our ' + r.name + ' data room. What is new is listed below.')) + '</textarea></label>' + greetHint + previewLink('roomUpdated') + fromLine(), '<button type="button" class="primary" data-notify-send="' + rid + '">Send</button>');
}
// CDA: per organisation (or an individual contact). Only a person marks it final; an assistant can when the user asks.
function cdaFinalDrawer(key) {
  const o = org(key), c = o ? null : contact(key), name = o ? o.name : nameOf(c), rec = D.cdas.find(x => o ? x.org === key : x.contact === key) || {sent: null};
  const waiting = D.shares.filter(s => isOpen(s) && (o ? contact(s.contact).org === key : s.contact === key) && accessOf(s) === 'CDA pending');
  const file = rec.returned ? (rec.returned.doc ? doc(rec.returned.doc).name : rec.returned.file) : null;
  drawer('Confirm the CDA · ' + E(name), cdaSteps(rec, true) + (file ? '<h3 class="sub-h">Signed copy</h3><div class="files"><span class="file-chip">' + i15(I.file) + '<span>' + E(file) + '</span><small>uploaded by ' + E(rec.returned.by) + ' · ' + day(rec.returned.date) + '</small></span></div><small class="muted field-hint">Saved to Documents › CDAs when you confirm.</small>'
    : '<div class="banner info"><span>No signed copy uploaded. You can still mark it final, for example when it was signed outside the app.</span></div><label class="file-btn">' + i15(I.upload) + ' Upload the signed copy <small class="muted">(optional)</small><input type="file" id="cda-file" hidden></label>') +
    '<label class="field">Note <small class="muted">(optional, kept in the log)</small><input id="cda-note" placeholder="e.g. Signed outside the app on 2 Dec"></label>' +
    (waiting.length ? '<label class="toggle outcome-opt"><input type="checkbox" id="cda-email" checked> Email ' + E(waiting.map(s => contact(s.contact).first).join(', ')) + ' that ' + E([...new Set(waiting.map(s => room(s.room).name))].join(' and ')) + ' is fully open</label>' + previewLink('roomCdaFinal') : '') +
    '<p class="small-note">It counts for every room shared with ' + E(name) + '. You can undo it from their panel.</p>', '<button type="button" class="primary" data-cda-save="' + key + '">Mark final</button>');
}
