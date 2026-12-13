// Step 5: the web app in a browser (Playwright on the development server, scripts/dev-server.mjs): the whole flow from the
// example data to a closed room, with a contact on the viewer page; a change made through the API showing in an open tab;
// access ending; logs; and every main screen at 1440, 1100 and 390 px with no console errors, no overflow, no native
// dialogs. Screenshots go to the scratch directory given by FUNDRAISE_SHOTS, when set.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {startDevServer} from '../scripts/dev-server.mjs'
import {PDFDocument, StandardFonts} from 'pdf-lib'

let chromium
try { chromium = createRequire(import.meta.url)('playwright').chromium } catch {
  try { chromium = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright').chromium } catch {}
}
const SHOTS = process.env.FUNDRAISE_SHOTS
if (SHOTS) mkdirSync(SHOTS, {recursive: true})
let server, browser
const problems = []
before(async () => {
  execFileSync('node', ['scripts/build.mjs'], {cwd: new URL('..', import.meta.url).pathname})
  server = await startDevServer(4300 + Math.floor(Math.random() * 600))
  browser = await chromium.launch()
})
after(async () => { await browser?.close(); await server?.close() })

// A page that records console errors, page errors and native dialogs (none are allowed).
async function open(viewport = {width: 1440, height: 900}) {
  const ctx = await browser.newContext({viewport, acceptDownloads: true})
  const page = await ctx.newPage()
  page.on('pageerror', e => problems.push('pageerror ' + e.message))
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource: the server responded with a status of (401|403|404|409|410|413|415|422|429)/.test(m.text())) problems.push('console ' + m.text()) })
  page.on('dialog', d => { problems.push('native dialog ' + d.type() + ': ' + d.message()); d.dismiss() })
  return {ctx, page}
}
async function signIn(page, email) {
  await page.goto(server.origin + '/auth')
  await page.fill('input[name=email]', email)
  await page.click('button')
  await page.waitForSelector('#rail .rail-nav')
}
const sql = async (q, params) => (await fetch(server.origin + '/dev/sql', {method: 'POST', body: JSON.stringify({sql: q, params})})).json()
const mail = async () => (await fetch(server.origin + '/dev/mail')).json()
const waitMail = async (fn, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end;) { const m = (await mail()).filter(fn); if (m.length) return m; await new Promise(r => setTimeout(r, 200)) } throw new Error('No such email') }
const notice = page => page.locator('#notice')
const shot = async (page, name) => { if (SHOTS) await page.screenshot({path: SHOTS + '/' + name + '.png'}) }
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h }, hash); await page.waitForTimeout(300) }
// The API from the page itself, as the app calls it.
const api = (page, op, input = {}, write = true) => page.evaluate(([op, input, write]) => write ? window.FUNDRAISE_CLIENT.write(op, input) : window.FUNDRAISE_CLIENT.query(op, input), [op, input, write])
async function pdfFile(title) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= 2; i++) doc.addPage([420, 594]).drawText(title + ' · page ' + i, {x: 30, y: 540, size: 16, font})
  return {name: title + '.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save())}
}
const docx = name => ({name, mimeType: 'application/octet-stream', buffer: Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('word/document.xml' + 'x'.repeat(200))])})

