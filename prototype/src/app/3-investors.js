/* ---------- Investors ---------- */
const ORG_COLS = 'grid-template-columns: 44px minmax(190px, 1.6fr) 128px minmax(128px, 1fr) minmax(180px, 1.5fr) minmax(180px, 1.4fr) minmax(140px, 1.1fr);';
const CON_COLS = 'grid-template-columns: 44px minmax(180px, 1.5fr) minmax(140px, 1fr) 128px minmax(128px, 1fr) minmax(180px, 1.5fr) minmax(180px, 1.4fr);';
function filteredOrgs() {
  const f = S.f, q = f.q.toLowerCase();
  return D.orgs.filter(o => !o.archived && (!q || (o.name + ' ' + o.focus + ' ' + contactsOf(o.id).map(nameOf).join(' ')).toLowerCase().includes(q)) && (!f.status || (o.status || '-') === f.status) &&
    (!f.segment || segOfOrg(o.id).some(g => g.id === f.segment) || contactsOf(o.id).some(c => segOfContact(c).some(g => g.id === f.segment))) && (!f.type || o.type === f.type) && (!f.owner || o.owner === f.owner));
}
function filteredContacts() {
  const f = S.f, q = f.q.toLowerCase();
  return D.contacts.filter(c => !c.archived && (!q || (nameOf(c) + ' ' + c.title + ' ' + c.email + ' ' + orgName(c)).toLowerCase().includes(q)) && (!f.status || (c.status || '-') === f.status) &&
    (!f.segment || segOfContact(c).some(g => g.id === f.segment)) && (!f.type || (c.org && org(c.org).type === f.type)) && (!f.owner || (c.org && org(c.org).owner === f.owner)));
}
function renderInvestors() {
  const orgs = S.inv === 'orgs', statuses = orgs ? D.orgStatuses : D.contactStatuses, f = S.f;
  const opt = (k, label, items) => '<label>' + label + '<select data-f="' + k + '"><option value="">All</option>' + items.map(([v, t]) => '<option value="' + E(v) + '"' + (f[k] === v ? ' selected' : '') + '>' + E(t) + '</option>').join('') + '</select></label>';
  const filters = '<div class="filters adaptive-bar"><div class="filter-line"><label style="--control-width: 190px;">Search<input type="search" data-f="q" placeholder="Name, focus, person" value="' + E(f.q) + '"></label>' +
    opt('status', 'Status', [...statuses.map(s => [s.id, s.name]), ['-', 'No status']]) + opt('segment', 'Segment', D.segments.map(g => [g.id, g.name])) + opt('type', 'Type', D.settings.orgTypes.map(t => [t, t])) + opt('owner', 'Owner', D.team.map(m => [m.id, m.name])) +
    '<button type="button" class="text-link" data-f-reset>Reset</button></div></div>';
  const rows = orgs ? filteredOrgs() : filteredContacts(), ids = rows.map(r => r.id), sel = S.sel.filter(id => ids.includes(id));
  const bulk = sel.length ? '<div class="bulkbar" role="toolbar" aria-label="Selected"><strong>' + sel.length + ' selected</strong><button type="button" data-bulk="segment">' + i15(I.tag) + ' Add to segment</button><button type="button" data-bulk="status">Set status</button><button type="button" data-bulk="share">' + i15(I.share) + ' Share room</button><button type="button" data-bulk="update">' + i15(I.updates) + ' Send update</button>' + (orgs ? '<button type="button" data-bulk="owner">Set owner</button>' : '') + '<button type="button" class="text-link" data-bulk="clear">Clear</button></div>' : '';
  const chk = id => '<input type="checkbox" class="row-check" data-sel="' + id + '"' + (sel.includes(id) ? ' checked' : '') + ' aria-label="Select">';
  const all = '<input type="checkbox" class="row-check" data-sel-all' + (sel.length && sel.length === ids.length ? ' checked' : '') + ' aria-label="Select all">';
  let body;
  if (S.layout === 'board') body = renderBoard(rows, orgs);
  else if (orgs) body = list(ORG_COLS, [all, 'Organisation', 'Status', 'Segments', 'Latest activity', 'Data rooms', 'Next step'], rows.map(o => {
    const cs = contactsOf(o.id), sh = sharesOfOrg(o.id).filter(s => !s.revoked), byRoom = [...new Set(sh.map(s => s.room))].map(r => { const ss = sh.filter(s => s.room === r); const best = ss.find(s => accessOf(s) === 'Ending soon') || ss.find(s => accessOf(s) === 'CDA pending') || ss.find(s => accessOf(s) === 'Opened') || ss[0]; return accessChip(best) + (ss.length > 1 ? '<small class="row-sub">' + ss.filter(s => s.opened).length + ' of ' + ss.length + ' opened</small>' : ''); });
    const segs = [...new Map([...segOfOrg(o.id), ...cs.flatMap(segOfContact)].map(g => [g.id, g])).values()];
    return row(ORG_COLS, [chk(o.id), orgLink(o) + '<small class="row-sub">' + E(o.type) + ' · ' + E(o.location) + ' · ' + plural(cs.length, 'contact') + '</small>', statusChip('org', o.id, o.status), segs.map(g => segChip(g)).join('') || '<span class="muted">—</span>', latestCell(latestOfOrg(o.id)), byRoom.join('') || '<span class="muted">—</span>', nextCell(o.next) + (o.next ? '<small class="row-sub">' + E(member(o.owner)?.name || '') + '</small>' : '')], sel.includes(o.id) ? 'current' : '');
  }), 1080, '', D.orgs.length ? '' : 'No organisations yet. Add one, or import your list with Claude or ChatGPT.');
  else body = list(CON_COLS, [all, 'Contact', 'Organisation', 'Status', 'Segments', 'Latest activity', 'Data rooms'], rows.map(c => row(CON_COLS, [chk(c.id), contactLink(c) + '<small class="row-sub">' + E(c.title) + '</small>', c.org ? orgLink(org(c.org)) : '<span class="muted">On their own</span>', statusChip('contact', c.id, c.status), segOfContact(c).map(g => segChip(g)).join('') || '<span class="muted">—</span>', latestCell(latestOfContact(c.id)), sharesOf(c).filter(s => !s.revoked).map(accessChip).join('') || '<span class="muted">—</span>'], sel.includes(c.id) ? 'current' : '')), 1120, '', D.contacts.length ? '' : 'No contacts yet. Add people to an organisation, or on their own, such as angels and advisors.');
  return title('Investors', '<button type="button" data-new-contact>＋ Add contact</button><button type="button" class="primary" data-new-org>＋ Add organisation</button>', 'Everyone you share with: investors, board members, advisors, experts and grant bodies.') +
    '<div class="inv-bar">' + seg([['orgs', 'Organisations', 'building'], ['contacts', 'Contacts', 'person']], S.inv, 'data-inv', 'Show') + seg([['table', 'Table', 'list'], ['board', 'Board', 'grid']], S.layout, 'data-layout', 'Layout') +
    '<span class="inv-tools">' + link('Edit statuses', 'data-edit-statuses="' + (orgs ? 'org' : 'contact') + '"') + link('Edit segments', 'data-edit-segments') + '</span>' + assistants('Import with', 'Import this list of investors into TrialAgents Fundraise. Match existing organisations, and ask me before adding anyone.') + '</div>' +
    filters + bulk + body;
}
// Board: one column per status; drag a card to change its status (or use its chip on touch screens).
function renderBoard(rows, orgs) {
  const statuses = orgs ? D.orgStatuses : D.contactStatuses, kind = orgs ? 'org' : 'contact';
  const cols = [...statuses, {id: '', name: 'No status', colour: '#c9d3ce'}].map(s => { const items = rows.filter(r => (r.status || '') === s.id);
    return '<section class="board-col" data-drop-status="' + kind + '|' + s.id + '"><header><i class="seg-dot" style="--s:' + s.colour + '"></i><strong>' + E(s.name) + '</strong><span>' + items.length + '</span></header>' +
      items.map(r => '<article class="board-card" draggable="true" data-drag="' + kind + '|' + r.id + '">' + (orgs ? orgLink(r) + '<small class="row-sub">' + E(r.type) + '</small>' + (r.next ? nextCell(r.next) : '') : contactLink(r) + '<small class="row-sub">' + E(r.title) + (r.org ? ' · ' + E(orgName(r)) : '') + '</small>') +
        '<div class="board-foot">' + [...new Map((orgs ? sharesOfOrg(r.id) : sharesOf(r)).filter(x => isOpen(x)).map(x => [x.room, x])).values()].map(accessChip).join('') + '</div></article>').join('') + '</section>'; }).join('');
  return '<div class="board">' + cols + '</div><p class="small-note">Drag a card to another column to change its status.</p>';
}

