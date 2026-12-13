// Step 2: the team store, outbox, scheduler and billing on PGlite through the host-db stand-in (Date and object
// parameters refused, timestamps returned as text, as Intel's shared client does). Follows TrialAgents Feasibility's
// server suite, adapted, with Fundraise's list, segments, statuses, updates, rooms, access, CDA, notify, example and plans.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {fundraise, PLAN_TEXT, EXAMPLE_TEXT, SEND_OPERATIONS, pruneAudit} from '../app/server/store.mjs'
import {deliverMail, resendSender, scheduleWeekly} from '../app/server/mail.mjs'
import {stripeBilling, PLANS} from '../app/server/billing.mjs'
import {storageFor} from '../app/server/storage.mjs'
import {receive, fromBytes} from '../app/server/files.mjs'
import {addDays, today as todayOf} from '../app/server/rules.mjs'

export const pg = new PGlite()
const db = hostDb(pg)
const run = fundraise(db)
const storages = storageFor(db)
const today = todayOf()
let n = 0
export const userOf = name => { const i = ++n; return {id: 'u:' + name + i, email: name + i + '@lumen-test.example', firstName: name[0].toUpperCase() + name.slice(1), lastName: 'Example'} }
const req = (w, op, input = {}, extra = {}) => ({op, input, workspace: w, requestId: randomUUID(), ...extra})
const pay = w => pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month',suspended=false WHERE id=$1", [w])
const lapse = w => pg.query("UPDATE fundraise.workspace SET paid_until=now()-interval '1 day' WHERE id=$1", [w])
const pdf = name => ({name, bytes: new TextEncoder().encode('%PDF-1.4\n% ' + name + '\n' + 'x'.repeat(200) + '\n%%EOF\n')})
const word = name => ({name, bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('word/document.xml' + 'y'.repeat(100))])})
const pending = async (w, template) => (await pg.query('SELECT template,recipient,context,due_at,share_id,user_id FROM fundraise.mail WHERE workspace_id=$1 AND sent_at IS NULL AND template=$2 ORDER BY due_at,recipient', [w, template])).rows
const mailRows = async w => (await pg.query('SELECT template,recipient,automatic FROM fundraise.mail WHERE workspace_id=$1', [w])).rows
const deliver = async (opts) => { const sent = []; await deliverMail(db, async m => { sent.push(m) }, opts); return sent }
const due = (w, template) => pg.query("UPDATE fundraise.mail SET due_at=now()-interval '1 second' WHERE workspace_id=$1 AND template=$2 AND sent_at IS NULL", [w, template])

// A workspace with the example data deleted, paid unless free.
export async function fresh(user, {free = false} = {}) {
  const boot = await run(user, {op: 'bootstrap'})
  await run(user, req(boot.workspace, 'example.remove'))
  if (!free) await pay(boot.workspace)
  return boot.workspace
}
export const upload = async (w, user, f) => receive(db, storages, {workspace: w, by: user.id, name: f.name, source: fromBytes(f.bytes)})
const newDoc = async (w, user, f, folder) => (await run(user, req(w, 'document.save', {name: f.name.replace(/\.\w+$/, ''), folder, file: (await upload(w, user, f)).id}))).id

before(async () => {
  const schema = await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8')
  await pg.exec(schema); await pg.exec(schema) // idempotent
})
after(() => pg.close())

test('a new owner gets a workspace with the example data; Free plans everything and every send gives 402', async () => {
  const u = userOf('owner')
  const boot = await run(u, {op: 'bootstrap'})
  assert.equal(boot.plan, 'free'); assert.equal(boot.example, true); assert.equal(boot.company, 'Lumen Bio')
  assert.equal(boot.orgs.length, 8); assert.equal(boot.contacts.length, 15); assert.equal(boot.rooms.length, 3)
  assert.ok(boot.settings.orgStatuses.some(s => s.name === 'Due diligence'))
  const w = await fresh(u, {free: true})
  const after = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(after.orgs.length, 0); assert.equal(after.example, false); assert.deepEqual(after.settings.orgStatuses, [])
  // Free: the list, rooms, drafts and recording work; every send path is 402.
  const o = (await run(u, req(w, 'organisation.save', {name: 'Harbour Life Sciences', type: 'Investor fund', contact: {firstName: 'Ada', lastName: 'Stone', email: 'ada@harbour.example'}}))).id
  const ada = (await run(u, {op: 'bootstrap', workspace: w})).contacts[0].id
  const d = await newDoc(w, u, pdf('Deck.pdf'))
  const r = (await run(u, req(w, 'room.save', {name: 'Teaser', add: [d]}))).id
  const up = (await run(u, req(w, 'update.save', {title: 'Q1 update', body: '<p>Hello</p>'}))).id
  await run(u, req(w, 'update.record', {title: 'Call with Harbour', how: 'Call', date: today, audience: {orgs: [o]}}))
  const refused = [
    ['room.share', {room: r, audience: {contacts: [ada]}}], ['update.send', {update: up, audience: {contacts: [ada]}}],
    ['team.invite', {email: 'x@lumen-test.example', role: 'editor'}],
  ]
  for (const [op, input] of refused) await assert.rejects(run(u, req(w, op, input)), e => e.status === 402, op)
  await assert.rejects(run(u, req(w, 'room.share', {room: r, audience: {contacts: [ada]}})), {message: PLAN_TEXT})
  assert.deepEqual(await mailRows(w), [])
})

test('example: every path that emails is refused, and the example workspace has no mail rows', async () => {
  const u = userOf('example')
  const boot = await run(u, {op: 'bootstrap'}), w = boot.workspace
  await pay(w)
  const D = (await run(u, {op: 'bootstrap', workspace: w}))
  const room = D.rooms.find(r => r.name === 'Series A diligence'), share = D.shares.find(s => s.room === room.id && !s.revoked)
  const update = D.updates.find(x => x.state === 'draft'), sentUpdate = D.updates.find(x => x.state === 'sent')
  const question = D.questions.find(q => !q.answer), halden = D.orgs.find(o => o.name === 'Halden Bio Partners')
  const paths = {
    'update.send': {update: update.id, audience: {everyone: true}}, 'room.share': {room: room.id, audience: {everyone: true}}, 'room.remind': {share: share.id},
    'room.notify': {room: room.id}, 'question.answer': {question: question.id, text: 'Answer'}, 'access.extend': {share: share.id, endsOn: addDays(today, 40)},
    'room.close': {room: room.id}, 'room.reopen': {room: room.id, endsOn: addDays(today, 40)}, 'access.revoke': {share: share.id, email: true}, 'cda.final': {organisation: halden.id, email: true},
  }
  assert.deepEqual(Object.keys(paths).sort(), [...SEND_OPERATIONS].sort())
  for (const [op, input] of Object.entries(paths)) await assert.rejects(run(u, req(w, op, input)), e => e.status === 409 && e.message === EXAMPLE_TEXT, op)
  // Sending an already-sent example update to more people is refused too.
  await assert.rejects(run(u, req(w, 'update.send', {update: sentUpdate.id, audience: {everyone: true}})), e => e.status === 409)
  // Actions without email work on the example and still queue nothing.
  await run(u, req(w, 'cda.final', {organisation: halden.id}))
  await run(u, req(w, 'access.revoke', {share: share.id}))
  await run(u, req(w, 'nextstep.set', {organisation: halden.id, text: 'Call Ravi', date: addDays(today, 3)}))
  await run(u, req(w, 'update.comment', {update: update.id, text: 'Looks good'}))
  // A room or update of the team's own sent to example people is refused as well, and nothing is queued.
  const board = D.segments.find(g => g.name === 'Board'), docs = D.documents.filter(d => d.type === 'PDF').slice(0, 2).map(d => d.id)
  const own = await run(u, req(w, 'room.save', {name: 'Board Q1 2027', add: docs}))
  await assert.rejects(run(u, req(w, 'room.share', {room: own.id, audience: {segments: [board.id], orgs: [], contacts: []}, endsOn: addDays(today, 30)})), e => e.status === 409 && e.message === EXAMPLE_TEXT)
  const draft = await run(u, req(w, 'update.save', {title: 'January update', body: '<p>Hello</p>', audience: {segments: [], orgs: [halden.id], contacts: []}}))
  await assert.rejects(run(u, req(w, 'update.send', {update: draft.id})), e => e.status === 409 && e.message === EXAMPLE_TEXT)
  assert.equal((await run(u, {op: 'bootstrap', workspace: w})).shares.filter(s => s.room === own.id).length, 0, 'the refused share rolled back')
  assert.deepEqual(await mailRows(w), [])
  // The example's own Overview content: open question, returned CDA (now final), share ending in 2 days.
  assert.ok(D.shares.some(s => s.ends === addDays(today, 2)))
  assert.equal(D.cdas.filter(c => c.final).length, 2); assert.equal(D.cdas.filter(c => c.returned && !c.final).length, 1)
  assert.equal(D.updates.filter(x => x.state === 'sent').length, 2); assert.ok(D.updates.some(x => x.state === 'recorded' && x.hasNotes)); assert.ok(D.updates.some(x => x.state === 'draft' && x.comments.length))
  assert.ok(D.documents.some(d => d.versions.length > 1)); assert.equal(D.documents.find(d => d.name === 'Financial model 2027–2030').type, 'Excel')
})

