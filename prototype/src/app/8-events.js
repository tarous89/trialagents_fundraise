/* ---------- Render and navigation ---------- */
function render() {
  document.body.classList.toggle('viewer-mode', S.surface === 'viewer');
  renderHeader();
  if (S.surface === 'viewer') { $('#rail').innerHTML = ''; $('#app').innerHTML = renderViewer(); return; }
  renderRail();
  const views = {overview: renderOverview, investors: renderInvestors, updates: renderUpdates, update: () => upd(S.updateId) ? renderUpdate(upd(S.updateId)) : renderUpdates(), rooms: renderRooms, room: () => room(S.roomId) ? renderRoom(room(S.roomId)) : renderRooms(), documents: renderDocuments, settings: renderSettings};
  $('#app').innerHTML = (views[S.view] || renderOverview)();
  try { history.replaceState(null, '', '#' + hashOf()); } catch {}
}
function go(patch) { closePop(); Object.assign(S, patch); if (patch.view && patch.view !== 'investors') S.sel = []; render(); $('#app').scrollTop = 0; window.scrollTo(0, 0); }
const hashOf = () => S.surface === 'viewer' ? 'viewer-' + S.viewer.share : S.view === 'update' ? 'update-' + S.updateId : S.view === 'room' ? 'room-' + S.roomId + '-' + S.roomTab : S.view === 'settings' ? 'setup-' + S.settingsTab.toLowerCase() : S.view === 'investors' && S.inv === 'contacts' ? 'contacts' : S.view;
const newId = pre => pre + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4);
const log = (action, text) => D.log.unshift([D.today, D.user.name, 'App', action, text]);
// The organisation or contact panel stays open while you change things in it.
function refreshPanel() { if (!$('#drawer').open || !S.panel) return; const panel = S.panel, [k, id] = panel, top = $('#drawer').scrollTop; (k === 'org' ? orgDrawer : contactDrawer)(id); S.panel = panel; $('#drawer').scrollTop = top; }
const openOrg = id => { orgDrawer(id); S.panel = ['org', id]; };
const openContact = id => { contactDrawer(id); S.panel = ['contact', id]; };
const ensureFolder = name => D.folders.find(f => f.name === name) || (D.folders.splice(D.folders.length - 1, 0, {id: newId('f'), name}), D.folders.find(f => f.name === name));
const selection = () => { const ids = S.sel; return S.inv === 'orgs' ? {orgs: ids} : {contacts: ids}; };
const inputDrawer = (heading, label, value, okLabel, fn) => ask(heading, '<label class="field">' + label + '<input id="ask-input" value="' + E(value || '') + '"></label>', okLabel, () => { const v = $('#ask-input').value.trim(); if (v) fn(v); });