/* ---------- Status picker (popover) ---------- */
// Type to find or create: Enter on a new name creates the option in that list and sets it.
function statusPopover(anchor, kind, ids) {
  closePop();
  const list = kind === 'org' ? D.orgStatuses : D.contactStatuses, cur = ids.length === 1 ? (kind === 'org' ? org(ids[0]) : contact(ids[0])).status : null;
  const pop = document.createElement('div'); pop.className = 'popover'; pop.id = 'popover'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Status');
  const draw = q => { const m = list.filter(s => s.name.toLowerCase().includes(q.toLowerCase())), exact = list.some(s => s.name.toLowerCase() === q.trim().toLowerCase());
    pop.querySelector('.pop-list').innerHTML = m.map(s => '<button type="button" data-pick-status="' + s.id + '"><i class="seg-dot" style="--s:' + s.colour + '"></i>' + E(s.name) + (cur === s.id ? i15(I.check) : '') + '</button>').join('') +
      (q.trim() && !exact ? '<button type="button" class="create" data-create-status>' + i15(I.plus) + ' Create “' + E(q.trim()) + '”</button>' : '') + '<button type="button" data-pick-status="">No status' + (cur === '' ? i15(I.check) : '') + '</button>'; };
  pop.innerHTML = '<input type="text" placeholder="Find or create a status" aria-label="Find or create a status"><div class="pop-list"></div><div class="pop-foot">' + (ids.length > 1 ? '<small>' + plural(ids.length, kind === 'org' ? 'organisation' : 'contact') + '</small>' : '<small>Shared by every ' + (kind === 'org' ? 'organisation' : 'contact') + '</small>') + link('Edit statuses', 'data-edit-statuses="' + kind + '"') + '</div>';
  // Inside the drawer (a modal dialog) the popover must live in the dialog to appear above it.
  const host = anchor.closest('dialog') || document.body, r = anchor.getBoundingClientRect(); host.append(pop);
  if (host === document.body) { pop.style.top = Math.max(8, Math.min(window.innerHeight - 330, r.bottom + 6)) + 'px'; pop.style.left = Math.max(8, Math.min(window.innerWidth - 280, r.left)) + 'px'; }
  else { const h = host.getBoundingClientRect(); pop.style.position = 'absolute'; pop.style.top = (r.bottom - h.top + host.scrollTop + 6) + 'px'; pop.style.left = Math.max(8, Math.min(h.width - 280, r.left - h.left)) + 'px'; }
  const input = pop.querySelector('input'); draw(''); input.focus();
  const apply = sid => { ids.forEach(id => { const x = kind === 'org' ? org(id) : contact(id), before = (kind === 'org' ? orgStatus : contactStatus)(x.status)?.name || 'No status'; x.status = sid; D.log.unshift([D.today, D.user.name, 'App', 'Status', (kind === 'org' ? x.name : nameOf(x)) + ': ' + before + ' → ' + ((kind === 'org' ? orgStatus : contactStatus)(sid)?.name || 'No status')]); }); closePop(); render(); refreshPanel(); notify('Status set for ' + plural(ids.length, kind === 'org' ? 'organisation' : 'contact') + '.'); };
  input.oninput = () => draw(input.value);
  input.onkeydown = e => { if (e.key === 'Escape') closePop(); if (e.key === 'Enter') { e.preventDefault(); const q = input.value.trim(); if (!q) return; const hit = list.find(s => s.name.toLowerCase() === q.toLowerCase()) || list.find(s => s.name.toLowerCase().includes(q.toLowerCase())); hit && hit.name.toLowerCase() === q.toLowerCase() ? apply(hit.id) : create(q); } };
  const create = q => { const s = {id: (kind === 'org' ? 'os' : 'cs') + Date.now().toString(36).slice(-4), name: q, colour: freeColour(list)}; list.push(s); apply(s.id); };
  pop.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pickStatus != null) apply(b.dataset.pickStatus); else if (b.dataset.createStatus != null) create(input.value.trim()); };
}
const PALETTE = ['#5b7bd0', '#2f8a64', '#8a5a2b', '#1f7a8c', '#8538a4', '#cd6835', '#c8553f', '#536478', '#e0a72e', '#7fb89c'];
const freeColour = list => PALETTE.find(c => !list.some(s => s.colour.toLowerCase() === c)) || PALETTE[list.length % PALETTE.length];
const closePop = () => $('#popover')?.remove();
document.addEventListener('mousedown', e => { if ($('#popover') && !e.target.closest('#popover') && !e.target.closest('[data-status-pick],[data-bulk]')) closePop(); });