test('the whole flow: example data, import, segments and statuses, an update, a room with a CDA, a contact, Final, viewing, questions, colleagues, notify, extend, revoke, close', async () => {
  const {page} = await open(), contact = await open()
  await signIn(page, 'maya.chen@lumen-web.example')
  // The example data first.
  assert.match(await page.locator('.example-label').first().textContent(), /Example data/)
  await go(page, 'rooms'); assert.equal(await page.locator('.combined-entity-row').count(), 3)
  await shot(page, 'example-rooms')
  // Deleted from Settings › App.
  await go(page, 'setup/app'); await page.click('[data-delete-example]'); await page.click('#ask [data-ask-yes]')
  await page.waitForFunction(() => !document.querySelector('.example-label'))
  await go(page, 'investors'); assert.match(await page.locator('#app').textContent(), /No organisations yet/)
  // An import, as an assistant would make it (contact.import), then segments and statuses made inline.
  const imported = await api(page, 'contact.import', {organisations: [{name: 'Northpeak Ventures', type: 'Investor fund', location: 'Boston, US'}, {name: 'Halden Bio Partners', type: 'Investor fund'}],
    contacts: [{firstName: 'Elena', lastName: 'Marsh', email: 'elena@northpeak.example', organisation: 'Northpeak Ventures', title: 'Partner'}, {firstName: 'Ravi', lastName: 'Patel', email: 'ravi@halden.example', organisation: 'Halden Bio Partners'},
      {firstName: 'Sophie', lastName: 'Laurent', email: 'sophie@angel.example', title: 'Angel investor'}]})
  assert.deepEqual(imported.created, {organisations: 2, contacts: 3})
  await page.evaluate(() => window.fundraise.reload().then(() => window.fundraise.render()))
  await page.waitForSelector('.combined-entity-row')
  const row = page.locator('.combined-entity-row', {hasText: 'Northpeak Ventures'})
  await row.locator('[data-status-pick]').click()
  await page.fill('#popover input', 'Due diligence'); await page.keyboard.press('Enter')
  await page.waitForSelector('#popover [aria-selected="true"]')
  await page.keyboard.press('Escape')
  await row.locator('[data-seg-cell]').click()
  await page.fill('#popover input', 'Series A targets'); await page.keyboard.press('Enter')
  await page.waitForSelector('#popover [aria-selected="true"]')
  await page.mouse.click(5, 5)
  await page.locator('.combined-entity-row', {hasText: 'Halden'}).locator('[data-seg-cell]').click()
  await page.locator('#popover [data-pick]', {hasText: 'Series A targets'}).click()
  await page.waitForFunction(() => document.querySelectorAll('.combined-entity-row .seg-chip:not(.none)').length >= 2)
  await page.mouse.click(5, 5)
  assert.match(await row.textContent(), /Due diligence/); assert.match(await row.textContent(), /Series A targets/)
  await shot(page, 'investors')
  // An update drafted, commented on, and sent to the segment (after the Free gate).
  await go(page, 'updates'); await page.click('[data-new-update]')
  await page.fill('#nu-title', 'Q4 2026 investor update'); await page.click('[data-new-update-save]')
  await page.waitForSelector('[data-upd-body]')
  await page.click('[data-upd-body]'); await page.keyboard.type('Pre-IND meeting held; the FDA agreed with our Phase 1 design.')
  await page.fill('#comment-text', 'Add the cash position.'); await page.click('[data-comment]')
  await page.waitForSelector('.comment')
  const draft = (await sql('SELECT body FROM fundraise.investor_update WHERE title=$1', ['Q4 2026 investor update']))[0]
  assert.match(draft.body, /Pre-IND meeting held/)
  await page.click('[data-send-update]')
  await page.waitForSelector('#drawer[open] .plan-card'); assert.match(await page.locator('#drawer').textContent(), /needs Premium/)
  await shot(page, 'plan-gate')
  await page.click('#drawer [data-close]')
  await fetch(server.origin + '/dev/plan', {headers: {cookie: 'dev_user=maya.chen%40lumen-web.example'}})
  await page.evaluate(() => window.fundraise.reload().then(() => window.fundraise.render()))
  await page.click('[data-send-update]')
  await page.fill('#aud-q', 'Series'); await page.locator('[data-aud-add]').first().click()
  assert.match(await page.locator('[data-aud-go]').textContent(), /Send to 2 people/)
  await shot(page, 'send-update')
  await page.click('[data-aud-go]')
  await page.waitForSelector('.recip')
  assert.equal(await page.locator('.recip').count(), 2)
  await waitMail(m => m.subject === 'Q4 2026 investor update' && m.to === 'elena@northpeak.example')
  // Documents: two PDFs and a Word CDA.
  await go(page, 'documents'); await page.click('[data-upload-docs]')
  await page.setInputFiles('[data-upload]', [await pdfFile('Lumen Bio deck'), await pdfFile('CMC development plan'), docx('Mutual CDA.docx')])
  await page.waitForFunction(() => document.querySelectorAll('#app .doc-cell').length === 3, null, {timeout: 15000})
  assert.match(await page.locator('#app').textContent(), /Can’t be viewed online/)
  // A room with the CDA; every document only after CDA signature except the deck.
  await go(page, 'rooms'); await page.click('[data-new-room]')
  await page.fill('#nr-name', 'Series A diligence'); await page.fill('#nr-cda', 'Mutual CDA'); await page.keyboard.press('Escape')
  await page.click('[data-save-room]')
  await page.waitForSelector('.cda-section.on')
  await page.click('[data-add-docs]')
  await page.locator('#drawer label', {hasText: 'Lumen Bio deck'}).locator('input').check()
  await page.locator('#drawer label', {hasText: 'CMC development plan'}).locator('input').check()
  await page.click('[data-add-docs-save]')
  await page.waitForFunction(() => document.querySelectorAll('#app [data-item-wait]').length === 2)
  await page.locator('.combined-entity-row', {hasText: 'Lumen Bio deck'}).locator('[data-item-wait]').uncheck()
  await page.waitForFunction(() => document.querySelectorAll('#app [data-item-wait]:checked').length === 1)
  await shot(page, 'room-documents')
  // Room settings: the watermark on (it shows on screen and is stamped on downloaded PDFs).
  await page.click('[data-room-tab="setup"]')
  await page.locator('form[data-room-settings] input[name="watermark"]').check()
  await page.click('form[data-room-settings] [type=submit]')
  await page.waitForFunction(() => /Room settings saved/.test(document.querySelector('#notice').textContent))
  await page.click('[data-room-tab="documents"]')
  // Share with Northpeak (whole organisation) and Sophie.
  await page.click('[data-share-room]')
  await page.fill('#aud-q', 'Northpeak'); await page.locator('[data-aud-add]').first().click()
  await page.fill('#aud-q', 'Sophie'); await page.locator('[data-aud-add]').first().click()
  await page.click('[data-aud-go]')
  await page.waitForSelector('[data-room-tab="people"][aria-current="page"]')
  assert.equal(await page.locator('.combined-entity-row').count(), 2)
  // The contact gets in by email code and sees the locked card.
  const shared = await waitMail(m => m.to === 'elena@northpeak.example' && /shared Series A diligence/.test(m.subject))
  const C = contact.page
  await C.goto(shared[0].link)
  await C.waitForSelector('[data-c-code]')
  assert.match(await C.locator('.v-card').textContent(), /e•••@northpeak\.example/)
  await shot(C, 'viewer-sign-in')
  await C.click('[data-c-code]')
  const code = (await waitMail(m => m.to === 'elena@northpeak.example' && m.code))[0].code
  await C.fill('#c-code', code); await C.click('[data-c-verify] button')
  await C.waitForSelector('.v-doc.locked')
  assert.match(await C.locator('.v-doc.locked').textContent(), /CMC development plan.*Available after CDA signature/)
  await shot(C, 'viewer-room-locked')
  // Downloads and uploads the CDA.
  const dl = C.waitForEvent('download'); await C.click('[data-c-cda-dl]'); assert.match((await dl).suggestedFilename(), /Mutual CDA/)
  await C.setInputFiles('[data-c-cda-up]', await pdfFile('Signed CDA'))
  await C.waitForSelector('.site-steps .ok')
  // The team marks it Final.
  await go(page, 'overview'); await page.evaluate(() => window.fundraise.reload().then(() => window.fundraise.render()))
  await page.locator('[data-cda-final]').first().click()
  await page.waitForSelector('#cda-email')
  await page.click('[data-cda-save]')
  await page.waitForFunction(() => /CDA fully signed/.test(document.querySelector('#notice').textContent))
  await waitMail(m => m.to === 'elena@northpeak.example' && /fully open/.test(m.subject))
  // The contact views the PDF with the watermark, downloads a stamped copy, asks a question and adds a colleague.
  await C.reload(); await C.waitForSelector('[data-c-doc]')
  assert.equal(await C.locator('.v-doc.locked').count(), 0)
  await C.locator('[data-c-doc]', {hasText: 'CMC development plan'}).click()
  await C.waitForSelector('.v-page.pdf canvas', {timeout: 15000})
  assert.match(await C.locator('.v-page.pdf .wm').first().textContent(), /elena@northpeak\.example/)
  await shot(C, 'viewer-document')
  const stamped = C.waitForEvent('download'); await C.click('[data-c-download]')
  const file = await (await stamped).path()
  const {readFile} = await import('node:fs/promises')
  assert.match((await readFile(file)).subarray(0, 5).toString(), /%PDF-/)
  await C.click('[data-c-back]')
  await C.selectOption('#c-qdoc', {label: 'CMC development plan'}); await C.fill('#c-q', 'Which CDMO is lined up for the GMP batch?'); await C.click('[data-c-ask]')
  await C.waitForSelector('.v-q')
  await C.fill('#c-col-first', 'Sara'); await C.fill('#c-col-last', 'Lind'); await C.fill('#c-col-email', 'sara@northpeak.example'); await C.click('[data-c-colleague]')
  await C.waitForSelector('.v-panel .ok')
  await shot(C, 'viewer-room-open')
  const viewed = await sql('SELECT count(*)::int AS n FROM fundraise.download WHERE stamped')
  assert.equal(viewed[0].n, 1)
  // The team answers, notifies of a new version, extends one share, revokes another and closes the room.
  await go(page, 'overview'); await page.evaluate(() => window.fundraise.reload().then(() => window.fundraise.render()))
  await page.locator('[data-goto-question]').first().click()
  await page.waitForSelector('[data-answer]')
  await page.locator('textarea[id^="ans-"]').fill('Two CDMOs are qualified; the GMP batch is planned for March.')
  await page.click('[data-answer]')
  await page.waitForSelector('.question.answered')
  await waitMail(m => m.to === 'elena@northpeak.example' && /Answer to your question/.test(m.subject))
  await waitMail(m => m.to === 'sara@northpeak.example' && /Answer to your question/.test(m.subject))
  await go(page, 'documents'); await page.locator('[data-doc]', {hasText: 'CMC development plan'}).click()
  await page.setInputFiles('[data-new-version]', await pdfFile('CMC development plan v2'))
  await page.waitForFunction(() => /Version 2 added/.test(document.querySelector('#notice').textContent))
  await page.keyboard.press('Escape')
  await go(page, 'rooms'); await page.locator('#app [data-room]', {hasText: 'Series A diligence'}).click()
  await page.waitForSelector('[data-notify-room]')
  await page.click('[data-notify-room]'); await page.click('[data-notify-send]')
  await waitMail(m => m.to === 'sara@northpeak.example' && /New in Series A diligence/.test(m.subject))
  await page.click('[data-room-tab="people"]')
  const personRow = name => page.locator('#app .combined-entity-row').filter({has: page.locator('[data-contact]', {hasText: new RegExp('^' + name + '$')})})
  await personRow('Elena Marsh').locator('[data-extend]').click()
  await page.click('[data-ext-preset]'); await page.click('[data-ext-save]')
  await waitMail(m => m.to === 'elena@northpeak.example' && /now lasts until/.test(m.subject))
  await personRow('Sophie Laurent').locator('[data-revoke]').click()
  await page.click('[data-rev-save]')
  await page.waitForFunction(() => /Revoked/.test(document.querySelector('#app').textContent))
  await shot(page, 'room-people')
  await page.click('[data-close-room]'); await page.click('[data-close-save]')
  await page.waitForSelector('[data-reopen-room]')
  await waitMail(m => m.to === 'elena@northpeak.example' && /is closed/.test(m.subject))
  // The contact's access ended.
  await C.reload(); await C.waitForSelector('.v-card h1')
  assert.match(await C.locator('.v-card').textContent(), /ended|closed/i)
  assert.ok(!(await mail()).some(m => m.to === 'sophie@angel.example' && /access/i.test(m.subject)), 'revoked without the opt-in email')
  assert.deepEqual(problems, [])
})

