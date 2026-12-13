// Shared set-up for the viewer and file suites: a PGlite database behind the host-db stand-in, the team store, the viewer
// operations, storage, and a workspace with a room shared with three people (two organisations and an individual).
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {fundraise} from '../app/server/store.mjs'
import {viewer} from '../app/server/view.mjs'
import {storageFor} from '../app/server/storage.mjs'
import {receive, fromBytes} from '../app/server/files.mjs'
import {addDays, today as todayOf} from '../app/server/rules.mjs'

export async function makeWorld({env = {}, fetch} = {}) {
  const pg = new PGlite(), db = hostDb(pg)
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  const storages = storageFor(db, env, fetch)
  const run = fundraise(db, {storageLimit: storages.current.limit}), view = viewer(db)
  const today = todayOf()
  let n = 0
  const userOf = name => { const i = ++n; return {id: 'u:' + name + i, email: name + i + '@lumen-test.example', firstName: name[0].toUpperCase() + name.slice(1), lastName: 'Example'} }
  const req = (w, op, input = {}, extra = {}) => ({op, input, workspace: w, requestId: randomUUID(), ...extra})
  const pay = w => pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month',suspended=false WHERE id=$1", [w])
  const fresh = async (user, {free = false} = {}) => {
    const boot = await run(user, {op: 'bootstrap'})
    await run(user, req(boot.workspace, 'example.remove'))
    if (!free) await pay(boot.workspace)
    return boot.workspace
  }
  const upload = (w, by, f) => receive(db, storages, {workspace: w, by, name: f.name, source: fromBytes(f.bytes)})
  const pdf = name => ({name, bytes: new TextEncoder().encode('%PDF-1.4\n% ' + name + '\n' + 'x'.repeat(200) + '\n%%EOF\n')})
  const word = name => ({name, bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('word/document.xml' + 'y'.repeat(100))])})
  const newDoc = async (w, user, f, folder) => (await run(user, req(w, 'document.save', {name: f.name.replace(/\.\w+$/, ''), folder, file: (await upload(w, user.id, f)).id}))).id
  // A room with a CDA (every document waits but the deck), shared with Elena (Northpeak), Ravi (Halden) and Sophie (individual).
  async function roomWorld(prefix, {watermark = true, colleagues = true, endsOn} = {}) {
    const u = userOf(prefix), w = await fresh(u)
    const np = (await run(u, req(w, 'organisation.save', {name: 'Northpeak', contact: {firstName: 'Elena', lastName: 'Marsh', email: 'elena@np-' + prefix + '.example'}}))).id
    const hb = (await run(u, req(w, 'organisation.save', {name: 'Halden', contact: {firstName: 'Ravi', lastName: 'Patel', email: 'ravi@hb-' + prefix + '.example'}}))).id
    const sophie = (await run(u, req(w, 'contact.save', {firstName: 'Sophie', lastName: 'Laurent', email: 'sophie@' + prefix + '.example'}))).id
    const D0 = await run(u, {op: 'bootstrap', workspace: w})
    const elena = D0.contacts.find(c => c.first === 'Elena').id, ravi = D0.contacts.find(c => c.first === 'Ravi').id
    const folder = (await run(u, req(w, 'folder.save', {name: 'Company'}))).id
    const deck = await newDoc(w, u, pdf('Deck.pdf'), folder), plan = await newDoc(w, u, pdf('CMC plan.pdf'), folder), cda = await newDoc(w, u, word('Mutual CDA.docx'), folder)
    const r = await run(u, req(w, 'room.save', {name: 'Series A diligence', cda, add: [deck, plan], wait: true, settings: {watermark, colleagues}}))
    await run(u, req(w, 'room.save', {room: r.id, item: {doc: deck, wait: false}}, {revision: r.revision}))
    const share = await run(u, req(w, 'room.share', {room: r.id, audience: {contacts: [elena, ravi, sophie]}, endsOn: endsOn || addDays(today, 30), message: 'Welcome'}))
    const links = {}
    for (const m of (await pg.query("SELECT recipient,context FROM fundraise.mail WHERE workspace_id=$1 AND template='roomShared'", [w])).rows) links[m.recipient.split('@')[0]] = m.context.link.split('/r/')[1]
    return {u, w, np, hb, sophie, elena, ravi, deck, plan, cda, folder, room: r.id, shares: share.shares, links}
  }
  // Signs a viewer in by email code: asks for the code, reads it from the outbox, verifies it. Returns the cookie.
  async function signIn(token, ctx = {}) {
    await view({ip: ctx.ip || '10.0.0.1', ...ctx}, {op: 'code.request', input: {token}})
    const [row] = (await pg.query("SELECT context FROM fundraise.mail WHERE template='contactCode' ORDER BY due_at DESC,id DESC LIMIT 1")).rows
    const res = await view({ip: ctx.ip || '10.0.0.1', ...ctx}, {op: 'code.verify', input: {token, code: row.context.code.replace(' ', '')}})
    return res.cookie.value
  }
  return {pg, db, run, view, storages, today, userOf, req, pay, fresh, upload, pdf, word, newDoc, roomWorld, signIn, addDays}
}