/* ---------- Segments ---------- */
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
    (d.contacts.length ? '<h3 class="sub-h">Contacts</h3><p class="small-note">' + d.contacts.map(id => E(nameOf(contact(id)))).join(', ') + ' · added on their own</p>' : ''),
    '<button type="button" class="primary" data-seg-save>Add to segments</button>');
}
function saveSegments() {
  const d = S.segDraft, fresh = ($('#seg-new')?.value || '').trim(); let targets = d.segs.map(id => D.segments.find(g => g.id === id));
  if (fresh) { let g = D.segments.find(x => x.name.toLowerCase() === fresh.toLowerCase()); if (!g) { g = {id: 'g' + Date.now().toString(36).slice(-4), name: fresh, members: []}; D.segments.push(g); } targets.push(g); }
  if (!targets.length) return notify('Pick a segment or type a new one.');
  for (const g of targets) {
    for (const [oid, x] of Object.entries(d.orgs)) {
      g.members = g.members.filter(m => m.org !== oid && !(m.contact && contact(m.contact).org === oid && x.whole));
      if (x.whole) g.members.push({org: oid, excluded: []}); else x.picked.forEach(cid => g.members.some(m => m.contact === cid) || g.members.push({contact: cid}));
    }
    d.contacts.forEach(cid => g.members.some(m => m.contact === cid) || g.members.push({contact: cid}));
    D.log.unshift([D.today, D.user.name, 'App', 'Segment', 'Added ' + plural(Object.keys(d.orgs).length + d.contacts.length, 'selection') + ' to ' + g.name]);
  }
  S.sel = []; closeDrawer(); render(); notify('Added to ' + targets.map(g => g.name).join(', ') + '.');
}
// Remove one membership. For a contact reached through its whole organisation, the contact is excluded instead.
function removeFromSegment(key) {
  const [gid, kind, id] = key.split('|'), g = D.segments.find(x => x.id === gid);
  if (kind === 'org') g.members = g.members.filter(m => m.org !== id);
  else { const c = contact(id), direct = g.members.find(m => m.contact === id); if (direct) g.members = g.members.filter(m => m !== direct); else { const m = g.members.find(m => m.org === c.org); if (m) m.excluded = [...(m.excluded || []), id]; } }
  render(); notify('Removed from ' + g.name + '.');
}
function editSegmentsDrawer() {
  drawer('Edit segments', '<p class="drawer-lead">Rename a segment to the name of another to merge them. Deleting a segment never deletes anyone.</p>' +
    D.segments.map(g => '<div class="list-edit"><input data-seg-name="' + g.id + '" value="' + E(g.name) + '" aria-label="Segment name"><small class="muted">' + plural(AU.membersOf(D, g).length, 'contact') + '</small><button type="button" class="icon-btn" data-seg-delete="' + g.id + '" aria-label="Delete ' + E(g.name) + '">' + i15(I.x) + '</button></div>').join('') +
    '<label class="field">New segment<input id="seg-add" placeholder="Name"></label>' + assistants('Fill segments with', 'Look at my investors and suggest segments, then add them once I approve.'), '<button type="button" class="primary" data-seg-edits>Save</button>');
}
function saveSegmentEdits() {
  for (const inp of $$('[data-seg-name]')) {
    const g = D.segments.find(x => x.id === inp.dataset.segName); if (!g) continue; const name = inp.value.trim(); if (!name || name === g.name) continue;
    const other = D.segments.find(x => x !== g && x.name.toLowerCase() === name.toLowerCase());
    if (other) { g.members.forEach(m => other.members.some(o => (m.org && o.org === m.org) || (m.contact && o.contact === m.contact)) || other.members.push(m)); D.segments.splice(D.segments.indexOf(g), 1); notify(g.name + ' merged into ' + other.name + '.'); } else g.name = name;
  }
  const add = $('#seg-add')?.value.trim(); if (add && !D.segments.some(g => g.name.toLowerCase() === add.toLowerCase())) D.segments.push({id: 'g' + Date.now().toString(36).slice(-4), name: add, members: []});
  closeDrawer(); render();
}

