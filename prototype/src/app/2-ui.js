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
function notify(msg, error) { const n = $('#notice'); n.textContent = msg; n.classList.toggle('error', !!error); clearTimeout(notify.t); notify.t = setTimeout(() => n.textContent = '', error ? 9000 : 3200); }
// A status chip opens the status picker; the same lists serve every organisation (or every contact).
// The assistants are offered in the header, and as a note in each panel that adds something.
const aiNote = (what, prompt) => '<p class="ai-note">' + i15(I.spark) + '<span>You can also ask ' + ['Claude', 'ChatGPT'].map(n => '<button type="button" class="text-link" data-handoff="' + n + '" data-prompt="' + E(prompt) + '">' + n + '</button>').join(' or ') + ' to ' + E(what) + '.</span></p>';
// Status and segment cells open their picker; each record can have several of each.
const statusCell = (kind, id, sids, small) => { const ss = (kind === 'org' ? D.orgStatuses : D.contactStatuses).filter(s => (sids || []).includes(s.id));
  return '<button type="button" class="pick-cell' + (small ? ' small' : '') + '" data-status-pick="' + kind + '|' + id + '" aria-label="Status: ' + E(ss.map(s => s.name).join(', ') || 'none') + '. Change">' + (ss.map(s => '<span class="status-chip' + (small ? ' small' : '') + '" style="--s:' + s.colour + '">' + E(s.name) + '</span>').join('') || '<span class="status-chip none' + (small ? ' small' : '') + '" style="--s:#a3b1bf">Set status</span>') + '</button>'; };
const segCell = (kind, id) => { const whole = kind === 'org' ? segOfOrg(id) : segOfContact(contact(id)), part = kind === 'org' ? [...new Map(contactsOf(id).flatMap(segOfContact).filter(g => !whole.includes(g)).map(g => [g.id, g])).values()] : [];
  return '<button type="button" class="pick-cell" data-seg-cell="' + kind + '|' + id + '" aria-label="Segments: ' + E([...whole, ...part].map(g => g.name).join(', ') || 'none') + '. Change">' + (whole.map(g => '<span class="seg-chip">' + E(g.name) + '</span>').join('') + part.map(g => '<span class="seg-chip part" title="Some of its contacts">' + E(g.name) + '</span>').join('') || '<span class="seg-chip none">＋ Segment</span>') + '</button>'; };
// Sortable tables: S.sort[table] = [key, 1 | -1]. A heading sorts up, then down. Empty values always go last.
const sortRows = (table, items, keys) => { const [k, dir] = S.sort[table] || [], f = keys[k]; if (!f) return items; const empty = v => v == null || v === '';
  return items.map(x => [x, f(x)]).sort((a, b) => empty(a[1]) - empty(b[1]) || (typeof a[1] === 'number' && typeof b[1] === 'number' ? a[1] - b[1] : String(a[1]).localeCompare(String(b[1]), 'en', {numeric: true, sensitivity: 'base'})) * dir).map(x => x[0]); };
const sortHead = (table, key, label) => { const [k, dir] = S.sort[table] || [], on = k === key;
  return '<button type="button" class="sort-h' + (on ? ' on' : '') + '" data-sort="' + table + '|' + key + '" title="Sort by ' + E(label.toLowerCase()) + '">' + E(label) + '<i aria-hidden="true">' + (on ? (dir > 0 ? '↑' : '↓') : '↕') + '</i><span class="sr">' + (on ? (dir > 0 ? ', sorted up' : ', sorted down') : '') + '</span></button>'; };
const accessChip = s => { const a = accessOf(s); return '<span class="access-chip" style="--s:' + AX.ACCESS_COLOR[a] + '" title="' + E(room(s.room).name + ': ' + a + (isOpen(s) ? ' · until ' + dayY(s.ends) : '')) + '"><i></i>' + E(room(s.room).name) + ' · ' + E(a) + '</span>'; };
const cdaTag = st => st ? tag(st === 'Final' ? 'CDA final' : 'CDA ' + st.toLowerCase(), {Final: 'good', Returned: 'warn', Downloaded: 'info', Sent: ''}[st]) : '';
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
  const v = S.viewer, c = contact(v.contact);
  nav.innerHTML = S.surface === 'viewer'
    ? (v.step === 'code' ? '' : '<span style="color:#d8e6dd;font-size:14px">' + E(nameOf(c)) + (c.org ? ' · ' + E(orgName(c)) : '') + '</span><button type="button" class="assistant-link" data-v-signout>Sign out</button>')
    : ['ChatGPT', 'Claude'].map(n => '<a class="assistant-link" href="#" data-handoff="' + n + '" data-prompt="">' + (A[n] || '') + '<span>Open in ' + n + '</span></a>').join('');
  nav.onclick = e => { const b = e.target.closest('[data-handoff],[data-v-signout]'); if (!b) return; e.preventDefault(); if (b.dataset.vSignout != null) { S.viewer.step = 'code'; S.viewer.codeSent = false; render(); } else handoff(b.dataset.handoff, b.dataset.prompt); };
}
function renderRail() {
  const on = k => S.view === k || (k === 'updates' && S.view === 'update') || (k === 'rooms' && S.view === 'room');
  const btn = (k, t) => '<button data-tab="' + t + '" data-nav="' + k + '" class="' + (on(k) ? 'active' : '') + '" aria-label="' + t + '" title="' + t + '">' + icon(I[k]) + '<span>' + t + '</span></button>';
  $('#rail').innerHTML = '<nav class="rail-nav" aria-label="Workspace tabs"><div class="rail-company"><strong>' + E(D.company) + '</strong><small>' + (paid() ? 'Premium' : 'Free') + '</small></div><div class="rail-sep"></div>' + PAGES.map(([k, t]) => btn(k, t)).join('') + '</nav>' +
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