test('list: import matches by email and organisation; archive and remove rules; 20,000-row lists paged', async () => {
  const u = userOf('list'), w = await fresh(u)
  const first = await run(u, req(w, 'contact.import', {organisations: [{name: 'Northpeak Ventures', type: 'Investor fund'}],
    contacts: [{firstName: 'Elena', lastName: 'Marsh', email: 'Elena@Northpeak.example', organisation: 'northpeak ventures'}, {firstName: 'Sophie', lastName: 'Laurent', email: 'sophie@mail.example'},
      {firstName: '', email: 'bad'}, {firstName: 'Omar', organisation: 'Kestrel Advisory'}]}))
  assert.deepEqual(first.created, {organisations: 2, contacts: 3}); assert.equal(first.skipped.length, 1)
  const again = await run(u, req(w, 'contact.import', {contacts: [{firstName: 'Elena', lastName: 'M', email: 'elena@northpeak.example', organisation: 'Northpeak Ventures'}, {firstName: 'David', email: 'david@northpeak.example', organisation: 'Northpeak Ventures'}]}))
  assert.deepEqual(again.created, {organisations: 0, contacts: 1}); assert.equal(again.matched.contacts, 1); assert.equal(again.matched.organisations, 1)
  let D = await run(u, {op: 'bootstrap', workspace: w})
  const np = D.orgs.find(o => o.name === 'Northpeak Ventures'), elena = D.contacts.find(c => c.email === 'elena@northpeak.example')
  assert.equal(elena.org, np.id)
  // In-place edits: each field on its own; an invalid email is refused and the old one stays.
  await run(u, req(w, 'contact.save', {contact: elena.id, title: 'Partner'}))
  await assert.rejects(run(u, req(w, 'contact.save', {contact: elena.id, email: 'not-an-email'})), /is not an email address/)
  await assert.rejects(run(u, req(w, 'contact.save', {contact: elena.id, email: 'sophie@mail.example'})), e => e.status === 409)
  await run(u, req(w, 'contact.save', {contact: elena.id, organisation: null}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(D.contacts.find(c => c.id === elena.id).org, ''); assert.equal(D.contacts.find(c => c.id === elena.id).title, 'Partner'); assert.equal(D.contacts.find(c => c.id === elena.id).email, 'elena@northpeak.example')
  // Remove only when nothing was shared; otherwise archive. Removing an organisation keeps its contacts as individuals.
  const kestrel = D.orgs.find(o => o.name === 'Kestrel Advisory'), omar = D.contacts.find(c => c.first === 'Omar')
  await run(u, req(w, 'organisation.remove', {organisation: kestrel.id}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(D.contacts.find(c => c.id === omar.id).org, '')
  const d = await newDoc(w, u, pdf('Deck.pdf')), r = (await run(u, req(w, 'room.save', {name: 'Teaser', add: [d]}))).id
  await run(u, req(w, 'room.share', {room: r, audience: {contacts: [elena.id]}}))
  await assert.rejects(run(u, req(w, 'contact.remove', {contact: elena.id})), /Archive them instead/)
  await run(u, req(w, 'contact.archive', {contact: elena.id}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(D.contacts.find(c => c.id === elena.id).archived, true)
  // 20,000 rows: bootstrap returns 500 with more, and list.more pages through the rest.
  const big = userOf('big'), bw = await fresh(big)
  await pg.query(`INSERT INTO fundraise.organisation(workspace_id,id,body) SELECT $1,gen_random_uuid(),jsonb_build_object('name','Org '||lpad(i::text,5,'0'),'type','Investor fund') FROM generate_series(1,20000) i`, [bw])
  await pg.query(`INSERT INTO fundraise.contact(workspace_id,id,body) SELECT $1,gen_random_uuid(),jsonb_build_object('firstName','P'||i,'lastName','L'||lpad(i::text,5,'0'),'email','p'||i||'@big.example') FROM generate_series(1,20000) i`, [bw])
  const B = await run(big, {op: 'bootstrap', workspace: bw})
  assert.equal(B.orgs.length, 500); assert.equal(B.more.orgs, true); assert.equal(B.contacts.length, 500)
  let seen = B.orgs.length, offset = 500, more = true
  while (more) { const p = await run(big, {op: 'list.more', workspace: bw, input: {list: 'orgs', offset}}); seen += p.rows.length; offset += p.rows.length; more = p.more }
  assert.equal(seen, 20000)
  await assert.rejects(run(big, req(bw, 'organisation.save', {name: 'One too many'})), /20,000/)
})

test('segments: whole organisation includes a contact added later; exclusions; merge; remove; add creates by name', async () => {
  const u = userOf('seg'), w = await fresh(u)
  const o = (await run(u, req(w, 'organisation.save', {name: 'Halden Bio Partners', contact: {firstName: 'Ravi', lastName: 'Patel', email: 'ravi@halden.example'}}))).id
  await run(u, req(w, 'contact.save', {firstName: 'Julia', lastName: 'Novak', email: 'julia@halden.example', organisation: o}))
  const angel = (await run(u, req(w, 'contact.save', {firstName: 'George', lastName: 'Hale', email: 'george@mail.example'}))).id
  const g = (await run(u, req(w, 'segment.add', {name: 'Series A targets', orgs: [{id: o}], contacts: [angel]}))).id
  const later = (await run(u, req(w, 'contact.save', {firstName: 'New', lastName: 'Partner', email: 'new@halden.example', organisation: o}))).id
  let D = await run(u, {op: 'bootstrap', workspace: w})
  const AU = globalThis.FUNDRAISE_AUDIENCE
  assert.equal(AU.recipientsOf(D, {segments: [g]}).to.length, 4)
  assert.ok(AU.recipientsOf(D, {segments: [g]}).to.some(c => c.id === later))
  // Dropping a contact reached through its whole organisation excludes it; adding it back lifts the exclusion.
  const julia = D.contacts.find(c => c.first === 'Julia').id
  await run(u, req(w, 'segment.drop', {segment: g, contacts: [julia]}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.segments[0].members.find(m => m.org).excluded, [julia])
  assert.equal(AU.recipientsOf(D, {segments: [g]}).to.length, 3)
  await run(u, req(w, 'segment.add', {segment: g, contacts: [julia]}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.segments[0].members.find(m => m.org).excluded, [])
  // Rename to an existing name merges; merge and remove.
  const b = (await run(u, req(w, 'segment.create', {name: 'Board'}))).id
  await run(u, req(w, 'segment.add', {segment: b, contacts: [angel]}))
  const merged = await run(u, req(w, 'segment.rename', {segment: b, name: 'series a targets'}))
  assert.equal(merged.merged, true); assert.equal(merged.id, g)
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(D.segments.length, 1)
  await assert.rejects(run(u, req(w, 'segment.create', {name: 'Series A Targets'})), e => e.status === 409)
  await run(u, req(w, 'segment.remove', {segment: g}))
  assert.equal((await run(u, {op: 'bootstrap', workspace: w})).segments.length, 0)
})

test('statuses: created inline by name; bulk set; replace (board); rename, reorder, merge; remove moving rows; both lists independent', async () => {
  const u = userOf('status'), w = await fresh(u)
  const a = (await run(u, req(w, 'organisation.save', {name: 'Aster'}))).id, b = (await run(u, req(w, 'organisation.save', {name: 'Bay Angels'}))).id
  const c = (await run(u, req(w, 'contact.save', {firstName: 'Hannah', email: 'hannah@aster.example', organisation: a}))).id
  await run(u, req(w, 'status.set', {kind: 'org', ids: [a, b], add: ['In talks']}))
  await run(u, req(w, 'status.set', {kind: 'org', ids: [a], add: ['Due diligence']}))
  await run(u, req(w, 'status.set', {kind: 'contact', ids: [c], add: ['Champion']}))
  let D = await run(u, {op: 'bootstrap', workspace: w})
  const [talks, dd] = D.settings.orgStatuses
  assert.deepEqual(D.settings.orgStatuses.map(s => s.name), ['In talks', 'Due diligence']); assert.deepEqual(D.settings.contactStatuses.map(s => s.name), ['Champion'])
  assert.notEqual(talks.colour, dd.colour)
  assert.deepEqual(D.orgs.find(o => o.id === a).statuses, [talks.id, dd.id])
  // A board drag swaps one status for another; dropping on No status clears them.
  const passed = (await run(u, req(w, 'status.set', {kind: 'org', ids: [b], add: ['Passed']}))).added[0]
  await run(u, req(w, 'status.set', {kind: 'org', ids: [b], replace: {from: talks.id, to: dd.id}}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.orgs.find(o => o.id === b).statuses.sort(), [dd.id, passed].sort())
  await run(u, req(w, 'status.set', {kind: 'org', ids: [b], replace: {from: dd.id, to: null}}))
  assert.deepEqual((await run(u, {op: 'bootstrap', workspace: w})).orgs.find(o => o.id === b).statuses, [])
  // Rename, reorder, merge, remove with a move.
  const list = D.settings.orgStatuses
  await run(u, req(w, 'status.lists', {kind: 'org', list: [{...list[2], name: 'Declined'}, list[1]], merge: {[talks.id]: dd.id}}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.settings.orgStatuses.map(s => s.name), ['Declined', 'Due diligence'])
  assert.deepEqual(D.orgs.find(o => o.id === a).statuses, [dd.id])
  await assert.rejects(run(u, req(w, 'status.lists', {kind: 'org', list: [D.settings.orgStatuses[0]]})), /Say what happens to Due diligence/)
  await run(u, req(w, 'status.lists', {kind: 'org', list: [D.settings.orgStatuses[0]], remove: {[dd.id]: D.settings.orgStatuses[0].id}}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.orgs.find(o => o.id === a).statuses, [D.settings.orgStatuses[0].id])
  assert.deepEqual(D.contacts[0].statuses.length, 1)
  // Each change is in the log with who and when.
  const logs = await run(u, {op: 'logs', workspace: w, input: {action: 'status.set'}})
  assert.ok(logs.total >= 4); assert.equal(logs.entries[0].actor_name, 'Status Example')
})

// A room with a CDA shared with two contacts at two organisations, and an individual.
async function roomWorld(prefix, opts = {}) {
  const u = userOf(prefix), w = await fresh(u)
  const np = (await run(u, req(w, 'organisation.save', {name: 'Northpeak', contact: {firstName: 'Elena', lastName: 'Marsh', email: 'elena@np-' + prefix + '.example'}}))).id
  const hb = (await run(u, req(w, 'organisation.save', {name: 'Halden', contact: {firstName: 'Ravi', lastName: 'Patel', email: 'ravi@hb-' + prefix + '.example'}}))).id
  const indiv = (await run(u, req(w, 'contact.save', {firstName: 'Sophie', lastName: 'Laurent', email: 'sophie@' + prefix + '.example'}))).id
  const D0 = await run(u, {op: 'bootstrap', workspace: w})
  const elena = D0.contacts.find(c => c.first === 'Elena').id, ravi = D0.contacts.find(c => c.first === 'Ravi').id
  const folder = (await run(u, req(w, 'folder.save', {name: 'Company'}))).id
  const deck = await newDoc(w, u, pdf('Deck.pdf'), folder), plan = await newDoc(w, u, pdf('CMC plan.pdf'), folder), cda = await newDoc(w, u, word('Mutual CDA.docx'), folder)
  const r = await run(u, req(w, 'room.save', {name: 'Series A diligence', cda, add: [deck, plan], wait: true, settings: {watermark: true}}))
  await run(u, req(w, 'room.save', {room: r.id, item: {doc: deck, wait: false}}, {revision: r.revision}))
  const share = await run(u, req(w, 'room.share', {room: r.id, audience: {contacts: [elena, ravi, indiv]}, endsOn: opts.endsOn || addDays(today, 30), message: 'Welcome'}))
  return {u, w, np, hb, indiv, elena, ravi, deck, plan, cda, room: r.id, folder, shares: share.shares}
}

test('rooms and access: share skips open access; heads-ups at 3 and 1 days; extend reschedules; close and reopen; revoke; re-share drops old mail', async () => {
  const X = await roomWorld('access'), {u, w} = X
  let D = await run(u, {op: 'bootstrap', workspace: w})
  const AX = globalThis.FUNDRAISE_ACCESS
  assert.deepEqual(D.shares.map(s => AX.accessOf(D, s)), ['CDA pending', 'CDA pending', 'CDA pending'])
  assert.equal(D.cdas.length, 3); assert.ok(D.cdas.every(c => c.sent))
  // Shared already: skipped, and the review answer says so.
  await assert.rejects(run(u, req(w, 'room.share', {room: X.room, audience: {orgs: [X.np]}})), /already has access/)
  const shared = await pending(w, 'roomShared')
  assert.equal(shared.length, 3); assert.equal(shared[0].context.message, 'Welcome'); assert.match(shared[0].context.link, /\/r\/[\w-]{32}$/)
  // Heads-ups 3 days and 1 day before, at 08:00 UTC; the team's Access ended the day after.
  const heads = (await pending(w, 'accessEnding')).filter(m => m.share_id === X.shares[0])
  assert.deepEqual(heads.map(m => new Date(m.due_at).toISOString()), [addDays(today, 27) + 'T08:00:00.000Z', addDays(today, 29) + 'T08:00:00.000Z'])
  assert.equal((await pending(w, 'teamAccessEnded')).length, 1)
  // Extend one share: heads-ups move, an email with the new date.
  await run(u, req(w, 'access.extend', {share: X.shares[0], endsOn: addDays(today, 45)}))
  const moved = (await pending(w, 'accessEnding')).filter(m => m.share_id === X.shares[0])
  assert.deepEqual(moved.map(m => new Date(m.due_at).toISOString().slice(0, 10)), [addDays(today, 42), addDays(today, 44)])
  assert.equal((await pending(w, 'accessExtended')).length, 1)
  // A heads-up whose date has passed is not queued: access ending in 2 days gets only the 1-day one.
  await run(u, req(w, 'access.extend', {share: X.shares[1], endsOn: addDays(today, 2), email: false}))
  assert.equal((await pending(w, 'accessEnding')).filter(m => m.share_id === X.shares[1]).length, 1)
  // Access ends on its date (end of day UTC): the label, the heads-up dropped by the worker, the team's email sent.
  await pg.query("UPDATE fundraise.share SET ends_on=$2 WHERE id=$1", [X.shares[1], addDays(today, -1)])
  await due(w, 'accessEnding'); await due(w, 'teamAccessEnded')
  await pg.query("UPDATE fundraise.mail SET context=jsonb_set(context,'{date}',to_jsonb($2::text)) WHERE workspace_id=$1 AND template='teamAccessEnded' AND sent_at IS NULL", [w, addDays(today, -1)])
  const sent = await deliver()
  assert.ok(!sent.some(m => m.subject.startsWith('Your access to') && m.to.startsWith('ravi')), 'no heads-up after the end')
  const ended = sent.find(m => m.subject.startsWith('Access ended'))
  assert.ok(ended); assert.match(ended.text, /Ravi Patel · Halden/)
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(AX.accessOf(D, D.shares.find(s => s.id === X.shares[1])), 'Ended')
  // Revoke without email (default) and with; mail for the share is dropped.
  await run(u, req(w, 'access.revoke', {share: X.shares[2]}))
  assert.equal((await pending(w, 'accessEnding')).filter(m => m.share_id === X.shares[2]).length, 0)
  assert.equal((await pending(w, 'accessRevoked')).length, 0)
  // Re-share: a new token; the old link's mail is dropped.
  const oldToken = (await pg.query('SELECT token FROM fundraise.share WHERE id=$1', [X.shares[2]])).rows[0].token
  await run(u, req(w, 'access.extend', {share: X.shares[2], endsOn: addDays(today, 20)}))
  const newToken = (await pg.query('SELECT token FROM fundraise.share WHERE id=$1', [X.shares[2]])).rows[0].token
  assert.notEqual(oldToken, newToken)
  await pg.query("INSERT INTO fundraise.mail(id,workspace_id,template,recipient,context,dedupe,share_id,token) VALUES(gen_random_uuid(),$1,'roomReminder','sophie@access.example',$2,'stale',$3,$4)", [w, JSON.stringify({org: 'x', user: 'y', room: 'r', link: 'old'}), X.shares[2], oldToken])
  const after = await deliver()
  assert.ok(!after.some(m => m.subject.startsWith('Reminder')), 'mail with the old link is dropped')
  // Close: everyone's access ends; email by default; heads-ups dropped. Reopen: new end date, email.
  await run(u, req(w, 'room.close', {room: X.room}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.ok(D.shares.every(s => ['Closed', 'Ended'].includes(AX.accessOf(D, s))))
  assert.equal((await pending(w, 'accessEnding')).length, 0)
  assert.equal((await pending(w, 'roomClosed')).length, 2)
  await assert.rejects(run(u, req(w, 'room.share', {room: X.room, audience: {contacts: [X.elena]}})), /closed/)
  await run(u, req(w, 'room.reopen', {room: X.room, endsOn: addDays(today, 10)}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(D.shares.filter(s => s.ends === addDays(today, 10)).length, 2)
  assert.ok((await pending(w, 'accessExtended')).length >= 2)
  // A copy keeps documents, folders and CDA, not people; an unshared room is removed.
  const copy = await run(u, req(w, 'room.copy', {room: X.room}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  const c = D.rooms.find(r => r.id === copy.id), orig = D.rooms.find(r => r.id === X.room)
  assert.equal(c.items.length, 2); assert.equal(c.cda, X.cda); assert.equal(D.shares.filter(s => s.room === c.id).length, 0)
  assert.deepEqual(c.folders, orig.folders); assert.deepEqual(c.items.map(i => i.folder), orig.items.map(i => i.folder))
  assert.deepEqual(await run(u, req(w, 'room.remove', {room: copy.id})), {contacts: 0})
  // Deleting a shared room ends every open access at once, says how many contacts, drops its queued email, emails nobody.
  const openContacts = new Set(D.shares.filter(s => s.room === X.room && AX.isOpenAccess(AX.accessOf(D, s))).map(s => s.contact)).size
  assert.ok(openContacts > 0)
  const unsent = async () => (await pg.query("SELECT count(*)::int AS n FROM fundraise.mail m WHERE m.workspace_id=$1 AND m.sent_at IS NULL AND (m.room_id=$2 OR m.share_id IN (SELECT id FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2))", [w, X.room])).rows[0].n
  const queued = await unsent()
  assert.deepEqual(await run(u, req(w, 'room.remove', {room: X.room})), {contacts: openContacts})
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.ok(!D.rooms.some(r => r.id === X.room)); assert.equal(D.shares.filter(s => s.room === X.room).length, 0)
  assert.ok(queued > 0, 'heads-ups were queued for the open shares'); assert.equal(await unsent(), 0)
})

test('CDA: Sent, Downloaded, Returned by the records; Final and Undo by action; carried to another room and unticked for one share; email only when something waited; reminders rescheduled', async () => {
  const X = await roomWorld('cda'), {u, w} = X
  // Sent by sharing; Returned by an upload (a signed copy in the CDAs folder).
  const signed = await upload(w, u, pdf('Signed.pdf'))
  await run(u, req(w, 'cda.upload', {organisation: X.hb, file: signed.id}))
  let D = await run(u, {op: 'bootstrap', workspace: w})
  const AX = globalThis.FUNDRAISE_ACCESS
  assert.equal(AX.cdaStatus(D.cdas.find(c => c.org === X.hb)), 'Returned')
  const cdas = D.folders.find(f => f.system === 'cdas')
  assert.ok(cdas); assert.equal(D.documents.filter(d => d.folder === cdas.id).length, 1)
  // An individual's CDA is theirs; a contact in an organisation has the organisation's.
  await assert.rejects(run(u, req(w, 'cda.final', {contact: X.elena})), /their organisation’s/)
  // Final, with the email (something waited), only by explicit action.
  await run(u, req(w, 'cda.final', {organisation: X.hb, email: true, note: 'Checked', message: 'Fully open now'}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(AX.accessOf(D, D.shares.find(s => s.contact === X.ravi)), 'Invited')
  const final = await pending(w, 'roomCdaFinal')
  assert.equal(final.length, 1); assert.match(final[0].recipient, /^ravi/)
  // Nothing waited any more: email refused; undo returns to the records' status.
  await run(u, req(w, 'cda.undo', {organisation: X.hb}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(AX.cdaStatus(D.cdas.find(c => c.org === X.hb)), 'Returned')
  await run(u, req(w, 'cda.final', {organisation: X.hb}))
  // A final CDA counts for another room shared later; unticking it for one share keeps that share waiting.
  const r2 = await run(u, req(w, 'room.save', {name: 'Board room', cda: X.cda, add: [X.plan], wait: true}))
  const other = (await run(u, req(w, 'contact.save', {firstName: 'Julia', email: 'julia@hb-cda.example', organisation: X.hb}))).id
  const s = await run(u, req(w, 'room.share', {room: r2.id, audience: {contacts: [X.ravi]}}))
  const s2 = await run(u, req(w, 'room.share', {room: r2.id, audience: {contacts: [other]}, carryCda: false}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(AX.accessOf(D, D.shares.find(x => x.id === s.shares[0])), 'Invited')
  assert.equal(AX.accessOf(D, D.shares.find(x => x.id === s2.shares[0])), 'CDA pending')
  await assert.rejects(run(u, req(w, 'cda.final', {organisation: X.hb, email: true})), /already final/)
  // Nothing waits for Northpeak after all documents are opened: the email is refused.
  { const r = D.rooms.find(r => r.id === X.room); await run(u, req(w, 'room.save', {room: X.room, waitFolder: {folder: r.items[0].folder, value: false}}, {revision: r.revision})) }
  await assert.rejects(run(u, req(w, 'cda.final', {organisation: X.np, email: true})), /Nothing waited/)
  // CDA reminders: queued after cdaRemindDays; rescheduled when the days change; 0 turns them off.
  const before = await pending(w, 'roomCdaReminder')
  assert.equal(before.length, 0, 'nothing waits in the first room any more; the individual has no waiting room')
  await run(u, req(w, 'room.save', {room: X.room, waitFolder: {folder: D.rooms.find(r => r.id === X.room).items[0].folder, value: true}}, {revision: D.rooms.find(r => r.id === X.room).revision + 1}))
  const queued = await pending(w, 'roomCdaReminder')
  assert.ok(queued.length >= 2)
  const dueDay = new Date(queued[0].due_at).toISOString().slice(0, 10)
  assert.equal(dueDay, addDays(today, 7))
  await run(u, req(w, 'settings.save', {settings: {cdaRemindDays: 3}}))
  assert.ok((await pending(w, 'roomCdaReminder')).every(m => new Date(m.due_at).toISOString().slice(0, 10) === addDays(today, 3)))
  await run(u, req(w, 'settings.save', {settings: {cdaRemindDays: 0}}))
  assert.equal((await pending(w, 'roomCdaReminder')).length, 0)
  // The CDA must be a document in the library, not a signed copy.
  const signedDoc = D.documents.find(d => d.folder === cdas.id).id
  await assert.rejects(run(u, req(w, 'room.save', {room: r2.id, cda: signedDoc}, {revision: r2.revision})), e => e.code === 'not_a_document')
})

test('rooms: a file that cannot be viewed online needs allowOffline and stays downloadable; a view-only document refuses such a version; notify only those who can see a change', async () => {
  const X = await roomWorld('notify'), {u, w} = X
  const xls = {name: 'Model.xlsx', bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('xl/workbook.xml' + 'z'.repeat(80))])}
  const model = await newDoc(w, u, xls)
  let D = await run(u, {op: 'bootstrap', workspace: w}), rev = D.rooms[0].revision
  assert.equal(D.documents.find(d => d.id === model).type, 'Excel')
  await assert.rejects(run(u, req(w, 'room.save', {room: X.room, add: [model]}, {revision: rev})), e => e.status === 422 && e.code === 'not_viewable' && /Model can’t be viewed online/.test(e.message))
  await run(u, req(w, 'room.save', {room: X.room, add: [model], allowOffline: true, wait: false}, {revision: rev}))
  await assert.rejects(run(u, req(w, 'room.save', {room: X.room, item: {doc: model, download: false}}, {revision: rev + 1})), e => e.code === 'not_viewable')
  // A stale revision is refused.
  await assert.rejects(run(u, req(w, 'room.save', {room: X.room, name: 'Renamed'}, {revision: rev})), /Reload before saving/)
  // View only for the plan; then a Word version of it is refused, naming the room.
  await run(u, req(w, 'room.save', {room: X.room, item: {doc: X.plan, download: false}}, {revision: rev + 1}))
  const docx = await upload(w, u, word('Plan.docx'))
  await assert.rejects(run(u, req(w, 'document.version', {document: X.plan, file: docx.id})), e => e.code === 'not_viewable' && e.rooms[0] === 'Series A diligence')
  // A document in a room cannot be deleted; the answer names the room.
  await assert.rejects(run(u, req(w, 'document.remove', {document: X.plan})), /out of Series A diligence/)
  // Notify: the model (no wait) reaches everyone with access; a new version of the plan (waits) only those whose CDA is final.
  await run(u, req(w, 'cda.final', {organisation: X.hb}))
  await pg.query("UPDATE fundraise.room SET notified_at=now()-interval '1 hour' WHERE id=$1", [X.room])
  await run(u, req(w, 'document.version', {document: X.plan, file: (await upload(w, u, pdf('Plan v2.pdf'))).id}))
  await pg.query("UPDATE fundraise.room_item SET added_at=now()-interval '2 hours' WHERE room_id=$1", [X.room])
  const res = await run(u, req(w, 'room.notify', {room: X.room, message: 'New plan'}))
  assert.equal(res.sent, 1)
  const told = await pending(w, 'roomUpdated')
  assert.equal(told.length, 1); assert.match(told[0].recipient, /^ravi/); assert.deepEqual(told[0].context.changes, ['CMC plan (new version)'])
  await assert.rejects(run(u, req(w, 'room.notify', {room: X.room})), /Nothing changed/)
})

test('updates: draft revisions, comments, record, send resolving a segment, revoke one and all; a sent update is not edited; written content sanitised', async () => {
  const u = userOf('upd'), w = await fresh(u), ed = userOf('editor')
  const o = (await run(u, req(w, 'organisation.save', {name: 'Corvid', contact: {firstName: 'Mark', lastName: 'Ellison', email: 'mark@corvid.example'}}))).id
  const peter = (await run(u, req(w, 'contact.save', {firstName: 'Peter', lastName: 'Aldridge', email: 'peter@mail.example'}))).id
  const nomail = (await run(u, req(w, 'contact.save', {firstName: 'No', lastName: 'Email'}))).id
  const g = (await run(u, req(w, 'segment.add', {name: 'Board', orgs: [{id: o}], contacts: [peter, nomail]}))).id
  const x = await run(u, req(w, 'update.save', {title: 'Q4 board pack', labels: ['Board meeting'], body: '<h3>Cash</h3><p onclick="x()">€5.7M</p><script>alert(1)</script>'}))
  await assert.rejects(run(u, req(w, 'update.save', {update: x.id, title: 'Q4'}, {revision: 5})), /Reload before saving/)
  const saved = await run(u, req(w, 'update.save', {update: x.id, title: 'Q4 2026 board pack', audience: {segments: [g]}}, {revision: x.revision}))
  const read = await run(u, {op: 'update.read', workspace: w, input: {update: x.id}})
  assert.equal(read.body, '<h3>Cash</h3><p>€5.7M</p>'); assert.equal(read.revision, saved.revision)
  // An assistant's draft names it until a person edits it.
  await run(u, req(w, 'update.save', {update: x.id, notes: 'Talking points'}, {revision: saved.revision}), 'Claude')
  assert.equal((await run(u, {op: 'update.read', workspace: w, input: {update: x.id}})).drafted, 'Claude')
  // Comments: the author is told when someone else comments; resolve.
  await pg.query("INSERT INTO fundraise.member(workspace_id,user_id,email,display_name,role) VALUES($1,$2,$3,'Editor Example','editor')", [w, ed.id, ed.email])
  const c = await run(ed, req(w, 'update.comment', {update: x.id, text: 'Cash figure?'}))
  assert.equal((await pending(w, 'teamComment')).length, 1)
  await run(u, req(w, 'update.resolve', {update: x.id, comment: c.id}))
  // Send: the segment resolved now (whole organisation, individual; the contact without email left out).
  const res = await run(u, req(w, 'update.send', {update: x.id, message: 'Here is our latest update.', inEmail: true}))
  assert.equal(res.sent, 2)
  const shared = await pending(w, 'updateShared')
  assert.equal(shared.length, 2); assert.equal(shared[0].context.full, '<h3>Cash</h3><p>€5.7M</p>')
  await assert.rejects(run(u, req(w, 'update.save', {update: x.id, title: 'Changed'}, {revision: saved.revision + 2})), /not edited/)
  await assert.rejects(run(u, req(w, 'update.send', {update: x.id})), /already has it/)
  // Send to more people later.
  const later = (await run(u, req(w, 'contact.save', {firstName: 'Nina', lastName: 'Rao', email: 'nina@uni.example'}))).id
  assert.equal((await run(u, req(w, 'update.send', {update: x.id, audience: {contacts: [later]}}))).sent, 1)
  // Revoke one, then all.
  assert.equal((await run(u, req(w, 'update.revoke', {update: x.id, contact: peter}))).revoked, 1)
  assert.equal((await run(u, req(w, 'update.revoke', {update: x.id}))).revoked, 2)
  // Record as shared elsewhere: nothing is sent; on each person's log.
  const rec = await run(u, req(w, 'update.record', {title: 'Partner meeting', how: 'Meeting', date: today, audience: {orgs: [o]}, team: ['Upd Example'], notes: 'Next: diligence'}))
  assert.equal(rec.attended, 1)
  const before = (await mailRows(w)).length
  const D = await run(u, {op: 'bootstrap', workspace: w})
  const r = D.updates.find(y => y.id === rec.id)
  assert.equal(r.state, 'recorded'); assert.equal(r.shared.how, 'Meeting'); assert.equal((await mailRows(w)).length, before)
  const markLog = await run(u, {op: 'contact.read', workspace: w, input: {contact: D.contacts.find(y => y.first === 'Mark').id}})
  assert.ok(markLog.log.some(e => e.action === 'update.record') && markLog.log.some(e => e.action === 'update.sent'))
  await assert.rejects(run(u, req(w, 'update.remove', {update: x.id})), /Only drafts/)
})

test('questions: assign, answer to the asker and their colleagues, close; the log is append-only and survives deleting the example data', async () => {
  const X = await roomWorld('question'), {u, w} = X
  const qid = randomUUID()
  await pg.query("INSERT INTO fundraise.question(workspace_id,id,room_id,share_id,text,asked_by,asked_email) VALUES($1,$2,$3,$4,'Which CDMO?','Elena Marsh',$5)", [w, qid, X.room, X.shares[0], 'elena@np-question.example'])
  const colleague = (await run(u, req(w, 'contact.save', {firstName: 'Sara', lastName: 'Lind', email: 'sara@np-question.example', organisation: X.np}))).id
  await pg.query("INSERT INTO fundraise.share(workspace_id,id,room_id,contact_id,colleague_of,token,nonce,by_user,by_name,ends_on) VALUES($1,gen_random_uuid(),$2,$3,$4,'t-col','n','viewer','Elena Marsh',$5)", [w, X.room, colleague, X.shares[0], addDays(today, 30)])
  await run(u, req(w, 'question.assign', {question: qid, assignee: u.id}))
  await assert.rejects(run(u, req(w, 'question.answer', {question: qid, text: ''})), /Write the answer/)
  await run(u, req(w, 'question.answer', {question: qid, text: 'Two CDMOs are qualified.'}))
  const answers = await pending(w, 'questionAnswer')
  assert.deepEqual(answers.map(a => a.recipient.split('@')[0]).sort(), ['elena', 'sara'])
  await assert.rejects(run(u, req(w, 'question.answer', {question: qid, text: 'Again'})), /already answered/)
  await run(u, req(w, 'question.close', {question: qid}))
  // The log: nobody updates or deletes an entry, not even the database's own client without the retention flag.
  await assert.rejects(pg.query('UPDATE fundraise.audit SET action=$1 WHERE workspace_id=$2', ['x', w]), /append-only/)
  await assert.rejects(pg.query('DELETE FROM fundraise.audit WHERE workspace_id=$1', [w]), /append-only/)
  await assert.rejects(pg.query('TRUNCATE fundraise.audit'), /append-only/)
  for (const op of ['logs.delete', 'audit.delete', 'logs.clear', 'audit.update']) await assert.rejects(run(u, req(w, op)), /Unknown operation/)
  // Example entries stay in the table, hidden from Logs once the example data is deleted.
  const n = Number((await pg.query('SELECT count(*) AS n FROM fundraise.audit WHERE workspace_id=$1 AND example', [w])).rows[0].n)
  assert.ok(n > 10)
  const logs = await run(u, {op: 'logs', workspace: w, input: {}})
  assert.equal(logs.entries.length, 10); assert.ok(logs.pages > 1); assert.ok(logs.entries.every(e => !['room', 'cda', 'update', 'segment', 'status', 'document', 'example-data'].includes(e.action)))
  const byRoom = await run(u, {op: 'logs', workspace: w, input: {room: X.room, page: 1}})
  assert.ok(byRoom.total > 0 && byRoom.entries.every(e => e.room_id === X.room))
  const page2 = await run(u, {op: 'logs', workspace: w, input: {page: 2}})
  assert.notEqual(page2.entries[0].id, logs.entries[0].id)
  // Only the retention job removes old entries.
  assert.equal(await pruneAudit(db, '2000-01-01'), 0)
})

test('plans: Free gets 402 on each send path; a lapsed plan removes members; the next step and weekly summary are scheduled', async () => {
  const X = await roomWorld('plans'), {u, w} = X
  await lapse(w)
  const D = await run(u, {op: 'bootstrap', workspace: w})
  const up = (await run(u, req(w, 'update.save', {title: 'T'}))).id
  const qid = randomUUID()
  await pg.query("INSERT INTO fundraise.question(workspace_id,id,room_id,share_id,text,asked_by,asked_email) VALUES($1,$2,$3,$4,'Q','Elena','e@x.example')", [w, qid, X.room, X.shares[0]])
  const paths = {'update.send': {update: up, audience: {contacts: [X.elena]}}, 'room.share': {room: X.room, audience: {contacts: [X.elena]}}, 'room.remind': {share: X.shares[0]},
    'room.notify': {room: X.room}, 'question.answer': {question: qid, text: 'A'}, 'access.extend': {share: X.shares[0], endsOn: addDays(today, 40)},
    'room.close': {room: X.room}, 'room.reopen': {room: X.room, endsOn: addDays(today, 40)}, 'access.revoke': {share: X.shares[0], email: true}, 'cda.final': {organisation: X.np, email: true}}
  for (const [op, input] of Object.entries(paths)) await assert.rejects(run(u, req(w, op, input)), e => e.status === 402, op)
  // Without email, extend and revoke work on Free.
  await run(u, req(w, 'access.extend', {share: X.shares[0], endsOn: addDays(today, 40), email: false}))
  // Automatic contact email is not sent on Free.
  await due(w, 'accessEnding')
  assert.ok(!(await deliver()).some(m => m.subject.startsWith('Your access to') && /plans\.example$/.test(m.to)))
  // Members lose access while the plan is not active.
  const ed = userOf('member')
  await pg.query("INSERT INTO fundraise.member(workspace_id,user_id,email,display_name,role) VALUES($1,$2,$3,'Member Example','editor')", [w, ed.id, ed.email])
  await assert.rejects(run(ed, {op: 'bootstrap', workspace: w}), e => e.status === 403)
  await pay(w)
  assert.equal((await run(ed, {op: 'bootstrap', workspace: w})).role, 'editor')
  await assert.rejects(run(ed, req(w, 'settings.save', {orgName: 'X'})), e => e.status === 403)
  // A read-only member changes nothing.
  await pg.query("UPDATE fundraise.member SET role='reader' WHERE user_id=$1", [ed.id])
  await assert.rejects(run(ed, req(w, 'organisation.save', {name: 'X'})), /Read-only/)
  await run(ed, req(w, 'preferences.save', {weekly: true}))
  // Next step: 08:00 UTC on its date, to the owner; changed or cleared drops it.
  await run(u, req(w, 'nextstep.set', {organisation: X.np, text: 'Partner meeting', date: addDays(today, 5)}))
  let steps = await pending(w, 'teamNextStep')
  assert.equal(steps.length, 1); assert.equal(new Date(steps[0].due_at).toISOString(), addDays(today, 5) + 'T08:00:00.000Z')
  await run(u, req(w, 'nextstep.set', {organisation: X.np, text: ''}))
  assert.equal((await pending(w, 'teamNextStep')).length, 0)
  // Weekly summary for members who turned it on.
  assert.ok(await scheduleWeekly(db) >= 1)
  const weekly = await pending(w, 'teamWeekly')
  assert.equal(weekly.length, 1); assert.equal(new Date(weekly[0].due_at).getUTCDay(), 1)
  assert.equal(D.plan, 'free')
})

test('the outbox: retries with backoff, Resend idempotency key and the deployment sender', async () => {
  const X = await roomWorld('outbox'), {w} = X
  let fail = true
  await deliverMail(db, async () => { if (fail) throw new Error('down') })
  const [row] = (await pg.query("SELECT attempts,due_at FROM fundraise.mail WHERE workspace_id=$1 AND sent_at IS NULL AND template='roomShared' ORDER BY attempts DESC LIMIT 1", [w])).rows
  assert.equal(row.attempts, 1); assert.ok(new Date(row.due_at) > new Date())
  fail = false
  const calls = []
  const send = resendSender({apiKey: 're_test', from: 'TrialAgents <hello@trialagents.com>', fetch: async (url, init) => { calls.push({url, init}); return {ok: true} }})
  await send({id: 'abc', to: 'x@contact.example', from: '"Lumen Bio via TrialAgents" <fundraise@trialagents.com>', subject: 'S', html: '<p>H</p>', text: 'H'})
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'fundraise/abc')
  assert.equal(JSON.parse(calls[0].init.body).from, '"Lumen Bio via TrialAgents" <hello@trialagents.com>')
  // A delivered email is in the log and the contact's communication log; its link and message are not kept.
  await pg.query("UPDATE fundraise.mail SET due_at=now()-interval '1 second' WHERE workspace_id=$1 AND template='roomShared'", [w])
  const sent = await deliver()
  const m = sent.find(x => x.to.startsWith('elena'))
  assert.equal(m.subject, 'Plans Example shared Series A diligence with you'.replace('Plans', 'Outbox'))
  assert.equal(m.replyTo, 'Outbox Example <' + X.u.email + '>')
  assert.match(m.text, /Dear Elena Marsh,\n\nWelcome/)
  const kept = (await pg.query("SELECT context FROM fundraise.mail WHERE workspace_id=$1 AND template='roomShared' AND sent_at IS NOT NULL LIMIT 1", [w])).rows[0]
  assert.deepEqual(kept.context, {})
  const log = await run(X.u, {op: 'contact.read', workspace: w, input: {contact: X.elena}})
  assert.ok(log.log.some(e => e.action === 'email.sent' && e.details.template === 'roomShared'))
})

test('billing: one paid plan, checkout with fundraise_workspace metadata, webhook reconciliation', async () => {
  const u = userOf('billing'), w = (await run(u, {op: 'bootstrap'})).workspace
  assert.deepEqual(Object.keys(PLANS), ['premium'])
  assert.equal(PLANS.premium.lookupKey, 'trialagents_fundraise_premium_eur_249_monthly_v1'); assert.equal(PLANS.premium.amount, 24900)
  let checkedOut = false
  const forms = [], price = {id: 'price_1', active: true, currency: 'eur', unit_amount: 24900, recurring: {interval: 'month', interval_count: 1}}
  const stripe = async (path, init) => {
    const form = init.body ? Object.fromEntries(init.body) : null; forms.push({path, form})
    if (path.startsWith('/prices?lookup_keys')) return {ok: true, json: async () => ({data: [price]})}
    if (path.startsWith('/prices/')) return {ok: true, json: async () => price}
    if (path === '/customers') return {ok: true, json: async () => ({id: 'cus_1'})}
    if (path.startsWith('/subscriptions')) return {ok: true, json: async () => ({data: !checkedOut ? [] : [{id: 'sub_1', status: 'active', customer: 'cus_1', metadata: {fundraise_workspace: w}, items: {data: [{price: {id: 'price_1'}, quantity: 1, current_period_end: Math.floor(Date.now() / 1000) + 86400 * 30}]}}]})}
    if (path === '/checkout/sessions') return {ok: true, json: async () => ({id: 'cs_1', url: 'https://checkout.stripe.example/cs_1'})}
    return {ok: false, json: async () => ({})}
  }
  const billing = stripeBilling({stripeRequest: stripe, stripeMode: () => 'test'})
  const withBilling = fundraise(db, {billing: billing.checkout})
  const {url} = await withBilling(u, {op: 'billing.checkout', workspace: w, input: {plan: 'premium'}})
  checkedOut = true
  assert.equal(url, 'https://checkout.stripe.example/cs_1')
  const session = forms.find(f => f.path === '/checkout/sessions').form
  assert.equal(session['metadata[fundraise_workspace]'], w); assert.equal(session['metadata[fundraise_plan]'], 'premium')
  assert.equal(session.success_url, 'https://fundraise.trialagents.com/?section=Billing&workspace=' + w)
  assert.equal(await billing.webhook(db, {id: 'evt_1', type: 'customer.subscription.updated', livemode: false, data: {object: {customer: 'cus_1', metadata: {fundraise_workspace: w}}}}), true)
  assert.equal((await run(u, {op: 'bootstrap', workspace: w})).plan, 'premium')
  assert.equal(await billing.webhook(db, {id: 'evt_2', type: 'customer.subscription.updated', livemode: false, data: {object: {metadata: {feasibility_workspace: w}}}}), false, 'another product’s event is not ours')
})

test('billing setup by code: price by lookup key or created with its product, one portal configuration, used by Manage billing', async () => {
  const u = userOf('setup'), w = (await run(u, {op: 'bootstrap'})).workspace
  const calls = [], configs = [], prices = []
  const stripe = async (path, init = {}) => {
    const form = init.body ? Object.fromEntries(init.body) : null; calls.push({path, form, key: init.headers?.['Idempotency-Key']})
    const ok = body => ({ok: true, json: async () => body})
    if (path.startsWith('/prices?lookup_keys')) return ok({data: prices.slice(0, 1)})
    if (path === '/prices') { const p = {id: 'price_new', active: true, currency: 'eur', unit_amount: Number(form.unit_amount), recurring: {interval: 'month', interval_count: 1}}; prices.push(p); return ok(p) }
    if (path.startsWith('/prices/')) return ok(prices[0])
    if (path.startsWith('/billing_portal/configurations?')) return ok({data: configs})
    if (path === '/billing_portal/configurations') { const c = {id: 'bpc_1', metadata: {fundraise_portal: form['metadata[fundraise_portal]']}}; configs.push(c); return ok(c) }
    if (path === '/billing_portal/sessions') return ok({url: 'https://billing.stripe.example/s'})
    return {ok: false, json: async () => ({})}
  }
  const first = stripeBilling({stripeRequest: stripe, stripeMode: () => 'test'})
  assert.deepEqual(await first.setup(), {mode: 'test', ready: true, price: 'price_new', portal: 'bpc_1'})
  const created = calls.find(c => c.path === '/prices').form
  assert.equal(created.lookup_key, 'trialagents_fundraise_premium_eur_249_monthly_v1'); assert.equal(created.unit_amount, '24900'); assert.equal(created.currency, 'eur')
  assert.equal(created['recurring[interval]'], 'month'); assert.equal(created['product_data[name]'], 'TrialAgents Fundraise Premium'); assert.equal(created['product_data[metadata][fundraise_plan]'], 'premium')
  const portal = calls.find(c => c.path === '/billing_portal/configurations').form
  assert.equal(portal['features[subscription_cancel][mode]'], 'at_period_end'); assert.equal(portal['features[invoice_history][enabled]'], 'true')
  assert.equal(portal['business_profile[privacy_policy_url]'], 'https://fundraise.trialagents.com/privacy')
  await first.setup(); await stripeBilling({stripeRequest: stripe, stripeMode: () => 'test'}).setup()
  assert.equal(calls.filter(c => c.path === '/prices').length, 1); assert.equal(calls.filter(c => c.path === '/billing_portal/configurations').length, 1)
  const before = calls.length
  assert.deepEqual(await stripeBilling({stripeRequest: stripe, stripeMode: () => 'not_configured'}).setup(), {mode: 'not_configured', ready: false}); assert.equal(calls.length, before)
  await pg.query("UPDATE fundraise.workspace SET customer='cus_9',stripe_mode='test' WHERE id=$1", [w])
  const withBilling = fundraise(db, {billing: first.checkout})
  assert.equal((await withBilling(u, {op: 'billing.portal', workspace: w})).url, 'https://billing.stripe.example/s')
  assert.equal(calls.find(c => c.path === '/billing_portal/sessions').form.configuration, 'bpc_1')
})

test('update statuses and tags set in place; room folders of their own (add, rename, move, remove), descriptions, and older rooms given folders by the schema', async () => {
  const u = userOf('folders'), w = await fresh(u)
  // Update statuses and tags: created by name in the cell, set and cleared, merged in the list editor.
  const up = await run(u, req(w, 'update.save', {title: 'Q1 update', audience: {segments: [], orgs: [], contacts: []}}))
  const s1 = await run(u, req(w, 'status.set', {kind: 'update', ids: [up.id], add: ['To review']}))
  await run(u, req(w, 'status.set', {kind: 'label', ids: [up.id], add: ['Quarterly']}))
  let D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.updates.find(x => x.id === up.id).statuses, s1.added)
  assert.equal(D.settings.updateStatuses[0].name, 'To review'); assert.equal(D.settings.labels[0].name, 'Quarterly')
  await run(u, req(w, 'status.set', {kind: 'update', ids: [up.id], add: ['Approved'], remove: ['To review']}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  const approved = D.settings.updateStatuses.find(s => s.name === 'Approved').id
  assert.deepEqual(D.updates.find(x => x.id === up.id).statuses, [approved])
  await run(u, req(w, 'status.lists', {kind: 'update', list: D.settings.updateStatuses.filter(s => s.id !== approved), remove: {[approved]: null}}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.deepEqual(D.updates.find(x => x.id === up.id).statuses, [])
  await assert.rejects(run(u, req(w, 'settings.save', {settings: {updateStatuses: []}})), /list editors/)
  // A room: documents land in room folders named like their library folders; the room's folders are its own.
  const newDoc = async (w, user, f, folder) => (await run(user, req(w, 'document.save', {name: f.name.replace(/\.\w+$/, ''), folder: folder || undefined, file: (await receive(db, storages, {workspace: w, by: user.id, name: f.name, source: fromBytes(f.bytes)})).id}))).id
  const fin = (await run(u, req(w, 'folder.save', {name: 'Financials'}))).id
  const model = await newDoc(w, u, pdf('Model.pdf'), fin), memo = await newDoc(w, u, pdf('Memo.pdf'), null)
  const room = await run(u, req(w, 'room.save', {name: 'Seed', description: '  For seed   investors ', add: [model, memo]}))
  D = await run(u, {op: 'bootstrap', workspace: w})
  let r = D.rooms.find(x => x.id === room.id)
  assert.equal(r.description, 'For seed investors')
  assert.deepEqual(r.folders.map(f => f.name), ['Financials'])
  assert.equal(r.items.find(i => i.doc === model).folder, r.folders[0].id); assert.ok(!r.items.find(i => i.doc === memo).folder)
  const legal = await run(u, req(w, 'room.save', {room: room.id, addFolder: 'Legal'}, {revision: r.revision}))
  await assert.rejects(run(u, req(w, 'room.save', {room: room.id, addFolder: 'legal'}, {revision: legal.revision})), /already has a folder/)
  await run(u, req(w, 'room.save', {room: room.id, renameFolder: {id: r.folders[0].id, name: 'Finance'}, moveItems: {docs: [memo], folder: legal.folder}}, {revision: legal.revision}))
  D = await run(u, {op: 'bootstrap', workspace: w}); r = D.rooms.find(x => x.id === room.id)
  assert.deepEqual(r.folders.map(f => f.name), ['Finance', 'Legal']); assert.equal(r.items.find(i => i.doc === memo).folder, legal.folder)
  assert.equal(D.folders.find(f => f.id === fin).name, 'Financials', 'the library folder keeps its name')
  await run(u, req(w, 'room.save', {room: room.id, removeFolder: legal.folder}, {revision: r.revision}))
  D = await run(u, {op: 'bootstrap', workspace: w}); r = D.rooms.find(x => x.id === room.id)
  assert.deepEqual(r.folders.map(f => f.name), ['Finance']); assert.ok(!r.items.find(i => i.doc === memo).folder)
  // Deleting a library folder keeps its documents, in no folder; rooms do not change.
  assert.deepEqual(await run(u, req(w, 'folder.remove', {folder: fin})), {moved: 1})
  D = await run(u, {op: 'bootstrap', workspace: w})
  assert.equal(D.documents.find(d => d.id === model).folder, null); assert.deepEqual(D.rooms.find(x => x.id === room.id).folders.map(f => f.name), ['Finance'])
  // A room made before room folders: the schema gives it its documents' library folders, once.
  const lib = (await run(u, req(w, 'folder.save', {name: 'Science'}))).id
  await run(u, req(w, 'document.move', {document: memo, folder: lib}))
  await pg.query("UPDATE fundraise.room SET folders=NULL WHERE id=$1", [room.id]); await pg.query("UPDATE fundraise.room_item SET folder=NULL WHERE room_id=$1", [room.id])
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  D = await run(u, {op: 'bootstrap', workspace: w}); r = D.rooms.find(x => x.id === room.id)
  assert.deepEqual(r.folders, [{id: lib, name: 'Science'}]); assert.equal(r.items.find(i => i.doc === memo).folder, lib); assert.ok(!r.items.find(i => i.doc === model).folder)
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  assert.deepEqual((await run(u, {op: 'bootstrap', workspace: w})).rooms.find(x => x.id === room.id).folders, r.folders, 'applied again, nothing changes')
})

test('cda.set: status and document by hand, from the Investors table; nothing is emailed', async () => {
  const u = userOf('cdaset'), w = (await run(u, {op: 'bootstrap'})).workspace
  await pay(w)
  let D = await run(u, {op: 'bootstrap', workspace: w})
  const halden = D.orgs.find(o => o.name === 'Halden Bio Partners'), aster = D.orgs.find(o => o.name === 'Aster Pharma Ventures')
  const pdf = D.documents.find(d => d.name === 'Lumen Bio mutual CDA')
  const cda = async id => (await run(u, {op: 'bootstrap', workspace: w})).cdas.find(c => c.org === id) || null
  // Halden returned its CDA: fully signed opens what waited for it; partially signed holds it again.
  const full = await run(u, req(w, 'cda.set', {organisation: halden.id, status: 'full'}))
  assert.equal(full.status, 'full'); assert.ok(full.opened >= 1); assert.ok((await cda(halden.id)).final)
  await run(u, req(w, 'cda.set', {organisation: halden.id, status: 'partial'}))
  let c = await cda(halden.id); assert.ok(c.returned && !c.final)
  // Aster had no CDA: sent, then the document named, then cleared; none removes the record.
  await run(u, req(w, 'cda.set', {organisation: aster.id, status: 'sent', document: pdf.id}))
  c = await cda(aster.id); assert.ok(c.sent && !c.returned && !c.final); assert.equal(c.doc, pdf.id)
  await run(u, req(w, 'cda.set', {organisation: aster.id, document: null})); assert.equal((await cda(aster.id)).doc, null)
  await run(u, req(w, 'cda.set', {organisation: aster.id, status: 'full'})); assert.ok((await cda(aster.id)).final, 'fully signed without a record before')
  await run(u, req(w, 'cda.set', {organisation: aster.id, status: 'none'})); assert.equal(await cda(aster.id), null)
  // A contact in an organisation has the organisation's CDA; bad input is refused; readers cannot change it.
  const inOrg = D.contacts.find(x => x.org === halden.id)
  await assert.rejects(run(u, req(w, 'cda.set', {contact: inOrg.id, status: 'sent'})), e => e.status === 409)
  await assert.rejects(run(u, req(w, 'cda.set', {organisation: aster.id, status: 'signed'})), /Choose a CDA status/)
  await assert.rejects(run(u, req(w, 'cda.set', {organisation: aster.id, document: randomUUID()})), e => e.status === 404)
  // Every change is logged with its status, and nothing was emailed.
  const log = (await pg.query("SELECT details FROM fundraise.audit WHERE workspace_id=$1 AND action='cda.set' ORDER BY id", [w])).rows.map(r => r.details.status)
  assert.ok(log.includes('Fully signed') && log.includes('Partially signed') && log.includes('No CDA'))
  assert.deepEqual(await mailRows(w), [])
})