/* ---------- Statuses, labels and types: one list editor ---------- */
const LISTS = {org: ['Organisation statuses', () => D.orgStatuses, 'os', id => D.orgs.filter(o => o.status === id), (x, v) => x.status = v],
  contact: ['Contact statuses', () => D.contactStatuses, 'cs', id => D.contacts.filter(c => c.status === id), (x, v) => x.status = v],
  label: ['Update labels', () => D.labels, 'l', id => D.updates.filter(u => u.labels.includes(id)), (x, v, old) => x.labels = [...new Set(x.labels.map(l => l === old ? v : l).filter(Boolean))]]};
function listEditor(kind) {
  const [name, items, , usedBy] = LISTS[kind];
  return '<div class="list-editor" data-list="' + kind + '">' + items().map((s, i) => '<div class="list-edit"><input type="color" value="' + s.colour + '" data-li-colour="' + kind + '|' + s.id + '" aria-label="Colour"><input data-li-name="' + kind + '|' + s.id + '" value="' + E(s.name) + '" aria-label="Name"><small class="muted">' + usedBy(s.id).length + '</small>' +
    '<button type="button" class="icon-btn" data-li-move="' + kind + '|' + s.id + '|-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">↑</button><button type="button" class="icon-btn" data-li-move="' + kind + '|' + s.id + '|1"' + (i < items().length - 1 ? '' : ' disabled') + ' aria-label="Move down">↓</button><button type="button" class="icon-btn" data-li-delete="' + kind + '|' + s.id + '" aria-label="Delete ' + E(s.name) + '">' + i15(I.x) + '</button></div>').join('') +
    '<div class="list-edit add"><input data-li-add="' + kind + '" placeholder="Add ' + (kind === 'label' ? 'a label' : 'a status') + ' and press Enter" aria-label="Add"></div></div>';
}
function listDrawer(kind) { drawer(LISTS[kind][0], '<p class="drawer-lead">' + (kind === 'label' ? 'Labels are yours; every update can have any of them.' : 'One list for every ' + (kind === 'org' ? 'organisation' : 'contact') + ' in the workspace. Rename to an existing name to merge. You can also type a new status straight into any Status cell.') + '</p>' + listEditor(kind) + '<div class="btn-row"><button type="button" class="primary" data-close>Done</button></div>'); }
function listChange(kind, id, field, value) {
  const [, items, , usedBy, setter] = LISTS[kind], list = items(), s = list.find(x => x.id === id); if (!s) return;
  if (field === 'colour') s.colour = value;
  if (field === 'name') { const other = list.find(x => x !== s && x.name.toLowerCase() === value.trim().toLowerCase()); if (other) { usedBy(s.id).forEach(x => setter(x, other.id, s.id)); list.splice(list.indexOf(s), 1); notify(s.name + ' merged into ' + other.name + '.'); } else if (value.trim()) s.name = value.trim(); }
  if (field === 'move') { const i = list.indexOf(s), j = i + value; [list[i], list[j]] = [list[j], list[i]]; }
  refreshList(kind);
}
function listDelete(kind, id) {
  const [, items, , usedBy, setter] = LISTS[kind], list = items(), s = list.find(x => x.id === id), used = usedBy(id);
  if (!used.length) { list.splice(list.indexOf(s), 1); return refreshList(kind); }
  ask('Delete ' + E(s.name) + '?', '<p>' + plural(used.length, kind === 'label' ? 'update' : kind === 'org' ? 'organisation' : 'contact') + ' ' + (used.length === 1 ? 'has' : 'have') + ' it. Move them to:</p><select id="move-to"><option value="">' + (kind === 'label' ? 'No label' : 'No status') + '</option>' + list.filter(x => x !== s).map(x => '<option value="' + x.id + '">' + E(x.name) + '</option>').join('') + '</select>', 'Delete', () => { const to = $('#move-to').value; used.forEach(x => setter(x, to, id)); list.splice(list.indexOf(s), 1); refreshList(kind); });
}
function refreshList(kind) { const el = $('[data-list="' + kind + '"]'); if (el) el.outerHTML = listEditor(kind); if (!$('#drawer').open || S.view === 'settings') render(); }

