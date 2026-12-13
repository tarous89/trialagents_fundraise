/* ---------- Investors ---------- */
const ORG_COLS = 'grid-template-columns: 44px minmax(190px, 1.6fr) 128px minmax(128px, 1fr) minmax(180px, 1.5fr) minmax(180px, 1.4fr) minmax(140px, 1.1fr);';
const CON_COLS = 'grid-template-columns: 44px minmax(180px, 1.5fr) minmax(140px, 1fr) 128px minmax(128px, 1fr) minmax(180px, 1.5fr) minmax(180px, 1.4fr);';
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
const ORG_KEYS = {name: o => o.name, status: statusRank('org'), segments: o => orgSegs(o).map(g => g.name).sort().join(', '), latest: o => latestOfOrg(o.id)?.date, rooms: o => new Set(sharesOfOrg(o.id).filter(isOpen).map(s => s.room)).size || null, next: o => o.next?.date};
const CON_KEYS = {name: c => c.last + ' ' + c.first, org: c => orgName(c), status: statusRank('contact'), segments: c => segOfContact(c).map(g => g.name).sort().join(', '), latest: c => latestOfContact(c.id)?.date, rooms: c => sharesOf(c).filter(isOpen).length || null};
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
  else if (orgs) body = list(ORG_COLS, [all, sortHead(tbl, 'name', 'Organisation'), statusHead, segHead, sortHead(tbl, 'latest', 'Latest activity'), sortHead(tbl, 'rooms', 'Data rooms'), sortHead(tbl, 'next', 'Next step')], rows.map(o => {
    const cs = contactsOf(o.id), sh_ = sharesOfOrg(o.id).filter(s => !s.revoked), byRoom = [...new Set(sh_.map(s => s.room))].map(r => { const ss = sh_.filter(s => s.room === r); const best = ss.find(s => accessOf(s) === 'Ending soon') || ss.find(s => accessOf(s) === 'CDA pending') || ss.find(s => accessOf(s) === 'Opened') || ss[0]; return accessChip(best) + (ss.length > 1 ? '<small class="row-sub">' + ss.filter(s => s.opened).length + ' of ' + ss.length + ' opened</small>' : ''); });
    return row(ORG_COLS, [chk(o.id), orgLink(o) + '<small class="row-sub">' + E(o.type) + ' · ' + E(o.location) + ' · ' + plural(cs.length, 'contact') + '</small>', statusCell('org', o.id, o.statuses), segCell('org', o.id), latestCell(latestOfOrg(o.id)), byRoom.join('') || '<span class="muted">—</span>', nextCell(o.next) + (o.next ? '<small class="row-sub">' + E(member(o.owner)?.name || '') + '</small>' : '')], sel.includes(o.id) ? 'current' : '');
  }), 1080, '', D.orgs.length ? '' : 'No organisations yet. Add your first investor.');
  else body = list(CON_COLS, [all, sortHead(tbl, 'name', 'Contact'), sortHead(tbl, 'org', 'Organisation'), statusHead, segHead, sortHead(tbl, 'latest', 'Latest activity'), sortHead(tbl, 'rooms', 'Data rooms')], rows.map(c => row(CON_COLS, [chk(c.id), contactLink(c) + '<small class="row-sub">' + E(c.title) + '</small>', c.org ? orgLink(org(c.org)) : '<span class="muted">Individual</span>', statusCell('contact', c.id, c.statuses), segCell('contact', c.id), latestCell(latestOfContact(c.id)), sharesOf(c).filter(s => !s.revoked).map(accessChip).join('') || '<span class="muted">—</span>'], sel.includes(c.id) ? 'current' : '')), 1120, '', D.contacts.length ? '' : 'No contacts yet. Add people in an organisation, or individuals such as angels and advisors.');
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
  const after = () => { render(); if (o.cell && anchor.closest('dialog')) { const t = document.createElement('div'); t.innerHTML = o.cell(); const n = t.firstElementChild; anchor.replaceWith(n); anchor = n; } draw(); input.focus(); };
  const create = q => { const id = o.create(q); o.toggle(id); input.value = ''; after(); };
  draw(); input.focus();
  input.oninput = draw;
  input.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); anchor.focus(); return; } if (e.key === 'Enter') { e.preventDefault(); const q = input.value.trim(); if (!q) return; const hit = o.items().find(x => x.name.toLowerCase() === q.toLowerCase()); if (hit) { o.toggle(hit.id); input.value = ''; after(); } else create(q); } };
  pop.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pick) { o.toggle(b.dataset.pick); after(); } else if (b.dataset.pickCreate != null) create(input.value.trim()); };
}
function statusPopover(anchor, kind, ids) {
  const list = kind === 'org' ? D.orgStatuses : D.contactStatuses, rec = id => kind === 'org' ? org(id) : contact(id), noun = kind === 'org' ? 'organisation' : 'contact';
  pickPopover(anchor, {label: 'Status', placeholder: 'Find or create a status',
    items: () => list.map(s => { const n = ids.filter(id => rec(id).statuses.includes(s.id)).length; return {id: s.id, name: s.name, colour: s.colour, state: n === ids.length ? 'on' : n ? 'part' : 'off'}; }),
    toggle: sid => { const s = list.find(x => x.id === sid), on = ids.every(id => rec(id).statuses.includes(sid)); ids.forEach(id => { const x = rec(id); x.statuses = on ? x.statuses.filter(v => v !== sid) : [...x.statuses.filter(v => v !== sid), sid]; });
      log('Status', (on ? 'Removed ' : 'Added ') + s.name + (on ? ' from ' : ' to ') + (ids.length > 1 ? plural(ids.length, noun) : kind === 'org' ? rec(ids[0]).name : nameOf(rec(ids[0])))); },
    create: name => { const s = {id: (kind === 'org' ? 'os' : 'cs') + newId(''), name, colour: freeColour(list)}; list.push(s); log('Status', 'Created ' + name); return s.id; },
    cell: ids.length === 1 ? () => statusCell(kind, ids[0], rec(ids[0]).statuses, anchor.classList.contains('small')) : null,
    foot: '<small>' + (ids.length > 1 ? plural(ids.length, noun) : 'Shared by every ' + noun) + '</small>' + link('Edit statuses', 'data-edit-statuses="' + kind + '"')});
}
// An organisation is in a segment as a whole (contacts added later included), or some of its contacts are ("part").
const segState = (kind, id, g) => kind === 'org' ? (g.members.some(m => m.org === id) ? 'on' : contactsOf(id).some(c => segOfContact(c).includes(g)) ? 'part' : 'off') : (segOfContact(contact(id)).includes(g) ? 'on' : 'off');
function joinSegment(g, kind, id) {
  if (kind === 'org') { g.members = g.members.filter(m => !(m.contact && contact(m.contact).org === id) && m.org !== id); g.members.push({org: id, excluded: []}); return; }
  const c = contact(id), m = g.members.find(x => x.org && x.org === c.org);
  if (m && (m.excluded || []).includes(id)) m.excluded = m.excluded.filter(x => x !== id); else if (!g.members.some(x => x.contact === id)) g.members.push({contact: id});
}
// Leaving a segment: a contact reached through its whole organisation is excluded instead.
function leaveSegment(g, kind, id) {
  if (kind === 'org') { g.members = g.members.filter(m => m.org !== id); return; }
  const c = contact(id), direct = g.members.find(m => m.contact === id);
  if (direct) g.members = g.members.filter(m => m !== direct); else { const m = g.members.find(m => m.org && m.org === c.org); if (m) m.excluded = [...(m.excluded || []), id]; }
}
function segPopover(anchor, kind, id) {
  const name = () => kind === 'org' ? org(id).name : nameOf(contact(id));
  pickPopover(anchor, {label: 'Segments', placeholder: 'Find or create a segment',
    items: () => D.segments.map(g => { const st = segState(kind, id, g); return {id: g.id, name: g.name, state: st, note: st === 'part' ? 'some contacts' : ''}; }),
    toggle: gid => { const g = D.segments.find(x => x.id === gid), on = segState(kind, id, g) === 'on'; (on ? leaveSegment : joinSegment)(g, kind, id); log('Segment', (on ? 'Removed ' : 'Added ') + name() + (on ? ' from ' : ' to ') + g.name); },
    create: n => { const g = {id: newId('g'), name: n, members: []}; D.segments.push(g); log('Segment', 'Created ' + n); return g.id; },
    cell: () => segCell(kind, id),
    foot: '<small>' + (kind === 'org' ? 'Ticks the whole organisation' : 'For this contact only') + '</small>' + link('Edit segments', 'data-edit-segments')});
}
const PALETTE = ['#5b7bd0', '#2f8a64', '#8a5a2b', '#1f7a8c', '#8538a4', '#cd6835', '#c8553f', '#536478', '#e0a72e', '#7fb89c'];
const freeColour = list => PALETTE.find(c => !list.some(s => s.colour.toLowerCase() === c)) || PALETTE[list.length % PALETTE.length];
const closePop = () => $('#popover')?.remove();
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
function saveSegments() {
  const d = S.segDraft, fresh = ($('#seg-new')?.value || '').trim(); let targets = d.segs.map(id => D.segments.find(g => g.id === id));
  if (fresh) { let g = D.segments.find(x => x.name.toLowerCase() === fresh.toLowerCase()); if (!g) { g = {id: newId('g'), name: fresh, members: []}; D.segments.push(g); } targets.push(g); }
  if (!targets.length) return notify('Pick a segment or type a new one.');
  for (const g of targets) {
    for (const [oid, x] of Object.entries(d.orgs)) { if (x.whole) joinSegment(g, 'org', oid); else x.picked.forEach(cid => joinSegment(g, 'contact', cid)); }
    d.contacts.forEach(cid => joinSegment(g, 'contact', cid));
    log('Segment', 'Added ' + plural(Object.keys(d.orgs).length + d.contacts.length, 'selection') + ' to ' + g.name);
  }
  S.sel = []; closeDrawer(); render(); notify('Added to ' + targets.map(g => g.name).join(', ') + '.');
}
function editSegmentsDrawer() {
  drawer('Edit segments', '<p class="drawer-lead">Rename a segment to the name of another to merge them. Deleting a segment never deletes anyone. You can also tick segments straight in any Segments cell.</p>' +
    D.segments.map(g => '<div class="list-edit"><input data-seg-name="' + g.id + '" value="' + E(g.name) + '" aria-label="Segment name"><small class="muted">' + plural(AU.membersOf(D, g).length, 'contact') + '</small><button type="button" class="icon-btn" data-seg-delete="' + g.id + '" aria-label="Delete ' + E(g.name) + '">' + i15(I.x) + '</button></div>').join('') +
    '<label class="field">New segment<input id="seg-add" placeholder="Name"></label>', '<button type="button" class="primary" data-seg-edits>Save</button>');
}
function saveSegmentEdits() {
  for (const inp of $$('[data-seg-name]')) {
    const g = D.segments.find(x => x.id === inp.dataset.segName); if (!g) continue; const name = inp.value.trim(); if (!name || name === g.name) continue;
    const other = D.segments.find(x => x !== g && x.name.toLowerCase() === name.toLowerCase());
    if (other) { g.members.forEach(m => other.members.some(o => (m.org && o.org === m.org) || (m.contact && o.contact === m.contact)) || other.members.push(m)); D.segments.splice(D.segments.indexOf(g), 1); notify(g.name + ' merged into ' + other.name + '.'); } else g.name = name;
  }
  const add = $('#seg-add')?.value.trim(); if (add && !D.segments.some(g => g.name.toLowerCase() === add.toLowerCase())) D.segments.push({id: newId('g'), name: add, members: []});
  closeDrawer(); render();
}

