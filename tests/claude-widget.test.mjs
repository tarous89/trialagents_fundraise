// Step 8: the Claude panel. dist/fundraise-claude.html in Chromium under Claude's sandbox CSP, connected to a simulated
// host (ext-apps AppBridge) that forwards tool calls to the real MCP endpoint and store on PGlite. Copied from
// TrialAgents Feasibility's panel test, with Fundraise's screens, the send drawers and files through the panel.
// Skipped when Playwright is not installed.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID, createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {fundraise} from '../app/server/store.mjs'
import {storageFor} from '../app/server/storage.mjs'
import {fundraiseMcp, fileHelpers, claudeResource, claudeDomain} from '../mcp/http.mjs'
import {claudeWidgetUri} from '../mcp/tools.mjs'

let chromium = null
try { chromium = createRequire(import.meta.url)('playwright').chromium } catch {
  try { chromium = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright').chromium } catch {}
}
const wait = ms => new Promise(r => setTimeout(r, ms))
const until = async (fn, tries = 60) => { for (let i = 0; i < tries; i++) { const v = await fn(); if (v) return v; await wait(150) } return fn() }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('Claude shows the workspace in its own view: Open app, Ask Claude, drafts in the send drawer, the screen, chat changes, files and settings', {skip: !chromium && 'Playwright is not installed'}, async t => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url))])
  const widget = await readFile(new URL('../dist/fundraise-claude.html', import.meta.url), 'utf8')
  // One self-contained document: no script or stylesheet loads from the app (the sandbox CSP below also blocks requests).
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet/i.test(widget))
  assert.ok(widget.includes('FUNDRAISE_ASSISTANTS=["Claude"]'))
  assert.ok(!/window\.openai|\bopenai\b|ChatGPT/.test(widget), 'the Claude panel names only Claude and never touches window.openai')

  const pg = new PGlite(); t.after(() => pg.close())
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  const db = hostDb(pg), storages = storageFor(db), ticketKey = 'panel-ticket-key'
  // The host's account records: Personal and Support work inside the panel.
  const profile = {email: 'sam@lumen-panel.example', firstName: 'Sam', lastName: 'Example', organization: ''}, supportMessages = []
  const account = {read: async () => profile, save: async (u, x) => Object.assign(profile, x), support: async (u, message) => { supportMessages.push(message) }}
  const store = fundraise(db, {account, contextKey: ticketKey})
  const user = {id: 'u:panel', email: 'sam@lumen-panel.example', firstName: 'Sam', lastName: 'Example'}
  const sources = []
  const run = (u, r, source) => { sources.push(source); return store(u, r, source) }
  const serve = fundraiseMcp({authorize: async () => user, run, readWidget: async () => widget, files: fileHelpers({db, storages, ticketKey, run})})
  async function mcp(method, params) {
    const res = await serve(new Request(claudeResource, {method: 'POST', headers: {authorization: 'Bearer x', 'content-type': 'application/json', accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
    const raw = await res.text(), json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
    assert.ifError(json.error); return json.result
  }
  const claude = (name, args) => mcp('tools/call', {name, arguments: args})
  // The panel's address names its content; earlier addresses still open older conversations, with the current panel.
  const uri = 'ui://trialagents-fundraise/claude-workspace-' + createHash('sha256').update(widget).digest('hex').slice(0, 12) + '.html'
  const listed = (await mcp('tools/list', {})).tools.find(x => x.name === 'open_fundraise')
  assert.equal(listed._meta.ui.resourceUri, uri)
  assert.ok(!(await mcp('tools/list', {})).tools.some(x => x._meta?.ui?.resourceUri === claudeWidgetUri))
  const {contents: [resource]} = await mcp('resources/read', {uri})
  assert.equal(resource.text, widget); assert.equal(resource.mimeType, 'text/html;profile=mcp-app')
  assert.equal(resource._meta.ui.preferredDisplayMode, 'fullscreen')
  assert.equal(resource._meta.ui.domain, claudeDomain('https://mcp.trialagents.com/fundraise/claude'))
  assert.equal((await mcp('resources/read', {uri: 'ui://trialagents-fundraise/claude-workspace-0123456789ab.html'})).contents[0].text, widget)

  // A workspace of the person's own, paid, with a room and an organisation (the example never emails, so its drawers
  // only explain that).
  const first = (await claude('open_fundraise', {})).structuredContent.result
  const {workspace, workspace_context} = first
  const E = async args => { const r = await claude('edit_fundraise', {workspace, workspace_context, request_id: randomUUID(), ...args}); assert.ok(!r.isError, args.action + ': ' + r.content[0].text); return r.structuredContent.result }
  await E({action: 'delete_example_data', confirmed: true})
  await pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [workspace])
  const harbour = await E({action: 'save_organisation', name: 'Harbour Life Sciences', type: 'Investor fund', first_contact: {first_name: 'Ana', last_name: 'Ruiz', email: 'ana@harbour.example'}})
  const pic = await E({action: 'upload_file', upload_to: 'library', file_name: 'Team photo.png', content_base64: PNG.toString('base64')})
  const room = await E({action: 'save_room', name: 'Seed room', add_documents: [pic.document]})
  const opened = await claude('open_fundraise', {workspace, screen: 'rooms'})
  const instance = opened.structuredContent.result.panel_instance

  const host = await build({stdin: {resolveDir: process.cwd(), contents: `
    import {AppBridge, PostMessageTransport} from '@modelcontextprotocol/ext-apps/app-bridge';
    const iframe = document.querySelector('iframe'), modes = ['inline', 'fullscreen'];
    const bridge = new AppBridge(null, {name: 'test', version: '1'}, {serverTools: {}, openLinks: {}, message: {text: {}}}, {hostContext: {displayMode: 'inline', availableDisplayModes: modes}});
    bridge.onrequestdisplaymode = async ({mode}) => { await window.modeRequested(mode); bridge.setHostContext({displayMode: mode, availableDisplayModes: modes}); return {mode} };
    bridge.oncalltool = p => window.dispatch(p);
    bridge.onopenlink = p => window.opened(p.url).then(() => ({}));
    bridge.onmessage = p => window.sent(p).then(() => ({}));
    window.sendResult = r => bridge.sendToolResult(r);
    bridge.oninitialized = () => bridge.sendToolResult(${JSON.stringify({content: opened.content, structuredContent: opened.structuredContent, _meta: opened._meta})});
    bridge.connect(new PostMessageTransport(iframe.contentWindow, iframe.contentWindow)).then(() => iframe.src = '/widget');`}, bundle: true, write: false, format: 'iife'})
  const browser = await chromium.launch(); t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 1300, height: 900}}), links = [], messages = [], calls = [], errors = [], modes = [], dialogs = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && !/Content Security Policy|Failed to load resource/.test(m.text())) errors.push(m.text()) })
  page.on('dialog', d => { dialogs.push(d.type()); void d.dismiss() })
  await page.exposeFunction('sent', p => { messages.push(p) })
  await page.exposeFunction('opened', u => { links.push(u) })
  await page.exposeFunction('modeRequested', m => { modes.push(m) })
  await page.exposeFunction('dispatch', async p => { calls.push(p.arguments?.request?.op ?? p.name); return claude(p.name, p.arguments) })
  await page.addInitScript(() => { if (location.pathname !== '/widget') return; window.openaiUses = []; window.openai = new Proxy({}, {get: (o, k) => { if (typeof k === 'string') window.openaiUses.push(k); return undefined }}) })
  // Claude's sandbox: no external origins.
  const csp = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'none'; frame-src blob: data:"
  await page.route('https://host.example/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/widget') return route.fulfill({contentType: 'text/html', headers: {'Content-Security-Policy': csp}, body: resource.text})
    if (path === '/host.js') return route.fulfill({contentType: 'application/javascript', body: host.outputFiles[0].text})
    return route.fulfill({contentType: 'text/html', body: '<style>*{margin:0}iframe{width:100vw;height:100vh;border:none}</style><iframe></iframe><script src="/host.js"></script>'})
  })
  await page.goto('https://host.example/')
  const frame = page.frameLocator('iframe'), inFrame = () => page.frames().find(f => new URL(f.url()).pathname === '/widget')
  await frame.locator('h1', {hasText: 'Data rooms'}).waitFor({timeout: 15000}).catch(e => { throw new Error(JSON.stringify({errors, calls}), {cause: e}) })
  assert.ok(calls.every(c => ['bootstrap', 'list.more', 'screen.save', 'activity.latest', 'team.list', 'account.read'].includes(c)), calls.join())
  assert.ok(await frame.getByText('Seed room').first().isVisible())
  const go = hash => inFrame().evaluate(h => window.fundraise.navigate({hash: h}), hash)
  const text = () => inFrame().evaluate(() => document.body.innerText)

  // Header: Open app only, at the same screen.
  const header = frame.locator('#pipeline-header .assistant-link')
  assert.deepEqual((await header.allInnerTexts()).map(s => s.trim()), ['Open app'])
  await header.click()
  await until(() => links.length)
  assert.equal(links[0], 'https://fundraise.trialagents.com/?workspace=' + workspace + '#rooms')

  // Personal and Support open in the panel itself.
  await go('setup/personal')
  await frame.locator('[data-save-account] [name=org]').fill('Lumen Bio')
  await frame.locator('[data-save-account] button').click()
  await frame.locator('#notice', {hasText: 'Saved'}).waitFor()
  assert.equal(profile.organization, 'Lumen Bio')
  await go('setup/support')
  await frame.locator('[data-send-support] textarea').fill('How do I add a second workspace?')
  await frame.locator('[data-send-support] button').click()
  await frame.locator('#notice', {hasText: 'Sent'}).waitFor()
  assert.deepEqual(supportMessages, ['How do I add a second workspace?'])
  // The App tab names Claude only; Billing states the plan and never sells it.
  await go('setup/app')
  await frame.getByText(/You are using Fundraise inside Claude/).waitFor()
  await go('setup/billing')
  await frame.getByText(/This workspace is on Fundraise Premium\./).waitFor()
  assert.doesNotMatch(await text(), /€|Upgrade|per month|See plans/)
  assert.equal(await frame.locator('#app [data-open-web="setup/billing"]').count(), 0, 'no billing button in the panel')
  // The Billing and Team tabs open the website's page in a new tab; the panel stays where it was (as Feasibility's).
  await go('setup/app')
  for (const tab of ['Billing', 'Team']) {
    const before = links.length
    await frame.locator('[data-settings-section="' + tab + '"]').click()
    await until(() => links.length > before)
    assert.equal(links.pop(), 'https://fundraise.trialagents.com/?workspace=' + workspace + '#setup/' + tab.toLowerCase())
    assert.equal(await frame.locator('[data-settings-section="App"][aria-pressed="true"]').count(), 1)
  }
  // Support has the Legal links to the public pages.
  await go('setup/support')
  await frame.locator('[data-open-link="https://fundraise.trialagents.com/privacy"]').click()
  await until(() => links.at(-1) === 'https://fundraise.trialagents.com/privacy')
  assert.equal(await frame.locator('[data-open-link="https://fundraise.trialagents.com/terms"]').count(), 1)
  assert.ok(!calls.includes('billing.checkout') && !calls.includes('billing.portal'))

  // Ask Claude (the assistant note on Updates) sends the prepared request into the chat with where the user is.
  await go('updates'); await frame.locator('[data-new-update]').click()
  const ask = frame.locator('#drawer [data-handoff="Claude"]').first()
  assert.equal(await frame.locator('[data-handoff="ChatGPT"]').count(), 0)
  await ask.click()
  await until(() => messages.length)
  const said = messages[0].content[0].text
  assert.ok(said.startsWith('Draft an investor update'), said)
  assert.ok(said.includes('[Fundraise panel: ') && said.includes('panel_instance ' + instance) && said.includes('workspace ' + workspace), said)
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // Addresses for one contact and one document open their drawers (open_fundraise and reads point there).
  const anyContact = (await inFrame().evaluate(() => window.fundraise.D.contacts[0].id))
  await go('contact/' + anyContact); await frame.locator('#drawer[open]').waitFor(); await inFrame().evaluate(() => document.getElementById('drawer').close())
  await go('investors'); await frame.locator('[data-inv="orgs"]').click()
  await go('doc/' + pic.document); await frame.locator('#drawer[open]', {hasText: 'Team photo'}).waitFor(); await inFrame().evaluate(() => document.getElementById('drawer').close())
  // Files through the panel: an image shown in the panel, an upload stored.
  await go('documents')
  await frame.locator('#app .item-link', {hasText: 'Team photo'}).click()
  await frame.locator('#drawer [data-doc-get$="|view"]').first().click()
  await frame.locator('#drawer img[src^="data:image/png;base64,"]').waitFor()
  await inFrame().evaluate(() => document.getElementById('drawer').close())
  await frame.locator('[data-upload-docs]').click()
  await frame.locator('[data-upload]').setInputFiles({name: 'Memo.png', mimeType: 'image/png', buffer: PNG})
  await until(async () => (await inFrame().evaluate(() => window.fundraise.D.documents.map(d => d.name))).includes('Memo'))
  assert.ok(calls.includes('panel.upload') && calls.includes('panel.file'))

  // A change made in the chat appears without reloading.
  await go('investors')
  await E({action: 'save_organisation', name: 'Fjord Bio Fund', type: 'Investor fund', sources: ['You']})
  assert.equal(await frame.getByText('Fjord Bio Fund').count(), 0)
  await frame.getByText('Fjord Bio Fund').first().waitFor({timeout: 12000})

  // open_fundraise with email opens the share drawer with Claude's draft; the user's edit reaches Claude; nothing is sent.
  const prepared = await claude('open_fundraise', {workspace, email: {action: 'share_room', room: room.room, audience: {organisations: [harbour.organisation]}, message: 'Dear Ana, our seed room, from Claude.'}})
  assert.ok(!prepared.isError, prepared.content[0].text)
  await page.evaluate(r => window.sendResult(r), {content: prepared.content, structuredContent: prepared.structuredContent, _meta: prepared._meta})
  const body = frame.locator('#aud-msg')
  await body.waitFor({timeout: 8000})
  assert.equal(await body.inputValue(), 'Dear Ana, our seed room, from Claude.')
  await body.fill('Dear Ana, edited by me.')
  const latestPanel = prepared.structuredContent.result.panel_instance
  const screenNow = async () => (await claude('read_fundraise', {what: 'screen', workspace, workspace_context, panel_instance: latestPanel})).structuredContent?.result
  const sc = await until(async () => { const s = await screenNow(); return s?.text?.['aud-msg'] === 'Dear Ana, edited by me.' && s })
  assert.equal(sc.text['aud-msg'], 'Dear Ana, edited by me.'); assert.match(sc.drawer.title, /Share a data room/)
  assert.deepEqual(sc.drawer.audience.orgs, [harbour.organisation])
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM fundraise.mail WHERE template='roomShared'")).rows[0].n, 0, 'opening the drawer sends nothing')
  // The user sends it from the panel (recorded as Claude workspace).
  await frame.locator('#drawer [data-aud-go]').click()
  await until(async () => (await pg.query("SELECT count(*)::int AS n FROM fundraise.mail WHERE template='roomShared'")).rows[0].n === 1)
  assert.equal((await pg.query("SELECT source FROM fundraise.audit WHERE action IN ('room.share','room.shared') LIMIT 1")).rows[0].source, 'Claude workspace')

  if (process.env.FUNDRAISE_SHOTS) { await go('rooms/' ); await go('room/' + room.room + '/documents'); await wait(500); await page.screenshot({path: process.env.FUNDRAISE_SHOTS + '/claude-panel.png'}) }
  assert.deepEqual(errors, []); assert.deepEqual(dialogs, [])
  // Claude refuses a mode request without a click, so the view makes none; the resource's preference does it.
  assert.deepEqual(modes, [])
  assert.deepEqual(await inFrame().evaluate(() => window.openaiUses), [])
  assert.ok(sources.includes('Claude workspace') && sources.includes('Claude') && !sources.some(s => /ChatGPT/.test(s)), [...new Set(sources)].join())
})
