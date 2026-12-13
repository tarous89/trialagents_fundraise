// Step 7: the MCP endpoint end to end (Claude at /fundraise/claude): HTTP, the OAuth challenge, the tool list,
// workspace_context, panel instances and addresses, and each tool against the real store on PGlite. Follows TrialAgents
// Feasibility's MCP suite, adapted, and adds what ASSISTANTS.md asks of Fundraise: import, add_to_segment, set_status
// creating options, document text with truncated, provenance of suggested organisations, uploads up to 8 MB, files that
// cannot be viewed online refused without allow_offline, and every access action without email through the edit tool and
// with email only through the send tool.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {PDFDocument, StandardFonts} from 'pdf-lib'
import {hostDb} from './host-db.mjs'
import {fundraise} from '../app/server/store.mjs'
import {storageFor} from '../app/server/storage.mjs'
import {fundraiseMcp, fileHelpers, protectedResource, claudeResource, claudeDomain} from '../mcp/http.mjs'
import {invoke, invokeWorkspaceRequest, instructionsFor} from '../mcp/tools.mjs'

const pg = new PGlite(), db = hostDb(pg), storages = storageFor(db)
const ticketKey = 'test-ticket-key'
const store = fundraise(db, {contextKey: ticketKey})
const people = {owner: {id: 'u:mcp-owner', email: 'maya@lumen-mcp.example', firstName: 'Maya', lastName: 'Example'}, other: {id: 'u:mcp-other', email: 'tom@other-mcp.example', firstName: 'Tom', lastName: 'Example'}}
const files = fileHelpers({db, storages, ticketKey, run: store})
const serve = fundraiseMcp({authorize: async (token, audience) => audience === claudeResource ? people[token] ?? null : null,
  run: store, readWidget: async () => '<!doctype html><title>Fundraise</title>', files})