/* ---------- Organisation and contact panels ---------- */
function orgDrawer(oid) {
  const o = org(oid), cs = contactsOf(oid), cda = cdaOfOrg(oid), sh = sharesOfOrg(oid), ev = eventsOfOrg(oid).slice(0, 12);
  const roomsHtml = [...new Set(sh.map(s => s.room))].map(rid => { const r = room(rid); return '<div class="room-access"><div class="ra-head"><button type="button" class="item-link" data-room="' + rid + '">' + E(r.name) + '</button>' + (r.cda ? cdaTag(cdaStatus(cda)) : '') + '</div>' +
    sh.filter(s => s.room === rid).map(s => '<div class="ra-row"><span>' + E(nameOf(contact(s.contact))) + '</span>' + accessChip(s) + '<small class="muted">' + (s.last ? 'Last visit ' + when(s.last) + ' · ' + mins(secondsOf(s)) : 'Not opened') + (isOpen(s) ? ' · until ' + day(s.ends) : '') + '</small></div>').join('') + '</div>'; }).join('');
  drawer(E(o.name), '<p class="drawer-lead">' + E(o.type) + ' · ' + E(o.location) + ' · ' + E(o.website) + '<br>' + E(o.focus) + '</p>' +
    '<div class="org-actions"><button type="button" data-share-to="org|' + oid + '">' + i15(I.share) + ' Share room</button><button type="button" data-update-to="org|' + oid + '">' + i15(I.updates) + ' Send update</button><button type="button" data-record-to="org|' + oid + '">' + i15(I.calendar) + ' Record update</button></div>' +
    '<dl class="facts"><dt>Status</dt><dd>' + statusChip('org', oid, o.status) + '</dd><dt>Segments</dt><dd>' + (segOfOrg(oid).map(g => segChip(g, g.id + '|org|' + oid)).join('') || '<span class="muted">None</span>') + ' ' + link('Add', 'data-seg-for="org|' + oid + '"') + '</dd>' +
    '<dt>Owner</dt><dd><select data-owner="' + oid + '">' + D.team.map(m => '<option value="' + m.id + '"' + (o.owner === m.id ? ' selected' : '') + '>' + E(m.name) + '</option>').join('') + '</select></dd>' +
    '<dt>Next step</dt><dd class="next-edit"><input data-next-text="' + oid + '" value="' + E(o.next?.text || '') + '" placeholder="What happens next"><input type="date" data-next-date="' + oid + '" value="' + E(o.next?.date || '') + '"></dd></dl>' +
    '<h3 class="sub-h">Contacts <small class="muted">' + cs.length + '</small></h3><div class="contact-list">' + cs.map(c => '<div class="contact-line"><div>' + contactLink(c) + '<small class="row-sub">' + E(c.title) + ' · ' + E(c.email) + '</small></div>' + statusChip('contact', c.id, c.status, true) + '</div>').join('') + link('＋ Add contact', 'data-new-contact="' + oid + '"') + '</div>' +
    (cda ? '<h3 class="sub-h">CDA</h3>' + cdaSteps(cda) + (cda.final ? '<p class="small-note">Counts for every room shared with ' + E(o.name) + '. ' + link('Undo final', 'data-cda-undo="' + oid + '"') + '</p>' : cda.returned ? '<button type="button" class="primary" data-cda-final="' + oid + '">Confirm CDA</button>' : '<p class="small-note">' + link('Mark final', 'data-cda-final="' + oid + '"') + ' if it was signed outside the app.</p>') : '') +
    (roomsHtml ? '<h3 class="sub-h">Data rooms</h3>' + roomsHtml : '') +
    '<h3 class="sub-h">Activity</h3><div class="timeline">' + (ev.map(e => '<div class="tl-row">' + kindIcon(e.kind, 'sm') + '<span>' + E(e.text) + (e.cid ? ' <span class="muted">· ' + E(nameOf(contact(e.cid))) + '</span>' : '') + '</span><small class="muted">' + when(e.date) + '</small></div>').join('') || '<p class="muted">No activity yet.</p>') + '</div>' +
    '<div class="internal"><h3 class="sub-h">Notes and private files <small class="muted">never shared</small></h3>' + o.notes.map(n => '<div class="note-entry">' + E(n.text) + '<br>' + meta(n.by, n.date) + '</div>').join('') +
    '<div class="note-input"><textarea rows="2" id="note-text" placeholder="Add a note"></textarea><button type="button" data-note="' + oid + '">Add note</button></div>' +
    '<div class="files">' + o.files.map(f => '<span class="file-chip">' + i15(I.file) + '<span>' + E(f.name) + '</span><small>' + E(f.size) + '</small></span>').join('') + '<label class="file-btn">' + i15(I.upload) + ' Add file<input type="file" data-org-file="' + oid + '" hidden></label></div></div>' +
    '<p class="small-note">' + link('Archive organisation', 'data-archive-org="' + oid + '"') + '</p>', '', 'wide');
}
function contactDrawer(cid) {
  const c = contact(cid), sh = sharesOf(c), ev = eventsOfContact(cid).slice(0, 12), cda = !c.org ? cdaFor(c) : null;
  drawer(E(nameOf(c)), '<p class="drawer-lead">' + E(c.title) + (c.org ? ' · ' + orgLink(org(c.org)) : ' · on their own') + '<br>' + E(c.email) + (c.phone ? ' · ' + E(c.phone) : '') + '</p>' +
    '<div class="org-actions"><button type="button" data-share-to="contact|' + cid + '">' + i15(I.share) + ' Share room</button><button type="button" data-update-to="contact|' + cid + '">' + i15(I.updates) + ' Send update</button><button type="button" data-record-to="contact|' + cid + '">' + i15(I.calendar) + ' Record update</button></div>' +
    '<dl class="facts"><dt>Status</dt><dd>' + statusChip('contact', cid, c.status) + '</dd><dt>Segments</dt><dd>' + (segOfContact(c).map(g => segChip(g, g.id + '|contact|' + cid)).join('') || '<span class="muted">None</span>') + ' ' + link('Add', 'data-seg-for="contact|' + cid + '"') + '</dd>' +
    (cda ? '<dt>CDA</dt><dd>' + cdaTag(cdaStatus(cda)) + (cda.returned && !cda.final ? ' ' + link('Confirm CDA', 'data-cda-final="' + cid + '"') : '') + '</dd>' : '') + '</dl>' +
    (sh.length ? '<h3 class="sub-h">Data rooms</h3>' + sh.map(s => '<div class="ra-row"><button type="button" class="item-link" data-room="' + s.room + '">' + E(room(s.room).name) + '</button>' + accessChip(s) + '<small class="muted">' + (s.last ? 'Last visit ' + when(s.last) + ' · ' + mins(secondsOf(s)) + ' · ' + plural(downloadsOf(s).length, 'download') : 'Not opened') + '</small></div>').join('') : '') +
    '<h3 class="sub-h">Activity</h3><div class="timeline">' + (ev.map(e => '<div class="tl-row">' + kindIcon(e.kind, 'sm') + '<span>' + E(e.text) + '</span><small class="muted">' + when(e.date) + '</small></div>').join('') || '<p class="muted">No activity yet.</p>') + '</div>' +
    '<p class="small-note">' + link('Edit details', 'data-edit-contact="' + cid + '"') + ' · ' + link('Archive contact', 'data-archive-contact="' + cid + '"') + '</p>', '', 'wide');
}
const cdaSteps = (c, noFile) => { const info = {Sent: [c.sent], Downloaded: [c.downloaded], Returned: [c.returned?.date, c.returned?.by], Final: [c.final?.date, c.final?.by]}, at = CDA_STEPS.indexOf(cdaStatus(c));
  return '<ol class="cda-steps">' + CDA_STEPS.map((k, i) => { const [d, by] = info[k]; return '<li class="' + (d ? 'done' : i === at + 1 ? 'next' : '') + (k === 'Final' ? ' final' : '') + '"><i>' + (d ? icon(I.check, 2.4) : '') + '</i><span>' + k + '</span><small>' + (d ? day(d) : k === 'Returned' && c.final ? 'Skipped' : '—') + (by ? '<br>' + E(by) : '') + '</small></li>'; }).join('') + '</ol>' +
    (c.final?.note ? '<p class="small-note">' + E(c.final.note) + '</p>' : '') + (noFile ? '' : c.returned?.doc ? '<div class="files"><span class="file-chip">' + i15(I.file) + '<span>' + E(doc(c.returned.doc).name) + '</span><small>Documents › CDAs</small></span></div>' : c.returned?.file ? '<div class="files"><span class="file-chip">' + i15(I.file) + '<span>' + E(c.returned.file) + '</span><small>Documents › CDAs</small></span></div>' : ''); };