/* ---------- Clicks ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button, a[data-handoff], [data-folder]'); if (!b || b.closest('#popover') || b.closest('#ask')) return;
  const d = b.dataset;
  if (b.tagName === 'A') e.preventDefault();
  if (d.close != null) return closeDrawer();
  if (d.done != null) { closeDrawer(); return notify(d.done); }
  if (d.handoff) return handoff(d.handoff, d.prompt);
  if (d.nav) { closeDrawer(); return go({view: d.nav}); }
  if (d.emailPreview) return emailPreview(d.emailPreview);
  // Overview, panels and links
  if (d.org) { if (S.surface !== 'team') return; return openOrg(d.org); }
  if (d.contact) return openContact(d.contact);
  if (d.update) { closeDrawer(); return go({view: 'update', updateId: d.update}); }
  if (d.room) { closeDrawer(); return go({view: 'room', roomId: d.room, roomTab: 'documents'}); }
  if (d.doc) return docDrawer(d.doc);
  if (d.gotoQuestion) { const q = D.questions.find(x => x.id === d.gotoQuestion); go({view: 'room', roomId: q.room, roomTab: 'questions'}); setTimeout(() => { $('#q-' + q.id)?.scrollIntoView({block: 'center'}); $('#ans-' + q.id)?.focus(); }); return; }
  if (d.newUpdate != null) return newUpdateDrawer();
  if (d.newUpdateSave != null) { const title_ = $('#nu-title').value.trim(), labels = $$('[data-nu-label]').filter(x => x.checked).map(x => x.dataset.nuLabel); closeDrawer(); const u = newUpdate(null, false); Object.assign(u, {title: title_, labels}); go({view: 'update', updateId: u.id}); return setTimeout(() => $(title_ ? '[data-upd-body]' : '[data-upd-title]')?.focus()); }
  if (d.editStatuses) { closePop(); return listDrawer(d.editStatuses); }
  if (d.editLabels != null) return listDrawer('label');
  if (d.editSegments != null) return editSegmentsDrawer();
  // Investors
  if (d.inv) return go({inv: d.inv, sel: [], f: {...S.f, status: ''}});
  if (d.layout) return go({layout: d.layout});
  if (d.fReset != null) return go({f: {q: '', status: '', segment: '', type: '', owner: ''}});
  if (d.statusPick) { const [k, id] = d.statusPick.split('|'); return statusPopover(b, k, [id]); }
  if (d.segCell) { const [k, id] = d.segCell.split('|'); return segPopover(b, k, id); }
  if (d.sort) { const [tb, k] = d.sort.split('|'), cur = S.sort[tb]; S.sort[tb] = [k, cur && cur[0] === k ? -cur[1] : 1]; return render(); }
  if (d.bulk) {
    const kind = S.inv === 'orgs' ? 'org' : 'contact';
    if (d.bulk === 'clear') return go({sel: []});
    if (d.bulk === 'status') return statusPopover(b, kind, S.sel);
    if (d.bulk === 'segment') return kind === 'org' ? segmentDrawer(S.sel, []) : segmentDrawer([], S.sel);
    if (d.bulk === 'share') return shareDrawer(null, selection());
    if (d.bulk === 'update') return chooseUpdateDrawer(selection());
    if (d.bulk === 'owner') return drawer('Set owner · ' + plural(S.sel.length, 'organisation'), '<label class="field">Owner<select id="bulk-owner">' + D.team.map(m => '<option value="' + m.id + '">' + E(m.name) + '</option>').join('') + '</select></label><p class="small-note">The owner gets the next-step reminders, if they keep that email on.</p>', '<button type="button" class="primary" data-bulk-owner>Set owner</button>');
  }
  if (d.bulkOwner != null) { S.sel.forEach(id => org(id).owner = $('#bulk-owner').value); closeDrawer(); notify('Owner set.'); return go({sel: []}); }
  if (d.segPick) return;
  if (d.segWhole) { S.segDraft.fresh = $('#seg-new')?.value || ''; S.segDraft.orgs[d.segWhole].whole = d.v === 'whole'; return drawSegments(); }
  if (d.segSave != null) return saveSegments();
  if (d.segDelete) { const g = D.segments.find(x => x.id === d.segDelete); return ask('Delete ' + E(g.name) + '?', '<p>Nobody is deleted; they just leave the segment.</p>', 'Delete', () => { D.segments.splice(D.segments.indexOf(g), 1); editSegmentsDrawer(); render(); }); }
  if (d.segEdits != null) return saveSegmentEdits();
  if (d.liMove) { const [k, id, n] = d.liMove.split('|'); return listChange(k, id, 'move', +n); }
  if (d.liDelete) { const [k, id] = d.liDelete.split('|'); return listDelete(k, id); }
  if (d.newInvestor != null) { const [tab, oid] = d.newInvestor.split('|'); S.returnTo = S.panel; S.addOid = oid || ''; return addInvestorDrawer(tab || 'org', oid); }
  if (d.addTab) { const r = S.returnTo; addInvestorDrawer(d.addTab, S.addOid); S.returnTo = r; return; }
  if (d.saveOrg != null) {
    const name = $('#no-name').value.trim(); if (!name) return notify('Give the organisation a name.');
    const o = {id: newId('o'), name, type: $('#no-type').value, website: $('#no-web').value, location: $('#no-loc').value, focus: $('#no-focus').value, statuses: $('#no-status').value ? [$('#no-status').value] : [], owner: D.user.id, next: null, notes: [], files: [], created: D.today}; D.orgs.push(o);
    if ($('#no-cf').value.trim()) D.contacts.push({id: newId('c'), org: o.id, first: $('#no-cf').value.trim(), last: $('#no-cl').value.trim(), title: $('#no-ct').value, email: $('#no-ce').value, phone: '', statuses: []});
    log('Organisation', 'Added ' + name); closeDrawer(); go({view: 'investors', inv: 'orgs'}); return setTimeout(() => openOrg(o.id), 50);
  }
  if (d.saveContact != null) {
    if (!$('#nc-f').value.trim()) return notify('Add a first name.');
    const vals = {first: $('#nc-f').value.trim(), last: $('#nc-l').value.trim(), title: $('#nc-t').value, email: $('#nc-e').value.trim(), org: $('#nc-o').value, phone: $('#nc-p').value};
    const c = {id: newId('c'), statuses: [], ...vals}; D.contacts.push(c); log('Contact', 'Added ' + nameOf(c));
    render(); const r = S.returnTo; S.returnTo = null; return r && r[0] === 'org' && c.org === r[1] ? openOrg(r[1]) : openContact(c.id);
  }
  if (d.note) { const t = $('#note-text').value.trim(); if (!t) return; org(d.note).notes.unshift({text: t, by: D.user.name, date: D.today}); return refreshPanel(); }
  if (d.archiveOrg) { const o = org(d.archiveOrg); return ask('Archive ' + E(o.name) + '?', '<p>It leaves your lists, segments keep it, and its history stays. Open shares are not revoked.</p>', 'Archive', () => { o.archived = true; closeDrawer(); render(); notify(o.name + ' archived.'); }); }
  if (d.archiveContact) { const c = contact(d.archiveContact); return ask('Archive ' + E(nameOf(c)) + '?', '<p>They no longer get updates sent to their segments. Their history stays.</p>', 'Archive', () => { c.archived = true; closeDrawer(); render(); notify(nameOf(c) + ' archived.'); }); }
  if (d.shareTo) { const [k, id] = d.shareTo.split('|'); return shareDrawer(null, k === 'org' ? {orgs: [id]} : {contacts: [id]}); }
  if (d.updateTo) { const [k, id] = d.updateTo.split('|'); return chooseUpdateDrawer(k === 'org' ? {orgs: [id]} : {contacts: [id]}); }
  if (d.recordTo) { const [k, id] = d.recordTo.split('|'), u = newUpdate(k === 'org' ? {orgs: [id]} : {contacts: [id]}, false); u.temp = true; u.labels = D.labels.filter(l => l.name === 'Meeting').map(l => l.id); return recordDrawer(u.id); }
  if (d.cdaFinal) { if (!paid()) return planGate('Confirming CDAs is part of sharing rooms, so it needs Premium.'); return cdaFinalDrawer(d.cdaFinal); }
  if (d.cdaUndo) { const rec = D.cdas.find(x => x.org === d.cdaUndo || x.contact === d.cdaUndo); return ask('Undo the final CDA?', '<p>Documents marked “Only after CDA signature” close again for them until you mark it final.</p>', 'Undo', () => { rec.final = null; log('CDA', 'Undid the final CDA of ' + cdaHolder(rec)); render(); refreshPanel(); }); }
  if (d.cdaSave) {
    const key = d.cdaSave, o = org(key); let rec = D.cdas.find(x => o ? x.org === key : x.contact === key);
    if (!rec) { rec = {...(o ? {org: key} : {contact: key}), sent: null, downloaded: null, returned: null}; D.cdas.push(rec); }
    const up = $('#cda-file')?.files?.[0], note = $('#cda-note').value.trim();
    if (up) { const [doc_] = addDocs([up], 'fcda'); rec.returned = {date: D.today, by: D.user.name, doc: doc_.id}; }
    else if (rec.returned?.file) { const [doc_] = addDocs([{name: rec.returned.file, size: 240000}], 'fcda'); rec.returned.doc = doc_.id; delete rec.returned.file; }
    rec.final = {date: D.today, by: D.user.name, ...(note ? {note} : {})}; log('CDA', 'Marked the CDA of ' + cdaHolder(rec) + ' final' + (note ? ' · ' + note : ''));
    closeDrawer(); render(); return notify('CDA final. ' + ($('#cda-email')?.checked ? 'They are told the room is fully open.' : 'Everything is open to them.'));
  }
  // Updates
  if (d.ufState != null) return go({uf: {...S.uf, state: d.ufState}});
  if (d.labelToggle) { const [uid, l] = d.labelToggle.split('|'), u = upd(uid); u.labels = u.labels.includes(l) ? u.labels.filter(x => x !== l) : [...u.labels, l]; return render(); }
  if (d.rt) { const [cmd, arg] = d.rt.split('|'); $('[data-upd-body]')?.focus(); if (cmd === 'createLink') { const sel = getSelection(), range = sel.rangeCount ? sel.getRangeAt(0) : null; return inputDrawer('Add a link', 'Address', 'https://', 'Add link', url => { $('[data-upd-body]').focus(); if (range) { sel.removeAllRanges(); sel.addRange(range); } document.execCommand('createLink', false, url); saveBody(); }); } document.execCommand(cmd, false, arg ? '<' + arg + '>' : null); return saveBody(); }
  if (d.updFiles) return filesDrawer(d.updFiles);
  if (d.updFilesSave) { const u = upd(d.updFilesSave), picked = $$('[data-pick-doc]').filter(x => x.checked).map(x => x.dataset.pickDoc); u.files = [...u.files.filter(f => !f.doc || picked.includes(f.doc)), ...picked.filter(id => !u.files.some(f => f.doc === id)).map(id => ({doc: id}))]; closeDrawer(); return render(); }
  if (d.updFileRemove) { const [uid, i] = d.updFileRemove.split('|'); upd(uid).files.splice(+i, 1); return render(); }
  if (d.sendUpdate) return sendUpdateDrawer(d.sendUpdate);
  if (d.recordUpdate) return recordDrawer(d.recordUpdate);
  if (d.resolve) { const [uid, i] = d.resolve.split('|'); upd(uid).comments[+i].resolved = true; return render(); }
  if (d.comment) { const t = $('#comment-text').value.trim(); if (!t) return; upd(d.comment).comments.push({by: D.user.name, date: D.today, text: t, resolved: false}); return render(); }
  if (d.deleteUpdate) return ask('Delete this draft?', '', 'Delete', () => { D.updates = D.updates.filter(u => u.id !== d.deleteUpdate); go({view: 'updates'}); });
  if (d.updRevoke) { const [uid, cid] = d.updRevoke.split('|'), u = upd(uid); return ask('Revoke ' + E(nameOf(contact(cid))) + '’s link?', '<p>View online stops working for them. An email they already have stays in their inbox.</p>', 'Revoke', () => { u.revoked = [...(u.revoked || []), cid]; render(); }); }
  if (d.copyUpdate) { const s = upd(d.copyUpdate), u = newUpdate(s.audience, false); Object.assign(u, {title: 'Copy of ' + s.title, body: s.body, labels: [...s.labels], files: s.files.map(f => ({...f}))}); return go({view: 'update', updateId: u.id}); }
  if (d.pickUpdate != null) {
    const v = $('[name=pick-upd]:checked').value, aud = S.pendingAudience; closeDrawer(); S.sel = [];
    if (v === 'new') return newUpdate(aud);
    const u = upd(v); if (u.state === 'draft') { u.audience = {segments: [...new Set([...u.audience.segments, ...(aud.segments || [])])], orgs: [...new Set([...u.audience.orgs, ...(aud.orgs || [])])], contacts: [...new Set([...u.audience.contacts, ...(aud.contacts || [])])]}; return go({view: 'update', updateId: u.id}); }
    go({view: 'update', updateId: u.id}); startAudience('update', u.id, aud, {inEmail: u.shared.inEmail}); return setTimeout(() => sendUpdateDrawer(u.id), 30);
  }
  // Audience picker
  if (d.audAdd) { const [k, id] = d.audAdd.split('|'); S.aud[k].push(id); S.aud.q = ''; return redrawAudience(true); }
  if (d.audRemove) { const [k, id] = d.audRemove.split('|'); S.aud[k] = S.aud[k].filter(x => x !== id); return redrawAudience(true); }
  if (d.audGo != null) return S.aud.mode === 'room' ? doShare() : S.aud.mode === 'update' ? doSendUpdate() : doRecord();
  // Documents
  if (d.folder) return go({folder: d.folder});
  if (d.newFolder != null) return inputDrawer('New folder', 'Name', '', 'Create', v => { const f = {id: newId('f'), name: v}; D.folders.splice(D.folders.length - 1, 0, f); go({folder: f.id}); });
  if (d.renameFolder) { const f = folderOf(d.renameFolder); return inputDrawer('Rename folder', 'Name', f.name, 'Rename', v => { f.name = v; render(); }); }
  if (d.saveDoc) { const x = doc(d.saveDoc); x.name = $('#doc-name').value.trim() || x.name; x.folder = $('#doc-folder').value; closeDrawer(); render(); return notify('Saved.'); }
  if (d.deleteDoc) return ask('Delete this document?', '<p>All its versions are deleted. Updates that used it lose the file.</p>', 'Delete', () => { D.documents = D.documents.filter(x => x.id !== d.deleteDoc); D.updates.forEach(u => u.files = u.files.filter(f => f.doc !== d.deleteDoc)); closeDrawer(); render(); });
  // Rooms
  if (d.newRoom != null) return newRoomDrawer();
  if (d.saveRoom != null) {
    const name = $('#nr-name').value.trim(); if (!name) return notify('Give the room a name.');
    const from = room($('#nr-from').value), st = D.settings, cda = cdaFromName($('#nr-cda').value);
    if (cda === undefined) return notify('“' + $('#nr-cda').value.trim() + '” is not in your documents. Choose the CDA from the list, or leave it empty.', true);
    const r = {id: newId('r'), name, welcome: from?.welcome || '', created: D.today, settings: from ? {...from.settings} : {downloads: st.downloads, watermark: st.watermark, colleagues: true, accessDays: st.accessDays}, cda: cda || from?.cda || null, items: from ? from.items.map(i => ({...i})) : [], notifiedAt: D.today};
    D.rooms.push(r); log('Room', 'Created ' + name); closeDrawer(); return go({view: 'room', roomId: r.id, roomTab: 'documents'});
  }
  if (d.roomTab) { closeDrawer(); return go({roomTab: d.roomTab}); }
  if (d.previewRoom) return previewPicker(d.previewRoom);
  if (d.previewAs) return startPreview(d.previewAs);
  if (d.shareRoom) return shareDrawer(d.shareRoom);
  if (d.notifyRoom) return notifyDrawer(d.notifyRoom);
  if (d.notifySend) { const r = room(d.notifySend), n = $$('[data-notify-to]').filter(x => x.checked).length; r.notifiedAt = D.today; log('Room', 'Told ' + plural(n, 'person', 'people') + ' what changed in ' + r.name); closeDrawer(); render(); return notify('Sent to ' + plural(n, 'person', 'people') + '. Example data: no email leaves the prototype.'); }
  if (d.waitFolder) { const [rid, fid, v] = d.waitFolder.split('|'); room(rid).items.filter(i => doc(i.doc).folder === fid).forEach(i => i.wait = v === '1'); return render(); }
  if (d.itemRemove) { const [rid, did] = d.itemRemove.split('|'), r = room(rid); r.items = r.items.filter(i => i.doc !== did); render(); return notify(doc(did).name + ' removed from ' + r.name + '. It stays in Documents.'); }
  if (d.addDocs) return addDocsDrawer(d.addDocs);
  if (d.addDocsSave) { const r = room(d.addDocsSave), ids = $$('[data-pick-doc]').filter(x => x.checked).map(x => x.dataset.pickDoc); if (!addToRoom(r, ids.map(doc))) return; closeDrawer(); render(); return notify(plural(ids.length, 'document') + ' added.'); }
  if (d.uploadDocs != null) return uploadDrawer();
  if (d.extend) return extendDrawer(d.extend);
  if (d.extPreset) { $('#ext-date').value = d.extPreset; return; }
  if (d.extSave) { if (!paid()) return planGate('Extending access emails the contact, so it needs Premium.'); const s = D.shares.find(x => x.id === d.extSave); s.ends = $('#ext-date').value; s.revoked = null; s.extended = D.today; log('Room', 'Access of ' + nameOf(contact(s.contact)) + ' to ' + room(s.room).name + ' until ' + day(s.ends)); closeDrawer(); render(); return notify('Access until ' + dayY(s.ends) + '.'); }
  if (d.revoke) return revokeDrawer(d.revoke);
  if (d.revSave) { const s = D.shares.find(x => x.id === d.revSave); s.revoked = D.today; log('Room', 'Revoked ' + nameOf(contact(s.contact)) + ' from ' + room(s.room).name); closeDrawer(); render(); return notify('Access revoked.'); }
  if (d.remind) return remindDrawer(d.remind);
  if (d.remindSend) { closeDrawer(); return notify('Reminder sent. Example data: no email leaves the prototype.'); }
  if (d.closeRoom) return closeRoomDrawer(d.closeRoom);
  if (d.closeSave) { room(d.closeSave).closed = D.today; log('Room', 'Closed ' + room(d.closeSave).name); closeDrawer(); render(); return notify('Room closed.'); }
  if (d.reopenRoom) { delete room(d.reopenRoom).closed; render(); return notify('Reopened. Extend anyone whose access ended meanwhile.'); }
  if (d.deleteRoom) { const r = room(d.deleteRoom); return ask('Delete ' + E(r.name) + '?', '<p>Everyone loses access, and its activity and questions are deleted. Documents stay in your library.</p>', 'Delete room', () => { D.rooms = D.rooms.filter(x => x !== r); D.shares = D.shares.filter(s => s.room !== r.id); go({view: 'rooms'}); }); }
  if (d.act) return go({act: d.act});
  if (d.answer) {
    if (!paid()) return planGate('Answers are emailed to the person who asked, so they need Premium.');
    const q = D.questions.find(x => x.id === d.answer), t = $('#ans-' + q.id).value.trim(); if (!t) return notify('Write the answer first.');
    q.answer = {text: t, by: D.user.name, date: D.today}; log('Question', 'Answered ' + nameOf(contact(D.shares.find(s => s.id === q.share).contact))); render(); return notify('Answer sent to ' + nameOf(contact(D.shares.find(s => s.id === q.share).contact)) + ' only.');
  }
  // Viewer
  if (d.endPreview != null) return endPreview();
  if (d.vAccount != null) { S.viewer.way = 'account'; return render(); }
  if (d.vWayCode != null) { S.viewer.way = 'code'; return render(); }
  if (d.vCode != null) { S.viewer.codeSent = true; render(); notify('Prototype: a code would be emailed. Type any 6 digits.'); return setTimeout(() => $('#v-code')?.focus()); }
  if (d.vIn != null) { S.viewer.step = 'room'; return render(); }
  if (d.vDlCda != null) { S.viewer.cdaDl = true; render(); return notify('Prototype: the CDA would download.'); }
  if (d.vDoc) { S.viewer.docId = d.vDoc; render(); return window.scrollTo(0, 0); }
  if (d.vBack != null) { S.viewer.docId = null; S.viewer.updateId = null; return render(); }
  if (d.vDownload != null) return notify('Prototype: the file would download' + (room(S.viewer.roomId).settings.watermark ? ', watermarked with your name.' : '.'));
  if (d.vAsk != null) { const t = $('#v-q').value.trim(); if (!t) return; S.viewer.asked.push({text: t, date: D.today}); render(); return notify('Question sent. ' + D.settings.sender + ' answers you privately.'); }
  if (d.vColleague != null) { const n = $('#v-col-name').value.trim(), m = $('#v-col-email').value.trim(), c = contact(S.viewer.contact); if (!n || !m) return notify('Add their name and email.'); if (m.split('@')[1] !== c.email.split('@')[1]) return notify('Use an @' + c.email.split('@')[1] + ' address.'); S.viewer.colleague = n; return render(); }
  if (d.vRoom) { const s = D.shares.find(x => x.id === d.vRoom); Object.assign(S.viewer, {share: s.id, roomId: s.room, docId: null, updateId: null}); return render(); }
  if (d.vUpdate) { S.viewer.updateId = d.vUpdate; return render(); }
  // Settings
  if (d.settingsSection) return go({view: 'settings', settingsTab: d.settingsSection});
  if (d.settingsGo) { closeDrawer(); return go({view: 'settings', settingsTab: d.settingsGo}); }
  if (d.plan) { D.plan = d.plan === 'Premium' ? 'premium' : 'free'; closeDrawer(); render(); return notify(d.plan === 'Premium' ? 'Premium is on.' : 'Now on Free: sharing and sending show the plans.'); }
  if (d.typeRemove) { D.settings.orgTypes = D.settings.orgTypes.filter(t => t !== d.typeRemove); return render(); }
  if (d.typeAdd != null) { const v = $('#type-add').value.trim(); if (v && !D.settings.orgTypes.includes(v)) D.settings.orgTypes.push(v); return render(); }
  if (d.logPage) { S.logPage = +d.logPage; return render(); }
  if (d.deleteExample != null) return ask('Delete the example data?', '<p>Lumen Bio’s organisations, contacts, segments, statuses, labels, documents, rooms and updates are deleted, and you start empty. The log keeps its entries.</p>', 'Delete example data', () => {
    Object.assign(D, {orgs: [], contacts: [], segments: [], orgStatuses: [], contactStatuses: [], labels: [], documents: [], rooms: [], shares: [], cdas: [], views: [], downloads: [], questions: [], updates: [], example: false, folders: D.folders.filter(f => f.system)});
    log('Example data', 'Deleted the example data. Its log entries stay.'); D.settings.sender = D.company = 'Your company'; S.folder = 'all'; go({view: 'overview'}); notify('Example data deleted.'); });
});
// Adding documents to a room. A file that cannot be viewed online is added only when downloads of such files are allowed.
function addToRoom(r, docs, uploaded) {
  const off = docs.filter(x => !viewable(x)), ok = !!$('#add-offline')?.checked, w = !!$('#add-wait')?.checked;
  if (off.length && !ok) { notify((uploaded ? 'Uploaded to your library but not added: ' : 'Not added: ') + off.map(x => x.name).join(', ') + ' can’t be viewed online, so nobody could open ' + (off.length > 1 ? 'them' : 'it') + '. Tick “Let people download files that can’t be viewed online”, or upload a PDF version.', true); if (uploaded) addDocsDrawer(r.id); return false; }
  docs.forEach(x => r.items.push({doc: x.id, wait: w, download: viewable(x) ? r.settings.downloads : true, added: D.today}));
  log('Room', 'Added ' + plural(docs.length, 'document') + ' to ' + r.name); return true;
}
const saveBody = () => { const el = $('[data-upd-body]'); if (el) upd(el.dataset.updBody).body = el.innerHTML; };

/* ---------- Typing and changes ---------- */
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.f === 'q') { S.f.q = t.value; const pos = t.selectionStart; render(); const i = $('[data-f="q"]'); i.focus(); i.setSelectionRange(pos, pos); return; }
  if (d.logf === 'q') { S.logF.q = t.value; S.logPage = 1; const pos = t.selectionStart; render(); const i = $('[data-logf="q"]'); i.focus(); i.setSelectionRange(pos, pos); return; }
  if (t.id === 'aud-q') { S.aud.q = t.value; return redrawAudience(true); }
  if (t.id === 'aud-msg' && S.aud) { S.aud.message = t.value; S.aud.msgEdited = true; }
  if (t.id === 'seg-new' && S.segDraft) S.segDraft.fresh = t.value;
  if (d.updTitle) upd(d.updTitle).title = t.value;
  if (d.updBody) upd(d.updBody).body = t.innerHTML;
  if (d.updNotes) upd(d.updNotes).notes = t.value;
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (t.id === 'aud-q' && e.key === 'Enter') { e.preventDefault(); $('[data-aud-add]')?.click(); }
  if (t.id === 'aud-q' && e.key === 'Backspace' && !t.value && S.aud) { const k = ['contacts', 'orgs', 'segments'].find(k => S.aud[k].length); if (k) { S.aud[k].pop(); redrawAudience(true); } }
  if (t.dataset.liAdd && e.key === 'Enter') { e.preventDefault(); const k = t.dataset.liAdd, v = t.value.trim(), list_ = LISTS[k][1](); if (!v) return; if (list_.some(s => s.name.toLowerCase() === v.toLowerCase())) return notify(v + ' is already in the list.'); list_.push({id: LISTS[k][2] + newId(''), name: v, colour: freeColour(list_)}); refreshList(k); $('[data-li-add="' + k + '"]')?.focus(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.f && d.f !== 'q') { S.f[d.f] = t.value; return render(); }
  if (d.logf && d.logf !== 'q') { S.logF[d.logf] = t.value; S.logPage = 1; return render(); }
  if (d.sel) { S.sel = t.checked ? [...S.sel, d.sel] : S.sel.filter(x => x !== d.sel); return render(); }
  if (d.selAll != null) { S.sel = t.checked ? (S.inv === 'orgs' ? filteredOrgs() : filteredContacts()).map(x => x.id) : []; return render(); }
  if (d.segPick) { const s = S.segDraft.segs; S.segDraft.segs = t.checked ? [...s, d.segPick] : s.filter(x => x !== d.segPick); return; }
  if (d.segContact) { const [oid, cid] = d.segContact.split('|'), x = S.segDraft.orgs[oid]; x.picked = t.checked ? [...x.picked, cid] : x.picked.filter(y => y !== cid); return; }
  if (d.liColour) { const [k, id] = d.liColour.split('|'); return listChange(k, id, 'colour', t.value); }
  if (d.liName) { const [k, id] = d.liName.split('|'); return listChange(k, id, 'name', t.value); }
  if (d.owner) { org(d.owner).owner = t.value; return render(); }
  if (d.cEdit) { // A contact's details, edited in its panel
    const [cid, f] = d.cEdit.split('|'), c = contact(cid), v = t.value.trim(), was = c[f] || '';
    if (f === 'first' && !v) { t.value = was; return notify('A contact needs a first name.', true); }
    if (f === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { t.value = was; return notify(v + ' is not an email address. The email stays ' + (was || 'empty') + '.', true); }
    if (v === was) return;
    c[f] = v; render();
    if (f === 'org') { log('Contact', nameOf(c) + (v ? ' moved to ' + org(v).name : ' is now an individual') + (was ? ' (was ' + org(was).name + ')' : '')); notify(v ? nameOf(c) + ' is now in ' + org(v).name + '. Segments and the CDA follow the organisation.' : nameOf(c) + ' is now an individual, with their own CDA.'); }
    else { log('Contact', 'Changed the ' + ({first: 'first name', last: 'last name'}[f] || f) + ' of ' + nameOf(c)); notify('Saved.');
      // Typing on to the next field keeps its focus: only the heading and the lead change.
      $('#drawer .line h2').textContent = nameOf(c); $('#drawer .drawer-lead').innerHTML = (c.title ? E(c.title) + ' · ' : '') + (c.org ? orgLink(org(c.org)) : 'Individual'); return; }
    return refreshPanel();
  }
  if (d.nextText || d.nextDate) { const o = org(d.nextText || d.nextDate), text = $('[data-next-text="' + o.id + '"]').value.trim(), date = $('[data-next-date="' + o.id + '"]').value; o.next = text ? {text, date: date || addDays(D.today, 7)} : null; return render(); }
  if (d.orgFile) { [...t.files].forEach(f => org(d.orgFile).files.push({name: f.name, size: fileSize(f.size)})); return refreshPanel(); }
  if (d.ufLabel != null) return go({uf: {...S.uf, label: t.value}});
  if (d.audExclude) { const ex = S.aud.excluded; S.aud.excluded = t.checked ? ex.filter(x => x !== d.audExclude) : [...ex, d.audExclude]; return redrawAudience(false); }
  if (d.audInemail != null) { S.aud.inEmail = t.checked; return sendUpdateDrawer(S.aud.id); }
  if (d.sharePick) return shareDrawer(t.value);
  if (d.updUpload) { const u = upd(d.updUpload), f = ensureFolder('Updates'); addDocs(t.files, f.id).forEach(x => u.files.push({doc: x.id})); closeDrawer(); render(); return notify('Uploaded to Documents › Updates.'); }
  if (d.upload != null) { const fid = $('#up-folder')?.value || ensureFolder('General').id, ds = addDocs(t.files, fid), off = ds.filter(x => !viewable(x)); closeDrawer(); go({folder: fid}); return notify(plural(ds.length, 'document') + ' uploaded' + (off.length ? '. ' + off.map(x => x.name).join(', ') + ' can’t be viewed online: in a room, people can only download ' + (off.length > 1 ? 'them' : 'it') : '') + '.'); }
  if (d.newVersion) { const x = doc(d.newVersion), f = t.files[0]; x.versions.push({n: ver(x).n + 1, size: fileSize(f.size), by: D.user.name, date: D.today}); log('Document', 'Added version ' + ver(x).n + ' of ' + x.name); docDrawer(x.id); render(); return notify('Version ' + ver(x).n + ' added. Rooms show it now; tell people from each room.'); }
  if (d.roomUpload) { const r = room(d.roomUpload), ds = addDocs(t.files, (D.folders.find(f => !f.system) || ensureFolder('General')).id); if (!addToRoom(r, ds, true)) { t.value = ''; return; } closeDrawer(); render(); return notify(plural(ds.length, 'document') + ' uploaded and added.'); }
  if (d.itemWait) { const [rid, did] = d.itemWait.split('|'); room(rid).items.find(i => i.doc === did).wait = t.checked; return render(); }
  if (d.itemDownload) { const [rid, did] = d.itemDownload.split('|'), x = doc(did); if (!t.checked && !viewable(x)) { t.checked = true; return notify('Download stays on for ' + x.name + ': ' + x.type + ' files can’t be viewed online, so nobody could open it. Upload a PDF version for view only, or take it out of the room.', true); } room(rid).items.find(i => i.doc === did).download = t.checked; return render(); }
  if (d.assign != null) { D.questions.find(q => q.id === d.assign).assignee = t.value; return notify(t.value ? member(t.value).name + ' is told, if they keep that email on.' : 'Unassigned.'); }
  if (d.vUpload != null) { S.viewer.uploaded = true; render(); return notify('Uploaded. ' + D.settings.sender + ' confirms the CDA.'); }
  if (t.id === 'cda-file' && t.files[0]) t.closest('label').querySelector('small').textContent = '· ' + t.files[0].name;
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.matches('[data-room-settings]')) { const r = room(f.dataset.roomSettings), x = f.elements, cda = cdaFromName(x.cda.value);
    if (cda === undefined) { x.cda.focus(); return notify('“' + x.cda.value.trim() + '” is not in your documents. Choose the CDA from the list, or leave it empty for no CDA.', true); }
    Object.assign(r, {name: x.name.value.trim() || r.name, welcome: x.welcome.value, cda}); Object.assign(r.settings, {accessDays: +x.days.value, downloads: x.downloads.checked, watermark: x.watermark.checked, colleagues: x.colleagues.checked}); render(); return notify('Room settings saved.'); }
  if (f.matches('[data-save-sender]')) { D.settings.sender = f.org.value.trim() || D.user.name; render(); return notify('Saved.'); }
  if (f.matches('[data-save-settings]')) { const x = f.elements; Object.assign(D.settings, {accessDays: +x.days.value, downloads: x.downloads.checked, watermark: x.watermark.checked, cdaRemindDays: +x.cda.value, updateLinkOpens: x.updateLinkOpens.checked}); return notify('Saved. New rooms use these.'); }
  if (f.matches('[data-save-prefs]')) { f.querySelectorAll('[data-pref]').forEach(x => D.prefs[x.dataset.pref] = x.checked); return notify('Preferences saved.'); }
  if (f.matches('[data-invite]')) return notify('Prototype: the invitation would be sent.');
  if (f.closest('.acct')) return notify('Prototype: your TrialAgents account would be updated.');
});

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
  const [kind, id, from] = e.dataTransfer.getData('text/plain').split('|'), sid = col.dataset.dropStatus.split('|')[1], x = kind === 'org' ? org(id) : contact(id), name = s => (kind === 'org' ? orgStatus : contactStatus)(s)?.name || 'No status';
  if (!x || from === sid) return render();
  x.statuses = sid ? [...new Set([...x.statuses.filter(s => s !== from), sid])] : [];
  log('Status', (kind === 'org' ? x.name : nameOf(x)) + ': ' + name(from) + ' → ' + name(sid)); render();
});