/* ---------- Statuses, labels and types: one list editor ---------- */
const swapIn = key => (x, v, old) => x[key] = [...new Set(x[key].map(s => s === old ? v : s).filter(Boolean))];
const LISTS = {org: ['Organisation statuses', () => D.orgStatuses, 'os', id => D.orgs.filter(o => o.statuses.includes(id)), swapIn('statuses')],
  contact: ['Contact statuses', () => D.contactStatuses, 'cs', id => D.contacts.filter(c => c.statuses.includes(id)), swapIn('statuses')],
  label: ['Update labels', () => D.labels, 'l', id => D.updates.filter(u => u.labels.includes(id)), swapIn('labels')]};
function listEditor(kind) {
  const [name, items, , usedBy] = LISTS[kind];
  return '<div class="list-editor" data-list="' + kind + '">' + items().map((s, i) => '<div class="list-edit"><input type="color" value="' + s.colour + '" data-li-colour="' + kind + '|' + s.id + '" aria-label="Colour"><input data-li-name="' + kind + '|' + s.id + '" value="' + E(s.name) + '" aria-label="Name"><small class="muted">' + usedBy(s.id).length + '</small>' +
    '<button type="button" class="icon-btn" data-li-move="' + kind + '|' + s.id + '|-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">↑</button><button type="button" class="icon-btn" data-li-move="' + kind + '|' + s.id + '|1"' + (i < items().length - 1 ? '' : ' disabled') + ' aria-label="Move down">↓</button><button type="button" class="icon-btn" data-li-delete="' + kind + '|' + s.id + '" aria-label="Delete ' + E(s.name) + '">' + i15(I.x) + '</button></div>').join('') +
    '<div class="list-edit add"><input data-li-add="' + kind + '" placeholder="Add ' + (kind === 'label' ? 'a label' : 'a status') + ' and press Enter" aria-label="Add"></div></div>';
}
function listDrawer(kind) { drawer(LISTS[kind][0], '<p class="drawer-lead">' + (kind === 'label' ? 'Labels are yours; every update can have any of them.' : 'One list for every ' + (kind === 'org' ? 'organisation' : 'contact') + ' in the workspace; each can have several. Rename to an existing name to merge. You can also tick or type a new status straight in any Status cell.') + '</p>' + listEditor(kind) + '<div class="btn-row"><button type="button" class="primary" data-close>Done</button></div>'); }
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
    '<dl class="facts"><dt>Status</dt><dd>' + statusCell('org', oid, o.statuses) + '</dd><dt>Segments</dt><dd>' + segCell('org', oid) + '</dd>' +
    '<dt>Owner</dt><dd><select data-owner="' + oid + '">' + D.team.map(m => '<option value="' + m.id + '"' + (o.owner === m.id ? ' selected' : '') + '>' + E(m.name) + '</option>').join('') + '</select></dd>' +
    '<dt>Next step</dt><dd class="next-edit"><input data-next-text="' + oid + '" value="' + E(o.next?.text || '') + '" placeholder="What happens next"><input type="date" data-next-date="' + oid + '" value="' + E(o.next?.date || '') + '"></dd></dl>' +
    '<h3 class="sub-h">Contacts <small class="muted">' + cs.length + '</small></h3><div class="contact-list">' + cs.map(c => '<div class="contact-line"><div>' + contactLink(c) + '<small class="row-sub">' + E(c.title) + ' · ' + E(c.email) + '</small></div>' + statusCell('contact', c.id, c.statuses, true) + '</div>').join('') + link('＋ Add contact', 'data-new-investor="person|' + oid + '"') + '</div>' +
    (cda ? '<h3 class="sub-h">CDA</h3>' + cdaSteps(cda) + (cda.final ? '<p class="small-note">Counts for every room shared with ' + E(o.name) + '. ' + link('Undo final', 'data-cda-undo="' + oid + '"') + '</p>' : cda.returned ? '<button type="button" class="primary" data-cda-final="' + oid + '">Confirm CDA</button>' : '<p class="small-note">' + link('Mark final', 'data-cda-final="' + oid + '"') + ' if it was signed outside the app.</p>') : '') +
    (roomsHtml ? '<h3 class="sub-h">Data rooms</h3>' + roomsHtml : '') +
    '<h3 class="sub-h">Activity</h3><div class="timeline">' + (ev.map(e => '<div class="tl-row">' + kindIcon(e.kind, 'sm') + '<span>' + E(e.text) + (e.cid ? ' <span class="muted">· ' + E(nameOf(contact(e.cid))) + '</span>' : '') + '</span><small class="muted">' + when(e.date) + '</small></div>').join('') || '<p class="muted">No activity yet.</p>') + '</div>' +
    '<div class="internal"><h3 class="sub-h">Notes and private files <small class="muted">never shared</small></h3>' + o.notes.map(n => '<div class="note-entry">' + E(n.text) + '<br>' + meta(n.by, n.date) + '</div>').join('') +
    '<div class="note-input"><textarea rows="2" id="note-text" placeholder="Add a note"></textarea><button type="button" data-note="' + oid + '">Add note</button></div>' +
    '<div class="files">' + o.files.map(f => '<span class="file-chip">' + i15(I.file) + '<span>' + E(f.name) + '</span><small>' + E(f.size) + '</small></span>').join('') + '<label class="file-btn">' + i15(I.upload) + ' Add file<input type="file" data-org-file="' + oid + '" hidden></label></div></div>' +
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
    (cda ? '<dt>CDA</dt><dd>' + cdaTag(cdaStatus(cda)) + (cda.returned && !cda.final ? ' ' + link('Confirm CDA', 'data-cda-final="' + cid + '"') : '') + '</dd>' : '') + '</dl>' +
    (sh.length ? '<h3 class="sub-h">Data rooms</h3>' + sh.map(s => '<div class="ra-row"><button type="button" class="item-link" data-room="' + s.room + '">' + E(room(s.room).name) + '</button>' + accessChip(s) + '<small class="muted">' + (s.last ? 'Last visit ' + when(s.last) + ' · ' + mins(secondsOf(s)) + ' · ' + plural(downloadsOf(s).length, 'download') : 'Not opened') + '</small></div>').join('') : '') +
    '<h3 class="sub-h">Activity</h3><div class="timeline">' + (ev.map(e => '<div class="tl-row">' + kindIcon(e.kind, 'sm') + '<span>' + E(e.text) + '</span><small class="muted">' + when(e.date) + '</small></div>').join('') || '<p class="muted">No activity yet.</p>') + '</div>' +
    '<p class="small-note">' + link('Archive contact', 'data-archive-contact="' + cid + '"') + '</p>', '', 'wide');
}
const cdaSteps = (c, noFile) => { const info = {Sent: [c.sent], Downloaded: [c.downloaded], Returned: [c.returned?.date, c.returned?.by], Final: [c.final?.date, c.final?.by]}, at = CDA_STEPS.indexOf(cdaStatus(c));
  return '<ol class="cda-steps">' + CDA_STEPS.map((k, i) => { const [d, by] = info[k]; return '<li class="' + (d ? 'done' : i === at + 1 ? 'next' : '') + (k === 'Final' ? ' final' : '') + '"><i>' + (d ? icon(I.check, 2.4) : '') + '</i><span>' + k + '</span><small>' + (d ? day(d) : k === 'Returned' && c.final ? 'Skipped' : '—') + (by ? '<br>' + E(by) : '') + '</small></li>'; }).join('') + '</ol>' +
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
