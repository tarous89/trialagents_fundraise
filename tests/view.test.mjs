// Step 3: the viewer page's server (app/server/view.mjs, codes.mjs): email codes and sessions, the token and the session
// both required, locked documents left out on the server, view-only, time from heartbeats, ended access, account sign-in.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {makeWorld} from './world.mjs'
import {CODES_PER_EMAIL} from '../app/server/codes.mjs'

let W
before(async () => { W = await makeWorld() })
after(() => W.pg.close())
const codes = async (email) => (await W.pg.query('SELECT context FROM fundraise.mail WHERE template=$1 AND recipient=$2 ORDER BY due_at,id', ['contactCode', email])).rows

test('email codes: unknown links answer the same and send nothing; limits, expiry, attempts; the cookie', async () => {
  const X = await W.roomWorld('codes'), {view, pg} = W
  // Unknown link: the same answer, nothing queued.
  const before = (await pg.query("SELECT count(*) AS n FROM fundraise.mail WHERE template='contactCode'")).rows[0].n
  assert.deepEqual((await view({ip: '10.1.1.1'}, {op: 'code.request', input: {token: 'x'.repeat(32)}})).result, {sent: true})
  assert.deepEqual((await view({ip: '10.1.1.1'}, {op: 'code.request', input: {token: X.links.elena}})).result, {sent: true})
  assert.equal(Number((await pg.query("SELECT count(*) AS n FROM fundraise.mail WHERE template='contactCode'")).rows[0].n), Number(before) + 1)
  // The link card: masked email, room, company.
  const link = (await view({}, {op: 'link', input: {token: X.links.elena}})).result
  assert.equal(link.email, 'e•••@np-codes.example'); assert.equal(link.what, 'Series A diligence'); assert.equal(link.signedIn, false)
  // The code is in the email, never in the answer; the email row is a contactCode with no Premium needed.
  const [mail] = await codes('elena@np-codes.example')
  assert.match(mail.context.code, /^\d{3} \d{3}$/)
  // Wrong codes: 5 attempts, then refused even with the right one.
  for (let i = 0; i < 4; i++) await assert.rejects(view({}, {op: 'code.verify', input: {token: X.links.elena, code: '000000' === mail.context.code.replace(' ', '') ? '111111' : '000000'}}), e => e.status === 403)
  await assert.rejects(view({}, {op: 'code.verify', input: {token: X.links.elena, code: mail.context.code === '111 111' ? '222222' : '111111'}}), /Too many wrong codes/)
  await assert.rejects(view({}, {op: 'code.verify', input: {token: X.links.elena, code: mail.context.code.replace(' ', '')}}), /Too many wrong codes/)
  // A new code works, once; an expired one does not.
  await view({ip: '10.1.1.2'}, {op: 'code.request', input: {token: X.links.elena}})
  const code = (await codes('elena@np-codes.example')).at(-1).context.code.replace(' ', '')
  const ok = await view({}, {op: 'code.verify', input: {token: X.links.elena, code}})
  assert.equal(ok.result.signedIn, true); assert.match(ok.cookie.value, /^[0-9a-f-]{36}\.[\w-]+$/); assert.equal(ok.cookie.maxAge, 30 * 86400)
  await assert.rejects(view({}, {op: 'code.verify', input: {token: X.links.elena, code}}), e => e.status === 410)
  await view({ip: '10.1.1.3'}, {op: 'code.request', input: {token: X.links.elena}})
  await pg.query("UPDATE fundraise.email_code SET expires_at=now()-interval '1 second' WHERE lower(email)='elena@np-codes.example'")
  const late = (await codes('elena@np-codes.example')).at(-1).context.code.replace(' ', '')
  await assert.rejects(view({}, {op: 'code.verify', input: {token: X.links.elena, code: late}}), /expired/)
  // At most 5 codes an hour per email; 30 an hour per IP address.
  await assert.rejects((async () => { for (let i = 0; i < CODES_PER_EMAIL; i++) await view({ip: '10.1.1.' + (10 + i)}, {op: 'code.request', input: {token: X.links.elena}}) })(), e => e.status === 429)
  await assert.rejects((async () => { for (let i = 0; i < 31; i++) await view({ip: '10.9.9.9'}, {op: 'code.request', input: {token: i % 2 ? X.links.ravi : 'y'.repeat(32)}}) })(), e => e.status === 429)
  // The cookie signs the person in; signing out ends it.
  const page = await view({cookie: ok.cookie.value}, {op: 'open', input: {token: X.links.elena}})
  assert.equal(page.result.me.email, 'elena@np-codes.example'); assert.equal(page.result.rooms.length, 1)
  const out = await view({cookie: ok.cookie.value}, {op: 'signout', input: {token: X.links.elena}})
  assert.equal(out.cookie.maxAge, 0)
  await assert.rejects(view({cookie: ok.cookie.value}, {op: 'open', input: {token: X.links.elena}}), e => e.status === 401)
  // A forged cookie counts for nothing.
  await assert.rejects(view({cookie: ok.cookie.value.replace(/.$/, c => c === 'A' ? 'B' : 'A')}, {op: 'open', input: {token: X.links.elena}}), e => e.status === 401)
})