test('a change made through the API appears in an open tab within 4 s', async () => {
  const {page} = await open(), other = await open()
  await signIn(page, 'tom.berger@lumen-live.example')
  await go(page, 'investors')
  // The same person in another tab adds an organisation; the first tab shows it without a reload.
  await signIn(other.page, 'tom.berger@lumen-live.example')
  const started = Date.now()
  await api(other.page, 'organisation.save', {name: 'Corvid Capital Live'})
  await page.waitForFunction(() => /Corvid Capital Live/.test(document.querySelector('#app').textContent), null, {timeout: 4000})
  assert.ok(Date.now() - started < 4000)
  assert.deepEqual(problems, [])
})

test('access ending: the heads-up rows exist and move when extended', async () => {
  const {page} = await open()
  await signIn(page, 'ines.duarte@lumen-ending.example')
  await fetch(server.origin + '/dev/plan', {headers: {cookie: 'dev_user=ines.duarte%40lumen-ending.example'}})
  await page.evaluate(() => window.fundraise.reload())
  await go(page, 'setup/app'); await page.click('[data-delete-example]'); await page.click('#ask [data-ask-yes]')
  await page.waitForFunction(() => !document.querySelector('.example-label'))
  const o = await api(page, 'organisation.save', {name: 'Aster Pharma Ventures', contact: {firstName: 'Hannah', lastName: 'Weiss', email: 'hannah@aster.example'}})
  const f = await page.evaluate(async () => { const blob = new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n'.padEnd(300, ' '))], 'Teaser.pdf'); return window.FUNDRAISE_CLIENT.upload(blob, {workspace: window.fundraise.D.workspace}) })
  const d = await api(page, 'document.save', {name: 'Teaser', file: f.id})
  const r = await api(page, 'room.save', {name: 'Teaser room', add: [d.id]})
  const hannah = (await sql("SELECT id FROM fundraise.contact WHERE body->>'email'='hannah@aster.example'"))[0].id
  const today = new Date().toISOString().slice(0, 10), plus = n => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10)
  await api(page, 'room.share', {room: r.id, audience: {contacts: [hannah]}, endsOn: plus(10)})
  const before = await sql("SELECT due_at FROM fundraise.mail WHERE template='accessEnding' AND sent_at IS NULL AND recipient='hannah@aster.example' ORDER BY due_at")
  assert.deepEqual(before.map(x => new Date(x.due_at).toISOString()), [plus(7) + 'T08:00:00.000Z', plus(9) + 'T08:00:00.000Z'])
  await page.evaluate(() => window.fundraise.reload())
  await go(page, 'room/' + r.id + '/people')
  await page.locator('[data-extend]').first().click()
  await page.fill('#ext-date', plus(20)); await page.click('[data-ext-save]')
  await page.waitForFunction(() => /Access until/.test(document.querySelector('#notice').textContent))
  const afterRows = await sql("SELECT due_at FROM fundraise.mail WHERE template='accessEnding' AND sent_at IS NULL AND recipient='hannah@aster.example' ORDER BY due_at")
  assert.deepEqual(afterRows.map(x => new Date(x.due_at).toISOString()), [plus(17) + 'T08:00:00.000Z', plus(19) + 'T08:00:00.000Z'])
  assert.ok(o.id)
  assert.deepEqual(problems, [])
})

test('logs: filters and pages', async () => {
  const {page} = await open()
  await signIn(page, 'logs.owner@lumen-logs.example')
  for (let i = 0; i < 12; i++) await api(page, 'organisation.save', {name: 'Fund ' + i})
  await page.evaluate(() => window.fundraise.reload())
  await go(page, 'setup/logs')
  await page.waitForSelector('.log-row')
  assert.equal(await page.locator('.log-row').count(), 10)
  assert.ok(await page.locator('[data-log-page]').count() >= 2)
  await page.locator('[data-log-page="2"]').click()
  await page.waitForFunction(() => document.querySelector('[data-log-page="2"]')?.getAttribute('aria-current') === 'page')
  await page.selectOption('[data-logf="action"]', 'organisation.created')
  await page.waitForFunction(() => document.querySelectorAll('.log-row').length === 10 && [...document.querySelectorAll('.log-row strong')].every(x => x.textContent === 'organisation.created'))
  await page.fill('[data-logf="q"]', 'Fund 11')
  await page.waitForFunction(() => document.querySelectorAll('.log-row').length === 1)
  assert.deepEqual(problems, [])
})

test('Settings › App: how to connect each assistant, its connection to Fundraise and Disconnect', async () => {
  const {page} = await open()
  // Intel's /api/account/<assistant>?product=fundraise, as the website has it.
  const state = {Claude: true, ChatGPT: false}, asked = []
  await page.route('**/api/account/*', async route => {
    const u = new URL(route.request().url()), n = u.pathname.endsWith('/claude') ? 'Claude' : 'ChatGPT'
    asked.push(route.request().method() + ' ' + u.pathname + u.search)
    if (route.request().method() === 'POST') { state[n] = false; return route.fulfill({json: {disconnected: true}}) }
    return route.fulfill({json: {connected: state[n]}})
  })
  await signIn(page, 'connect.owner@lumen-connect.example')
  await go(page, 'setup/app')
  // No connection instructions; each assistant's button carries its logo.
  for (const n of ['Claude', 'ChatGPT']) await page.locator('.assistant-settings-cards .assistant-btn[data-handoff="' + n + '"] svg').waitFor()
  assert.equal(await page.getByText('mcp.trialagents.com').count(), 0)
  await page.locator('[data-disconnect="Claude"]').waitFor()
  assert.equal(await page.getByText('Not connected').count(), 1)
  assert.equal(await page.getByText('Coming soon').count(), 0)
  await page.click('[data-disconnect="Claude"]'); await page.click('#ask [data-ask-yes]')
  await notice(page).filter({hasText: 'Claude disconnected'}).waitFor()
  assert.equal(await page.getByText('Not connected').count(), 2)
  assert.ok(asked.every(a => a.endsWith('?product=fundraise')) && asked.includes('POST /api/account/claude?product=fundraise'), asked.join())
  assert.deepEqual(problems, [])
})

test('CDA columns: status and document on organisations and contacts, edited from the table; room actions above the table', async () => {
  const {page} = await open()
  await signIn(page, 'cda.owner@lumen-cda.example')
  await go(page, 'investors')
  const D = await page.evaluate(() => window.fundraise.D), id = n => D.orgs.find(o => o.name === n).id
  const cell = n => page.locator('[data-cda-edit="o|' + id(n) + '"]')
  assert.match(await cell('Northpeak Ventures').innerText(), /Fully signed/)
  assert.match(await cell('Halden Bio Partners').innerText(), /Partially signed/)
  assert.match(await cell('Aster Pharma Ventures').innerText(), /No CDA/)
  // Northpeak's signed copy is named, with a link that opens the document.
  const np = page.locator('.cda-cell', {has: cell('Northpeak Ventures')}).locator('[data-doc]')
  assert.ok(await np.count()); await np.click(); await page.waitForSelector('#drawer[open]'); await page.keyboard.press('Escape')
  // Aster: Sent, then its document chosen from the library.
  await cell('Aster Pharma Ventures').click(); await page.locator('#popover [data-menu="sent"]').click()
  await notice(page).filter({hasText: 'CDA for Aster Pharma Ventures: sent'}).waitFor()
  await cell('Aster Pharma Ventures').click(); await page.locator('#popover [data-menu="doc"]').click()
  const cdaDoc = D.documents.find(d => d.name === 'Lumen Bio mutual CDA').id
  await page.locator('#popover [data-menu="' + cdaDoc + '"]').click()
  await notice(page).filter({hasText: 'CDA document set'}).waitFor()
  await page.waitForFunction(i => window.fundraise.D.cdas.find(c => c.org === i)?.doc, id('Aster Pharma Ventures'))
  assert.match(await page.locator('.cda-cell', {has: cell('Aster Pharma Ventures')}).innerText(), /Sent[\s\S]*Lumen Bio mutual CDA/)
  // Halden: fully signed from the table opens what waited for it.
  await cell('Halden Bio Partners').click(); await page.locator('#popover [data-menu="full"]').click()
  await notice(page).filter({hasText: 'Documents waiting for it are open'}).waitFor()
  // Contacts show their organisation's CDA.
  await page.click('[data-inv="contacts"]')
  await page.waitForSelector('[data-cda-edit="o|' + id('Halden Bio Partners') + '"]')
  const halden = D.contacts.filter(c => c.org === id('Halden Bio Partners')).length
  assert.ok(halden >= 2); assert.equal(await page.locator('[data-cda-edit="o|' + id('Halden Bio Partners') + '"]').count(), halden, 'one CDA cell per Halden contact')
  assert.match(await page.locator('[data-cda-edit="o|' + id('Halden Bio Partners') + '"]').first().innerText(), /Fully signed/)
  // Room actions sit at the upper right, in the first folder heading beside All / None.
  await go(page, 'room/' + D.rooms.find(r => r.name === 'Series A diligence').id + '/documents')
  const first = page.locator('.room-folder').first()
  assert.equal(await first.locator('[data-add-docs]').count(), 1); assert.equal(await first.locator('[data-room-folder-new]').count(), 1)
  const [tools, none] = await Promise.all([first.locator('.room-tools').boundingBox(), first.locator('[data-wait-folder$="|0"]').boundingBox()])
  assert.ok(tools.x > none.x && Math.abs(tools.y + tools.height / 2 - (none.y + none.height / 2)) < 12, 'beside All / None')
  assert.deepEqual(problems, [])
})

const SCREENS = ['overview', 'investors', 'contacts', 'board', 'updates', 'documents', 'rooms', 'setup/app', 'setup/team', 'setup/logs', 'setup/billing', 'setup/notifications']
test('updates, rooms and folders edited in place: statuses and tags, descriptions, room and library folders, the CDA section, deleting a shared room', async () => {
  const {page, ctx} = await open()
  await signIn(page, 'inplace@lumen-inplace.example')
  // The sidebar no longer shows the company name.
  assert.equal(await page.locator('#rail .rail-company').count(), 0)
  // Updates: Status and Tags are their own columns, set in the cell; the pens open the list editors.
  await go(page, 'updates')
  const draft = page.locator('#app .combined-entity-row', {hasText: 'Q4 2026 board pack'})
  assert.match(await draft.locator('[data-status-pick^="update|"]').textContent(), /To review/)
  await draft.locator('[data-status-pick^="update|"]').click()
  await page.locator('#popover [role=option]', {hasText: 'Approved'}).click()
  await page.waitForFunction(() => { const D = window.fundraise.D, u = D.updates.find(x => x.title === 'Q4 2026 board pack'); return u.statuses.some(id => D.updateStatuses.find(s => s.id === id)?.name === 'Approved') })
  await page.locator('#popover input').fill('Investor relations'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.fundraise.D.updateStatuses.some(s => s.name === 'Investor relations'))
  await page.keyboard.press('Escape')
  await draft.locator('[data-status-pick^="label|"]').click()
  await page.locator('#popover input').fill('Strategic'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => { const D = window.fundraise.D, u = D.updates.find(x => x.title === 'Q4 2026 board pack'); return u.labels.some(id => D.labels.find(l => l.id === id)?.name === 'Strategic') })
  await page.keyboard.press('Escape')
  assert.match(await draft.locator('[data-status-pick^="label|"]').textContent(), /Strategic/)
  let D = await page.evaluate(() => window.fundraise.D)
  const u = D.updates.find(x => x.title === 'Q4 2026 board pack')
  assert.ok(u.statuses.map(id => D.updateStatuses.find(s => s.id === id).name).includes('Approved'))
  assert.ok(D.updateStatuses.some(s => s.name === 'Investor relations'))
  assert.ok(u.labels.map(id => D.labels.find(l => l.id === id).name).includes('Strategic'))
  // The pen shows on hover only; click it through the DOM once the previous drawer has closed.
  await page.waitForFunction(() => !document.querySelector('#drawer[open]'))
  await page.waitForFunction(() => { if (document.querySelector('#drawer[open] [data-list="update"]')) return true; document.querySelector('#app [data-edit-statuses="update"]')?.click(); return false }, null, {polling: 400, timeout: 8000})
  await page.keyboard.press('Escape')
  // The pen shows on hover only; click it through the DOM once the previous drawer has closed.
  await page.waitForFunction(() => !document.querySelector('#drawer[open]'))
  await page.waitForFunction(() => { if (document.querySelector('#drawer[open] [data-list="label"]')) return true; document.querySelector('#app [data-edit-statuses="label"]')?.click(); return false }, null, {polling: 400, timeout: 8000})
  await page.keyboard.press('Escape')
  await shot(page, 'updates-statuses-tags')
  // Data rooms: a description edited in place.
  await go(page, 'rooms')
  const teaser = page.locator('#app .combined-entity-row', {hasText: 'Teaser'})
  await teaser.locator('[data-inline^="room-desc|"]').click()
  await page.locator('.inline-input').fill('First look for new investors'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.fundraise.D.rooms.find(r => r.name === 'Teaser').description === 'First look for new investors')
  await shot(page, 'rooms-description')
  // A room without a CDA shows the section saying so, with a button to require one.
  D = await page.evaluate(() => window.fundraise.D)
  const board = D.rooms.find(r => r.name === 'Board room'), sa = D.rooms.find(r => r.name === 'Series A diligence')
  await go(page, 'room/' + board.id + '/documents')
  assert.match(await page.locator('.cda-section.off').textContent(), /No CDA required/)
  await page.click('[data-require-cda]')
  await page.waitForSelector('form[data-room-settings] [name=cda]')
  // Room folders: renamed in place, a new one, a document moved into it, then the folder deleted.
  await go(page, 'room/' + sa.id + '/documents')
  assert.match(await page.locator('.cda-section.on').textContent(), /CDA required/)
  const first = sa.folders[0]
  await page.locator('[data-inline="room-folder|' + sa.id + '|' + first.id + '"]').click()
  await page.locator('.inline-input').fill('Corporate'); await page.keyboard.press('Enter')
  await page.waitForFunction(([r, f]) => window.fundraise.D.rooms.find(x => x.id === r).folders.find(x => x.id === f).name === 'Corporate', [sa.id, first.id])
  D = await page.evaluate(() => window.fundraise.D)
  assert.ok(D.folders.some(f => f.name === first.name), 'the library folder keeps its name')
  await page.click('[data-room-folder-new]'); await page.locator('#ask-input').fill('Legal'); await page.locator('#ask .primary, #ask .danger').last().click()
  await page.waitForFunction(r => window.fundraise.D.rooms.find(x => x.id === r).folders.some(f => f.name === 'Legal'), sa.id)
  const item = sa.items[0], name = D.documents.find(d => d.id === item.doc).name
  await page.locator('[data-item-move="' + sa.id + '|' + item.doc + '"]').click()
  await page.locator('#popover [data-menu]', {hasText: 'Legal'}).click()
  await page.waitForFunction(([r, d]) => { const x = window.fundraise.D.rooms.find(x => x.id === r); return x.items.find(i => i.doc === d).folder === x.folders.find(f => f.name === 'Legal').id }, [sa.id, item.doc])
  await shot(page, 'room-folders')
  const legal = (await page.evaluate(r => window.fundraise.D.rooms.find(x => x.id === r).folders.find(f => f.name === 'Legal').id, sa.id))
  await page.locator('[data-room-folder-delete="' + sa.id + '|' + legal + '"]').click({force: true})
  await page.locator('#ask .primary, #ask .danger').last().click()
  await page.waitForFunction(([r, d]) => { const x = window.fundraise.D.rooms.find(x => x.id === r); return !x.folders.some(f => f.name === 'Legal') && !x.items.find(i => i.doc === d).folder }, [sa.id, item.doc])
  assert.match(await page.locator('#app').textContent(), new RegExp('Not in a folder[\\s\\S]*' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  // Library folders: renamed in place, a document moved, the folder deleted (its documents stay, in no folder).
  await go(page, 'documents')
  const lib = D.folders.find(f => !f.system)
  await page.click('[data-folder="' + lib.id + '"]')
  await page.locator('[data-inline="lib-folder|' + lib.id + '"]').click()
  await page.locator('.inline-input').fill('Company documents'); await page.keyboard.press('Enter')
  await page.waitForFunction(f => window.fundraise.D.folders.find(x => x.id === f).name === 'Company documents', lib.id)
  const ld = D.documents.find(d => d.folder === lib.id), other = D.folders.find(f => !f.system && f.id !== lib.id)
  await page.locator('[data-doc-move="' + ld.id + '"]').click()
  await page.locator('#popover [data-menu="' + other.id + '"]').click()
  await page.waitForFunction(([d, f]) => window.fundraise.D.documents.find(x => x.id === d).folder === f, [ld.id, other.id])
  const left = await page.evaluate(f => window.fundraise.D.documents.filter(d => d.folder === f).length, lib.id)
  await page.locator('[data-delete-folder="' + lib.id + '"]').click({force: true})
  if (left) await page.locator('#ask .primary, #ask .danger').last().click()
  await page.waitForFunction(f => !window.fundraise.D.folders.some(x => x.id === f), lib.id)
  if (left) assert.equal(await page.evaluate(() => window.fundraise.D.documents.filter(d => !d.folder).length), left)
  await shot(page, 'documents-folders')
  // Deleting a shared room: the last section of its settings says how many contacts lose access.
  D = await page.evaluate(() => window.fundraise.D)
  const openCount = await page.evaluate(r => { const D = window.fundraise.D, AX = window.FUNDRAISE_ACCESS; return new Set(D.shares.filter(s => s.room === r && AX.isOpenAccess(AX.accessOf(D, s))).map(s => s.contact)).size }, sa.id)
  await go(page, 'room/' + sa.id + '/setup')
  const zone = page.locator('.danger-zone')
  assert.match(await zone.textContent(), /contacts? can open it now/)
  await shot(page, 'room-delete-zone')
  await zone.locator('[data-delete-room]').click()
  const askText = await page.locator('#ask').textContent()
  const n = +(askText.match(/(\d+) contacts? will lose access/) || [])[1]
  assert.equal(n, openCount, 'the confirmation names how many contacts lose access: ' + askText)
  await page.locator('#ask .primary, #ask .danger').last().click()
  await page.waitForFunction(r => !window.fundraise.D.rooms.some(x => x.id === r), sa.id)
  assert.equal(await page.evaluate(r => window.fundraise.D.shares.filter(s => s.room === r).length, sa.id), 0)
  await ctx.close()
  assert.deepEqual(problems, [])
})

test('every main screen at 1440, 1100 and 390 px: no console errors, no overflow, no native dialogs', async () => {
  for (const width of [1440, 1100, 390]) {
    const {page, ctx} = await open({width, height: 900})
    await signIn(page, 'screens' + width + '@lumen-screens.example')
    const D = await page.evaluate(() => ({room: window.fundraise.D.rooms.find(r => r.cda)?.id, update: window.fundraise.D.updates.find(u => u.state === 'draft')?.id, sent: window.fundraise.D.updates.find(u => u.state === 'sent')?.id, org: window.fundraise.D.orgs[0]?.id, share: window.fundraise.D.shares.find(s => !s.revoked)?.id}))
    const all = [...SCREENS, 'update/' + D.update, 'update/' + D.sent, 'org/' + D.org, ...['documents', 'people', 'activity', 'questions', 'setup'].map(t => 'room/' + D.room + '/' + t), 'viewer/' + D.share]
    for (const h of all) {
      await go(page, h); await page.waitForTimeout(250)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (over > 1) problems.push(width + ' #' + h + ' overflows by ' + over + 'px')
      await shot(page, width + '_' + h.replace(/\//g, '_').replace(/[0-9a-f-]{36}/, 'x'))
      if (h.startsWith('org/')) await page.keyboard.press('Escape')
    }
    await ctx.close()
  }
  assert.deepEqual(problems, [])
})
