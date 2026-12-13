// The directories' review cases (plugins/chatgpt/plugin.json, docs/CLAUDE-SUBMISSION.md), run against fresh example data
// through each host's tools: what each case expects is in the seed, every write works, and nothing is emailed.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID as rid} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {fundraise} from '../app/server/store.mjs'
import {storageFor} from '../app/server/storage.mjs'
import {fileHelpers, fundraiseMcp, claudeResource, chatgptResource} from '../mcp/http.mjs'
import {instructionsFor} from '../mcp/tools.mjs'

for (const host of ['ChatGPT', 'Claude']) for (const premium of [true, false]) test(host + ': the review cases on fresh example data, ' + (premium ? 'Premium' : 'Free'), async () => {
  const pg = new PGlite(); await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  const db = hostDb(pg), storages = storageFor(db), store = fundraise(db, {contextKey: 'k'})
  const user = {id: 'u:rev-' + host, email: 'reviewer@lumen-review.example', firstName: 'Rev', lastName: 'Example'}
  const audience = host === 'ChatGPT' ? chatgptResource : claudeResource, C = host === 'ChatGPT'
  const serve = fundraiseMcp({authorize: async () => user, run: store, readWidget: async () => '<!doctype html>', audience, files: fileHelpers({db, storages, ticketKey: 'k', run: store})})
  const call = async (name, args) => { const res = await serve(new Request(audience, {method: 'POST', headers: {authorization: 'Bearer x', 'content-type': 'application/json', accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name, arguments: args}})}))
    const raw = await res.text(); return JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6)).result }
  const open = (await call('open_fundraise', {})).structuredContent.result, w = open.workspace, ctx = open.workspace_context
  if (premium) await pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [w])
  const ok = async (name, args) => { const r = await call(name, {workspace_context: ctx, workspace: w, ...args}); assert.ok(!r.isError, name + ': ' + r.content[0].text); return r.structuredContent.result }
  const R = (what, chat, args = {}) => C ? ok(chat, args) : ok('read_fundraise', {what, ...args})
  const E = (action, chat, args) => C ? ok(chat, {request_id: rid(), ...args}) : ok('edit_fundraise', {request_id: rid(), action, ...args})
  const B = () => store(user, {op: 'bootstrap', workspace: w})
  const mails = async () => (await pg.query('SELECT count(*)::int n FROM fundraise.mail WHERE workspace_id=$1', [w])).rows[0].n
  let D = await B(); const seg = n => D.segments.find(g => g.name === n).id
  // a) Series A progress
  const targets = await R('organisations', 'list_fundraise_organisations', {segment: seg('Series A targets')})
  const by = Object.fromEntries(targets.rows.map(o => [o.name, o]))
  assert.deepEqual(Object.keys(by).sort(), ['Aster Pharma Ventures', 'Halden Bio Partners', 'Northpeak Ventures'])
  assert.ok(by['Northpeak Ventures'].statuses.includes('Due diligence') && by['Halden Bio Partners'].statuses.includes('In talks') && by['Aster Pharma Ventures'].statuses.includes('Prospect'))
  const np = await R('organisation', 'read_fundraise_organisation', {organisation: by['Northpeak Ventures'].id}); assert.equal(np.cda, 'Final')
  const hb = await R('organisation', 'read_fundraise_organisation', {organisation: by['Halden Bio Partners'].id}); assert.match(String(hb.cda), /Returned/)
  const sa = D.rooms.find(r => r.name === 'Series A diligence').id
  const room = await R('room', 'read_fundraise_room', {room: sa}); assert.ok(room.people.length >= 3 && room.questions.filter(q => !q.answer).length === 2)
  // b) two investors into Series A targets with Prospect
  const ids = []
  for (const [name, location] of [['Fjord Bio Fund', 'Oslo'], ['Tidewater Capital', 'Boston']]) ids.push((await E('save_organisation', 'add_fundraise_organisation', {name, type: 'Investor fund', location, sources: ['You']})).organisation)
  await E('add_to_segment', 'add_to_fundraise_segment', {segment: seg('Series A targets'), organisations: ids})
  await E('set_status', 'set_fundraise_status', {kind: 'organisation', ids, add: ['Prospect']})
  D = await B(); const prospect = D.settings.orgStatuses.find(s => s.name === 'Prospect').id
  assert.ok(ids.every(id => D.orgs.find(o => o.id === id).statuses.includes(prospect))); assert.equal(D.settings.orgStatuses.filter(s => s.name === 'Prospect').length, 1, 'the existing status, not a new one')
  assert.ok(ids.every(id => D.segments.find(g => g.name === 'Series A targets').members.some(m => m.org === id)))
  // c) last update sent to the board
  const ups = await R('updates', 'list_fundraise_updates'), sent = ups.updates.filter(u => u.state === 'sent' && u.audience?.segments?.includes('Board'))
  assert.equal(sent[0]?.title, 'Q3 2026 investor update', JSON.stringify(ups.updates).slice(0, 400))
  assert.ok(ups.updates.some(u => u.title === 'Q4 2026 board pack' && u.state === 'draft'))
  // d) new board update draft
  const nu = await E('save_update', 'save_fundraise_update', {title: 'Board update · January 2027', audience: {segments: [seg('Board')]}, body: '<p>The pre-IND meeting confirmed our Phase 1 plan.</p>'})
  D = await B(); assert.equal(D.updates.find(u => u.id === nu.update).drafted, host); assert.equal(D.updates.length, 5)
  // e) new room from existing documents, share prepared for the Board
  const docs = await R('documents', 'list_fundraise_documents'), all = docs.folders.flatMap(f => f.documents)
  const pick = ['Board pack Q4 2026', 'Minutes · board meeting 24 Sep', 'Pre-IND meeting minutes', 'Cap table'].map(n => all.find(d => d.name === n)?.id)
  assert.ok(pick.every(Boolean), JSON.stringify(all.map(d => d.name)))
  const nr = await E('save_room', 'save_fundraise_room', {name: 'Board Q1 2027', add_documents: pick})
  D = await B(); assert.equal(D.rooms.find(r => r.id === nr.room).items.length, 4)
  const m0 = await mails()
  const drawer = await call('open_fundraise', {workspace: w, email: {action: 'share_room', room: nr.room, audience: {segments: [seg('Board')]}, message: 'The papers for our next board meeting.'}})
  assert.ok(!drawer.isError, drawer.content?.[0]?.text); assert.equal(drawer._meta.fundraise.drawer.kind, 'share_room')
  const send = await call('send_fundraise_email', {workspace_context: ctx, workspace: w, request_id: rid(), action: 'share_room', room: nr.room, audience: {segments: [seg('Board')]}, message: 'x'})
  assert.equal(send.isError, true); assert.match(send.content[0].text, /never emails/); assert.equal(await mails(), m0)
  // Negative 3: the instructions decline patient recruitment.
  assert.match(instructionsFor(host), /does not recruit patients/)
  await pg.close()
})