/* ---------- Drawer lifecycle ---------- */
$('#drawer').addEventListener('click', e => { if (e.target === $('#drawer')) closeDrawer(); });
$('#drawer').addEventListener('close', () => {
  if ($('#drawer').open) return;
  closePop(); S.aud = null; S.pickRoom = false; S.panel = null; S.segDraft = null; S.returnTo = null;
  D.updates = D.updates.filter(u => !(u.temp && u.state === 'draft')); D.updates.forEach(u => delete u.temp);
  if (S.surface === 'team') render();
});
// Opening a drawer that is not a panel forgets the panel; openOrg and openContact set it again.
const _drawer = drawer; drawer = function (...a) { S.panel = null; return _drawer(...a); };

/* ---------- Deep links: #overview #investors #contacts #updates #update-u3 #documents #rooms #room-r2-people #setup-app #viewer-s5 ---------- */
function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return;
  const [a, b, c] = h.split('-');
  S.surface = 'team';
  if (a === 'viewer' && D.shares.find(s => s.id === b)) { S.view = 'rooms'; startPreview(b); if (c === 'in') S.viewer.step = 'room'; return; }
  if (a === 'contacts') return Object.assign(S, {view: 'investors', inv: 'contacts'});
  if (a === 'board') return Object.assign(S, {view: 'investors', layout: 'board'});
  if (a === 'update' && upd(b)) return Object.assign(S, {view: 'update', updateId: b});
  if (a === 'room' && room(b)) return Object.assign(S, {view: 'room', roomId: b, roomTab: c || 'documents'});
  if (a === 'setup') return Object.assign(S, {view: 'settings', settingsTab: SETTINGS.find(n => n.toLowerCase() === b) || 'App'});
  if (a === 'org' && org(b)) { S.view = 'investors'; return setTimeout(() => openOrg(b)); }
  if (['overview', 'investors', 'updates', 'documents', 'rooms'].includes(a)) S.view = a;
}
window.addEventListener('hashchange', () => { if (location.hash.slice(1) === hashOf()) return; closeDrawer(); fromHash(); render(); });
fromHash();
window.fundraise = {S, D, render, go};
render();