test('the token and the session are both needed; a colleague gets in; locked documents leave the server only as names', async () => {
  const X = await W.roomWorld('pair'), {view, run, req, pg} = W
  // A token alone: refused.
  await assert.rejects(view({}, {op: 'room.open', input: {token: X.links.elena, share: X.shares[0]}}), e => e.status === 401)
  const elena = await W.signIn(X.links.elena)
  // A session alone, for another person's share: refused.
  await assert.rejects(view({cookie: elena}, {op: 'room.open', input: {token: X.links.elena, share: X.shares[1]}}), e => e.status === 404)
  await assert.rejects(view({cookie: elena}, {op: 'open', input: {token: X.links.ravi}}), e => e.status === 403)
  // Another workspace's session does not count here.
  const Y = await W.roomWorld('other')
  await assert.rejects(view({cookie: elena}, {op: 'room.open', input: {token: Y.links.elena, share: Y.shares[0]}}), e => e.status === 401)
  // Elena's room: the deck open, the plan locked (name and folder only), the CDA panel.
  const room = (await view({cookie: elena}, {op: 'room.open', input: {token: X.links.elena, share: X.shares[0]}})).result
  assert.equal(room.access, 'CDA pending'); assert.deepEqual(room.items.map(i => i.name), ['Deck']); assert.deepEqual(room.locked, [{name: 'CMC plan', folder: 'Company'}])
  const raw = JSON.stringify(room)
  assert.ok(!raw.includes(X.plan), 'no id of a locked document'); assert.equal(room.cda.waiting, true); assert.equal(room.cda.waits, 1)
  await assert.rejects(view({cookie: elena}, {op: 'doc.view', input: {token: X.links.elena, share: X.shares[0], document: X.plan}}), e => e.status === 403)
  // First open: opened, a visit, the team told (First open is off by default, so the row waits for the preference).
  let D = await run(X.u, {op: 'bootstrap', workspace: X.w})
  const s = D.shares.find(x => x.id === X.shares[0])
  assert.equal(s.opened, W.today); assert.equal(s.visits, 1)
  assert.equal((await pg.query("SELECT count(*) AS n FROM fundraise.mail WHERE workspace_id=$1 AND template='teamFirstOpen'", [X.w])).rows[0].n, 1)
  // The CDA: download (Downloaded), upload (Returned, the team told), then the team marks it final: everything opens.
  const dl = (await view({cookie: elena}, {op: 'cda.download', input: {token: X.links.elena, share: X.shares[0]}})).result
  assert.ok(dl.ticket)
  const signed = await W.upload(X.w, 'viewer:elena@np-pair.example', W.pdf('signed.pdf'))
  await assert.rejects(view({cookie: elena}, {op: 'cda.upload', input: {token: X.links.elena, share: X.shares[0], file: (await W.upload(X.w, 'viewer:someone@x.example', W.pdf('x.pdf'))).id}}), /Upload the file first/)
  await view({cookie: elena}, {op: 'cda.upload', input: {token: X.links.elena, share: X.shares[0], file: signed.id}})
  await assert.rejects(view({cookie: elena}, {op: 'cda.upload', input: {token: X.links.elena, share: X.shares[0], file: signed.id}}), /already sent/)
  assert.equal((await pg.query("SELECT count(*) AS n FROM fundraise.mail WHERE workspace_id=$1 AND template='teamCdaReturned'", [X.w])).rows[0].n, 1)
  D = await run(X.u, {op: 'bootstrap', workspace: X.w})
  const cda = D.cdas.find(c => c.org === X.np)
  assert.equal(globalThis.FUNDRAISE_ACCESS.cdaStatus(cda), 'Returned'); assert.ok(cda.downloaded)
  await run(X.u, req(X.w, 'cda.final', {organisation: X.np}))
  const open = (await view({cookie: elena}, {op: 'room.open', input: {token: X.links.elena, share: X.shares[0]}})).result
  assert.deepEqual(open.items.map(i => i.name).sort(), ['CMC plan', 'Deck']); assert.deepEqual(open.locked, []); assert.equal(open.cda, null)
  // A colleague: same organisation, same domain, where allowed; their own share with the same end date.
  await assert.rejects(view({cookie: elena}, {op: 'colleague.add', input: {token: X.links.elena, share: X.shares[0], firstName: 'Sara', lastName: 'Lind', email: 'sara@gmail.example'}}), /Use an @np-pair.example address/)
  const col = (await view({cookie: elena}, {op: 'colleague.add', input: {token: X.links.elena, share: X.shares[0], firstName: 'Sara', lastName: 'Lind', email: 'sara@np-pair.example', title: 'Analyst'}})).result
  assert.equal(col.until, W.addDays(W.today, 30))
  const [added] = (await pg.query("SELECT context FROM fundraise.mail WHERE workspace_id=$1 AND template='colleagueAdded'", [X.w])).rows
  const sara = await W.signIn(added.context.link.split('/r/')[1])
  const theirs = (await view({cookie: sara}, {op: 'room.open', input: {token: added.context.link.split('/r/')[1], share: col.share}})).result
  assert.deepEqual(theirs.items.map(i => i.name).sort(), ['CMC plan', 'Deck'])
  // Questions are private: Sara sees Elena's (they are colleagues); Ravi does not.
  await view({cookie: elena}, {op: 'ask', input: {token: X.links.elena, share: X.shares[0], document: X.deck, text: 'Is the deck current?'}})
  assert.equal((await view({cookie: sara}, {op: 'room.open', input: {share: col.share, workspace: X.w}})).result.questions.length, 1)
  const ravi = await W.signIn(X.links.ravi)
  assert.equal((await view({cookie: ravi}, {op: 'room.open', input: {token: X.links.ravi, share: X.shares[1]}})).result.questions.length, 0)
  assert.equal((await pg.query("SELECT count(*) AS n FROM fundraise.mail WHERE workspace_id=$1 AND template='questionReceipt'", [X.w])).rows[0].n, 1)
  assert.equal((await pg.query("SELECT count(*) AS n FROM fundraise.mail WHERE workspace_id=$1 AND template='teamQuestion'", [X.w])).rows[0].n, 1)
  // Rooms where colleagues are not allowed refuse them.
  const Z = await W.roomWorld('nocol', {colleagues: false})
  const z = await W.signIn(Z.links.elena)
  await assert.rejects(view({cookie: z}, {op: 'colleague.add', input: {token: Z.links.elena, share: Z.shares[0], firstName: 'A', email: 'a@np-nocol.example'}}), /does not take colleagues/)
})

