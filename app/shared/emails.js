// TrialAgents Fundraise emails. The layout of TrialAgents Feasibility and Outsource, one template per email.
// Used by the prototype for previews, by build.mjs to write dist/emails/, and later by the production server.
//
// Sender: fundraise@trialagents.com, shown as "<Company> via TrialAgents". Emails to contacts carry Reply-To set to
// the person who acted, so a reply reaches a person. Team emails go to each team member who keeps that
// notification on (Settings › Notifications).
(() => {
const ADDRESS = 'fundraise@trialagents.com';
const E = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const senderName = (org, user) => ((org || '').trim() || (user || '').trim() || 'TrialAgents') + ' via TrialAgents';
const fromHeader = (org, user) => '"' + senderName(org, user).replace(/"/g, '') + '" <' + ADDRESS + '>';

const p = (html, bottom = 14) => '<p style="margin:0 0 ' + bottom + 'px;color:#46564e;font-size:16px;line-height:1.6">' + html + '</p>';
const paras = text => String(text || '').trim().split(/\n{2,}/).map(x => p(E(x).replace(/\n/g, '<br>'))).join('');
const facts = rows => rows.filter(r => r && r[1]).length ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 22px;background:#f6f9f7;border:1px solid #e3ebe6;border-radius:10px"><tr><td style="padding:6px 18px">' +
  rows.filter(r => r && r[1]).map(([k, v], i) => '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"' + (i ? ' style="border-top:1px solid #e3ebe6"' : '') + '><tr><td width="132" valign="top" style="padding:10px 12px 10px 0;color:#2f8f63;font-size:12px;letter-spacing:.06em;text-transform:uppercase">' + E(k) + '</td><td valign="top" style="padding:10px 0;color:#102018;font-size:15px;line-height:1.5">' + v + '</td></tr></table>').join('') + '</td></tr></table>' : '';
const quote = (label, text, by) => text ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px"><tr><td style="padding:12px 16px;border-left:3px solid #9cc3b0;background:#f5f9f7;border-radius:0 8px 8px 0"><p style="margin:0 0 4px;color:#2f8f63;font-size:12px;letter-spacing:.06em;text-transform:uppercase">' + E(label) + '</p><p style="margin:0;color:#102018;font-size:15px;line-height:1.55">' + E(text).replace(/\n/g, '<br>') + '</p>' + (by ? '<p style="margin:6px 0 0;color:#839087;font-size:13px">' + E(by) + '</p>' : '') + '</td></tr></table>' : '';
const button = (label, href) => '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:4px 0 22px"><tr><td style="border-radius:9px;background:#2fa66f"><a href="' + E(href) + '" style="display:inline-block;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:12px 20px;border-radius:9px">' + E(label) + '</a></td></tr></table>';
const small = html => '<p style="margin:0 0 14px;color:#66756d;font-size:14px;line-height:1.6">' + html + '</p>';
const code = c => '<p style="margin:6px 0 22px;font-size:34px;letter-spacing:.3em;font-weight:700;color:#102018">' + E(c) + '</p>';

function layout({logo, eyebrow, title, preheader, body, footer}) {
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + E(title) + '</title></head>' +
    '<body style="margin:0;background:#f3f6f4;font-family:Inter,Arial,sans-serif;color:#102018">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + E(preheader || '') + '</div>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f4;padding:32px 16px"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #dfe7e2;border-radius:14px;overflow:hidden">' +
    '<tr><td style="padding:26px 30px 18px">' +
    '<table role="presentation" cellspacing="0" cellpadding="0" style="margin-bottom:24px"><tr><td><img src="' + E(logo) + '" alt="" width="34" height="34" style="display:block;width:34px;height:34px;object-fit:contain"></td><td style="padding-left:10px;font-size:18px;font-weight:700;color:#102018">TrialAgents <span style="font-weight:400;color:#46564e">Fundraise</span></td></tr></table>' +
    '<p style="margin:0 0 8px;color:#2f8f63;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">' + E(eyebrow) + '</p>' +
    '<h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#102018">' + E(title) + '</h1>' + body +
    '</td></tr><tr><td style="padding:20px 30px 26px;border-top:1px solid #edf1ef"><p style="margin:0;color:#839087;font-size:12px;line-height:1.6">' + footer + '<br><a href="https://trialagents.com" style="color:#2f8f63;text-decoration:none">TrialAgents.com</a></p></td></tr>' +
    '</table></td></tr></table></body></html>';
}
const contactFooter = c => 'Sent by ' + E(c.org) + ' through TrialAgents Fundraise from ' + ADDRESS + '. Reply to this email to reach ' + E(c.user) + '.<br>This link is for you. Forwarding it does not give access: the page asks for a code sent to your email.';
const teamFooter = c => 'Sent by TrialAgents Fundraise for ' + E(c.org) + '. Choose which emails you get in Settings › Notifications.';
const greet = name => p('Dear ' + E(name || 'colleague') + ',');
// The user's own message, sent as written; a greeting is added for each recipient when the text has none.
const own = (c, fallback) => c.message ? (/^\s*(dear|hello|hi)\b/i.test(c.message) ? '' : greet(c.contact)) + paras(c.message) : fallback;
const signoff = c => p('Kind regards,<br>' + E(c.user) + '<br>' + E(c.org), 0);
const roomFacts = c => facts([['From', E(c.org) + ' · ' + E(c.user)], ['Data room', E(c.room)], ['CDA', c.cda || ''], ['Access until', E(c.until)]]);

// c: org, user, userEmail, contact (recipient's name), room, until, previous, cda, message, link, update, changes[], question, answer, asked, doc, code, items…
const T = {
  contactCode: {audience: 'contact', label: 'Email code', when: 'Automatic: a contact asks for a code on the viewer page.', subject: c => c.code + ' is your code for ' + c.org,
    render: c => ({eyebrow: 'Email code', title: 'Your code', preheader: 'Valid for 10 minutes.', body: p('Enter this code to open what ' + E(c.org) + ' shared with you:') + code(c.code) + small('It is valid for 10 minutes. If you did not ask for it, ignore this email.'), footer: contactFooter(c)})},
  roomShared: {audience: 'contact', label: 'Data room shared', when: 'Share, on a data room.', subject: c => c.org + ' shared ' + c.room + ' with you',
    render: c => ({eyebrow: 'Data room', title: c.room, preheader: c.org + ' shared a data room with you until ' + c.until + '.', body: own(c, greet(c.contact) + p(E(c.org) + ' has shared its <strong>' + E(c.room) + '</strong> data room with you.') + signoff(c)) + roomFacts(c) + button('Open the data room', c.link) +
      small('To open it, you enter a code we send to this address. Access ends on ' + E(c.until) + '; you will be reminded 3 days and 1 day before.'), footer: contactFooter(c)})},
  roomUpdated: {audience: 'contact', label: 'Data room updated', when: 'Notify people with access, after documents are added or replaced.', subject: c => 'New in ' + c.room,
    render: c => ({eyebrow: 'Data room updated', title: 'New in ' + c.room, preheader: (c.changes || []).length + ' changes', body: own(c, greet(c.contact) + p(E(c.org) + ' has updated the <strong>' + E(c.room) + '</strong> data room.') + signoff(c)) +
      facts([['What is new', (c.changes || []).map(E).join('<br>')]]) + button('Open the data room', c.link), footer: contactFooter(c)})},
  roomReminder: {audience: 'contact', label: 'Reminder', when: 'Remind, for a contact who has not opened the room or whose CDA is not final.', subject: c => 'Reminder: ' + c.room,
    render: c => ({eyebrow: 'Reminder', title: c.room, preheader: 'Your access lasts until ' + c.until + '.', body: own(c, greet(c.contact) + p('A reminder that ' + E(c.org) + '’s <strong>' + E(c.room) + '</strong> data room is open to you until ' + E(c.until) + '.') + signoff(c)) + roomFacts(c) + button('Open the data room', c.link), footer: contactFooter(c)})},
  roomCdaReminder: {audience: 'contact', label: 'CDA reminder', when: 'Automatic: the days in Settings › App after a room with a CDA is shared, while the CDA is not returned or final.', subject: c => 'Your CDA with ' + c.org,
    render: c => ({eyebrow: 'CDA reminder', title: 'Your CDA is waiting', preheader: 'Sign and upload the CDA to open the whole data room.', body: greet(c.contact) + p('Part of the <strong>' + E(c.room) + '</strong> data room opens once the CDA with ' + E(c.org) + ' is signed and confirmed. Download it, sign it and upload it in the data room, or reply to this email.') + signoff(c) + button('Open the CDA', c.link), footer: contactFooter(c)})},
  roomCdaFinal: {audience: 'contact', label: 'Data room fully open', when: 'Offered, ticked by default, when a CDA is marked final and documents were waiting.', subject: c => c.room + ' is fully open',
    render: c => ({eyebrow: 'CDA final', title: c.room + ' is fully open', preheader: 'Every document is now open to you.', body: own(c, greet(c.contact) + p('Thank you for the CDA. It is now final, and every document in <strong>' + E(c.room) + '</strong> is open to you.') + signoff(c)) + roomFacts({...c, cda: 'Final'}) + button('Open the data room', c.link), footer: contactFooter(c)})},
  accessEnding: {audience: 'contact', label: 'Access ending', when: 'Automatic: 3 days and 1 day before a contact’s access ends.', subject: c => 'Your access to ' + c.room + ' ends ' + c.until,
    render: c => ({eyebrow: 'Access ending', title: 'Access ends ' + c.until, preheader: 'Contact ' + c.user + ' to extend it.', body: greet(c.contact) + p('Your access to ' + E(c.org) + '’s <strong>' + E(c.room) + '</strong> data room ends on <strong>' + E(c.until) + '</strong>. To extend it, reply to this email.') + button('Open the data room', c.link), footer: contactFooter(c)})},
  accessExtended: {audience: 'contact', label: 'Access extended', when: 'Extend or Reopen, ticked by default.', subject: c => 'Your access to ' + c.room + ' now lasts until ' + c.until,
    render: c => ({eyebrow: 'Access extended', title: c.room, preheader: 'Now open until ' + c.until + '.', body: own(c, greet(c.contact) + p(E(c.org) + ' has extended your access to <strong>' + E(c.room) + '</strong>.') + signoff(c)) + facts([['Before', E(c.previous)], ['Now until', '<strong>' + E(c.until) + '</strong>']]) + button('Open the data room', c.link), footer: contactFooter(c)})},
  accessEnded: {audience: 'contact', label: 'Access ended', when: 'Automatic, the day after access ends, when the room’s setting is on.', subject: c => 'Your access to ' + c.room + ' has ended',
    render: c => ({eyebrow: 'Access ended', title: c.room, preheader: 'Reply to ask for more time.', body: greet(c.contact) + p('Your access to ' + E(c.org) + '’s <strong>' + E(c.room) + '</strong> data room ended on ' + E(c.until) + '. Reply to this email if you need more time.'), footer: contactFooter(c)})},
  roomClosed: {audience: 'contact', label: 'Data room closed', when: 'Close room, ticked by default.', subject: c => c.room + ' is closed',
    render: c => ({eyebrow: 'Data room closed', title: c.room, preheader: 'The link no longer opens the room.', body: own(c, greet(c.contact) + p(E(c.org) + ' has closed the <strong>' + E(c.room) + '</strong> data room. Thank you for your time.') + signoff(c)), footer: contactFooter(c)})},
  accessRevoked: {audience: 'contact', label: 'Access revoked', when: 'Revoke, offered, off by default.', subject: c => 'Your access to ' + c.room,
    render: c => ({eyebrow: 'Access ended', title: c.room, preheader: 'The link no longer opens the room.', body: own(c, greet(c.contact) + p('Your access to ' + E(c.org) + '’s <strong>' + E(c.room) + '</strong> data room has ended.') + signoff(c)), footer: contactFooter(c)})},
  questionAnswer: {audience: 'contact', label: 'Answer to a question', when: 'The team answers a question.', subject: c => 'Answer to your question about ' + c.room,
    render: c => ({eyebrow: 'Answer', title: 'Your question about ' + (c.doc || c.room), preheader: c.answer, body: quote('Your question', c.question) + quote('Answer from ' + c.org, c.answer, c.user) + button('Open the question', c.link), footer: contactFooter(c)})},
  questionReceipt: {audience: 'contact', label: 'Question received', when: 'Automatic: a contact asks a question.', subject: c => 'We received your question',
    render: c => ({eyebrow: 'Question received', title: 'Thank you for your question', preheader: c.question, body: quote('Your question', c.question) + p(E(c.org) + ' will answer you by email and in the data room.'), footer: contactFooter(c)})},
  colleagueAdded: {audience: 'contact', label: 'Colleague added', when: 'A contact adds a colleague on the viewer page.', subject: c => c.asked + ' shared ' + c.room + ' with you',
    render: c => ({eyebrow: 'Data room', title: c.room, preheader: c.asked + ' added you.', body: greet(c.contact) + p(E(c.asked) + ' added you to ' + E(c.org) + '’s <strong>' + E(c.room) + '</strong> data room. Your access lasts until ' + E(c.until) + '.') + button('Open the data room', c.link), footer: contactFooter(c)})},
  updateShared: {audience: 'contact', label: 'Update', when: 'Send, on an update.', subject: c => c.update,
    render: c => ({eyebrow: 'Update from ' + c.org, title: c.update, preheader: (c.message || '').slice(0, 90), body: own(c, greet(c.contact) + p('Our latest update is ready.') + signoff(c)) + (c.full || '') + button('View update', c.link), footer: contactFooter(c)})},
  teamInvite: {audience: 'team', label: 'Team invitation', when: 'An owner invites someone (Premium).', subject: c => c.user + ' invited you to ' + c.org + ' on TrialAgents Fundraise',
    render: c => ({eyebrow: 'Invitation', title: 'Join ' + c.org, preheader: 'As ' + c.role, body: p(E(c.user) + ' invited you to work on ' + E(c.org) + '’s investor relations in TrialAgents Fundraise, as ' + E(c.role) + '.') + button('Accept the invitation', c.link), footer: teamFooter(c)})},
  teamQuestion: {audience: 'team', category: 'question', label: 'New question', when: 'A contact asks a question.', subject: c => 'Question from ' + c.asked + ' in ' + c.room,
    render: c => ({eyebrow: 'New question', title: c.asked + ' asked a question', preheader: c.question, body: quote('Question' + (c.doc ? ' about ' + c.doc : ''), c.question, c.asked) + p('The answer goes to ' + E(c.asked) + ' only.') + button('Answer the question', c.link), footer: teamFooter(c)})},
  teamCdaReturned: {audience: 'team', category: 'cda', label: 'Signed CDA returned', when: 'A contact uploads a signed CDA.', subject: c => c.asked + ' returned the signed CDA',
    render: c => ({eyebrow: 'CDA returned', title: 'Check and confirm the CDA', preheader: 'Documents wait until you mark it final.', body: p(E(c.asked) + ' uploaded the signed CDA for ' + E(c.contactOrg) + '. It is in Documents › CDAs.') + p('Check it and mark it final. Until you do, the documents that wait for the CDA stay locked.') + button('Confirm the CDA', c.link), footer: teamFooter(c)})},
  teamColleague: {audience: 'team', category: 'colleague', label: 'Colleague added', when: 'A contact adds a colleague.', subject: c => c.asked + ' added a colleague to ' + c.room,
    render: c => ({eyebrow: 'Colleague added', title: c.colleague + ' can open ' + c.room, preheader: 'Added by ' + c.asked, body: p(E(c.asked) + ' added ' + E(c.colleague) + ' to <strong>' + E(c.room) + '</strong>, with the same end date. You can revoke it on the room’s People tab.') + button('Open People', c.link), footer: teamFooter(c)})},
  teamFirstOpen: {audience: 'team', category: 'firstOpen', label: 'First open', when: 'A contact opens a room for the first time.', subject: c => c.asked + ' opened ' + c.room,
    render: c => ({eyebrow: 'First open', title: c.asked + ' opened ' + c.room, preheader: c.contactOrg, body: p(E(c.asked) + ' (' + E(c.contactOrg) + ') opened the room for the first time.') + button('See activity', c.link), footer: teamFooter(c)})},
  teamAccessEnded: {audience: 'team', category: 'accessEnded', label: 'Access ended', when: 'The day after shares end, one email per room.', subject: c => 'Access ended in ' + c.room,
    render: c => ({eyebrow: 'Access ended', title: 'Access ended in ' + c.room, preheader: (c.items || []).join(', '), body: facts([['Ended yesterday', (c.items || []).map(E).join('<br>')]]) + p('Extend it from the room’s People tab if they need more time.') + button('Open People', c.link), footer: teamFooter(c)})},
  teamNextStep: {audience: 'team', category: 'nextStep', label: 'Next step due', when: 'On a next step’s date, to the organisation’s owner.', subject: c => 'Today: ' + c.step + ' (' + c.contactOrg + ')',
    render: c => ({eyebrow: 'Next step', title: c.step, preheader: c.contactOrg, body: p('Due today for <strong>' + E(c.contactOrg) + '</strong>.') + button('Open ' + c.contactOrg, c.link), footer: teamFooter(c)})},
  teamComment: {audience: 'team', category: 'comment', label: 'Draft comment', when: 'Someone comments on an update draft you wrote or asked for.', subject: c => c.asked + ' commented on ' + c.update,
    render: c => ({eyebrow: 'Comment', title: c.update, preheader: c.question, body: quote('Comment', c.question, c.asked) + button('Open the draft', c.link), footer: teamFooter(c)})},
  teamWeekly: {audience: 'team', category: 'weekly', label: 'Weekly summary', when: 'Mondays, for those who turn it on.', subject: () => 'Your week in TrialAgents Fundraise',
    render: c => ({eyebrow: 'Weekly summary', title: 'What needs you this week', preheader: '', body: facts((c.items || []).map(([k, v]) => [k, E(v)])) + button('Open TrialAgents Fundraise', c.link), footer: teamFooter(c)})},
};
const text = html => html.replace(/<head>.*?<\/head>/, '').replace(/<div style="display:none[^>]*>.*?<\/div>/, '').replace(/<\/td><td valign="top"/g, ':</td><td valign="top"').replace(/<\/td>/g, ' ').replace(/<br>/g, '\n').replace(/<\/(p|h1|h3|li|tr)>/g, '\n\n').replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '$2: $1').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
function render(key, c, logo) {
  const t = T[key], parts = t.render(c), html = layout({logo, ...parts});
  return {key, audience: t.audience, category: t.category, from: fromHeader(c.org, c.user), replyTo: t.audience === 'contact' && c.userEmail ? c.user + ' <' + c.userEmail + '>' : '', subject: t.subject(c), html, text: text(html)};
}
const api = {ADDRESS, senderName, fromHeader, T, render};
if (typeof window !== 'undefined') window.FUNDRAISE_EMAILS = api;
if (typeof globalThis !== 'undefined') globalThis.FUNDRAISE_EMAILS = api;
})();
