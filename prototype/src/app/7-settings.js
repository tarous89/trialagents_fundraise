/* ---------- Settings ---------- */
const SETTINGS = ['Personal', 'App', 'Team', 'Logs', 'Billing', 'Notifications', 'Support'];
const SETTINGS_ICONS = {Personal: 'M3 21h18 M6 21V7l6-4 6 4v14 M9 9h1 M14 9h1 M9 13h1 M14 13h1 M10 21v-4h4v4', App: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.9l-2.8 2.8a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6h-4a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3L4.2 17a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14v-4a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L7 4.2a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3h4a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3L19.8 7a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1.1v4a1.7 1.7 0 0 0-1.6 1z',
  Team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3.5 20a5.5 5.5 0 0 1 11 0 M16 5.5a3 3 0 0 1 0 5.8 M18 20a5 5 0 0 0-3.2-4.7', Logs: 'M3 12h4l2-7 4 14 2-7h6', Billing: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  Notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', Support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9a2.7 2.7 0 0 1 5.2 1c0 2-2.7 2.2-2.7 4 M12 18h.01'};
const PLANS = [{name: 'Free', price: '€0', note: 'Build your list, rooms and updates', features: ['Organisations, contacts, statuses and segments', 'Documents, data rooms and update drafts', 'Record updates shared in meetings', 'Preview anything as a contact', 'Claude and ChatGPT']},
  {name: 'Premium', price: '€249', note: 'Share and send, with your team', features: ['Everything in Free', 'Share data rooms, with CDA, watermark and time limits', 'Send updates, reminders and answers', 'Who opened what, and for how long', 'Unlimited team members', 'Team audit log']}];
// Team emails: each member chooses which they get. There are no room owners; every member can switch any of these on.
const PREFS = [['question', 'teamQuestion'], ['cda', 'teamCdaReturned'], ['colleague', 'teamColleague'], ['firstOpen', 'teamFirstOpen'], ['accessEnded', 'teamAccessEnded'], ['nextStep', 'teamNextStep'], ['comment', 'teamComment'], ['weekly', 'teamWeekly']];
const CONTACT_MAILS = ['contactCode', 'roomShared', 'roomUpdated', 'roomReminder', 'roomCdaReminder', 'roomCdaFinal', 'accessEnding', 'accessExtended', 'accessEnded', 'roomClosed', 'accessRevoked', 'questionReceipt', 'questionAnswer', 'colleagueAdded', 'updateShared'];
const LOG_PAGE = 10;
const field = (label, input, hint) => '<label class="field">' + label + input + '</label>' + (hint ? '<small class="muted field-hint">' + hint + '</small>' : '');
function planCard(pl) {
  const cur = (pl.name === 'Premium') === paid(), up = pl.name === 'Premium';
  return '<div class="plan-card' + (cur ? ' current' : '') + (up ? ' featured' : '') + '"><span class="plan-head"><span class="combined-premium-eyebrow">' + E(pl.name) + '</span>' + (cur ? '<span class="tag good">Current plan</span>' : up ? '<span class="tag info">Needed to share and send</span>' : '') + '</span><strong>' + E(pl.price) + ' <small>/ month</small></strong><p>' + E(pl.note) + '</p><ul>' + pl.features.map(x => '<li>' + icon(I.check) + E(x) + '</li>').join('') + '</ul>' +
    (cur ? '<button type="button" disabled>Your plan</button>' : '<button type="button"' + (up ? ' class="primary"' : '') + ' data-plan="' + pl.name + '">' + (up ? 'Upgrade to ' : 'Switch to ') + pl.name + '</button>') + '</div>';
}
function planGate(what) {
  drawer('This needs Premium', '<p class="drawer-lead">' + E(what) + ' Your list, documents, rooms and drafts stay free, and you can preview anything as a contact.</p><div class="plan-grid compact">' + planCard(PLANS[1]) + '</div>', '<button type="button" data-settings-go="Billing">See plans in Billing</button>');
}
function renderSettings() {
  const tab = S.settingsTab, si = d => '<svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + d + '"></path></svg>';
  const menu = '<div class="pipeline-settings"><nav class="settings-tabs" aria-label="Settings sections">' + SETTINGS.map(n => '<button type="button" data-settings-section="' + n + '" aria-pressed="' + (tab === n) + '" class="' + (tab === n ? 'active' : '') + '">' + si(SETTINGS_ICONS[n]) + n + '</button>').join('') + '</nav></div>';
  let body = '';
  if (tab === 'Personal' || tab === 'Support') body = '<div class="acct">' + (window.FUNDRAISE_ACCOUNT?.[tab] || '') + '</div>';
  if (tab === 'App') {
    const st = D.settings;
    body = panel('Sender', '<form class="pad gearform" data-save-sender>' + field('Company name', '<input name="org" value="' + E(st.sender) + '">') + '<p class="muted mail-from">Emails come from <strong>' + E(MAIL().senderName(st.sender, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Replies go to the team member who sent them.</p><button class="primary">Save</button></form>') +
      panel('Organisation statuses', '<div class="pad"><p class="muted panel-lead">One list for every organisation. Type a new status straight into any Status cell, or ask an assistant.</p>' + listEditor('org') + '</div>') +
      panel('Contact statuses', '<div class="pad"><p class="muted panel-lead">One list for every contact, separate from the organisation’s.</p>' + listEditor('contact') + '</div>') +
      panel('Update labels', '<div class="pad">' + listEditor('label') + '</div>') +
      panel('Organisation types', '<div class="pad"><div class="type-chips">' + st.orgTypes.map(t => '<span class="seg-chip">' + E(t) + '<button type="button" data-type-remove="' + E(t) + '" aria-label="Remove ' + E(t) + '">×</button></span>').join('') + '</div><div class="inline-add"><input id="type-add" placeholder="Add a type"><button type="button" data-type-add>Add</button></div></div>') +
      panel('Defaults for new rooms', '<form class="pad gearform" data-save-settings>' + field('Access lasts', '<select name="days">' + [7, 14, 30, 60, 90].map(n => '<option value="' + n + '"' + (st.accessDays === n ? ' selected' : '') + '>' + n + ' days</option>').join('') + '</select>', 'Everyone gets a heads-up 3 days and 1 day before it ends.') +
        '<div class="field"><span>Identity</span>' + seg([['code', 'Email code'], ['account', 'TrialAgents account']], st.identity, 'data-default-identity', 'Identity') + '</div>' +
        sw('name="downloads"', st.downloads, 'Allow downloads') + sw('name="watermark"', st.watermark, 'Watermark pages') +
        field('Remind about an unreturned CDA after', '<select name="cda">' + [0, 3, 7, 14].map(n => '<option value="' + n + '"' + (st.cdaRemindDays === n ? ' selected' : '') + '>' + (n ? n + ' days' : 'Never') + '</option>').join('') + '</select>') +
        sw('name="updateLinkOpens"', st.updateLinkOpens, 'View online opens updates without an email code <small class="muted">(rooms always ask)</small>') + '<button class="primary">Save</button></form>') +
      (D.example ? panel('Example data', '<div class="pad"><p>This workspace starts with Lumen Bio, a fictional company, so you can try everything. Example data never emails anyone.</p><button type="button" data-delete-example>Delete example data</button></div>') : '') +
      '<div class="assistant-settings-cards">' + ['ChatGPT', 'Claude'].map(n => panel(n, '<div class="pad"><p>Connect to use Fundraise inside ' + n + '. With your permission, ' + n + ' can do everything you can do here: import and tidy your list, set statuses and segments, organise documents, build rooms, draft updates and answers. It asks you before anything is sent to a contact, and it can read the log but never change it.</p><button type="button" class="assistant-link" data-handoff="' + n + '" data-prompt="">' + (A[n] || '') + '<span>Connect to ' + n + '</span></button></div>')).join('') + '</div>';
  }
  if (tab === 'Team') {
    const invite = paid() ? '<form class="pad gearform" data-invite>' + field('Email', '<input type="email" required>') + field('Access', '<select><option>Editor</option><option>Read only</option></select>') + '<div class="composer-row">' + previewLink('teamInvite') + '<button class="primary">Send invitation</button></div></form>'
      : '<div class="pad"><p>Invite your team with Premium, €249 per month.</p><button class="primary" data-plan="Premium">Upgrade · €249 / month</button></div>';
    body = panel('Members', '<div class="pad">' + (paid() ? D.team : D.team.slice(0, 1)).map(m => '<div class="member-row">' + meta(m.name) + '<small class="muted">' + E(m.title) + ' · ' + E(m.email) + '</small>' + (m.role === 'Owner' ? '<span class="tag">Owner</span>' : '<select aria-label="Access"><option' + (m.role === 'Editor' ? ' selected' : '') + '>Editor</option><option' + (m.role === 'Read-only' ? ' selected' : '') + '>Read only</option><option>Remove member</option></select>') + '</div>').join('') +
      '<p class="muted small">Everyone on the team sees every organisation, room and update. Editors change and send; read-only members look. Each member chooses their own email notifications.</p></div>') + panel('Invite team members', invite);
  }
  if (tab === 'Logs') {
    const f = S.logF, q = f.q.toLowerCase(), uniq = i => [...new Set(D.log.map(e => e[i]))].sort();
    const rows = D.log.filter(e => (!q || e.join(' ').toLowerCase().includes(q)) && (!f.source || e[2] === f.source) && (!f.action || e[3] === f.action));
    const pages = Math.max(1, Math.ceil(rows.length / LOG_PAGE)), pg = Math.min(S.logPage, pages), shown = rows.slice((pg - 1) * LOG_PAGE, pg * LOG_PAGE);
    const pick = (k, i, label) => '<label>' + label + '<select data-logf="' + k + '"><option value="">All</option>' + uniq(i).map(x => '<option' + (x === f[k] ? ' selected' : '') + '>' + E(x) + '</option>').join('') + '</select></label>';
    body = '<p class="small-note">The app writes an entry for every change, made by a person or an assistant. Nobody can edit or delete an entry, on the team or through Claude or ChatGPT.</p><div class="filters adaptive-bar"><div class="filter-line"><label>Search<input type="search" data-logf="q" value="' + E(f.q) + '" placeholder="Member, action or record"></label>' + pick('source', 2, 'Source') + pick('action', 3, 'Action') + '</div></div>' +
      panel('Audit history <span class="count">' + rows.length + '</span>', '<div class="log-list">' + shown.map(e => '<div class="log-row"><small class="muted">' + dayY(e[0]) + '</small><span>' + E(e[1]) + '</span>' + (['App', 'Contact'].includes(e[2]) ? '<small class="muted">' + e[2] + '</small>' : tag(e[2], 'ai')) + '<strong>' + E(e[3]) + '</strong><span>' + E(e[4]) + '</span></div>').join('') + '</div>' +
        (pages > 1 ? '<nav class="pager" aria-label="Log pages">' + [...Array(pages)].map((_, i) => '<button type="button" data-log-page="' + (i + 1) + '"' + (i + 1 === pg ? ' class="on" aria-current="page"' : '') + '>' + (i + 1) + '</button>').join('') + '</nav>' : ''), 'audit-panel');
  }
  if (tab === 'Billing') body = (paid() ? '<section class="sub-card" aria-label="Your subscription"><div class="sub-main"><span class="sub-eyebrow">' + icon(I.check) + ' Current plan</span><h2>Fundraise Premium</h2><p class="sub-price"><strong>€249</strong><span>/ month · billed monthly</span></p><dl class="sub-facts"><div><dt>Renews</dt><dd>' + dayY('2027-01-04') + '</dd></div><div><dt>Team</dt><dd>' + plural(D.team.length, 'member') + ' · unlimited</dd></div><div><dt>Payment</dt><dd>Card ending 4242</dd></div></dl></div>' +
      '<div class="sub-side"><ul class="sub-incl">' + PLANS[1].features.slice(1).map(x => '<li>' + icon(I.check) + E(x) + '</li>').join('') + '</ul><div class="sub-actions"><button type="button" class="primary" data-done="Prototype: the billing portal would open">Manage billing</button></div></div></section>' : '') +
    panel('Plans', '<p class="pad muted panel-lead">Everything that emails a contact needs Premium. In this prototype, choosing a plan switches at once so you can see both.</p><div class="plan-grid two">' + PLANS.map(planCard).join('') + '</div>');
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
  const a = S.aud, r = room(a?.mode === 'room' ? a.id : S.roomId) || D.rooms[1], u = a?.mode === 'update' ? upd(a.id) : upd(S.updateId) || D.updates[0];
  const first = a ? recipients(a).to[0] : null, c = first || (S.surface === 'viewer' ? contact(S.viewer.contact) : contact('c1'));
  const msg = $('#drawer[open] #aud-msg')?.value || '', q = D.questions.find(x => x.room === r.id) || D.questions[0];
  const s = D.shares.find(x => x.room === r.id && x.contact === c.id);
  const until = $('#drawer[open] #share-until')?.value || $('#drawer[open] #ext-date')?.value || s?.ends || addDays(D.today, D.settings.accessDays);
  return {org: D.settings.sender, user: D.user.name, userEmail: D.user.email, contact: c.first, contactOrg: c.org ? orgName(c) : '', room: r.name, until: dayY(until), previous: s ? dayY(s.ends) : '', cda: r.cda ? (cdaStatus(cdaFor(c)) === 'Final' ? 'Final · everything is open to you' : 'Sign our CDA first; ' + plural(r.items.filter(i => i.wait).length, 'document') + ' open once it is final') : '',
    message: msg, link: 'https://fundraise.trialagents.com/r/' + (s?.id || 'example'), update: u.title, full: a?.mode === 'update' && !a.inEmail ? '' : u.body, changes: roomChanges(r).map(([k, d]) => d.name + ' (' + k.toLowerCase() + ')'),
    question: q.text, answer: $('#ans-' + q.id)?.value.trim() || q.answer?.text || 'US, EU and Japan.', asked: nameOf(contact(D.shares.find(x => x.id === q.share).contact)), doc: q.doc ? doc(q.doc).name : '', code: '482 913',
    colleague: 'Sara Lind', role: 'Editor', step: 'Partner meeting with full team', items: key === 'teamAccessEnded' ? ['Ravi Patel · Halden Bio Partners', 'Julia Novak · Halden Bio Partners'] : [['Open questions', String(openQuestions().length)], ['Signed CDAs to confirm', String(D.cdas.filter(x => x.returned && !x.final).length)], ['Access ending this week', String(D.shares.filter(x => accessOf(x) === 'Ending soon').length)], ['Next steps due', String(D.orgs.filter(o => o.next && o.next.date <= addDays(D.today, 7)).length)]]};
}
function emailPreview(key) {
  const m = MAIL().render(key, mailCtx(key), $('link[rel=icon]')?.href || ''), t = MAIL().T[key];
  let dlg = $('#mailpreview');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'mailpreview'; dlg.className = 'mail-preview'; document.body.append(dlg); dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-mail-close]')) dlg.close(); }); }
  const to = t.audience === 'team' ? D.user : (S.aud && recipients(S.aud).to[0]) || contact('c1');
  dlg.innerHTML = '<div class="mail-head"><div class="line"><h2>' + E(m.subject) + '</h2><button type="button" data-mail-close aria-label="Close">✕</button></div><dl class="mail-meta"><dt>From</dt><dd>' + E(m.from.replace(/"/g, '')) + '</dd>' + (m.replyTo ? '<dt>Reply to</dt><dd>' + E(m.replyTo) + '</dd>' : '') + '<dt>To</dt><dd>' + E((to.first ? nameOf(to) : to.name) + ' <' + to.email + '>') + (S.aud && t.audience === 'contact' && count() > 1 ? ' and ' + (count() - 1) + ' more, each on their own' : '') + '</dd><dt>Sent</dt><dd>' + E(t.when) + '</dd></dl></div><iframe title="Email preview" sandbox=""></iframe>';
  dlg.querySelector('iframe').srcdoc = m.html;
  if (!dlg.open) dlg.showModal();
}

/* ---------- Drawers, dialogs, assistants ---------- */
function drawer(heading, body, actions, cls) {
  const d = $('#drawer'); d.className = 'drawer' + (cls ? ' ' + cls : '');
  d.innerHTML = '<div class="grip"></div><form id="editform" onsubmit="return false"><div class="line"><h2>' + heading + '</h2><button type="button" data-close aria-label="Close">✕</button></div>' + body + (actions ? '<div class="save"><button type="button" class="cancel" data-close>Cancel</button>' + actions + '</div>' : '') + '</form>';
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
function handoff(name, prompt) {
  drawer('Continue in ' + E(name), '<p class="drawer-lead">' + E(name) + ' opens TrialAgents Fundraise with this request. What it drafts comes back here under its name for your review. Nothing goes to a contact without your approval.</p><label class="field">Prepared request<textarea rows="5">' + E(prompt || 'Open TrialAgents Fundraise for ' + D.company + '.') + '</textarea></label>',
    '<button type="button" data-done="Copied">Copy</button><button type="button" class="primary" data-done="Prototype: ' + E(name) + ' would open here">Open ' + E(name) + '</button>');
}