test('view only refuses a download ticket; time grows with heartbeats only, and stops after 30 minutes away; stamped downloads are noted', async () => {
  const X = await W.roomWorld('time'), {view, run, req, pg} = W
  const D = await run(X.u, {op: 'bootstrap', workspace: X.w})
  await run(X.u, req(X.w, 'room.save', {room: X.room, item: {doc: X.deck, download: false}}, {revision: D.rooms[0].revision}))
  const elena = await W.signIn(X.links.elena), base = {token: X.links.elena, share: X.shares[0], document: X.deck}
  await assert.rejects(view({cookie: elena}, {op: 'doc.download', input: base}), /view only/)
  const v = (await view({cookie: elena}, {op: 'doc.view', input: base})).result
  assert.ok(v.ticket); assert.match(v.watermark, /^Elena Marsh · elena@np-time.example · /)
  // Heartbeats: at most 15 s each; nothing after a gap of more than 30 minutes.
  await pg.query("UPDATE fundraise.view SET last_at=now()-interval '20 seconds' WHERE id=$1", [v.view])
  assert.equal((await view({cookie: elena}, {op: 'doc.heartbeat', input: {token: X.links.elena, view: v.view}})).result.seconds, 15)
  await pg.query("UPDATE fundraise.view SET last_at=now()-interval '8 seconds' WHERE id=$1", [v.view])
  assert.equal((await view({cookie: elena}, {op: 'doc.heartbeat', input: {token: X.links.elena, view: v.view}})).result.seconds, 23)
  await pg.query("UPDATE fundraise.view SET last_at=now()-interval '31 minutes' WHERE id=$1", [v.view])
  assert.equal((await view({cookie: elena}, {op: 'doc.heartbeat', input: {token: X.links.elena, view: v.view}})).result.seconds, 23)
  // Someone else cannot send heartbeats for this view.
  const ravi = await W.signIn(X.links.ravi)
  await assert.rejects(view({cookie: ravi}, {op: 'doc.heartbeat', input: {token: X.links.ravi, view: v.view}}), e => e.status === 404)
  // Downloads are allowed again and stamped (the room has a watermark); the team sees the time and the download.
  await run(X.u, req(X.w, 'room.save', {room: X.room, item: {doc: X.deck, download: true}}, {revision: D.rooms[0].revision + 1}))
  const dl = (await view({cookie: elena}, {op: 'doc.download', input: base})).result
  assert.ok(dl.ticket)
  const after = await run(X.u, {op: 'bootstrap', workspace: X.w})
  assert.deepEqual(after.views.filter(x => x[0] === X.shares[0]).map(x => x[3]), [23])
  assert.equal(after.downloads.filter(x => x[0] === X.shares[0]).length, 1)
  assert.equal((await pg.query('SELECT stamped FROM fundraise.download WHERE share_id=$1', [X.shares[0]])).rows[0].stamped, true)
})

