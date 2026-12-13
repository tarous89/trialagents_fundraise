// Step 11: the ChatGPT panel. dist/fundraise-chatgpt.html in Chromium under a sandbox CSP, connected to a simulated
// host (ext-apps AppBridge with downloadFile) that forwards tool calls to the real MCP endpoint at /fundraise/chatgpt and
// the store on PGlite: full screen asked once, Open app and Ask ChatGPT, a file saved through the host, the screen.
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
import {fundraiseMcp, fileHelpers, chatgptResource} from '../mcp/http.mjs'

let chromium = null
try { chromium = createRequire(import.meta.url)('playwright').chromium } catch {
  try { chromium = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright').chromium } catch {}
}
const wait = ms => new Promise(r => setTimeout(r, ms))
const until = async (fn, tries = 60) => { for (let i = 0; i < tries; i++) { const v = await fn(); if (v) return v; await wait(150) } return fn() }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('ChatGPT shows the workspace full screen: Open app, Ask ChatGPT, files saved through ChatGPT, the screen and the send drawer', {skip: !chromium && 'Playwright is not installed'}, async t => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url))])
  const widget = await readFile(new URL('../dist/fundraise-chatgpt.html', import.meta.url), 'utf8')
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet/i.test(widget))
  assert.ok(widget.includes('FUNDRAISE_ASSISTANTS=["ChatGPT"]'))
  assert.ok(!/Claude/.test(widget), 'the ChatGPT panel names only ChatGPT')

  const pg = new PGlite(); t.after(() => pg.close())
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  const db = hostDb(pg), storages = storageFor(db), ticketKey = 'panel-ticket-key'
  const store = fundraise(db, {contextKey: ticketKey})
  const user = {id: 'u:gpt-panel', email: 'sam@lumen-gpt.example', firstName: 'Sam', lastName: 'Example'}
  const sources = []
  const run = (u, r, source) => { sources.push(source); return store(u, r, source) }
  const serve = fundraiseMcp({authorize: async () => user, run, readWidget: async () => widget, audience: chatgptResource, files: fileHelpers({db, storages, ticketKey, run})})
  async function mcp(method, params) {
    const res = await serve(new Request(chatgptResource, {method: 'POST', headers: {authorization: 'Bearer x', 'content-type': 'application/json', accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
    const raw = await res.text(), json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
    assert.ifError(json.error); return json.result
  }
  const gpt = (name, args) => mcp('tools/call', {name, arguments: args})
  const uri = 'ui://trialagents-fundraise/chatgpt-workspace-' + createHash('sha256').update(widget).digest('hex').slice(0, 12) + '.html'
  const listed = (await mcp('tools/list', {})).tools.find(x => x.name === 'open_fundraise')
  assert.equal(listed._meta['openai/outputTemplate'], uri); assert.equal(listed._meta.ui.resourceUri, uri)
  const {contents: [resource]} = await mcp('resources/read', {uri})
  assert.equal(resource.text, widget); assert.equal(resource._meta['openai/widgetDomain'], 'https://fundraise.trialagents.com')

  const first = (await gpt('open_fundraise', {})).structuredContent.result
  const {workspace, workspace_context} = first
  const C = async (name, args) => { const r = await gpt(name, {workspace, workspace_context, request_id: randomUUID(), ...args}); assert.ok(!r.isError, name + ': ' + r.content[0].text); return r.structuredContent.result }
  await C('delete_fundraise_example_data', {confirmed: true})
  await pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [workspace])
  const harbour = await C('add_fundraise_organisation', {name: 'Harbour Life Sciences', type: 'Investor fund', first_contact: {first_name: 'Ana', last_name: 'Ruiz', email: 'ana@harbour.example'}})
  await store(user, {op: 'document.save', workspace, requestId: randomUUID(), input: {name: 'Team photo', file: (await fileHelpers({db, storages, ticketKey, run})(user).upload(workspace, 'Team photo.png', PNG)).id}})
  const room = await C('save_fundraise_room', {name: 'Seed room'})
  const opened = await gpt('open_fundraise', {workspace, screen: 'rooms'})

  const host = await build({stdin: {resolveDir: process.cwd(), contents: `
    import {AppBridge, PostMessageTransport} from '@modelcontextprotocol/ext-apps/app-bridge';
    const iframe = document.querySelector('iframe'), modes = ['inline', 'fullscreen'];
    const bridge = new AppBridge(null, {name: 'test', version: '1'}, {serverTools: {}, openLinks: {}, message: {text: {}}, downloadFile: {}}, {hostContext: {displayMode: 'inline', availableDisplayModes: modes}});
    bridge.onrequestdisplaymode = async ({mode}) => { await window.modeRequested(mode); bridge.setHostContext({displayMode: mode, availableDisplayModes: modes}); return {mode} };
    bridge.oncalltool = p => window.dispatch(p);
    bridge.onopenlink = p => window.opened(p.url).then(() => ({}));
    bridge.onmessage = p => window.sent(p).then(() => ({}));
    bridge.ondownloadfile = p => window.saved(p).then(() => ({}));
    window.sendResult = r => bridge.sendToolResult(r);
    bridge.oninitialized = () => bridge.sendToolResult(${JSON.stringify({content: opened.content, structuredContent: opened.structuredContent, _meta: opened._meta})});
    bridge.connect(new PostMessageTransport(iframe.contentWindow, iframe.contentWindow)).then(() => iframe.src = '/widget');`}, bundle: true, write: false, format: 'iife'})
  const browser = await chromium.launch(); t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 1300, height: 900}}), links = [], messages = [], calls = [], errors = [], modes = [], saves = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && !/Content Security Policy|Failed to load resource/.test(m.text())) errors.push(m.text()) })
  await page.exposeFunction('sent', p => { messages.push(p) })
  await page.exposeFunction('opened', u => { links.push(u) })
  await page.exposeFunction('saved', p => { saves.push(p) })
  await page.exposeFunction('modeRequested', m => { modes.push(m) })
  await page.exposeFunction('dispatch', async p => { calls.push(p.arguments?.request?.op ?? p.name); return gpt(p.name, p.arguments) })
  // The panel talks to ChatGPT only through the MCP Apps bridge, never window.openai (as Feasibility's).
  await page.addInitScript(() => { if (location.pathname !== '/widget') return; window.openaiUses = []; window.openai = new Proxy({}, {get: (o, k) => { if (typeof k === 'string') window.openaiUses.push(k); return undefined }}) })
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
  // ChatGPT shows a view inline first: the panel asks for full screen once.
  await until(() => modes.length)
  assert.deepEqual(modes, ['fullscreen'])
  const go = hash => inFrame().evaluate(h => window.fundraise.navigate({hash: h}), hash)

  // Open app, at the same screen.
  const header = frame.locator('#pipeline-header .assistant-link')
  assert.deepEqual((await header.allInnerTexts()).map(s => s.trim()), ['Open app'])
  await header.click(); await until(() => links.length)
  assert.equal(links[0], 'https://fundraise.trialagents.com/?workspace=' + workspace + '#rooms')
  await go('setup/app')
  await frame.getByText(/You are using Fundraise inside ChatGPT/).waitFor()
  // Billing and Team open the website's page in a new tab; the panel stays where it was.
  for (const tab of ['Billing', 'Team']) {
    const before = links.length
    await frame.locator('[data-settings-section="' + tab + '"]').click()
    await until(() => links.length > before)
    assert.equal(links.pop(), 'https://fundraise.trialagents.com/?workspace=' + workspace + '#setup/' + tab.toLowerCase())
    assert.equal(await frame.locator('[data-settings-section="App"][aria-pressed="true"]').count(), 1)
  }

  // Ask ChatGPT sends the prepared request into the chat.
  await go('updates'); await frame.locator('[data-new-update]').click()
  assert.equal(await frame.locator('[data-handoff="Claude"]').count(), 0)
  await frame.locator('#drawer [data-handoff="ChatGPT"]').first().click()
  await until(() => messages.length)
  assert.ok(messages[0].content[0].text.includes('[Fundraise panel: '))
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // A file is saved through ChatGPT (downloadFile).
  await go('documents')
  await frame.locator('#app .item-link', {hasText: 'Team photo'}).click()
  await frame.locator('#drawer [data-doc-get$="|download"]').first().click()
  await until(() => saves.length)
  const saved = saves[0].contents[0].resource
  assert.equal(saved.mimeType, 'image/png'); assert.equal(Buffer.from(saved.blob, 'base64').equals(PNG), true)
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // The send drawer with ChatGPT's draft; the screen reports the user's edit; nothing is sent.
  const prepared = await gpt('open_fundraise', {workspace, email: {action: 'share_room', room: room.room, audience: {organisations: [harbour.organisation]}, message: 'Dear Ana, our seed room.'}})
  await page.evaluate(r => window.sendResult(r), {content: prepared.content, structuredContent: prepared.structuredContent, _meta: prepared._meta})
  const body = frame.locator('#aud-msg')
  await body.waitFor({timeout: 8000})
  assert.equal(await body.inputValue(), 'Dear Ana, our seed room.')
  await body.fill('Dear Ana, edited.')
  const latestPanel = prepared.structuredContent.result.panel_instance
  const sc = await until(async () => { const r = await gpt('read_fundraise_screen', {workspace, workspace_context, panel_instance: latestPanel}); const s = r.structuredContent?.result; return s?.text?.['aud-msg'] === 'Dear Ana, edited.' && s })
  assert.ok(sc, 'the screen shows the user\'s edit')
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM fundraise.mail WHERE template='roomShared'")).rows[0].n, 0)
  await frame.locator('#drawer [data-aud-go]').click()
  await until(async () => (await pg.query("SELECT count(*)::int AS n FROM fundraise.mail WHERE template='roomShared'")).rows[0].n === 1)

  // On Free, the plan gate states the plan with no button and no price (the owner manages it on the website).
  await pg.query("UPDATE fundraise.workspace SET plan=NULL,paid_until=NULL WHERE id=$1", [workspace])
  await inFrame().evaluate(() => window.fundraise.refresh())
  await go('room/' + room.room + '/documents')
  await frame.locator('#app [data-share-room]').first().click()
  await frame.locator('#drawer', {hasText: 'Not included in this plan'}).waitFor()
  const gate = await inFrame().evaluate(() => document.getElementById('drawer').innerText)
  assert.match(gate, /workspace owner manages the plan in the Fundraise web app/); assert.doesNotMatch(gate.replace('See current subscription', ''), /€|Upgrade|See plans|Open Billing|Premium/)
  // Its one button shows the current subscription on the website, in a new tab.
  const before = links.length
  await frame.locator('#drawer [data-open-web="setup/billing"]', {hasText: 'See current subscription'}).click()
  await until(() => links.length > before)
  assert.equal(links.pop(), 'https://fundraise.trialagents.com/?workspace=' + workspace + '#setup/billing')
  await inFrame().evaluate(() => document.getElementById('drawer').close())
  if (process.env.FUNDRAISE_SHOTS) { await go('room/' + room.room + '/documents'); await wait(500); await page.screenshot({path: process.env.FUNDRAISE_SHOTS + '/chatgpt-panel.png'}) }
  assert.deepEqual(errors, [])
  assert.deepEqual(modes, ['fullscreen'], 'full screen is asked once')
  assert.deepEqual(await inFrame().evaluate(() => window.openaiUses), [])
  assert.ok(sources.includes('ChatGPT workspace') && sources.includes('ChatGPT') && !sources.some(s => /Claude/.test(s)), [...new Set(sources)].join())
})