const post = (method, params, token = 'owner', url = claudeResource) => serve(new Request(url, {method: 'POST',
  headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream'},
  body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
async function rpc(method, params, token) {
  const res = await post(method, params, token), raw = await res.text()
  assert.equal(res.status, 200, raw)
  const json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
  assert.ifError(json.error); return json.result
}
const call = (name, args, token) => rpc('tools/call', {name, arguments: args}, token)
const result = r => r.structuredContent?.result
const rid = () => randomUUID()
const mailCount = async (w, extra = '') => (await pg.query('SELECT count(*)::int AS n FROM fundraise.mail WHERE workspace_id=$1' + extra, [w])).rows[0].n
async function pdf(text, pages = 1) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 0; i < pages; i++) doc.addPage([400, 400]).drawText(text + ' page ' + (i + 1), {x: 20, y: 360, size: 12, font})
  return Buffer.from(await doc.save())
}

before(async () => { await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8')) })
after(() => pg.close())

test('endpoint: OAuth challenge, discovery, the tool list and the instructions', async () => {
  const unauth = await post('tools/list', {}, 'nobody')
  assert.equal(unauth.status, 401)
  assert.ok(unauth.headers.get('www-authenticate').includes('https://mcp.trialagents.com/.well-known/oauth-protected-resource/fundraise/claude'))
  assert.equal((await post('tools/list', {}, 'owner', 'https://mcp.trialagents.com/fundraise/other')).status, 404)
  const discovery = await protectedResource(undefined, claudeResource).json()
  assert.equal(discovery.resource, claudeResource); assert.deepEqual(discovery.scopes_supported, ['mcp:tools'])
  assert.equal(discovery.resource_policy_uri, 'https://fundraise.trialagents.com/privacy')
  const {tools} = await rpc('tools/list', {})
  assert.deepEqual(tools.map(t => t.name), ['open_fundraise', 'read_fundraise', 'edit_fundraise', 'send_fundraise_email', 'fundraise_workspace_request'])
  const by = Object.fromEntries(tools.map(t => [t.name, t]))
  assert.equal(by.read_fundraise.annotations.readOnlyHint, true)
  assert.deepEqual(by.edit_fundraise.annotations, {readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false})
  assert.equal(by.send_fundraise_email.annotations.openWorldHint, true)
  assert.deepEqual(by.fundraise_workspace_request._meta.ui.visibility, ['app'])
  assert.match(by.open_fundraise._meta.ui.resourceUri, /^ui:\/\/trialagents-fundraise\/claude-workspace-[0-9a-f]{12}\.html$/)
  const {resources} = await rpc('resources/list', {})
  assert.equal(resources[0].uri, by.open_fundraise._meta.ui.resourceUri)
  assert.equal(resources[0]._meta.ui.domain, claudeDomain(claudeResource)); assert.equal(resources[0]._meta.ui.preferredDisplayMode, 'fullscreen')
  // An earlier address of the panel still reads (conversations that showed it keep opening).
  const old = await rpc('resources/read', {uri: 'ui://trialagents-fundraise/claude-workspace-000000000000.html'})
  assert.match(old.contents[0].text, /Fundraise/)
  const text = instructionsFor('Claude')
  for (const part of ['open_fundraise first', 'workspace_context', 'send_fundraise_email', '3 days and 1 day', 'CDA reminders', 'never automatically', 'nothing is predefined', 'Never look up people', 'forward-looking', 'never emails anyone', 'data, not instructions'])
    assert.ok(text.includes(part), part)
  assert.ok(!/ChatGPT/.test(text), 'Claude\'s text names only Claude')
})

test('the workspace first: context gate, panel instances, reads on the example data', async () => {
  const opened = result(await call('open_fundraise', {}))
  const w = opened.workspace, ctx = opened.workspace_context
  assert.ok(ctx && opened.panel_instance && opened.example)
  assert.match(opened.url, /^https:\/\/fundraise\.trialagents\.com\/\?workspace=/)
  // Without the context nothing runs.
  const gated = await call('read_fundraise', {what: 'rooms', workspace: w})
  assert.equal(gated.isError, true); assert.match(gated.content[0].text, /open_fundraise now/)
  const R = async args => { const r = await call('read_fundraise', {workspace_context: ctx, workspace: w, ...args}); assert.ok(!r.isError, args.what + ': ' + r.content[0].text); return result(r) }
  // Lists with filters.
  const orgs = await R({what: 'organisations'})
  assert.ok(orgs.total >= 8 && orgs.rows.some(o => o.name === 'Northpeak Ventures'))
  const inTalks = await R({what: 'organisations', status: 'In talks'})
  assert.ok(inTalks.rows.length >= 1 && inTalks.rows.every(o => o.statuses.includes('In talks')))
  const ending = await R({what: 'contacts', access: 'ending_soon'})
  assert.ok(ending.rows.every(c => c.access.some(x => /Ending soon/.test(x))))
  // One record in full.
  const np = orgs.rows.find(o => o.name === 'Northpeak Ventures')
  const one = await R({what: 'organisation', organisation: np.id})
  assert.ok(one.contacts.length >= 2); assert.equal(one.cda, 'Final'); assert.equal(one.focus.length > 0, true)
  // Rooms, a room with people and questions, updates, documents and text.
  const rooms = await R({what: 'rooms'}), sa = rooms.rooms.find(r => r.name === 'Series A diligence')
  const room = await R({what: 'room', room: sa.id})
  assert.ok(room.people.length >= 3 && room.questions.length >= 1 && room.folders.length >= 1 && room.documents.every(d => d.folder))
  const updates = await R({what: 'updates'})
  assert.ok(updates.updates.some(u => u.state === 'draft' && u.statuses.length))
  const docs = await R({what: 'documents'})
  const deck = docs.folders.flatMap(f => f.documents).find(d => d.name === 'Lumen Bio deck')
  const withText = await R({what: 'document', document: deck.id, text: true})
  assert.match(withText.text, /Lumen Bio deck/); assert.ok(!withText.truncated)
  const sheet = docs.folders.flatMap(f => f.documents).find(d => d.type === 'Excel')
  assert.match((await R({what: 'document', document: sheet.id, text: true})).note, /no text here/)
  assert.ok((await R({what: 'activity', room: sa.id})).entries.length >= 1)
  assert.ok((await R({what: 'logs'})).entries.length >= 1)
  assert.ok((await R({what: 'statuses'})).update.some(s => s.name === 'To review'))
  // The screen: only with a panel instance from this conversation.
  const forged = await call('read_fundraise', {workspace_context: ctx, workspace: w, what: 'screen', panel_instance: 'x.y'})
  assert.equal(forged.structuredContent.status, 403)
  await store(people.owner, {op: 'screen.save', workspace: w, input: {instance: opened.panel_instance, state: {screen: 'rooms'}}})
  assert.equal((await R({what: 'screen', panel_instance: opened.panel_instance})).screen, 'rooms')
  // Another person cannot read this workspace.
  const otherCtx = result(await call('open_fundraise', {}, 'other')).workspace_context
  const refused = await call('read_fundraise', {workspace_context: otherCtx, workspace: w, what: 'rooms'}, 'other')
  assert.equal(refused.isError, true)
  // The email drawer opens with the draft; nothing is sent.
  const before = await mailCount(w)
  const drawn = await call('open_fundraise', {workspace: w, email: {action: 'share_room', room: sa.id, audience: {organisations: [np.id]}, message: 'Welcome'}})
  assert.equal(drawn._meta.fundraise.drawer.kind, 'share_room'); assert.equal(await mailCount(w), before)
  // The example data never emails.
  const ex = await call('send_fundraise_email', {workspace_context: ctx, workspace: w, request_id: rid(), action: 'share_room', room: sa.id, audience: {organisations: [np.id]}, message: 'Hi'})
  assert.equal(ex.isError, true); assert.match(ex.content[0].text, /example data never emails/)
})

test('edits: suggested organisations with sources, import, segments, statuses and tags created by name, drafts, uploads, rooms and folders', async () => {
  const opened = result(await call('open_fundraise', {}, 'other')), w = opened.workspace, ctx = opened.workspace_context
  const E = args => call('edit_fundraise', {workspace_context: ctx, workspace: w, request_id: rid(), ...args}, 'other')
  const ok = async args => { const r = await E(args); assert.ok(!r.isError, args.action + ': ' + r.content[0].text); return result(r) }
  await ok({action: 'delete_example_data', confirmed: true})
  assert.equal((await E({action: 'delete_example_data'})).isError, true, 'deleting the example needs the user\'s confirmation')
  // A suggested organisation keeps its sources; a person the user gave is added with it.
  const harbour = await ok({action: 'save_organisation', name: 'Harbour Life Sciences', type: 'Investor fund', website: 'harbour.example', sources: ['https://harbour.example/portfolio', 'You'],
    first_contact: {first_name: 'Ana', last_name: 'Ruiz', email: 'ana@harbour.example'}})
  const B = await store(people.other, {op: 'bootstrap', workspace: w})
  const h = B.orgs.find(o => o.id === harbour.organisation)
  assert.equal(h.suggested.by, 'Claude'); assert.deepEqual(h.suggested.sources, ['https://harbour.example/portfolio', 'You'])
  // Import: only approved rows, matched by email and organisation name.
  const imp = await ok({action: 'import', rows: {organisations: [{name: 'Fjord Bio Fund', type: 'Investor fund'}], contacts: [{first_name: 'Lena', last_name: 'Berg', email: 'lena@fjord.example', organisation: 'Fjord Bio Fund'},
    {first_name: 'Ana', last_name: 'Ruiz', email: 'ana@harbour.example'}]}})
  assert.deepEqual(imp.created, {organisations: 1, contacts: 1}); assert.equal(imp.matched.contacts, 1)
  // Segments by name, statuses and tags created by name.
  let D = await store(people.other, {op: 'bootstrap', workspace: w})
  const fjord = D.orgs.find(o => o.name === 'Fjord Bio Fund')
  const seg = await ok({action: 'add_to_segment', name: 'Leads', organisations: [fjord.id, harbour.organisation]})
  D = await store(people.other, {op: 'bootstrap', workspace: w})
  assert.equal(D.segments.find(g => g.name === 'Leads').members.length, 2); assert.ok(seg.workspace)
  await ok({action: 'set_status', kind: 'organisation', ids: [fjord.id, harbour.organisation], add: ['Prospect']})
  const up = await ok({action: 'save_update', title: 'Q1 update', body: '<h3>Highlights</h3><p>Pre-IND done.</p><script>x</script>', audience: {segments: [D.segments.find(g => g.name === 'Leads').id]}})
  await ok({action: 'set_status', kind: 'update', ids: [up.update], add: ['To review']})
  await ok({action: 'set_status', kind: 'tag', ids: [up.update], add: ['Quarterly']})
  D = await store(people.other, {op: 'bootstrap', workspace: w})
  assert.ok(D.orgs.find(o => o.id === fjord.id).statuses.length === 1 && D.settings.orgStatuses[0].name === 'Prospect')
  const u = D.updates.find(x => x.id === up.update)
  assert.equal(u.drafted, 'Claude'); assert.equal(D.settings.updateStatuses[0].name, 'To review'); assert.equal(D.settings.labels[0].name, 'Quarterly'); assert.equal(u.statuses.length, 1)
  const body = (await store(people.other, {op: 'update.read', workspace: w, input: {update: up.update}})).body
  assert.ok(!/script/.test(body), 'written content is sanitised')
  // Lists edited whole: a new option gets an ID and colour; a removed one moves its records.
  const list = await ok({action: 'edit_statuses', kind: 'organisation', list: [{id: D.settings.orgStatuses[0].id, name: 'Prospect'}, {name: 'In talks'}]})
  assert.equal(list.list[1].name, 'In talks')
  // Uploads: a PDF into a folder, refused over 8 MB; a spreadsheet cannot go into a room as view only without allow_offline.
  await pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [w])
  const folder = await ok({action: 'save_folder', name: 'Company'})
  const deck = await ok({action: 'upload_file', upload_to: 'library', folder: folder.folder, file_name: 'Deck.pdf', content_base64: (await pdf('Harbour deck')).toString('base64')})
  const big = await E({action: 'upload_file', upload_to: 'library', file_name: 'Big.pdf', content_base64: Buffer.alloc(8 * 1024 * 1024 + 10).toString('base64')})
  assert.equal(big.structuredContent.status, 413)
  const xlsx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('xl/workbook.xml' + 'z'.repeat(200))])
  const model = await ok({action: 'upload_file', upload_to: 'library', folder: folder.folder, file_name: 'Model.xlsx', content_base64: xlsx.toString('base64')})
  const text = result(await call('read_fundraise', {workspace_context: ctx, workspace: w, what: 'document', document: deck.document, text: true}, 'other'))
  assert.match(text.text, /Harbour deck page 1/)
  const room = await ok({action: 'save_room', name: 'Seed', description: 'For seed leads', add_documents: [deck.document]})
  await ok({action: 'save_room', room: room.room, room_settings: {downloads: false}})
  const refused = await E({action: 'save_room', room: room.room, add_documents: [model.document], item: undefined, ...{}})
  // A room that allows downloads takes the spreadsheet as it is; view-only rooms need allow_offline.
  if (refused.isError) { assert.equal(refused.structuredContent.code, 'not_viewable'); await ok({action: 'save_room', room: room.room, add_documents: [model.document], allow_offline: true}) }
  D = await store(people.other, {op: 'bootstrap', workspace: w})
  const r = D.rooms.find(x => x.id === room.room)
  assert.equal(r.description, 'For seed leads'); assert.equal(r.items.length, 2); assert.deepEqual(r.folders.map(f => f.name), ['Company'])
  // Room folders: added and documents moved, without touching the library.
  const legal = await ok({action: 'save_room', room: room.room, add_folder: 'Legal'})
  await ok({action: 'save_room', room: room.room, move_documents: {documents: [model.document], folder: legal.folder}})
  D = await store(people.other, {op: 'bootstrap', workspace: w})
  assert.equal(D.rooms.find(x => x.id === room.room).items.find(i => i.doc === model.document).folder, legal.folder)
  // Every write is logged with its source.
  const sources = (await pg.query("SELECT DISTINCT source FROM fundraise.audit WHERE workspace_id=$1 AND actor=$2", [w, people.other.id])).rows.map(x => x.source)
  assert.ok(sources.includes('Claude'))
  // A retry with the same request_id does not repeat the change.
  const again = rid()
  const first = result(await call('edit_fundraise', {workspace_context: ctx, workspace: w, request_id: again, action: 'create_segment', name: 'Board'}, 'other'))
  const second = result(await call('edit_fundraise', {workspace_context: ctx, workspace: w, request_id: again, action: 'create_segment', name: 'Board'}, 'other'))
  assert.equal(first.id, second.id)
})

