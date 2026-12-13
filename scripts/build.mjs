// Builds the production web app into dist/ (copied from TrialAgents Feasibility's build):
//   dist/fundraise.html            the page served at https://fundraise.trialagents.com/ and /r/<token>
//   dist/fundraise.js              the script it loads from /fundraise-assets/fundraise.js
//   dist/pdf.min.mjs, pdf.worker.min.mjs   pdf.js for the document viewer, served from the same site (no CDN)
//   dist/fundraise-claude.html     the same app as one self-contained MCP App view for Claude (app/web/claude.js)
//   dist/emails/                   every email as HTML and text, with index.html to review them together
// The page has no inline script, so the app route can serve it with script-src 'self'. Styles and the header are the
// prototype's vendored Pipeline shell, Intel workspace and Feasibility base styles, with the Fundraise additions.
// The website offers every assistant; each panel knows only its own host (its name, mark and nothing of the other), and
// its script is minified, so no comment names another assistant (tests/naming.test.mjs).
import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {build, transform} from 'esbuild'
const here = p => new URL(p, import.meta.url)
const read = p => readFile(here(p), 'utf8')
const dataUri = async p => 'data:image/png;base64,' + (await readFile(here(p))).toString('base64')
const mark = svg => svg.replace('<svg role="img"', '<svg class="assistant-mark" aria-hidden="true" fill="currentColor" width="18" height="18"')
const SHARED = ['emails', 'access', 'activity', 'audience', 'sanitize']
const [shell, intel, account, base, ours, extra, header, client, app, viewer, white, black, chatgpt, claude, ...shared] = await Promise.all([
  read('../prototype/vendor/pipeline-shell.css'), read('../prototype/vendor/intel-workspace.css'), read('../prototype/vendor/account-settings.css'), read('../prototype/vendor/feasibility-base.css'), read('../prototype/src/fundraise.css'), read('../app/web/app.css'),
  read('../prototype/vendor/pipeline-header.html'), read('../app/web/client.js'), read('../app/web/app.js'), read('../app/web/viewer.js'),
  dataUri('../prototype/assets/trialagents-mark-white.png'), dataUri('../prototype/assets/trialagents-mark-black.png'), read('../prototype/assets/chatgpt.svg'), read('../prototype/assets/claude.svg'),
  ...SHARED.map(n => read('../app/shared/' + n + '.js'))])
// The header as the reviewed prototype has it: the brand with its dot and the sidebar toggle (prototype/build.mjs).
const headerHtml = header.replace('/trialagents-mark-white.png', white).replace('TrialAgents Pipeline', 'TrialAgents<span class="brand-dot" aria-hidden="true"> · </span>Fundraise')
  .replace('<div class="workspace-title">', '<div class="workspace-title">' + '<button type="button" class="rail-toggle" aria-label="Hide sidebar" title="Hide sidebar" aria-expanded="true" aria-controls="rail"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg></button>')
  .replace('.intel-app{min-height:0} h1{margin:0}</style>', '.intel-app{min-height:0} h1{margin:0}' + '.workspace-title h1 .brand-dot{color:#03b585;font-weight:900}.workspace-title>button.rail-toggle{display:grid;place-items:center;width:36px;height:36px;margin:0 2px 0 -6px;border:1px solid transparent;border-radius:8px;color:#c7d6d0;background:transparent}.workspace-title>button.rail-toggle:hover{background:#1d2a24;border-color:#2e4238;color:#f2f5f3}.workspace-title>button.rail-toggle:focus-visible{outline:2px solid #6fbf95;outline-offset:2px}.workspace-title>button.rail-toggle[hidden]{display:none}' + '.intel-app .workspace-header .assistant-link{font-weight:400;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}' + '</style>').replace('Open Pipeline in an assistant', 'Open Fundraise in an assistant')
if (!headerHtml.includes('Fundraise')) throw new Error('header: brand not replaced')
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="icon" href="' + black + '" type="image/png"><title>TrialAgents · Fundraise</title>' +
  '<style>' + shell + '</style><style>' + intel + '</style><style>' + account + '</style><style>' + base + '</style><style>' + ours + '</style><style>' + extra + '</style>' +
  headerHtml + '<div class="layout"><aside id="rail"></aside><main id="app"></main></div><dialog class="drawer" id="drawer"></dialog><div id="notice" role="status" aria-live="polite"></div>' +
  '<script src="/fundraise-assets/fundraise.js" defer></script></html>'