function newOrgDrawer() {
  drawer('Add organisation', '<label class="field">Name<input id="no-name" placeholder="e.g. Harbour Life Sciences"></label><div class="grid2"><label class="field">Type<select id="no-type">' + D.settings.orgTypes.map(t => '<option>' + E(t) + '</option>').join('') + '</select></label><label class="field">Status<select id="no-status"><option value="">No status</option>' + D.orgStatuses.map(s => '<option value="' + s.id + '">' + E(s.name) + '</option>').join('') + '</select></label></div>' +
    '<div class="grid2"><label class="field">Website<input id="no-web"></label><label class="field">Location<input id="no-loc"></label></div><label class="field">Focus<input id="no-focus" placeholder="What they invest in, or why they matter"></label>' +
    '<h3 class="sub-h">First contact <small class="muted">optional</small></h3><div class="grid2"><label class="field">First name<input id="no-cf"></label><label class="field">Last name<input id="no-cl"></label></div><div class="grid2"><label class="field">Title<input id="no-ct"></label><label class="field">Email<input id="no-ce" type="email"></label></div>' +
    assistants('Find organisations with', 'Suggest organisations that invest in my area and stage, with sources. Add only the ones I approve, without contact details.'), '<button type="button" class="primary" data-save-org>Add organisation</button>');
}
function contactForm(c, oid) {
  return '<div class="grid2"><label class="field">First name<input id="nc-f" value="' + E(c?.first || '') + '"></label><label class="field">Last name<input id="nc-l" value="' + E(c?.last || '') + '"></label></div><div class="grid2"><label class="field">Title<input id="nc-t" value="' + E(c?.title || '') + '" placeholder="Partner, board member, KOL…"></label><label class="field">Email<input id="nc-e" type="email" value="' + E(c?.email || '') + '"></label></div>' +
    '<div class="grid2"><label class="field">Organisation<select id="nc-o"><option value="">On their own</option>' + D.orgs.filter(o => !o.archived).map(o => '<option value="' + o.id + '"' + ((c?.org || oid) === o.id ? ' selected' : '') + '>' + E(o.name) + '</option>').join('') + '</select></label><label class="field">Phone<input id="nc-p" value="' + E(c?.phone || '') + '"></label></div>';
}