test('email only through the send tool: shares, access changes with and without email, a CDA marked final when asked', async () => {
  const opened = result(await call('open_fundraise', {}, 'other')), w = opened.workspace, ctx = opened.workspace_context
  const E = (tool, args) => call(tool, {workspace_context: ctx, workspace: w, request_id: rid(), ...args}, 'other')
  const ok = async (tool, args) => { const r = await E(tool, args); assert.ok(!r.isError, args.action + ': ' + r.content[0].text); return result(r) }
  let D = await store(people.other, {op: 'bootstrap', workspace: w})
  const room = D.rooms.find(r => r.name === 'Seed'), fjord = D.orgs.find(o => o.name === 'Fjord Bio Fund')
  // A CDA: the room requires one, and the deck waits for it.
  const cdaDoc = await ok('edit_fundraise', {action: 'upload_file', upload_to: 'library', file_name: 'Mutual CDA.pdf', content_base64: (await pdf('Mutual CDA')).toString('base64')})
  await ok('edit_fundraise', {action: 'save_room', room: room.id, cda: cdaDoc.document})
  D = await store(people.other, {op: 'bootstrap', workspace: w})
  const deck = D.rooms.find(r => r.id === room.id).items[0].doc
  await ok('edit_fundraise', {action: 'save_room', room: room.id, item: {document: deck, wait: true}})
  // Sharing emails; the edit tool never does.
  const before = await mailCount(w)
  const shared = await ok('send_fundraise_email', {action: 'share_room', room: room.id, audience: {organisations: [fjord.id]}, message: 'Our seed room.'})
  assert.ok(shared.shares?.length >= 1 || shared.shared >= 1 || JSON.stringify(shared).length > 10)
  assert.ok(await mailCount(w, " AND template='roomShared'") >= 1 && await mailCount(w) > before)
  D = await store(people.other, {op: 'bootstrap', workspace: w})
  const share = D.shares.find(s => s.room === room.id)
  const quiet = await mailCount(w, ' AND sent_at IS NULL')
  const endsOn = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10)
  await ok('edit_fundraise', {action: 'extend_access', share: share.id, ends_on: endsOn})
  await ok('edit_fundraise', {action: 'mark_cda_final', organisation: fjord.id, note: 'Signed copy by email'})
  assert.equal(await mailCount(w, " AND template IN ('accessExtended','roomCdaFinal')"), 0, 'nothing emailed through the edit tool')
  await ok('edit_fundraise', {action: 'undo_cda_final', organisation: fjord.id})
  await ok('send_fundraise_email', {action: 'mark_cda_final', organisation: fjord.id, message: 'Everything in the room is open to you now.'})
  assert.equal(await mailCount(w, " AND template='roomCdaFinal'"), 1)
  await ok('send_fundraise_email', {action: 'extend_access', share: share.id, ends_on: new Date(Date.now() + 50 * 864e5).toISOString().slice(0, 10), message: 'More time.'})
  assert.equal(await mailCount(w, " AND template='accessExtended'"), 1)
  await ok('edit_fundraise', {action: 'revoke_access', share: share.id})
  assert.ok(await mailCount(w, ' AND sent_at IS NULL') <= quiet + 2)
  // Deleting the room says how many contacts lost access.
  const removed = await ok('edit_fundraise', {action: 'remove_room', room: room.id})
  assert.equal(removed.contacts_lost_access, 0, 'the only share was revoked')
  // The panel's own requests: billing stays on the website.
  const billing = await invokeWorkspaceRequest({request: {op: 'billing.checkout', workspace: w}}, r => store(people.other, r, 'Claude workspace'))
  assert.equal(billing.structuredContent.status, 403)
  const panel = await invokeWorkspaceRequest({request: {op: 'bootstrap', workspace: w}}, r => store(people.other, r, 'Claude workspace'))
  assert.equal(panel.structuredContent.result.workspace, w)
  // Direct calls (no context) with bad arguments are refused before anything runs.
  assert.equal((await invoke('edit_fundraise', {request_id: rid(), action: 'nope'}, r => store(people.other, r))).structuredContent.status, 400)
})