test('revoked, ended, closed and archived give 410 with the sharer’s name; the account mode needs the matching email; updates open by link and session', async () => {
  const X = await W.roomWorld('ended'), {view, run, req, pg} = W
  const elena = await W.signIn(X.links.elena), ravi = await W.signIn(X.links.ravi), sophie = await W.signIn(X.links.sophie)
  await run(X.u, req(X.w, 'access.revoke', {share: X.shares[0]}))
  await assert.rejects(view({cookie: elena}, {op: 'room.open', input: {token: X.links.elena, share: X.shares[0]}}), e => e.status === 410 && e.sharer === 'Ended Example' && /Ask Ended Example/.test(e.message))
  await pg.query('UPDATE fundraise.share SET ends_on=$2 WHERE id=$1', [X.shares[1], W.addDays(W.today, -1)])
  await assert.rejects(view({cookie: ravi}, {op: 'room.open', input: {token: X.links.ravi, share: X.shares[1]}}), e => e.status === 410)
  // Access lasts through its end date (end of day, UTC).
  await pg.query('UPDATE fundraise.share SET ends_on=$2 WHERE id=$1', [X.shares[1], W.today])
  assert.ok((await view({cookie: ravi}, {op: 'room.open', input: {token: X.links.ravi, share: X.shares[1]}})).result)
  await run(X.u, req(X.w, 'contact.archive', {contact: X.sophie}))
  await assert.rejects(view({cookie: sophie}, {op: 'room.open', input: {token: X.links.sophie, share: X.shares[2]}}), e => e.status === 410)
  await run(X.u, req(X.w, 'room.close', {room: X.room, email: false}))
  await assert.rejects(view({cookie: ravi}, {op: 'room.open', input: {token: X.links.ravi, share: X.shares[1]}}), e => e.status === 410)
  // Account mode: a TrialAgents sign-in counts only with the email the link was sent to.
  const Y = await W.roomWorld('account')
  await assert.rejects(view({account: {id: 'acct:1', email: 'someone@else.example'}}, {op: 'room.open', input: {token: Y.links.elena, share: Y.shares[0]}}), e => e.status === 401 || e.status === 404)
  const ok = await view({account: {id: 'acct:2', email: 'Elena@np-account.example'}}, {op: 'room.open', input: {token: Y.links.elena, share: Y.shares[0]}})
  assert.equal(ok.result.name, 'Series A diligence')
  assert.equal((await view({account: {id: 'acct:2', email: 'elena@np-account.example'}}, {op: 'link', input: {token: Y.links.elena}})).result.signedIn, true)
  // Updates: by session; by the link alone only when Settings › App allows it; revoked gives 410.
  const up = (await run(Y.u, req(Y.w, 'update.save', {title: 'Q1 update', body: '<p>Hello <b>investors</b></p>', files: [{doc: Y.deck}]}))).id
  await run(Y.u, req(Y.w, 'update.send', {update: up, audience: {contacts: [Y.elena, Y.ravi]}, message: 'Our update'}))
  const links = Object.fromEntries((await pg.query("SELECT recipient,context FROM fundraise.mail WHERE workspace_id=$1 AND template='updateShared'", [Y.w])).rows.map(m => [m.recipient.split('@')[0], m.context.link.split('/r/')[1]]))
  await assert.rejects(view({}, {op: 'update.open', input: {token: links.ravi}}), e => e.status === 401)
  const r2 = await W.signIn(links.ravi)
  const u = (await view({cookie: r2}, {op: 'update.open', input: {token: links.ravi}})).result
  assert.equal(u.body, '<p>Hello <b>investors</b></p>'); assert.equal(u.files[0].name, 'Deck')
  assert.ok((await view({cookie: r2}, {op: 'update.file', input: {token: links.ravi, document: Y.deck, purpose: 'view'}})).result.ticket)
  await run(Y.u, req(Y.w, 'settings.save', {settings: {updateLinkOpens: true}}))
  assert.equal((await view({}, {op: 'update.open', input: {token: links.elena}})).result.title, 'Q1 update')
  const D = await run(Y.u, {op: 'bootstrap', workspace: Y.w})
  assert.equal(D.updates[0].recipients.filter(x => x[1]).length, 2)
  await run(Y.u, req(Y.w, 'update.revoke', {update: up, contact: Y.elena}))
  await assert.rejects(view({}, {op: 'update.open', input: {token: links.elena}}), e => e.status === 410)
  // The person's page lists the rooms still open and the updates not revoked.
  const page = (await view({cookie: r2}, {op: 'open', input: {token: links.ravi}})).result
  assert.equal(page.rooms.length, 1); assert.equal(page.updates.length, 1)
})