if (/<script(?![^>]*\ssrc=)/i.test(html)) throw new Error('The page must not contain inline scripts')
const MARKS = {ChatGPT: mark(chatgpt), Claude: mark(claude)}
// Until the connections are listed, the website's buttons open each assistant with the request (app.js handoff).
const URLS = {Claude: 'https://claude.ai/new?q=', ChatGPT: 'https://chatgpt.com/?q='}
// Settings › App on the website: how to connect each assistant (the panels do not carry it).
const CONNECT_HOW = {
  Claude: 'In Claude, open Customize › Connectors and add TrialAgents Fundraise, or add a custom connector with <code>https://mcp.trialagents.com/fundraise/claude</code>.',
  ChatGPT: 'In ChatGPT, add TrialAgents Fundraise from Plugins, or add a custom MCP server with <code>https://mcp.trialagents.com/fundraise/chatgpt</code> and OAuth.',
}
const settings = (assistants, urls) => 'window.FUNDRAISE_ASSISTANTS=' + JSON.stringify(assistants) + ';window.FUNDRAISE_MARKS=' + JSON.stringify(Object.fromEntries(assistants.map(n => [n, MARKS[n]]))) + ';' +
  (urls ? 'window.FUNDRAISE_ASSISTANT_URLS=' + JSON.stringify(Object.fromEntries(assistants.map(n => [n, URLS[n]]))) + ';window.FUNDRAISE_CONNECT_HOW=' + JSON.stringify(Object.fromEntries(assistants.map(n => [n, CONNECT_HOW[n]]))) + ';' : '') + '\n'
const code = shared.join('\n;\n') + '\n;\n' + client + '\n;\n(async () => {\n' + app + '\n' + viewer + '\nawait main();\n})();\n'
const js = '// TrialAgents Fundraise web app. Built by scripts/build.mjs from app/shared/*.js, app/web/client.js, app.js and viewer.js.\n' + settings(['ChatGPT', 'Claude'], true) + code
// A syntax check of the whole script (esbuild parses it; the output is not used).
await transform(js, {loader: 'js', target: 'es2022'})
await mkdir(here('../dist/'), {recursive: true})
await writeFile(here('../dist/fundraise.html'), html)
await writeFile(here('../dist/fundraise.js'), js)
const require = createRequire(import.meta.url), pdfDir = require.resolve('pdfjs-dist/package.json').replace(/package\.json$/, 'build/')
await copyFile(pdfDir + 'pdf.min.mjs', here('../dist/pdf.min.mjs').pathname)
await copyFile(pdfDir + 'pdf.worker.min.mjs', here('../dist/pdf.worker.min.mjs').pathname)
// A panel: the page with its scripts inline (an MCP App view is one HTML document and loads nothing), the host bridge first.
const inline = code => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>'
async function panel(assistant, entry) {
  const bridge = (await build({entryPoints: [here(entry).pathname], bundle: true, write: false, format: 'iife', target: 'es2022', minify: true, legalComments: 'none'})).outputFiles[0].text
  const script = (await transform(settings([assistant], false) + code, {minify: true, target: 'es2022', legalComments: 'none'})).code
  return html.replace('<script src="/fundraise-assets/fundraise.js" defer></script>', () => inline(bridge) + inline(script))
}
const claudeHtml = await panel('Claude', '../app/web/claude.js')
await writeFile(here('../dist/fundraise-claude.html'), claudeHtml)
const chatgptHtml = await panel('ChatGPT', '../app/web/chatgpt.js')
await writeFile(here('../dist/fundraise-chatgpt.html'), chatgptHtml)
console.log('dist/fundraise.html', Math.round(html.length / 1024) + ' KB · dist/fundraise.js', Math.round(js.length / 1024) + ' KB · pdf.js · panels: Claude', Math.round(claudeHtml.length / 1024) + ' KB, ChatGPT', Math.round(chatgptHtml.length / 1024) + ' KB')

// dist/emails/: every email as it is sent (example data), as the prototype writes them.
new Function(shared[0])()
const M = globalThis.FUNDRAISE_EMAILS, LOGO = 'https://intel.trialagents.com/trialagents-mark-black.png'
const c = {org: 'Lumen Bio', user: 'Alex Example', userEmail: 'alex@lumenbio.example', contact: 'Elena Marsh', contactOrg: 'Northpeak Ventures', room: 'Series A diligence', until: '20 Dec 2026', previous: '14 Dec 2026',
  cda: 'Sign our CDA first; 9 documents open once it is final', message: '', link: 'https://fundraise.trialagents.com/r/example', update: 'Q4 2026 investor update', full: '<h3>Highlights</h3><p>Pre-IND meeting held.</p>',
  changes: ['CMC development plan (added)'], question: 'Which CDMO is lined up for the GMP batch?', answer: 'Two CDMOs are qualified.', asked: 'Omar Haddad', doc: 'CMC development plan',
  code: '482 913', colleague: 'Sara Lind', role: 'Editor', step: 'Partner meeting', items: [['Open questions', '2']]}
const per = {teamAccessEnded: {items: ['Ravi Patel · Halden Bio Partners']}}
await mkdir(here('../dist/emails/'), {recursive: true})
for (const key of Object.keys(M.T)) {
  const m = M.render(key, {...c, ...(per[key] || {})}, LOGO)
  await writeFile(here('../dist/emails/' + key + '.html'), m.html); await writeFile(here('../dist/emails/' + key + '.txt'), 'From: ' + m.from + '\n' + (m.replyTo ? 'Reply-To: ' + m.replyTo + '\n' : '') + 'Subject: ' + m.subject + '\n\n' + m.text + '\n')
}
console.log('dist/emails/', Object.keys(M.T).length, 'emails')
