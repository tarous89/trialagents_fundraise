// Builds dist/index.html: one self-contained page with the vendored Pipeline shell, the Intel workspace styles,
// the Feasibility base styles, the Fundraise additions, assets and the prototype script (src/app/*.js, joined in order).
// Also writes dist/emails/: every email as HTML and text, with an index to review them side by side.
import {readFile, writeFile, mkdir, readdir} from 'node:fs/promises'
const here = p => new URL(p, import.meta.url)
const read = p => readFile(here(p), 'utf8')
const dataUri = async p => 'data:image/png;base64,' + (await readFile(here(p))).toString('base64')
const parts = (await readdir(here('src/app/'))).filter(f => f.endsWith('.js')).sort()
const readApp = async () => '(() => {\n' + (await Promise.all(parts.map(f => read('src/app/' + f)))).join('\n') + '\n})();'
const mark = svg => svg.replace('<svg role="img"', '<svg class="assistant-mark" aria-hidden="true" fill="currentColor" width="18" height="18"')
const [shell, intel, account, base, ours, header, data, emails, access, activity, audience, app, white, black, chatgpt, claude, personal, support] = await Promise.all([
  read('vendor/pipeline-shell.css'), read('vendor/intel-workspace.css'), read('vendor/account-settings.css'), read('vendor/feasibility-base.css'), read('src/fundraise.css'), read('vendor/pipeline-header.html'),
  read('src/data.js'), read('../app/shared/emails.js'), read('../app/shared/access.js'), read('../app/shared/activity.js'), read('../app/shared/audience.js'), readApp(),
  dataUri('assets/trialagents-mark-white.png'), dataUri('assets/trialagents-mark-black.png'), read('assets/chatgpt.svg'), read('assets/claude.svg'), read('vendor/account-personal.html'), read('vendor/account-support.html')])
const headerHtml = header.replace('/trialagents-mark-white.png', white).replace('TrialAgents Pipeline', 'TrialAgents<span class="brand-dot" aria-hidden="true"> · </span>Fundraise')
  .replace('<div class="workspace-title">', '<div class="workspace-title">' + '<button type="button" class="rail-toggle" aria-label="Hide sidebar" title="Hide sidebar" aria-expanded="true" aria-controls="rail"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg></button>')
  .replace('.intel-app{min-height:0} h1{margin:0}</style>', '.intel-app{min-height:0} h1{margin:0}' + '.workspace-title h1 .brand-dot{color:#03b585;font-weight:900}.workspace-title>button.rail-toggle{display:grid;place-items:center;width:36px;height:36px;margin:0 2px 0 -6px;border:1px solid transparent;border-radius:8px;color:#c7d6d0;background:transparent}.workspace-title>button.rail-toggle:hover{background:#1d2a24;border-color:#2e4238;color:#f2f5f3}.workspace-title>button.rail-toggle:focus-visible{outline:2px solid #6fbf95;outline-offset:2px}.workspace-title>button.rail-toggle[hidden]{display:none}' + '.intel-app .workspace-header .assistant-link{font-weight:400;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}' + '</style>').replace('Open Pipeline in an assistant', 'Open Fundraise in an assistant')
if (!headerHtml.includes('Fundraise')) throw new Error('header: brand not replaced')
const marks = 'window.FUNDRAISE_MARKS=' + JSON.stringify({ChatGPT: mark(chatgpt), Claude: mark(claude)}) + ';window.FUNDRAISE_ACCOUNT=' + JSON.stringify({Personal: personal, Support: support}) + ';'
const script = s => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>'
const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>TrialAgents Fundraise prototype</title><meta name="claude:search" content="TrialAgents Fundraise clickable prototype: investor and stakeholder CRM with segments, statuses, updates and time-limited data rooms with CDA, for biotech companies. Example data.">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="' + black + '" type="image/png">' +
  '<style>' + shell + '</style><style>' + intel + '</style><style>' + account + '</style><style>' + base + '</style><style>' + ours + '</style></head><body>' +
  headerHtml + '<div class="layout"><aside id="rail"></aside><main id="app"></main></div><dialog class="drawer" id="drawer"></dialog><div id="notice" role="status" aria-live="polite"></div>' +
  script(marks) + script(data) + script(emails) + script(access) + script(activity) + script(audience) + script(app) + '</body></html>'
await mkdir(here('dist/'), {recursive: true})
await writeFile(here('dist/index.html'), html)
console.log('dist/index.html', Math.round(html.length / 1024) + ' KB')

new Function(emails)()
const M = globalThis.FUNDRAISE_EMAILS, LOGO = 'https://intel.trialagents.com/trialagents-mark-black.png'
const c = {org: 'Lumen Bio', user: 'Maya Chen', userEmail: 'maya@lumenbio.example', contact: 'Elena', contactOrg: 'Northpeak Ventures', room: 'Series A diligence', until: '20 Dec 2026', previous: '14 Dec 2026',
  cda: 'Sign our CDA first; 9 documents open once it is final', message: '', link: 'https://fundraise.trialagents.com/r/example', update: 'Q4 2026 investor update', full: '<h3>Highlights</h3><p>Pre-IND meeting held; the FDA agreed with the proposed Phase 1 design.</p>',
  changes: ['CMC development plan (added)', 'Financial model 2027–2030 (new version)'], question: 'Which CDMO is lined up for the GMP batch?', answer: 'We have two CDMOs qualified; the GMP batch is planned for March.', asked: 'Omar Haddad', doc: 'CMC development plan',
  code: '482 913', colleague: 'Sara Lind', role: 'Editor', step: 'Partner meeting with full team', items: [['Open questions', '2'], ['Signed CDAs to confirm', '1'], ['Access ending this week', '3']]}
const per = {teamAccessEnded: {items: ['Ravi Patel · Halden Bio Partners', 'Julia Novak · Halden Bio Partners']}}
await mkdir(here('dist/emails/'), {recursive: true})
const all = []
for (const key of Object.keys(M.T)) {
  const m = M.render(key, {...c, ...(per[key] || {})}, LOGO); all.push(m)
  await writeFile(here('dist/emails/' + key + '.html'), m.html); await writeFile(here('dist/emails/' + key + '.txt'), 'From: ' + m.from + '\n' + (m.replyTo ? 'Reply-To: ' + m.replyTo + '\n' : '') + 'Subject: ' + m.subject + '\n\n' + m.text + '\n')
}
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
await writeFile(here('dist/emails/index.html'), '<!doctype html><meta charset="utf-8"><title>TrialAgents Fundraise emails</title><body style="margin:0;padding:24px;background:#eef2ef;font:14px/1.5 Inter,Arial,sans-serif;color:#102018"><h1 style="font-size:22px">TrialAgents Fundraise emails</h1><p>All from ' + esc(M.fromHeader('Lumen Bio', 'Maya Chen')) + '. Example data.</p>' +
  all.map(m => '<section style="margin:28px 0"><h2 style="font-size:15px;margin:0 0 4px">' + esc(m.key) + ' · ' + m.audience + '</h2><p style="margin:0 0 8px;color:#46564e">' + esc(M.T[m.key].when) + '<br>Subject: <strong>' + esc(m.subject) + '</strong>' + (m.replyTo ? '<br>Reply-To: ' + esc(m.replyTo) : '') + '</p><iframe style="width:100%;max-width:700px;height:760px;border:1px solid #cfdad3;border-radius:10px;background:#fff" srcdoc="' + esc(m.html) + '"></iframe></section>').join('') + '</body>')
console.log('dist/emails/', all.length, 'emails')
