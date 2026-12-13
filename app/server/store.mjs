// TrialAgents Fundraise store: every team operation, from the web app or (later) Claude and ChatGPT, goes through
// fundraise(db).execute(user, request, source). Copied from TrialAgents Feasibility, whose pattern follows Pipeline: one
// transaction per call, membership and role checks first, write requests carry a UUID requestId with a receipt for safe
// retries, edits to drafts, rooms and settings carry the revision they were based on, every change writes an audit row
// in the same transaction, and email goes to the outbox in the same transaction (mail.mjs delivers it).
// What emails a contact is checked in one place (emailsContact below), for the example data and the plan.
import {createHash, createHmac, randomBytes, randomUUID} from 'node:crypto'
import * as R from './rules.mjs'
import {snapshot, page, holderOf, accessOfRows, openAccess, orgOf, contactOf, updateOf, questionOf, shareOf, cdaOf} from './model.mjs'
import {seedExample} from './example.mjs'
import {ticket, viewableType} from './files.mjs'
const {check, uuid, title, text, AX, AU} = R

// Records an assistant makes carry its name; its panel ("<assistant> workspace") is the person clicking.
export const ASSISTANTS = ['ChatGPT', 'Claude']
export const hash = value => createHash('sha256').update(value).digest('hex')
const json = JSON.stringify
export const person = u => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.name || u.email
export const paidPlan = w => !w.suspended && w.plan && w.paid_until && new Date(w.paid_until) > new Date() ? w.plan : 'free'
export const one = async (q, s, p) => (await q(s, p))[0]
export const day = d => d ? new Date(typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) ? d + 'T00:00:00Z' : d).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}) : ''
export const plural = (n, word, words) => n + ' ' + (n === 1 ? word : (words || word + 's'))
const ts = v => v ? new Date(v).toISOString() : null
const nameOf = c => [c.firstName ?? c.body?.firstName, c.lastName ?? c.body?.lastName].filter(Boolean).join(' ')
const shortId = () => randomBytes(5).toString('hex')
export const PLAN_TEXT = 'Sending email to contacts is not included in this workspace’s plan.'
export const EXAMPLE_TEXT = 'The example data never emails anyone. Add your own investors and rooms to share and send.'

// Links. The token in an emailed link is derived from a server secret and a nonce, and only its sha256 digest is stored, so
// the database alone never holds a working link; the server can still write the link into the heads-ups it schedules
// later. 24 bytes, 192 bits. A re-share draws a new nonce, so earlier links stop working.
export const linkToken = (secret, w, kind, id, nonce) => createHmac('sha256', secret).update(['fundraise-link-v1', w, kind, id, nonce].join(':')).digest().subarray(0, 24).toString('base64url')
export const DEV_SECRET = 'fundraise-development-only'

export async function audit(q, w, u, source, action, target, details = {}, refs = {}) {
  await q('INSERT INTO fundraise.audit(workspace_id,actor,actor_name,source,action,target,organisation_id,contact_id,room_id,details,example) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [w, u.id, u.name ?? person(u), source, action, target ?? null, refs.org ?? null, refs.contact ?? null, refs.room ?? null, json(details), Boolean(refs.example)])
}
export async function queueMail(q, w, row) {
  // The example data never emails anyone, whichever path reaches it: a room or update of the team's own sent to an example
  // segment, organisation or contact is refused here, and the whole operation rolls back with it.
  if (row.contact && (await q('SELECT example FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, row.contact]))[0]?.example) throw Object.assign(new Error(EXAMPLE_TEXT), {status: 409})
  await q(`INSERT INTO fundraise.mail(id,workspace_id,template,recipient,context,dedupe,category,user_id,share_id,update_id,contact_id,room_id,organisation_id,token,invitation_id,automatic,due_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,coalesce($17::timestamptz,now())) ON CONFLICT(dedupe) DO NOTHING`,
    [randomUUID(), w, row.template, row.to, json(row.context), row.dedupe ?? randomUUID(), row.category ?? null, row.userId ?? null, row.share ?? null, row.update ?? null,
      row.contact ?? null, row.room ?? null, row.org ?? null, row.token ?? null, row.invitation ?? null, Boolean(row.automatic), row.due ?? null])
}

const sqlMember = `SELECT w.*,m.role,m.preferences,m.email AS member_email FROM fundraise.workspace w JOIN fundraise.member m ON m.workspace_id=w.id WHERE w.id=$1 AND m.user_id=$2`
// Invited members lose access while the plan is not active; the owner always keeps it.
async function membership(q, w, u, lock = false) {
  check(uuid(w), 'Invalid workspace')
  const m = await one(q, sqlMember + (lock ? ' FOR UPDATE OF w' : ''), [w, u.id])
  check(m && (m.role === 'owner' || paidPlan(m) === 'premium'), 'Workspace access unavailable', 403)
  return m
}
async function ensureHome(q, u, source, opts) {
  const inserted = await one(q, 'INSERT INTO fundraise.workspace(id,owner_id,title,settings) VALUES($1,$2,$3,$4) ON CONFLICT(owner_id) DO NOTHING RETURNING id', [randomUUID(), u.id, person(u), json(R.DEFAULT_SETTINGS)])
  if (inserted) {
    await q("INSERT INTO fundraise.member(workspace_id,user_id,email,display_name,role) VALUES($1,$2,$3,$4,'owner')", [inserted.id, u.id, u.email.toLowerCase(), person(u)])
    await audit(q, inserted.id, u, source, 'workspace.created', inserted.id)
    // New workspaces start with the example data; existing ones are never seeded again. Seeding is automatic, so Intel's
    // Admin counts leave it out (source 'system').
    await seedExample(q, inserted.id, u, {today: R.today(opts.now?.() ?? new Date()), assistant: String(source).startsWith('ChatGPT') ? 'ChatGPT' : 'Claude'})
    await audit(q, inserted.id, u, 'system', 'example.created', inserted.id, {}, {example: true})
  }
  return inserted?.id ?? (await one(q, 'SELECT id FROM fundraise.workspace WHERE owner_id=$1', [u.id])).id
}

const readOps = new Set(['bootstrap', 'list.more', 'file.ticket', 'organisation.read', 'contact.read', 'update.read', 'room.read', 'activity.list', 'activity.latest', 'document.ticket',
  'screen.save', 'screen.read', 'logs', 'team.list', 'billing.checkout', 'billing.portal', 'upload.check'])
const ownerOps = new Set(['settings.save', 'example.remove', 'team.invite', 'team.revoke', 'team.member', 'team.list', 'billing.checkout', 'billing.portal'])
const anyMemberOps = new Set(['bootstrap', 'list.more', 'file.ticket', 'organisation.read', 'contact.read', 'update.read', 'room.read', 'activity.list', 'activity.latest', 'document.ticket',
  'screen.save', 'screen.read', 'logs', 'preferences.save'])
// Everything that emails a contact, in one place: always for these, and for the others whenever they are asked to email.
const SEND_OPS = new Set(['update.send', 'room.share', 'room.remind', 'room.notify', 'question.answer'])
export function emailsContact(op, input) {
  if (SEND_OPS.has(op)) return true
  if (['access.extend', 'room.close', 'room.reopen'].includes(op)) return input.email !== false
  if (['access.revoke', 'cda.final'].includes(op)) return input.email === true
  return false
}
export const SEND_OPERATIONS = [...SEND_OPS, 'access.extend', 'room.close', 'room.reopen', 'access.revoke', 'cda.final']

// account: the host's own account records ({read(user), save(user, input), support(user, message)}).
// secret keys links; contextKey signs file tickets; storageLimit is the per-file limit of the current storage.
export function fundraise(db, {origin = 'https://fundraise.trialagents.com', billing, account, secret = DEV_SECRET, contextKey = DEV_SECRET + '-files', storageLimit = R.PG_FILE_BYTES, now: clock = () => new Date()} = {}) {
  const viewerLink = token => origin + '/r/' + token
  const appLink = (w, hashPart) => origin + '/?workspace=' + w + (hashPart ? '#' + hashPart : '')

  return async function execute(user, request, source = 'web') {
    check(user?.id && user.email, 'Sign in to Fundraise', 401)
    check(request && typeof request.op === 'string', 'Invalid request')
    const {op, input = {}} = request
    check(input && typeof input === 'object' && !Array.isArray(input), 'Invalid input')
    if (op === 'account.read' || op === 'account.save' || op === 'support.send') {
      check(account, 'Change your account on the website', 503)
      if (op === 'account.read') return account.read(user)
      if (op === 'account.save') {
        const f = String(input.firstName ?? '').trim(), l = String(input.lastName ?? '').trim(), org = String(input.organization ?? '').trim()
        check(f && l && f.length <= 80 && l.length <= 80, 'Enter your first and last name')
        check(org.length <= 160, 'Enter an organization name of up to 160 characters')
        return account.save(user, {firstName: f, lastName: l, organization: org})
      }
      const message = String(input.message ?? '').trim()
      check(message && message.length <= 5000, 'Write your message (up to 5,000 characters)')
      await account.support(user, message); return {sent: true}
    }
    return db.transaction(async q => {
      if (op === 'team.accept') return accept(q, user, input, source)
      const w = request.workspace || (op === 'bootstrap' && await ensureHome(q, user, source, {now: clock}))
      const write = !readOps.has(op)
      const m = await membership(q, w, user, write || op.startsWith('billing.'))
      if (ownerOps.has(op)) check(m.role === 'owner', 'Workspace owner required', 403)
      else if (!anyMemberOps.has(op)) check(m.role !== 'reader', 'Read-only workspace access', 403)
      const plan = paidPlan(m), settings = R.settings({...R.DEFAULT_SETTINGS, ...m.settings})
      const me = {id: user.id, name: person(user), email: user.email}
      const sender = {org: m.org_name || person(user), user: person(user), userEmail: user.email}
      const now = clock(), today = R.today(now)
      const A = (action, target, details, refs) => audit(q, w, me, source, action, target, details, refs)

      // Loaders shared by the operations below. Each refuses what is not in this workspace.
      const load = async (table, id, what, lock = true) => {
        check(uuid(id), 'Invalid ' + what)
        const row = await one(q, 'SELECT * FROM fundraise.' + table + ' WHERE workspace_id=$1 AND id=$2' + (lock && write ? ' FOR UPDATE' : ''), [w, id])
        check(row, what[0].toUpperCase() + what.slice(1) + ' unavailable', 404); return row
      }
      const org = id => load('organisation', id, 'organisation')
      const contact = id => load('contact', id, 'contact')
      const room = id => load('room', id, 'room')
      const doc = async id => { const d = await load('document', id, 'document'); check(!d.removed_at, 'Document unavailable', 404); return d }
      const upd = id => load('investor_update', id, 'update')
      const share = id => load('share', id, 'share')
      const segment = id => load('segment', id, 'segment')
      const fileRow = async id => { check(uuid(id), 'Invalid file'); const f = await one(q, 'SELECT * FROM fundraise.file WHERE workspace_id=$1 AND id=$2', [w, id]); check(f, 'Upload the file first', 404); return f }
      const items = async r => q('SELECT * FROM fundraise.room_item WHERE workspace_id=$1 AND room_id=$2 ORDER BY position', [w, r.id])
      const cdaRow = async h => one(q, 'SELECT * FROM fundraise.cda WHERE workspace_id=$1 AND holder=$2' + (write ? ' FOR UPDATE' : ''), [w, h])
      const docType = async documentId => (await one(q, 'SELECT f.type FROM fundraise.document d JOIN fundraise.document_version v ON v.workspace_id=d.workspace_id AND v.document_id=d.id AND v.n=d.current_version JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE d.workspace_id=$1 AND d.id=$2', [w, documentId]))?.type
      const accessOf = async (s, r, its, c) => {
        r ??= await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id]); its ??= await items(r)
        c ??= await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, s.contact_id])
        return accessOfRows({room: r, items: its, share: s, contact: c, cda: await one(q, 'SELECT * FROM fundraise.cda WHERE workspace_id=$1 AND holder=$2', [w, holderOf(c)]), today})
      }
      const memberRows = () => q('SELECT user_id,email,display_name,role,preferences FROM fundraise.member WHERE workspace_id=$1', [w])
      const futureDate = (d, what = 'The end date') => { check(R.isoDate(d), what + ' is a date such as 2027-01-31'); check(d > today, what + ' must be after today'); return d }
      const exampleText = x => check(!x, EXAMPLE_TEXT, 409)

      // Email. The example data never emails anyone, whatever path queues a row.
      const mail = async (row, example) => { if (!example) await queueMail(q, w, row) }
      const contactCtx = (c, extra = {}) => ({...sender, contact: nameOf(c.body), contactOrg: '', ...extra})
      const shareLink = s => viewerLink(linkToken(secret, w, 'share', s.id, s.nonce))
      const roomCtx = async (r, s, c, extra = {}) => {
        const its = await items(r), waits = r.cda_document && its.some(i => i.wait_for_cda)
        const a = await accessOf(s, r, its, c)
        return contactCtx(c, {room: r.name, until: day(s.ends_on), cda: waits ? (a === 'CDA pending' ? 'Sign our CDA first; ' + plural(its.filter(i => i.wait_for_cda).length, 'document') + ' open once it is final' : 'Final · everything is open to you') : '',
          link: shareLink(s), ...extra})
      }
      const mailShare = async (template, r, s, extra = {}, opts = {}) => {
        const c = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, s.contact_id])
        if (!c?.body.email || c.archived_at) return false
        await mail({template, to: c.body.email, context: await roomCtx(r, s, c, extra), share: s.id, contact: c.id, room: r.id, org: c.organisation_id, token: opts.token === false ? null : s.token,
          automatic: opts.automatic, due: opts.due, dedupe: opts.dedupe}, r.example || s.example)
        return true
      }
      // Team emails go to each member who keeps the category on (checked again when sent); rooms have no owners.
      const mailTeam = async (template, category, context, {only, dedupe, due, automatic, example, room: rid, org: oid} = {}) => {
        for (const x of await memberRows()) {
          if (only && x.user_id !== only) continue
          await mail({template, to: x.email, userId: x.user_id, category, context: {...sender, ...context}, room: rid, org: oid, due, automatic, dedupe: dedupe && dedupe + ':' + x.user_id}, example)
        }
      }
      // Scheduled email of one share: heads-ups 3 days and 1 day before its end date at 08:00 UTC, and the team's Access
      // ended the day after (one per room and day). Queued rows are replaced, so a moved end date reschedules them; a
      // heads-up whose date has passed is not queued.
      const schedule = async (s, r) => {
        await q("DELETE FROM fundraise.mail WHERE workspace_id=$1 AND share_id=$2 AND sent_at IS NULL AND template='accessEnding'", [w, s.id])
        const open = !s.revoked_at && !s.closed_at && !r.closed_at && R.dayOf(s.ends_on) >= today
        if (!open) return
        const ends = R.dayOf(s.ends_on)
        for (const n of R.HEADS_UP_DAYS) {
          const due = R.headsUpAt(ends, n)
          if (due > now) await mailShare('accessEnding', r, s, {automatic: true, days: n, until_on: ends}, {automatic: true, due, dedupe: 'ending:' + s.id + ':' + ends + ':' + n})
        }
        const after = new Date(R.addDays(ends, 1) + 'T08:00:00Z')
        await mailTeam('teamAccessEnded', 'accessEnded', {room: r.name, roomId: r.id, date: ends, items: [], link: appLink(w, 'room/' + r.id + '/people'), automatic: true},
          {dedupe: 'ended:' + r.id + ':' + ends, due: after, automatic: true, example: r.example, room: r.id})
      }
      // The CDA reminder: cdaRemindDays after the holder's CDA was first sent, while it is neither returned nor final, to each of
      // its contacts with an open share in a room whose documents wait.
      const scheduleCda = async h => {
        await q("DELETE FROM fundraise.mail WHERE workspace_id=$1 AND sent_at IS NULL AND template='roomCdaReminder' AND context->>'holder'=$2", [w, h])
        const x = await one(q, 'SELECT * FROM fundraise.cda WHERE workspace_id=$1 AND holder=$2', [w, h])
        if (!x || !x.sent_at || x.returned || x.final || !settings.cdaRemindDays) return
        const due = new Date(new Date(x.sent_at).getTime() + settings.cdaRemindDays * 86400000)
        if (due <= now) return
        const shares = await q(`SELECT s.* FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id JOIN fundraise.room r ON r.workspace_id=s.workspace_id AND r.id=s.room_id
          WHERE s.workspace_id=$1 AND (CASE WHEN c.organisation_id IS NULL THEN 'c:'||c.id ELSE 'o:'||c.organisation_id END)=$2 AND r.cda_document IS NOT NULL AND s.revoked_at IS NULL AND s.closed_at IS NULL AND r.closed_at IS NULL`, [w, h])
        for (const s of shares) {
          const r = await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id])
          if (!(await items(r)).some(i => i.wait_for_cda)) continue
          await mailShare('roomCdaReminder', r, s, {automatic: true, holder: h}, {automatic: true, due, dedupe: 'cda:' + s.id + ':' + due.toISOString().slice(0, 10)})
        }
      }
      const scheduleNextStep = async o => {
        await q("DELETE FROM fundraise.mail WHERE workspace_id=$1 AND organisation_id=$2 AND template='teamNextStep' AND sent_at IS NULL", [w, o.id])
        const n = o.next_step
        if (!n?.date || !o.owner || o.archived_at) return
        const due = new Date(n.date + 'T08:00:00Z')
        if (due <= now) return
        await mailTeam('teamNextStep', 'nextStep', {step: n.text, contactOrg: o.body.name, date: n.date, link: appLink(w, 'org/' + o.id), automatic: true},
          {only: o.owner, dedupe: 'next:' + o.id + ':' + n.date + ':' + hash(n.text).slice(0, 8), due, automatic: true, example: o.example, org: o.id})
      }

      // The list, for audiences: every contact (id, organisation, email, archived) and every segment with its members.
      const audienceModel = async () => {
        const contacts = (await q('SELECT id,organisation_id,body,archived_at FROM fundraise.contact WHERE workspace_id=$1', [w])).map(c => ({id: c.id, org: c.organisation_id || '', email: c.body.email || '', archived: Boolean(c.archived_at), first: c.body.firstName, last: c.body.lastName}))
        const segs = await q('SELECT id FROM fundraise.segment WHERE workspace_id=$1', [w]), mem = await q('SELECT * FROM fundraise.segment_member WHERE workspace_id=$1', [w])
        return {contacts, segments: segs.map(g => ({id: g.id, members: mem.filter(x => x.segment_id === g.id).map(x => x.organisation_id ? {org: x.organisation_id, excluded: x.excluded} : {contact: x.contact_id})}))}
      }
      const resolve = async aud => AU.recipientsOf(await audienceModel(), aud)

      // Status options: created by name when they do not exist (status.set, the add panel, imports).
      const listKey = kind => ({org: 'orgStatuses', contact: 'contactStatuses', label: 'labels', update: 'updateStatuses'})[kind]
      const ensureOptions = async (kind, names) => {
        const k = listKey(kind), list = [...settings[k]], idsOut = []
        for (const v of names) {
          check(typeof v === 'string' && v.trim().length && v.length <= 64, 'Invalid status')
          const hit = list.find(o => o.id === v) || list.find(o => o.name.toLowerCase() === v.trim().toLowerCase())
          if (hit) { idsOut.push(hit.id); continue }
          check(list.length < (kind === 'label' ? R.LIMITS.labels : R.LIMITS.statuses), 'A list has up to ' + (kind === 'label' ? R.LIMITS.labels : R.LIMITS.statuses) + ' options')
          check(v.trim().length <= 60, 'A name has up to 60 characters')
          const o = {id: ({label: 'l', org: 'os', contact: 'cs', update: 'us'})[kind] + shortId(), name: v.trim(), colour: R.freeColour(list)}
          list.push(o); idsOut.push(o.id)
          await A(kind === 'label' ? 'label.created' : 'status.created', o.id, {kind, name: o.name})
        }
        if (list.length !== settings[k].length) { settings[k] = list; await q('UPDATE fundraise.workspace SET settings=$2 WHERE id=$1', [w, json(settings)]) }
        return idsOut
      }

      // Segments: membership rules (SCOPE › Segments).
      const joinSegment = async (g, kind, id, excluded = []) => {
        if (kind === 'org') {
          const contactsOf = (await q('SELECT id FROM fundraise.contact WHERE workspace_id=$1 AND organisation_id=$2', [w, id])).map(r => r.id)
          await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2 AND (organisation_id=$3 OR contact_id=ANY($4::uuid[]))', [w, g.id, id, contactsOf])
          await q('INSERT INTO fundraise.segment_member(workspace_id,segment_id,organisation_id,excluded) VALUES($1,$2,$3,$4)', [w, g.id, id, json(excluded.filter(x => contactsOf.includes(x)))])
          return
        }
        const c = await contact(id)
        const m = c.organisation_id && await one(q, 'SELECT * FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2 AND organisation_id=$3', [w, g.id, c.organisation_id])
        if (m) { if (m.excluded.includes(id)) await q('UPDATE fundraise.segment_member SET excluded=$4 WHERE workspace_id=$1 AND segment_id=$2 AND organisation_id=$3', [w, g.id, c.organisation_id, json(m.excluded.filter(x => x !== id))]); return }
        await q('INSERT INTO fundraise.segment_member(workspace_id,segment_id,contact_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [w, g.id, id])
      }
      const leaveSegment = async (g, kind, id) => {
        if (kind === 'org') { await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2 AND organisation_id=$3', [w, g.id, id]); return }
        const direct = await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2 AND contact_id=$3 RETURNING 1', [w, g.id, id])
        if (direct.length) return
        const c = await contact(id)
        const m = c.organisation_id && await one(q, 'SELECT * FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2 AND organisation_id=$3', [w, g.id, c.organisation_id])
        if (m && !m.excluded.includes(id)) await q('UPDATE fundraise.segment_member SET excluded=$4 WHERE workspace_id=$1 AND segment_id=$2 AND organisation_id=$3', [w, g.id, c.organisation_id, json([...m.excluded, id])])
      }
      const segmentByName = async (name, create) => {
        check(title(name, 80), 'Name the segment')
        const hit = await one(q, 'SELECT * FROM fundraise.segment WHERE workspace_id=$1 AND lower(name)=lower($2)', [w, name.trim()])
        if (hit || !create) return hit
        check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.segment WHERE workspace_id=$1', [w])).n < R.LIMITS.segments, 'A workspace has up to ' + R.LIMITS.segments + ' segments')
        const id = randomUUID()
        await q('INSERT INTO fundraise.segment(workspace_id,id,name) VALUES($1,$2,$3)', [w, id, name.trim()])
        await A('segment.created', id, {name: name.trim()})
        return {id, name: name.trim()}
      }
      const mergeSegment = async (g, into) => {
        for (const x of await q('SELECT * FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2', [w, g.id])) {
          if (x.organisation_id) { if (!(await one(q, 'SELECT 1 FROM fundraise.segment_member WHERE workspace_id=$1 AND segment_id=$2 AND organisation_id=$3', [w, into.id, x.organisation_id]))) await joinSegment(into, 'org', x.organisation_id, x.excluded) }
          else await joinSegment(into, 'contact', x.contact_id)
        }
        await q('DELETE FROM fundraise.segment WHERE workspace_id=$1 AND id=$2', [w, g.id])
      }

      // Rooms: the invariant on files that cannot be viewed online (SCOPE › Downloads).
      const offlineCheck = async (docIds, allow) => {
        const off = []
        for (const id of docIds) { const t = await docType(id); if (!viewableType(t)) off.push((await doc(id)).name) }
        check(!off.length || allow, off.join(', ') + (off.length > 1 ? ' can’t be viewed online, so nobody could open them' : ' can’t be viewed online, so nobody could open it') +
          '. Tick “Let people download files that can’t be viewed online”, upload a PDF version, or leave ' + (off.length > 1 ? 'them' : 'it') + ' out.', 422, {code: 'not_viewable', files: off})
      }
      const cdaWaitedFor = async h => {
        // Open shares of this holder that are CDA pending now.
        const shares = await q(`SELECT s.* FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id WHERE s.workspace_id=$1 AND (CASE WHEN c.organisation_id IS NULL THEN 'c:'||c.id ELSE 'o:'||c.organisation_id END)=$2`, [w, h])
        const out = []
        for (const s of shares) if (await accessOf(s) === 'CDA pending') out.push(s)
        return out
      }
      const holderName = async h => h.startsWith('o:') ? (await org(h.slice(2))).body.name : nameOf((await contact(h.slice(2))).body)
      const holderInput = () => {
        check(Boolean(input.organisation) !== Boolean(input.contact), 'Name the organisation, or the individual contact')
        return input.organisation ? 'o:' + input.organisation : 'c:' + input.contact
      }
      const holderCheck = async h => {
        if (h.startsWith('o:')) return org(h.slice(2))
        const c = await contact(h.slice(2)); check(!c.organisation_id, nameOf(c.body) + '’s CDA is their organisation’s', 409); return c
      }
      // The CDAs folder, made the first time a signed copy is kept.
      const cdaFolder = async () => {
        const f = await one(q, "SELECT id FROM fundraise.folder WHERE workspace_id=$1 AND system='cdas'", [w])
        if (f) return f.id
        const id = randomUUID()
        await q("INSERT INTO fundraise.folder(workspace_id,id,name,system,position) VALUES($1,$2,'CDAs','cdas',1000)", [w, id])
        return id
      }
      const newDocument = async (folder, name, file, example = false) => {
        const id = randomUUID()
        await q('INSERT INTO fundraise.document(workspace_id,id,folder_id,name,example) VALUES($1,$2,$3,$4,$5)', [w, id, folder, name, example])
        await q('INSERT INTO fundraise.document_version(workspace_id,document_id,n,file_id,by_user,by_name) VALUES($1,$2,1,$3,$4,$5)', [w, id, file, me.id, me.name])
        return id
      }

      if (!write) {
        switch (op) {
          case 'bootstrap': {
            const memberships = await q('SELECT w.id,w.title,w.org_name,m.role,w.plan,w.paid_until,w.suspended FROM fundraise.workspace w JOIN fundraise.member m ON w.id=m.workspace_id WHERE m.user_id=$1 ORDER BY w.title,w.id', [user.id])
            const snap = await snapshot(q, w, today)
            return {workspace: w, title: m.title, role: m.role, plan, orgName: m.org_name, company: m.org_name || m.title, example: m.example, settings, preferences: {...R.DEFAULT_PREFERENCES, ...m.preferences},
              user: me, limits: {file: storageLimit},
              billing: m.role === 'owner' ? {customer: Boolean(m.customer), plan: m.plan, paidThrough: ts(m.paid_until), suspended: m.suspended} : undefined,
              workspaces: memberships.filter(x => x.role === 'owner' || paidPlan(x) === 'premium').map(x => ({id: x.id, title: x.org_name || x.title, role: x.role})),
              members: await q('SELECT user_id AS id,display_name AS name,email,role FROM fundraise.member WHERE workspace_id=$1 ORDER BY display_name', [w]),
              ...snap}
          }
          // The next page of a list bootstrap returned in part.
          case 'list.more': {
            check(['orgs', 'contacts'].includes(input.list) && Number.isInteger(input.offset) && input.offset >= 0, 'Invalid page')
            return page(q, w, input.list, input.offset)
          }
          case 'organisation.read': case 'contact.read': {
            const isOrg = op === 'organisation.read', rec = isOrg ? await org(input.organisation) : await contact(input.contact)
            const log = await q(`SELECT id::text,actor_name,source,action,details,happened_at FROM fundraise.audit WHERE workspace_id=$1 AND ${isOrg ? 'organisation_id' : 'contact_id'}=$2 ORDER BY id DESC LIMIT 200`, [w, rec.id])
            return {...(isOrg ? orgOf(rec) : contactOf(rec)), notes: (rec.notes || []).map(n => ({text: n.text, by: n.by, date: R.dayOf(n.at)})), log: log.map(e => ({...e, happened_at: ts(e.happened_at)}))}
          }
          case 'update.read': {
            const u = await upd(input.update)
            const rec = await q('SELECT update_id,contact_id,opened_at,revoked_at,sent_at FROM fundraise.update_recipient WHERE workspace_id=$1 AND update_id=$2 ORDER BY sent_at,contact_id', [w, u.id])
            return {...updateOf(u, rec), body: u.body, notes: u.notes}
          }
          case 'room.read': {
            const r = await room(input.room)
            return {room: r.id, questions: (await q('SELECT * FROM fundraise.question WHERE workspace_id=$1 AND room_id=$2 ORDER BY at', [w, r.id])).map(questionOf),
              shares: (await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2', [w, r.id])).map(shareOf)}
          }
          // Views and downloads, filtered, 50 a page, newest first.
          case 'activity.list': {
            for (const k of ['organisation', 'contact', 'room', 'document']) check(!input[k] || uuid(input[k]), 'Invalid filter')
            for (const k of ['from', 'to']) check(!input[k] || R.isoDate(input[k]), 'Dates are like 2026-12-31')
            const pg = Number.isInteger(input.page) && input.page > 0 ? input.page : 1
            const rows = await q(`SELECT * FROM (
              SELECT 'view' AS kind,v.share_id,v.update_id,v.contact_id,v.document_id,v.version,v.started_at AS at,v.seconds FROM fundraise.view v WHERE v.workspace_id=$1
              UNION ALL SELECT 'download',d.share_id,d.update_id,d.contact_id,d.document_id,d.version,d.at,0 FROM fundraise.download d WHERE d.workspace_id=$1) x
              LEFT JOIN fundraise.contact c ON c.workspace_id=$1 AND c.id=x.contact_id
              LEFT JOIN fundraise.share s ON s.workspace_id=$1 AND s.id=x.share_id
              WHERE ($2::uuid IS NULL OR c.organisation_id=$2) AND ($3::uuid IS NULL OR x.contact_id=$3) AND ($4::uuid IS NULL OR s.room_id=$4) AND ($5::uuid IS NULL OR x.document_id=$5)
              AND ($6::date IS NULL OR x.at>=$6::date) AND ($7::date IS NULL OR x.at<$7::date + 1) ORDER BY x.at DESC LIMIT 51 OFFSET $8`,
            [w, input.organisation || null, input.contact || null, input.room || null, input.document || null, input.from || null, input.to || null, (pg - 1) * 50])
            return {page: pg, more: rows.length > 50, entries: rows.slice(0, 50).map(x => ({kind: x.kind, share: x.share_id, update: x.update_id, contact: x.contact_id, document: x.document_id, version: x.version, at: ts(x.at), seconds: x.seconds}))}
          }
          // A short-lived ticket to view or download a document version (the team; any member).
          case 'document.ticket': {
            const d = await doc(input.document), n = input.version ?? d.current_version
            check(Number.isInteger(n) && n >= 1 && n <= d.current_version, 'Unknown version')
            const v = await one(q, 'SELECT v.*,f.type,f.name AS file_name FROM fundraise.document_version v JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE v.workspace_id=$1 AND v.document_id=$2 AND v.n=$3', [w, d.id, n])
            const purpose = input.purpose === 'view' ? 'view' : 'download'
            return {ticket: ticket(contextKey, {workspace: w, file: v.file_id, purpose, who: 'm:' + user.id, name: d.name}), type: v.type, name: d.name}
          }
          // Any other file of the workspace the team can see: an organisation's private files, files of questions and answers.
          case 'file.ticket': {
            const f = await fileRow(input.file)
            return {ticket: ticket(contextKey, {workspace: w, file: f.id, purpose: input.purpose === 'view' && viewableType(f.type) ? 'view' : 'download', who: 'm:' + user.id, name: f.name}), type: f.type, name: f.name}
          }
          case 'activity.latest': return {latest: (await one(q, 'SELECT max(id)::text AS id FROM fundraise.audit WHERE workspace_id=$1', [w]))?.id ?? '0'}
          // What an assistant panel shows, per person and panel, so the assistant can read the screen. Kept a day.
          case 'screen.save': {
            check(typeof input.instance === 'string' && /^[\w.-]{20,80}$/.test(input.instance), 'Invalid panel')
            const st = input.state
            check(st && typeof st === 'object' && !Array.isArray(st) && json(st).length <= R.LIMITS.screen, 'Invalid screen state')
            await q("DELETE FROM fundraise.screen WHERE user_id=$1 AND at<now()-interval '1 day'", [user.id])
            await q('INSERT INTO fundraise.screen(user_id,instance,workspace_id,state) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,instance) DO UPDATE SET workspace_id=excluded.workspace_id,state=excluded.state,at=now()',
              [user.id, input.instance, w, json(st)])
            return {}
          }
          case 'screen.read': {
            const r = await one(q, 'SELECT state,at FROM fundraise.screen WHERE user_id=$1 AND instance=$2 AND workspace_id=$3', [user.id, String(input.instance ?? ''), w])
            check(r, 'The panel has not reported its screen yet. Ask the user what they are looking at.', 404)
            return {...r.state, as_of: ts(r.at)}
          }
          // Settings › Logs: the team audit history, filtered, 10 entries a page. Entries about the example data are hidden
          // once it is deleted (they are kept: nobody deletes an entry).
          case 'logs': {
            const pg = Number.isInteger(input.page) && input.page > 0 ? input.page : 1
            const search = String(input.search ?? '').trim().slice(0, 200)
            for (const k of ['organisation', 'room']) check(!input[k] || uuid(input[k]), 'Invalid filter')
            for (const k of ['from', 'to']) check(!input[k] || R.isoDate(input[k]), 'Dates are like 2026-12-31')
            for (const k of ['member', 'source', 'action']) check(text(input[k], 200), 'Invalid filter')
            const where = `workspace_id=$1 AND ($2::uuid IS NULL OR organisation_id=$2) AND ($3::uuid IS NULL OR room_id=$3) AND ($4::text='' OR actor=$4 OR actor_name=$4) AND ($5::text='' OR source=$5)
              AND ($6::text='' OR action=$6 OR action LIKE $6 || '.%') AND ($7::date IS NULL OR happened_at>=$7::date) AND ($8::date IS NULL OR happened_at<$8::date + 1)
              AND ($9::text='' OR position(lower($9) in lower(concat_ws(' ',actor_name,source,action,target,details::text)))>0) AND (NOT example OR $10::boolean)`
            const params = [w, input.organisation || null, input.room || null, input.member || '', input.source || '', input.action || '', input.from || null, input.to || null, search, m.example]
            const total = (await one(q, 'SELECT count(*)::int AS n FROM fundraise.audit WHERE ' + where, params)).n
            const entries = await q(`SELECT id::text AS id,actor_name,source,action,target,organisation_id,contact_id,room_id,details,happened_at FROM fundraise.audit WHERE ${where} ORDER BY id DESC LIMIT 10 OFFSET $11`, [...params, (pg - 1) * 10])
            const facets = await one(q, `SELECT coalesce(jsonb_agg(DISTINCT actor_name),'[]') AS members,coalesce(jsonb_agg(DISTINCT source),'[]') AS sources,coalesce(jsonb_agg(DISTINCT action),'[]') AS actions FROM fundraise.audit WHERE workspace_id=$1 AND (NOT example OR $2::boolean)`, [w, m.example])
            return {entries: entries.map(e => ({...e, happened_at: ts(e.happened_at)})), total, page: pg, pages: Math.max(1, Math.ceil(total / 10)), facets}
          }
          case 'team.list': return {members: await q('SELECT user_id,email,display_name,role FROM fundraise.member WHERE workspace_id=$1 ORDER BY email', [w]),
            invitations: (await q('SELECT id,email,role,expires FROM fundraise.invitation WHERE workspace_id=$1 AND expires>now() ORDER BY email', [w])).map(i => ({...i, expires: ts(i.expires)}))}
          case 'billing.checkout': case 'billing.portal': check(billing, 'Billing unavailable', 503); return billing(q, m, user, op, input)
          // Before an upload: who may upload, and the limit.
          case 'upload.check': check(m.role !== 'reader', 'Read-only workspace access', 403); return {limit: storageLimit}
          default: check(false, 'Unknown operation')
        }
      }

      check(uuid(request.requestId), 'A write request ID is required')
      const fingerprint = hash(json([op, input, request.revision ?? null]))
      const previous = await one(q, 'SELECT digest,result FROM fundraise.receipt WHERE workspace_id=$1 AND actor=$2 AND key=$3', [w, user.id, request.requestId])
      if (previous) { check(previous.digest === fingerprint, 'Request ID already used', 409); return previous.result }
      // What emails a contact: never the example data (409), and only on Premium (402), whichever path asks.
      if (emailsContact(op, input)) {
        exampleText(await isExampleTarget(q, w, op, input))
        check(plan === 'premium', PLAN_TEXT, 402)
      }
      let result = {}
      switch (op) {
        case 'settings.save': {
          const orgName = String(input.orgName ?? m.org_name).trim()
          check(orgName.length <= 120 && !/[<>"]/.test(orgName), 'Invalid company name')
          const value = R.settings({...settings, ...(input.settings ?? {})})
          check(['orgStatuses', 'contactStatuses', 'labels', 'updateStatuses'].every(k => json(value[k]) === json(settings[k])), 'Change statuses and labels with their list editors')
          await q('UPDATE fundraise.workspace SET org_name=$2,settings=$3 WHERE id=$1', [w, orgName, json(value)])
          await A(op, w, {before: {orgName: m.org_name, ...settings, orgStatuses: undefined, contactStatuses: undefined, labels: undefined, updateStatuses: undefined}, after: {orgName, ...value, orgStatuses: undefined, contactStatuses: undefined, labels: undefined, updateStatuses: undefined}})
          // A changed CDA reminder delay reschedules the CDA reminders already queued.
          if (value.cdaRemindDays !== settings.cdaRemindDays) {
            settings.cdaRemindDays = value.cdaRemindDays
            for (const x of await q('SELECT holder FROM fundraise.cda WHERE workspace_id=$1 AND returned IS NULL AND final IS NULL', [w])) await scheduleCda(x.holder)
          }
          break
        }
        case 'preferences.save':
          await q('UPDATE fundraise.member SET preferences=$3 WHERE workspace_id=$1 AND user_id=$2', [w, user.id, json({...m.preferences, ...R.preferences(input)})]); break

        // Lists: statuses (organisations, contacts) and labels. The whole list in its new order, with merges and removals:
        // {kind, list, merge: {id: intoId}, remove: {id: moveToId | null}}. Rows move in the same transaction.
        case 'status.lists': case 'label.lists': {
          const kind = op === 'label.lists' ? 'label' : input.kind
          check(['org', 'contact', 'label', 'update'].includes(kind), 'Choose the organisation, contact or update statuses')
          const k = listKey(kind), before = settings[k], next = R.options(input.list ?? [], kind === 'label' ? 'label' : 'status', kind === 'label' ? R.LIMITS.labels : R.LIMITS.statuses)
          const merge = input.merge ?? {}, remove = input.remove ?? {}
          check(R.plain(merge) && R.plain(remove), 'Invalid list change')
          for (const o of before) {
            if (next.some(x => x.id === o.id)) continue
            const to = merge[o.id] !== undefined ? merge[o.id] : remove[o.id]
            check(merge[o.id] !== undefined || remove[o.id] !== undefined, 'Say what happens to ' + o.name + ': merge it into another option, or remove it')
            check(to === null || next.some(x => x.id === to), 'Unknown option for ' + o.name)
            const [table, col] = ({label: ['investor_update', 'labels'], update: ['investor_update', 'statuses'], org: ['organisation', 'statuses'], contact: ['contact', 'statuses']})[kind]
            // Swap the option for its replacement (or drop it), keeping each record's options distinct.
            await q(`UPDATE fundraise.${table} SET ${col}=(SELECT coalesce(array_agg(DISTINCT x),'{}') FROM unnest(array_replace(${col},$2,$3)) x WHERE x IS NOT NULL) WHERE workspace_id=$1 AND $2=ANY(${col})`, [w, o.id, to])
          }
          settings[k] = next
          await q('UPDATE fundraise.workspace SET settings=$2 WHERE id=$1', [w, json(settings)])
          await A(op, kind, {kind, before: before.map(o => o.name), after: next.map(o => o.name), merged: Object.keys(merge).length || undefined, removed: Object.keys(remove).length || undefined})
          break
        }
        case 'orgtype.lists': {
          const value = R.settings({...settings, orgTypes: input.list})
          await q('UPDATE fundraise.workspace SET settings=$2 WHERE id=$1', [w, json({...settings, orgTypes: value.orgTypes})])
          await A(op, 'orgTypes', {before: settings.orgTypes, after: value.orgTypes}); break
        }
        // Several statuses per record. add/remove: option ids or names (a name that does not exist is created); replace:
        // {from, to} swaps one option for another (a board drag; to null clears every status, the No status column).
        case 'status.set': {
          // kind update: an update's statuses; kind label: an update's labels (the Updates table edits both in place).
          const kind = input.kind
          check(['org', 'contact', 'update', 'label'].includes(kind), 'Set statuses on organisations, contacts or updates')
          check(R.ids(input.ids, R.LIMITS.recipients) && input.ids.length, 'Choose the records')
          const add = await ensureOptions(kind, input.add ?? []), opts = settings[listKey(kind)]
          const remove = (input.remove ?? []).map(v => opts.find(o => o.id === v || o.name.toLowerCase() === String(v).toLowerCase())?.id).filter(Boolean)
          if (kind === 'update' || kind === 'label') {
            check(!input.replace, 'Invalid change')
            const col = kind === 'label' ? 'labels' : 'statuses'
            for (const id of input.ids) {
              const u = await one(q, 'SELECT id,title,labels,statuses,example FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [w, id])
              check(u, 'That update no longer exists', 404)
              const before = u[col] || [], s = [...new Set([...before.filter(v => !remove.includes(v)), ...add])].filter(v => opts.some(o => o.id === v))
              s.sort((a, b) => opts.findIndex(o => o.id === a) - opts.findIndex(o => o.id === b))
              if (json(s) === json(before)) continue
              await q(`UPDATE fundraise.investor_update SET ${col}=$3 WHERE workspace_id=$1 AND id=$2`, [w, id, s])
              const names = v => v.map(i => opts.find(o => o.id === i)?.name).filter(Boolean)
              await A(op, id, {kind, record: u.title, before: names(before), after: names(s)}, {example: u.example})
            }
            result = {added: add}; break
          }
          const table = kind === 'org' ? 'organisation' : 'contact'
          const replace = input.replace
          if (replace) check(R.plain(replace) && (replace.to === null || opts.some(o => o.id === replace.to)) && (!replace.from || opts.some(o => o.id === replace.from)), 'Unknown status')
          for (const id of input.ids) {
            const x = kind === 'org' ? await org(id) : await contact(id)
            let s = [...x.statuses]
            if (replace) s = replace.to === null ? [] : [...new Set([...s.filter(v => v !== replace.from), replace.to])]
            s = [...new Set([...s.filter(v => !remove.includes(v)), ...add])].filter(v => opts.some(o => o.id === v))
            s.sort((a, b) => opts.findIndex(o => o.id === a) - opts.findIndex(o => o.id === b))
            if (json(s) === json(x.statuses)) continue
            await q(`UPDATE fundraise.${table} SET statuses=$3 WHERE workspace_id=$1 AND id=$2`, [w, id, s])
            const names = v => v.map(i => opts.find(o => o.id === i)?.name).filter(Boolean)
            await A(op, id, {kind, record: kind === 'org' ? x.body.name : nameOf(x.body), before: names(x.statuses), after: names(s)}, kind === 'org' ? {org: id, example: x.example} : {contact: id, org: x.organisation_id, example: x.example})
          }
          result = {added: add}; break
        }

        // Organisations. Creating one can add its first contact; an assistant's records are attributed in the audit.
        case 'organisation.save': {
          const id = input.organisation || randomUUID(), was = input.organisation ? await org(input.organisation) : null
          // An organisation an assistant adds with its sources keeps them as its provenance; later edits keep it.
          const suggested = !was && ASSISTANTS.some(a => String(source).startsWith(a)) && input.sources?.length ? {by: ASSISTANTS.find(a => String(source).startsWith(a)), date: today, sources: input.sources} : undefined
          const body = R.organisation({...(was?.body || {}), ...pick(input, ['name', 'type', 'website', 'location', 'focus']), ...(suggested ? {suggested} : {})}, settings.orgTypes)
          if (!was) {
            check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.organisation WHERE workspace_id=$1', [w])).n < R.LIMITS.organisations, 'A workspace has up to 20,000 organisations')
            check(!(await one(q, "SELECT 1 FROM fundraise.organisation WHERE workspace_id=$1 AND lower(body->>'name')=lower($2) AND archived_at IS NULL", [w, body.name])), body.name + ' is already in your list', 409)
            const statuses = input.statuses ? await ensureOptions('org', input.statuses) : []
            const owner = input.owner && (await memberRows()).some(x => x.user_id === input.owner && x.role !== 'reader') ? input.owner : user.id
            await q('INSERT INTO fundraise.organisation(workspace_id,id,body,statuses,owner) VALUES($1,$2,$3,$4,$5)', [w, id, json(body), statuses, owner])
            await A('organisation.created', id, {name: body.name, type: body.type, by: ASSISTANTS.includes(source) ? source : undefined}, {org: id})
            if (input.contact) result.contact = await createContact({...input.contact, organisation: id})
          } else {
            await q('UPDATE fundraise.organisation SET body=$3 WHERE workspace_id=$1 AND id=$2', [w, id, json(body)])
            await A('organisation.updated', id, {before: was.body, after: body}, {org: id, example: was.example})
          }
          result.id = id; break
        }
        case 'organisation.archive': case 'organisation.restore': {
          const o = await org(input.organisation)
          await q('UPDATE fundraise.organisation SET archived_at=' + (op === 'organisation.archive' ? 'now()' : 'NULL') + ' WHERE workspace_id=$1 AND id=$2', [w, o.id])
          if (op === 'organisation.archive') await q("DELETE FROM fundraise.mail WHERE workspace_id=$1 AND organisation_id=$2 AND template='teamNextStep' AND sent_at IS NULL", [w, o.id])
          else await scheduleNextStep({...o, archived_at: null})
          await A(op, o.id, {name: o.body.name}, {org: o.id, example: o.example}); break
        }
        // Removed only when nothing was shared with it or its contacts; otherwise archived. keepContacts (default true)
        // keeps its contacts as individuals.
        case 'organisation.remove': {
          const o = await org(input.organisation)
          const cs = (await q('SELECT id FROM fundraise.contact WHERE workspace_id=$1 AND organisation_id=$2', [w, o.id])).map(r => r.id)
          const shared = await one(q, 'SELECT (SELECT count(*) FROM fundraise.share WHERE workspace_id=$1 AND contact_id=ANY($2::uuid[]))+(SELECT count(*) FROM fundraise.update_recipient WHERE workspace_id=$1 AND contact_id=ANY($2::uuid[]))+(SELECT count(*) FROM fundraise.cda WHERE workspace_id=$1 AND holder=$3) AS n', [w, cs, 'o:' + o.id])
          check(Number(shared.n) === 0, 'Something was shared with ' + o.body.name + ', so it stays in your history. Archive it instead.', 409)
          if (input.keepContacts === false) {
            await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND contact_id=ANY($2::uuid[])', [w, cs])
            await q('DELETE FROM fundraise.contact WHERE workspace_id=$1 AND organisation_id=$2', [w, o.id])
          } else await q('UPDATE fundraise.contact SET organisation_id=NULL WHERE workspace_id=$1 AND organisation_id=$2', [w, o.id])
          await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND organisation_id=$2', [w, o.id])
          await q('DELETE FROM fundraise.mail WHERE workspace_id=$1 AND organisation_id=$2 AND sent_at IS NULL', [w, o.id])
          await q('DELETE FROM fundraise.organisation WHERE workspace_id=$1 AND id=$2', [w, o.id])
          await A(op, o.id, {name: o.body.name, contacts: input.keepContacts === false ? 'removed' : 'kept as individuals'}, {org: o.id, example: o.example}); break
        }
        // A contact: created whole, or edited a field at a time (each field in the panel saves on its own).
        case 'contact.save': {
          if (!input.contact) { result = {id: await createContact(input)}; break }
          const c = await contact(input.contact)
          const fields = pick(input, ['firstName', 'lastName', 'title', 'email', 'phone'])
          const body = R.contact({...c.body, ...fields})
          let orgId = c.organisation_id
          if (input.organisation !== undefined) {
            orgId = input.organisation || null
            if (orgId) { const o = await org(orgId); check(!o.archived_at, o.body.name + ' is archived', 409)
              check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.contact WHERE workspace_id=$1 AND organisation_id=$2', [w, orgId])).n < R.LIMITS.perOrganisation || orgId === c.organisation_id, 'An organisation has up to 100 contacts') }
          }
          if (body.email && body.email !== c.body.email) check(!(await one(q, "SELECT 1 FROM fundraise.contact WHERE workspace_id=$1 AND lower(body->>'email')=$2 AND archived_at IS NULL AND id<>$3", [w, body.email, c.id])), body.email + ' is already a contact', 409)
          await q('UPDATE fundraise.contact SET body=$3,organisation_id=$4 WHERE workspace_id=$1 AND id=$2', [w, c.id, json(body), orgId])
          // Moving a contact brings it under its new organisation's segments and CDA: direct memberships stay as they are.
          await A('contact.updated', c.id, {name: nameOf(body), changed: Object.keys(fields).filter(k => fields[k] !== c.body[k]).concat(orgId !== c.organisation_id ? ['organisation'] : []),
            ...(orgId !== c.organisation_id ? {organisation: {before: c.organisation_id, after: orgId}} : {})}, {contact: c.id, org: orgId, example: c.example})
          result = {id: c.id}; break
        }
        case 'contact.archive': case 'contact.restore': {
          const c = await contact(input.contact)
          if (op === 'contact.restore' && c.body.email) check(!(await one(q, "SELECT 1 FROM fundraise.contact WHERE workspace_id=$1 AND lower(body->>'email')=$2 AND archived_at IS NULL AND id<>$3", [w, c.body.email, c.id])), c.body.email + ' is already a contact', 409)
          await q('UPDATE fundraise.contact SET archived_at=' + (op === 'contact.archive' ? 'now()' : 'NULL') + ' WHERE workspace_id=$1 AND id=$2', [w, c.id])
          await A(op, c.id, {name: nameOf(c.body)}, {contact: c.id, org: c.organisation_id, example: c.example}); break
        }
        case 'contact.remove': {
          const c = await contact(input.contact)
          const shared = await one(q, 'SELECT (SELECT count(*) FROM fundraise.share WHERE workspace_id=$1 AND contact_id=$2)+(SELECT count(*) FROM fundraise.update_recipient WHERE workspace_id=$1 AND contact_id=$2) AS n', [w, c.id])
          check(Number(shared.n) === 0, 'Something was shared with ' + nameOf(c.body) + ', so they stay in your history. Archive them instead.', 409)
          await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND contact_id=$2', [w, c.id])
          await q('DELETE FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, c.id])
          await A(op, c.id, {name: nameOf(c.body)}, {contact: c.id, org: c.organisation_id, example: c.example}); break
        }
        // Up to 500 organisations and contacts in one call, matched to existing ones by email and by organisation name.
        case 'contact.import': {
          const orgsIn = input.organisations ?? [], csIn = input.contacts ?? []
          check(Array.isArray(orgsIn) && Array.isArray(csIn) && orgsIn.length + csIn.length <= R.LIMITS.importRows, 'Import up to 500 organisations and contacts at a time')
          const created = {organisations: 0, contacts: 0}, matched = {organisations: 0, contacts: 0}, skipped = []
          const byName = new Map((await q("SELECT id,lower(body->>'name') AS n FROM fundraise.organisation WHERE workspace_id=$1 AND archived_at IS NULL", [w])).map(r => [r.n, r.id]))
          const orgId = async (name, extra = {}) => {
            const k = String(name).trim().toLowerCase(), hit = byName.get(k)
            if (hit) { matched.organisations++; return hit }
            const body = R.organisation({name, ...extra}, settings.orgTypes), id = randomUUID()
            const statuses = extra.statuses ? await ensureOptions('org', extra.statuses) : []
            await q('INSERT INTO fundraise.organisation(workspace_id,id,body,statuses,owner) VALUES($1,$2,$3,$4,$5)', [w, id, json(body), statuses, user.id])
            byName.set(k, id); created.organisations++
            return id
          }
          for (const o of orgsIn) { try { check(R.plain(o), 'Invalid organisation'); await orgId(o.name, pick(o, ['type', 'website', 'location', 'focus', 'statuses'])) } catch (e) { skipped.push({row: o?.name || '', reason: e.message}) } }
          for (const c of csIn) {
            try {
              check(R.plain(c), 'Invalid contact')
              const body = R.contact(c)
              const hit = body.email && await one(q, "SELECT id FROM fundraise.contact WHERE workspace_id=$1 AND lower(body->>'email')=$2 AND archived_at IS NULL", [w, body.email])
              if (hit) { matched.contacts++; continue }
              const o = c.organisation ? await orgId(c.organisation) : null
              const id = randomUUID(), statuses = c.statuses ? await ensureOptions('contact', c.statuses) : []
              await q('INSERT INTO fundraise.contact(workspace_id,id,organisation_id,body,statuses) VALUES($1,$2,$3,$4,$5)', [w, id, o, json(body), statuses])
              created.contacts++
            } catch (e) { skipped.push({row: [c?.firstName, c?.lastName, c?.email].filter(Boolean).join(' '), reason: e.message}) }
          }
          check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.contact WHERE workspace_id=$1', [w])).n <= R.LIMITS.contacts, 'A workspace has up to 20,000 contacts')
          await A(op, w, {created, matched, skipped: skipped.length})
          result = {created, matched, skipped}; break
        }
        case 'note.add': {
          check(title(input.text, 4000), 'Write a note first')
          const isOrg = Boolean(input.organisation), x = isOrg ? await org(input.organisation) : await contact(input.contact)
          const note = {id: randomUUID(), text: input.text.trim(), by: me.name, byId: me.id, at: now.toISOString()}
          await q(`UPDATE fundraise.${isOrg ? 'organisation' : 'contact'} SET notes=$3::jsonb||notes WHERE workspace_id=$1 AND id=$2`, [w, x.id, json([note])])
          await A(op, x.id, {text: note.text}, isOrg ? {org: x.id, example: x.example} : {contact: x.id, org: x.organisation_id, example: x.example}); result = {id: note.id}; break
        }
        case 'nextstep.set': {
          const o = await org(input.organisation)
          check(text(input.text, 300) && (!input.date || R.isoDate(input.date)), 'A next step has up to 300 characters and a date')
          const next = String(input.text || '').trim() ? {text: input.text.trim(), date: input.date || R.addDays(today, 7), by: me.name} : null
          await q('UPDATE fundraise.organisation SET next_step=$3 WHERE workspace_id=$1 AND id=$2', [w, o.id, next && json(next)])
          await scheduleNextStep({...o, next_step: next})
          await A(op, o.id, {name: o.body.name, before: o.next_step, after: next}, {org: o.id, example: o.example}); break
        }
        case 'owner.set': {
          check(R.ids(input.organisations, R.LIMITS.recipients) && input.organisations.length, 'Choose organisations')
          const target = (await memberRows()).find(x => x.user_id === input.owner)
          check(target && target.role !== 'reader', 'The owner must be an editor or the workspace owner')
          for (const id of input.organisations) {
            const o = await org(id)
            if (o.owner === target.user_id) continue
            await q('UPDATE fundraise.organisation SET owner=$3 WHERE workspace_id=$1 AND id=$2', [w, o.id, target.user_id])
            await scheduleNextStep({...o, owner: target.user_id})
            await A(op, o.id, {name: o.body.name, owner: target.display_name}, {org: o.id, example: o.example})
          }
          break
        }
        case 'orgfile.add': case 'orgfile.remove': {
          const o = await org(input.organisation)
          if (op === 'orgfile.add') {
            const f = await fileRow(input.file)
            await q('UPDATE fundraise.organisation SET files=files||$3::jsonb WHERE workspace_id=$1 AND id=$2', [w, o.id, json([{id: f.id, name: f.name, size: Number(f.size), by: me.name, at: now.toISOString()}])])
            await A(op, o.id, {name: o.body.name, file: f.name}, {org: o.id, example: o.example})
          } else {
            check(uuid(input.file), 'Invalid file')
            await q('UPDATE fundraise.organisation SET files=(SELECT coalesce(jsonb_agg(x),\'[]\') FROM jsonb_array_elements(files) x WHERE x->>\'id\'<>$3) WHERE workspace_id=$1 AND id=$2', [w, o.id, input.file])
            await A(op, o.id, {name: o.body.name}, {org: o.id, example: o.example})
          }
          break
        }

        // Segments.
        case 'segment.create': { const g = await segmentByName(input.name, false); check(!g, input.name.trim() + ' already exists', 409); result = {id: (await segmentByName(input.name, true)).id}; break }
        case 'segment.rename': {
          const g = await segment(input.segment)
          check(title(input.name, 80), 'Name the segment')
          const other = await one(q, 'SELECT * FROM fundraise.segment WHERE workspace_id=$1 AND lower(name)=lower($2) AND id<>$3', [w, input.name.trim(), g.id])
          // Renaming to the name of another segment merges them.
          if (other) { await mergeSegment(g, other); await A('segment.merge', g.id, {name: g.name, into: other.name}); result = {id: other.id, merged: true}; break }
          await q('UPDATE fundraise.segment SET name=$3 WHERE workspace_id=$1 AND id=$2', [w, g.id, input.name.trim()])
          await A(op, g.id, {before: g.name, after: input.name.trim()}); result = {id: g.id}; break
        }
        case 'segment.merge': {
          const g = await segment(input.segment), into = await segment(input.into)
          check(g.id !== into.id, 'Choose another segment')
          await mergeSegment(g, into); await A(op, g.id, {name: g.name, into: into.name}); result = {id: into.id}; break
        }
        case 'segment.remove': {
          const g = await segment(input.segment)
          await q('DELETE FROM fundraise.segment WHERE workspace_id=$1 AND id=$2', [w, g.id])
          await A(op, g.id, {name: g.name}, {example: g.example}); break
        }
        // add: {segment | name (created when it does not exist), orgs: [{id, excluded}], contacts: [ids]}; drop: the same.
        case 'segment.add': case 'segment.drop': {
          const g = input.segment ? await segment(input.segment) : await segmentByName(input.name, op === 'segment.add')
          check(g, 'Segment unavailable', 404)
          const orgsIn = input.orgs ?? [], csIn = input.contacts ?? []
          check(Array.isArray(orgsIn) && Array.isArray(csIn) && orgsIn.length + csIn.length > 0 && orgsIn.length + csIn.length <= R.LIMITS.recipients, 'Choose organisations or contacts')
          for (const o of orgsIn) {
            const id = typeof o === 'string' ? o : o?.id
            check(uuid(id) && R.ids(o?.excluded ?? []), 'Invalid organisation')
            const x = await org(id)
            if (op === 'segment.add') await joinSegment(g, 'org', x.id, o.excluded ?? []); else await leaveSegment(g, 'org', x.id)
            await A(op, g.id, {segment: g.name, organisation: x.body.name, excluded: (o.excluded ?? []).length || undefined}, {org: x.id, example: x.example})
          }
          for (const id of csIn) {
            const c = await contact(id)
            if (op === 'segment.add') await joinSegment(g, 'contact', c.id); else await leaveSegment(g, 'contact', c.id)
            await A(op, g.id, {segment: g.name, contact: nameOf(c.body)}, {contact: c.id, org: c.organisation_id, example: c.example})
          }
          result = {id: g.id}; break
        }

        // Updates. A draft is saved with its revision; written content is sanitised here.
        case 'update.save': {
          const was = input.update ? await upd(input.update) : null
          if (was) {
            check(was.state === 'draft', 'A sent or recorded update is not edited. Copy it as a new draft.', 409)
            check(request.revision === was.revision, 'This changed. Reload before saving.', 409)
          }
          check(text(input.title, 240) && (input.date === undefined || R.isoDate(input.date)), 'Invalid title or date')
          const labels = input.labels !== undefined ? await ensureOptions('label', input.labels) : was?.labels ?? []
          const files = input.files !== undefined ? input.files : was?.files ?? []
          check(Array.isArray(files) && files.length <= 50, 'An update has up to 50 files')
          for (const f of files) { check(R.plain(f) && uuid(f.doc), 'Invalid file'); await doc(f.doc) }
          const aud = input.audience !== undefined ? R.audience(input.audience) : was?.audience ?? R.audience({})
          const body = input.body !== undefined ? R.written(input.body) : was?.body ?? ''
          check(text(input.notes, 20000), 'The notes are too long')
          const notes = input.notes !== undefined ? input.notes : was?.notes ?? ''
          const drafted = ASSISTANTS.includes(source) ? source : null
          const id = was?.id ?? randomUUID(), titleText = input.title !== undefined ? input.title.trim() : was?.title ?? ''
          if (was) await q('UPDATE fundraise.investor_update SET title=$3,date=$4,labels=$5,audience=$6,body=$7,files=$8,notes=$9,drafted_by=$10,revision=revision+1 WHERE workspace_id=$1 AND id=$2',
            [w, id, titleText, input.date ?? R.dayOf(was.date), labels, json(aud), body, json(files.map(f => ({doc: f.doc}))), notes, drafted])
          else await q('INSERT INTO fundraise.investor_update(workspace_id,id,title,date,labels,audience,body,files,notes,drafted_by,author) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
            [w, id, titleText, input.date ?? today, labels, json(aud), body, json(files.map(f => ({doc: f.doc}))), notes, drafted, user.id])
          await A(was ? 'update.updated' : 'update.created', id, {title: titleText, drafted: drafted || undefined}, {example: was?.example})
          result = {id, revision: was ? was.revision + 1 : 0}; break
        }
        case 'update.remove': {
          const u = await upd(input.update)
          check(u.state === 'draft', 'Only drafts are deleted; a sent or recorded update stays in everyone’s history', 409)
          await q('DELETE FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [w, u.id])
          await A(op, u.id, {title: u.title}, {example: u.example}); break
        }
        // Internal notes stay editable after an update is shared (a meeting's outcome and next steps).
        case 'update.notes': {
          const u = await upd(input.update)
          check(text(input.notes, 20000), 'The notes are too long')
          await q('UPDATE fundraise.investor_update SET notes=$3 WHERE workspace_id=$1 AND id=$2', [w, u.id, input.notes || ''])
          await A(op, u.id, {title: u.title}, {example: u.example}); break
        }
        case 'update.comment': {
          const u = await upd(input.update)
          check(title(input.text, 4000), 'Write a comment first')
          const c = {id: randomUUID(), by: me.name, byId: me.id, at: now.toISOString(), text: input.text.trim(), resolved: false}
          await q('UPDATE fundraise.investor_update SET comments=comments||$3::jsonb WHERE workspace_id=$1 AND id=$2', [w, u.id, json([c])])
          if (u.author && u.author !== user.id) await mailTeam('teamComment', 'comment', {update: u.title || 'Untitled draft', question: c.text, asked: me.name, link: appLink(w, 'update/' + u.id)}, {only: u.author, example: u.example})
          await A(op, u.id, {title: u.title, text: c.text}, {example: u.example}); result = {id: c.id}; break
        }
        case 'update.resolve': {
          const u = await upd(input.update)
          const comments = u.comments.map(c => c.id === input.comment ? {...c, resolved: true, resolvedBy: me.name} : c)
          check(comments.some(c => c.id === input.comment && c.resolved), 'Comment unavailable', 404)
          await q('UPDATE fundraise.investor_update SET comments=$3 WHERE workspace_id=$1 AND id=$2', [w, u.id, json(comments)])
          await A(op, u.id, {title: u.title}, {example: u.example}); break
        }
        // Shared elsewhere: how, when, who was there, who from the team. Nothing is sent. Creates the update when none is named.
        case 'update.record': {
          const u = input.update ? await upd(input.update) : null
          check(!u || u.state !== 'sent', 'This update was sent via TrialAgents', 409)
          check(R.RECORD_HOW.includes(input.how), 'How was it shared: ' + R.RECORD_HOW.join(', '))
          check(R.isoDate(input.date), 'When was it shared (a date)')
          const aud = R.audience(input.audience), team = input.team ?? [me.name]
          check(Array.isArray(team) && team.length <= 50 && team.every(t => title(t, 120)), 'Invalid team')
          const attended = (await resolve(aud)).to.map(c => c.id)
          const titleText = String(input.title ?? u?.title ?? '').trim()
          check(title(titleText), 'Give it a title')
          const shared = {how: input.how, at: input.date + 'T12:00:00.000Z', by: me.name, byId: me.id, team, attended}
          const id = u?.id ?? randomUUID(), notes = input.notes !== undefined ? String(input.notes) : u?.notes ?? ''
          check(text(notes, 20000), 'The notes are too long')
          const labels = input.labels !== undefined ? await ensureOptions('label', input.labels) : u?.labels ?? []
          if (u) await q("UPDATE fundraise.investor_update SET title=$3,state='recorded',shared=$4,audience=$5,notes=$6,date=$7,labels=$8,revision=revision+1 WHERE workspace_id=$1 AND id=$2", [w, id, titleText, json(shared), json(aud), notes, input.date, labels])
          else await q("INSERT INTO fundraise.investor_update(workspace_id,id,title,date,labels,audience,state,shared,notes,author) VALUES($1,$2,$3,$4,$5,$6,'recorded',$7,$8,$9)", [w, id, titleText, input.date, labels, json(aud), json(shared), notes, user.id])
          for (const cid of attended) { const c = await one(q, 'SELECT organisation_id FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, cid]); await A(op, id, {title: titleText, how: input.how, date: input.date}, {contact: cid, org: c?.organisation_id, example: u?.example}) }
          if (!attended.length) await A(op, id, {title: titleText, how: input.how, date: input.date}, {example: u?.example})
          for (const oid of aud.orgs) await A(op, id, {title: titleText, how: input.how, date: input.date}, {org: oid, example: u?.example})
          result = {id, attended: attended.length}; break
        }
        // Send via TrialAgents: the audience resolved now, one recipient row (with its own link) per contact who does not
        // have it yet, and updateShared with the user's message.
        case 'update.send': {
          const u = await upd(input.update)
          check(u.state !== 'recorded', 'This update was recorded as shared elsewhere', 409)
          check(u.title.trim(), 'Give the update a title first')
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          const aud = R.audience(input.audience ?? u.audience)
          const have = new Set((await q('SELECT contact_id FROM fundraise.update_recipient WHERE workspace_id=$1 AND update_id=$2', [w, u.id])).map(r => r.contact_id))
          const to = (await resolve(aud)).to.filter(c => !have.has(c.id))
          check(to.length, 'Everyone chosen already has it', 409)
          check(to.length <= R.LIMITS.recipients, 'Send to up to 500 people at a time')
          const inEmail = u.state === 'draft' ? input.inEmail !== false && Boolean(u.body) : Boolean(u.shared?.inEmail)
          if (u.state === 'draft') {
            const shared = {how: 'app', at: now.toISOString(), by: me.name, byId: me.id, inEmail}
            await q("UPDATE fundraise.investor_update SET state='sent',shared=$3,audience=$4,date=$5,revision=revision+1 WHERE workspace_id=$1 AND id=$2", [w, u.id, json(shared), json(aud), today])
            u.shared = shared
          }
          for (const c of to) {
            const nonce = randomBytes(12).toString('base64url'), token = linkToken(secret, w, 'update', u.id + ':' + c.id, nonce)
            await q('INSERT INTO fundraise.update_recipient(workspace_id,update_id,contact_id,email,token,nonce,sent_by,sent_by_name) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [w, u.id, c.id, c.email, hash(token), nonce, user.id, me.name])
            const row = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, c.id])
            await mail({template: 'updateShared', to: c.email, update: u.id, contact: c.id, org: row.organisation_id, token: hash(token),
              context: {...contactCtx(row), update: u.title, message: input.message || '', full: inEmail ? u.body : '', link: viewerLink(token)}}, u.example)
            await A('update.sent', u.id, {title: u.title, to: nameOf(row.body)}, {contact: c.id, org: row.organisation_id, example: u.example})
          }
          result = {sent: to.length}; break
        }
        // View online stops working for one contact or for everyone; the email already delivered stays in their inbox.
        case 'update.revoke': {
          const u = await upd(input.update)
          check(!input.contact || uuid(input.contact), 'Invalid contact')
          const rows = await q('UPDATE fundraise.update_recipient SET revoked_at=now() WHERE workspace_id=$1 AND update_id=$2 AND revoked_at IS NULL AND ($3::uuid IS NULL OR contact_id=$3) RETURNING contact_id', [w, u.id, input.contact || null])
          await q('DELETE FROM fundraise.mail WHERE workspace_id=$1 AND update_id=$2 AND sent_at IS NULL AND ($3::uuid IS NULL OR contact_id=$3)', [w, u.id, input.contact || null])
          await A(op, u.id, {title: u.title, revoked: rows.length}, {contact: input.contact || null, example: u.example}); result = {revoked: rows.length}; break
        }

        // The library.
        case 'folder.save': {
          check(title(input.name, 120), 'Name the folder')
          let depth = 1, parent = input.parent || null
          for (let p = parent; p; depth++) { const f = await load('folder', p, 'folder'); check(!f.system, 'Folders cannot go inside CDAs'); p = f.parent_id }
          check(depth <= R.LIMITS.depth, 'Folders nest at most three levels')
          if (input.folder) {
            const f = await load('folder', input.folder, 'folder'); check(!f.system, 'The CDAs folder keeps its name', 409)
            check(!parent || parent !== f.id, 'A folder cannot go inside itself')
            await q('UPDATE fundraise.folder SET name=$3,parent_id=$4 WHERE workspace_id=$1 AND id=$2', [w, f.id, input.name.trim(), parent])
            await A('folder.renamed', f.id, {before: f.name, after: input.name.trim()}, {example: f.example}); result = {id: f.id}
          } else {
            const id = randomUUID(), pos = (await one(q, 'SELECT coalesce(max(position),0)+1 AS n FROM fundraise.folder WHERE workspace_id=$1 AND system IS NULL', [w])).n
            await q('INSERT INTO fundraise.folder(workspace_id,id,parent_id,name,position) VALUES($1,$2,$3,$4,$5)', [w, id, parent, input.name.trim(), pos])
            await A('folder.created', id, {name: input.name.trim()}); result = {id}
          }
          break
        }
        case 'folder.remove': {
          const f = await load('folder', input.folder, 'folder')
          check(!f.system, 'The CDAs folder stays', 409)
          check(!(await one(q, 'SELECT 1 FROM fundraise.folder WHERE workspace_id=$1 AND parent_id=$2', [w, f.id])), 'Move or delete the folders inside ' + f.name + ' first', 409)
          // Its documents stay in the library, in no folder (removed ones too, so nothing points at a missing folder).
          const moved = (await q('UPDATE fundraise.document SET folder_id=NULL WHERE workspace_id=$1 AND folder_id=$2 RETURNING removed_at', [w, f.id])).filter(d => !d.removed_at).length
          await q('DELETE FROM fundraise.folder WHERE workspace_id=$1 AND id=$2', [w, f.id])
          await A(op, f.id, {name: f.name, moved: moved || undefined}, {example: f.example}); result = {moved}; break
        }
        // A new document from an uploaded file, or a rename and move.
        case 'document.save': {
          check(title(input.name, 200), 'Name the document')
          const folder = input.folder ? (await load('folder', input.folder, 'folder')).id : null
          if (input.document) {
            const d = await doc(input.document)
            await q('UPDATE fundraise.document SET name=$3,folder_id=$4 WHERE workspace_id=$1 AND id=$2', [w, d.id, input.name.trim(), folder ?? d.folder_id])
            await A('document.updated', d.id, {before: {name: d.name}, after: {name: input.name.trim()}}, {example: d.example}); result = {id: d.id}; break
          }
          check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.document WHERE workspace_id=$1 AND removed_at IS NULL', [w])).n < R.LIMITS.documents, 'A workspace has up to 5,000 documents')
          const f = await fileRow(input.file)
          check(!(await one(q, 'SELECT 1 FROM fundraise.document_version WHERE workspace_id=$1 AND file_id=$2', [w, f.id])), 'This file is already a document', 409)
          const id = await newDocument(folder, input.name.trim(), f.id)
          await A('document.created', id, {name: input.name.trim(), type: f.type, size: Number(f.size)}); result = {id, type: f.type}; break
        }
        // A new version replaces the current file in every room; earlier versions are kept for the team.
        case 'document.version': {
          const d = await doc(input.document), f = await fileRow(input.file)
          if (!viewableType(f.type)) {
            const viewOnly = await q('SELECT r.name FROM fundraise.room_item i JOIN fundraise.room r ON r.workspace_id=i.workspace_id AND r.id=i.room_id WHERE i.workspace_id=$1 AND i.document_id=$2 AND NOT i.download', [w, d.id])
            check(!viewOnly.length, 'The new version is a ' + f.type + ' file, which can’t be viewed online, and ' + d.name + ' is view only in ' + viewOnly.map(r => r.name).join(', ') + '. Turn Download on there first, or upload a PDF.', 422, {code: 'not_viewable', rooms: viewOnly.map(r => r.name)})
          }
          const n = d.current_version + 1
          await q('INSERT INTO fundraise.document_version(workspace_id,document_id,n,file_id,by_user,by_name) VALUES($1,$2,$3,$4,$5,$6)', [w, d.id, n, f.id, me.id, me.name])
          await q('UPDATE fundraise.document SET current_version=$3 WHERE workspace_id=$1 AND id=$2', [w, d.id, n])
          await A(op, d.id, {name: d.name, version: n}, {example: d.example}); result = {version: n}; break
        }
        case 'document.move': {
          const d = await doc(input.document), f = input.folder ? await load('folder', input.folder, 'folder') : null
          await q('UPDATE fundraise.document SET folder_id=$3 WHERE workspace_id=$1 AND id=$2', [w, d.id, f?.id ?? null])
          await A(op, d.id, {name: d.name, folder: f?.name ?? ''}, {example: d.example}); break
        }
        // Refused while the document is in a room (the answer names them); versions are never deleted, and its files stay
        // for the history of what was shared.
        case 'document.remove': {
          const d = await doc(input.document)
          const rooms = await q('SELECT r.name FROM fundraise.room_item i JOIN fundraise.room r ON r.workspace_id=i.workspace_id AND r.id=i.room_id WHERE i.workspace_id=$1 AND i.document_id=$2', [w, d.id])
          check(!rooms.length, 'Take ' + d.name + ' out of ' + rooms.map(r => r.name).join(' and ') + ' first', 409, {rooms: rooms.map(r => r.name)})
          check(!(await one(q, 'SELECT 1 FROM fundraise.room WHERE workspace_id=$1 AND cda_document=$2', [w, d.id])), d.name + ' is the CDA of a room. Choose another CDA first.', 409)
          await q('UPDATE fundraise.document SET removed_at=now() WHERE workspace_id=$1 AND id=$2', [w, d.id])
          await q("UPDATE fundraise.investor_update SET files=(SELECT coalesce(jsonb_agg(x),'[]') FROM jsonb_array_elements(files) x WHERE x->>'doc'<>$2::text) WHERE workspace_id=$1 AND state='draft'", [w, d.id])
          await A(op, d.id, {name: d.name}, {example: d.example}); break
        }

        // Rooms. save takes what changed: name, welcome, settings, cda, items (add, remove, one item's switches, a folder's
        // waits), with the revision it was based on.
        case 'room.save': {
          const was = input.room ? await room(input.room) : null
          if (was) check(request.revision === was.revision, 'This changed. Reload before saving.', 409)
          else check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.room WHERE workspace_id=$1', [w])).n < R.LIMITS.rooms, 'A workspace has up to 200 rooms')
          const name = input.name !== undefined ? input.name : was?.name
          check(title(name, 200), 'Give the room a name')
          const welcome = input.welcome !== undefined ? R.written(String(input.welcome), 4000) : was?.welcome ?? ''
          // A short description for the team (the Data rooms list); contacts do not see it.
          const description = input.description !== undefined ? String(input.description).replace(/\s+/g, ' ').trim() : was?.description ?? ''
          check(description.length <= 200 && !/[<>]/.test(description), 'A description has up to 200 characters')
          // The room's own folders: [{id, name}] in order. Renaming or deleting one never touches the library.
          const folders = (was?.folders ?? []).map(f => ({...f}))
          const folderName = (n, except) => { const v = String(n ?? '').trim(); check(title(v, 120), 'Name the folder'); check(!folders.some(f => f !== except && f.name.toLowerCase() === v.toLowerCase()), 'This room already has a folder called ' + v, 409); return v }
          const roomFolder = fid => { const f = folders.find(x => x.id === fid); check(f, 'That folder is no longer in the room', 404); return f }
          let newFolder = null
          if (input.addFolder !== undefined) { check(folders.length < 100, 'A room has up to 100 folders'); newFolder = {id: 'rf' + shortId(), name: folderName(input.addFolder)}; folders.push(newFolder) }
          if (input.renameFolder) { check(R.plain(input.renameFolder), 'Invalid folder'); const f = roomFolder(input.renameFolder.id); f.name = folderName(input.renameFolder.name, f) }
          let removedFolder = null
          if (input.removeFolder) { removedFolder = roomFolder(input.removeFolder); folders.splice(folders.indexOf(removedFolder), 1) }
          if (input.moveFolder) { check(R.plain(input.moveFolder) && [-1, 1].includes(input.moveFolder.by), 'Invalid folder'); const f = roomFolder(input.moveFolder.id), i = folders.indexOf(f), j = i + input.moveFolder.by; if (j >= 0 && j < folders.length) [folders[i], folders[j]] = [folders[j], folders[i]] }
          const rs = R.roomSettings({...(was?.settings ?? {}), ...(input.settings ?? {})}, settings)
          let cdaDoc = was?.cda_document ?? null
          if (input.cda !== undefined) {
            cdaDoc = input.cda || null
            if (cdaDoc) {
              const d = uuid(cdaDoc) && await one(q, 'SELECT d.*,f.system FROM fundraise.document d LEFT JOIN fundraise.folder f ON f.workspace_id=d.workspace_id AND f.id=d.folder_id WHERE d.workspace_id=$1 AND d.id=$2 AND d.removed_at IS NULL', [w, cdaDoc])
              check(d && d.system !== 'cdas', 'The CDA must be a document in your library (not a signed copy in CDAs)', 422, {code: 'not_a_document'})
            }
          }
          const id = was?.id ?? randomUUID()
          // Added documents go to the folder asked for, else to the room folder named like their library folder (made when
          // missing), else to no folder.
          const add0 = input.add ?? []
          check(R.ids(add0, R.LIMITS.items), 'Invalid documents')
          const target = input.folder ? roomFolder(input.folder).id : null, placeOf = new Map()
          for (const d of add0) {
            if (target) { placeOf.set(d, target); continue }
            const lib = (await doc(d)).folder_id, lf = lib && await one(q, 'SELECT name FROM fundraise.folder WHERE workspace_id=$1 AND id=$2', [w, lib])
            if (!lf) { placeOf.set(d, null); continue }
            let f = folders.find(x => x.name.toLowerCase() === lf.name.toLowerCase())
            if (!f) { f = {id: 'rf' + shortId(), name: lf.name}; folders.push(f) }
            placeOf.set(d, f.id)
          }
          if (was) await q('UPDATE fundraise.room SET name=$3,welcome=$4,settings=$5,cda_document=$6,description=$7,folders=$8,revision=revision+1 WHERE workspace_id=$1 AND id=$2', [w, id, name.trim(), welcome, json(rs), cdaDoc, description, json(folders)])
          else await q('INSERT INTO fundraise.room(workspace_id,id,name,welcome,settings,cda_document,description,folders) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [w, id, name.trim(), welcome, json(rs), cdaDoc, description, json(folders)])
          if (removedFolder) await q('UPDATE fundraise.room_item SET folder=NULL WHERE workspace_id=$1 AND room_id=$2 AND folder=$3', [w, id, removedFolder.id])
          if (input.moveItems) {
            const mv = input.moveItems
            check(R.plain(mv) && R.ids(mv.docs, R.LIMITS.items) && mv.docs.length, 'Choose the documents to move')
            const to = mv.folder ? roomFolder(mv.folder).id : null
            await q('UPDATE fundraise.room_item SET folder=$4 WHERE workspace_id=$1 AND room_id=$2 AND document_id=ANY($3::uuid[])', [w, id, mv.docs, to])
          }
          const current = was ? await items(was) : []
          // Items: add (with allowOffline and wait), remove, one item's switches, all of a folder's waits.
          const fresh = add0.filter(d => !current.some(i => i.document_id === d))
          for (const d of fresh) await doc(d)
          await offlineCheck(fresh, input.allowOffline === true)
          check(current.length + fresh.length <= R.LIMITS.items, 'A room holds up to 1,000 documents')
          let pos = Math.max(0, ...current.map(i => i.position)) + 1
          for (const d of fresh) {
            const t = await docType(d)
            await q('INSERT INTO fundraise.room_item(workspace_id,room_id,document_id,position,wait_for_cda,download,folder) VALUES($1,$2,$3,$4,$5,$6,$7)', [w, id, d, pos++, Boolean(input.wait) && Boolean(cdaDoc), viewableType(t) ? rs.downloads : true, placeOf.get(d) ?? null])
          }
          for (const d of input.remove ?? []) { check(uuid(d), 'Invalid document'); await q('DELETE FROM fundraise.room_item WHERE workspace_id=$1 AND room_id=$2 AND document_id=$3', [w, id, d]) }
          if (input.item) {
            const it = input.item, cur = await one(q, 'SELECT * FROM fundraise.room_item WHERE workspace_id=$1 AND room_id=$2 AND document_id=$3', [w, id, it.doc])
            check(cur, 'That document is not in the room', 404)
            if (it.download === false && !viewableType(await docType(it.doc))) {
              const d = await doc(it.doc)
              check(false, 'Download stays on for ' + d.name + ': ' + (await docType(it.doc)) + ' files can’t be viewed online, so nobody could open it. Upload a PDF version for view only, or take it out of the room.', 422, {code: 'not_viewable', files: [d.name]})
            }
            await q('UPDATE fundraise.room_item SET wait_for_cda=$4,download=$5 WHERE workspace_id=$1 AND room_id=$2 AND document_id=$3', [w, id, it.doc, it.wait ?? cur.wait_for_cda, it.download ?? cur.download])
          }
          if (input.waitFolder) {
            const wf = input.waitFolder
            check(R.plain(wf) && typeof wf.value === 'boolean', 'Invalid folder')
            await q('UPDATE fundraise.room_item SET wait_for_cda=$4 WHERE workspace_id=$1 AND room_id=$2 AND folder IS NOT DISTINCT FROM $3', [w, id, wf.folder || null, wf.value])
          }
          if (input.cda !== undefined && !cdaDoc) await q('UPDATE fundraise.room_item SET wait_for_cda=false WHERE workspace_id=$1 AND room_id=$2', [w, id])
          await A(was ? 'room.updated' : 'room.created', id, {name: name.trim(), added: fresh.length || undefined, removed: (input.remove ?? []).length || undefined, cda: input.cda !== undefined ? Boolean(cdaDoc) : undefined,
            description: input.description !== undefined && description !== (was?.description ?? '') ? description : undefined, folderAdded: newFolder?.name, folderRenamed: input.renameFolder ? input.renameFolder.name : undefined,
            folderRemoved: removedFolder?.name, moved: input.moveItems ? input.moveItems.docs.length : undefined}, {room: id, example: was?.example})
          // Changing what waits changes access: reschedule the CDA reminders of the holders with shares here.
          if (was && (input.waitFolder || input.item || input.cda !== undefined)) for (const h of await roomHolders(q, w, id)) await scheduleCda(h)
          result = {id, revision: was ? was.revision + 1 : 0, added: fresh.length, folder: newFolder?.id}; break
        }
        // A copy: documents, settings and CDA; not people.
        case 'room.copy': {
          const r = await room(input.room), id = randomUUID()
          const name = String(input.name || 'Copy of ' + r.name).trim()
          check(title(name, 200), 'Give the room a name')
          await q('INSERT INTO fundraise.room(workspace_id,id,name,welcome,settings,cda_document,description,folders) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [w, id, name, r.welcome, json(r.settings), r.cda_document, r.description || '', json(r.folders || [])])
          await q('INSERT INTO fundraise.room_item(workspace_id,room_id,document_id,folder,position,wait_for_cda,download) SELECT workspace_id,$3,document_id,folder,position,wait_for_cda,download FROM fundraise.room_item WHERE workspace_id=$1 AND room_id=$2', [w, r.id, id])
          await A('room.created', id, {name, copiedFrom: r.name}, {room: id}); result = {id, revision: 0}; break
        }
        case 'room.remove': {
          // Deleting a shared room ends everyone's access at once: their links and sessions stop opening it and nothing
          // can be viewed or downloaded from it. Nobody is emailed, and emails still queued for it are dropped. Its
          // documents stay in the library; the log keeps its entries.
          const r = await room(input.room)
          const shares = await q('SELECT id,contact_id,revoked_at,closed_at,ends_on FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2', [w, r.id])
          const open = new Set(shares.filter(s => !s.revoked_at && !s.closed_at && !r.closed_at && R.dayOf(s.ends_on) >= today).map(s => s.contact_id))
          if (shares.length) {
            const ids = shares.map(s => s.id)
            await q('DELETE FROM fundraise.mail WHERE workspace_id=$1 AND sent_at IS NULL AND (room_id=$2 OR share_id=ANY($3::uuid[]))', [w, r.id, ids])
            await q('DELETE FROM fundraise.view WHERE workspace_id=$1 AND share_id=ANY($2::uuid[])', [w, ids])
            await q('DELETE FROM fundraise.download WHERE workspace_id=$1 AND share_id=ANY($2::uuid[])', [w, ids])
          }
          await q('DELETE FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, r.id])
          await A(op, r.id, {name: r.name, contacts: open.size || undefined, shared: shares.length || undefined}, {room: r.id, example: r.example}); result = {contacts: open.size}; break
        }
        // Share: contacts, organisations (with exclusions) or segments; endsOn; the message; carryCda (default true).
        // Contacts with open access are skipped. A holder whose CDA is final sees everything at once, unless carryCda is false.
        case 'room.share': {
          const r = await room(input.room)
          check(!r.closed_at, r.name + ' is closed. Reopen it first.', 409)
          const ends = futureDate(input.endsOn ?? R.addDays(today, r.settings.accessDays))
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          const all = await resolve(R.audience(input.audience)), its = await items(r)
          const to = []
          for (const c of all.to) {
            const open = (await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2 AND contact_id=$3', [w, r.id, c.id]))
            let isOpen = false
            for (const s of open) if (openAccess(await accessOf(s, r, its))) isOpen = true
            if (!isOpen) to.push(c)
          }
          check(to.length, 'Everyone chosen already has access', 409)
          check(to.length <= R.LIMITS.recipients, 'Share with up to 500 people at a time')
          const shares = []
          for (const c of to) {
            const row = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, c.id])
            const nonce = randomBytes(12).toString('base64url'), sid = randomUUID(), token = linkToken(secret, w, 'share', sid, nonce)
            await q('INSERT INTO fundraise.share(workspace_id,id,room_id,contact_id,token,nonce,by_user,by_name,by_email,ends_on,fresh_cda) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
              [w, sid, r.id, c.id, hash(token), nonce, user.id, me.name, user.email, ends, input.carryCda === false])
            const s = await one(q, 'SELECT * FROM fundraise.share WHERE workspace_id=$1 AND id=$2', [w, sid])
            // The CDA is Sent when a room with a CDA is first shared with the organisation (or individual).
            if (r.cda_document) await q('INSERT INTO fundraise.cda(workspace_id,holder,sent_at) VALUES($1,$2,now()) ON CONFLICT(workspace_id,holder) DO UPDATE SET sent_at=coalesce(fundraise.cda.sent_at,excluded.sent_at)', [w, holderOf(row)])
            await mailShare('roomShared', r, s, {message: input.message || ''})
            await schedule(s, r)
            shares.push(s)
            await A('room.shared', r.id, {room: r.name, to: nameOf(row.body), until: ends}, {room: r.id, contact: c.id, org: row.organisation_id, example: r.example})
          }
          if (r.cda_document) for (const h of new Set((await q('SELECT organisation_id,id FROM fundraise.contact WHERE workspace_id=$1 AND id=ANY($2::uuid[])', [w, to.map(c => c.id)])).map(holderOf))) await scheduleCda(h)
          result = {shared: shares.length, skipped: all.to.length - to.length, shares: shares.map(s => s.id)}; break
        }
        // Remind: a contact who has not opened the room, or whose CDA is not final (the email asks for the CDA).
        case 'room.remind': {
          const s = await share(input.share), r = await room(s.room_id), a = await accessOf(s, r)
          check(openAccess(a), 'Their access has ended', 409)
          check(a === 'CDA pending' || !s.opened_at, 'They have opened the room and nothing waits for them', 409)
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          await mailShare('roomReminder', r, s, {message: input.message || '', cdaPending: a === 'CDA pending'})
          const c = await contact(s.contact_id)
          await A(op, r.id, {room: r.name, to: nameOf(c.body), cda: a === 'CDA pending'}, {room: r.id, contact: c.id, org: c.organisation_id}); break
        }
        // Tell people what changed: only contacts who can see a changed document (a locked one counts once their CDA is final).
        case 'room.notify': {
          const r = await room(input.room), its = await items(r)
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          const since = new Date(r.notified_at)
          const changed = []
          for (const i of its) {
            const d = await one(q, 'SELECT d.name,d.current_version,(SELECT at FROM fundraise.document_version WHERE workspace_id=d.workspace_id AND document_id=d.id AND n=d.current_version) AS at FROM fundraise.document d WHERE d.workspace_id=$1 AND d.id=$2', [w, i.document_id])
            if (new Date(i.added_at) > since) changed.push({item: i, text: d.name + ' (added)'})
            else if (d.current_version > 1 && new Date(d.at) > since) changed.push({item: i, text: d.name + ' (new version)'})
          }
          check(changed.length, 'Nothing changed since people were last told', 409)
          const shares = await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2', [w, r.id])
          check(input.shares === undefined || R.ids(input.shares), 'Invalid people')
          let sent = 0
          for (const s of shares) {
            if (input.shares && !input.shares.includes(s.id)) continue
            const a = await accessOf(s, r, its)
            if (!openAccess(a)) continue
            const visible = changed.filter(x => !(x.item.wait_for_cda && r.cda_document && a === 'CDA pending'))
            if (!visible.length) continue
            if (await mailShare('roomUpdated', r, s, {message: input.message || '', changes: visible.map(x => x.text)})) sent++
          }
          await q('UPDATE fundraise.room SET notified_at=now() WHERE workspace_id=$1 AND id=$2', [w, r.id])
          await A(op, r.id, {room: r.name, changes: changed.map(x => x.text), sent}, {room: r.id}); result = {sent}; break
        }
        // Extend one share, or every open share of a room; an ended or revoked share is shared again (a new link).
        case 'access.extend': {
          const ends = futureDate(input.endsOn, 'The new end date')
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          const targets = input.share ? [await share(input.share)] : await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2 FOR UPDATE', [w, (await room(input.room)).id])
          let changed = 0
          for (const s of targets) {
            const r = await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id])
            check(!r.closed_at, r.name + ' is closed. Reopen it to give access again.', 409)
            const a = await accessOf(s, r), open = openAccess(a)
            if (!input.share && !open) continue
            if (open && R.dayOf(s.ends_on) >= ends && !input.share) continue
            if (open) {
              check(ends !== R.dayOf(s.ends_on), 'Choose another date', 409)
              await q('UPDATE fundraise.share SET ends_on=$3,extended_at=now() WHERE workspace_id=$1 AND id=$2', [w, s.id, ends])
              const next = {...s, ends_on: ends}
              if (input.email !== false) await mailShare('accessExtended', r, next, {message: input.message || '', previous: day(s.ends_on)})
              await schedule(next, r)
            } else {
              // Share again: a new link (old mail carrying the previous link is dropped by the worker).
              const nonce = randomBytes(12).toString('base64url'), token = linkToken(secret, w, 'share', s.id, nonce)
              await q('UPDATE fundraise.share SET ends_on=$3,extended_at=now(),revoked_at=NULL,closed_at=NULL,nonce=$4,token=$5,starts_at=now(),by_user=$6,by_name=$7,by_email=$8 WHERE workspace_id=$1 AND id=$2', [w, s.id, ends, nonce, hash(token), user.id, me.name, user.email])
              await q('DELETE FROM fundraise.mail WHERE workspace_id=$1 AND share_id=$2 AND sent_at IS NULL', [w, s.id])
              const next = await one(q, 'SELECT * FROM fundraise.share WHERE workspace_id=$1 AND id=$2', [w, s.id])
              if (input.email !== false) await mailShare('roomShared', r, next, {message: input.message || ''})
              await schedule(next, r)
            }
            changed++
            const c = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, s.contact_id])
            await A(open ? 'access.extended' : 'access.reshared', r.id, {room: r.name, to: nameOf(c.body), from: R.dayOf(s.ends_on), until: ends, emailed: input.email !== false}, {room: r.id, contact: c.id, org: c.organisation_id, example: r.example})
          }
          check(changed, 'Nobody’s access changed', 409)
          result = {changed}; break
        }
        // Revoke: a share, an organisation's shares in a room, or everyone in a room; immediate; a notice only when asked.
        case 'access.revoke': {
          let targets
          if (input.share) targets = [await share(input.share)]
          else {
            const r = await room(input.room)
            targets = await q('SELECT s.* FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id WHERE s.workspace_id=$1 AND s.room_id=$2 AND ($3::uuid IS NULL OR c.organisation_id=$3) FOR UPDATE OF s', [w, r.id, input.organisation || null])
          }
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          let n = 0
          for (const s of targets) {
            const r = await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id])
            if (!openAccess(await accessOf(s, r))) { check(!input.share, 'This access has already ended', 409); continue }
            await q('UPDATE fundraise.share SET revoked_at=now() WHERE workspace_id=$1 AND id=$2', [w, s.id])
            await q('DELETE FROM fundraise.mail WHERE workspace_id=$1 AND share_id=$2 AND sent_at IS NULL', [w, s.id])
            if (input.email === true) await mailShare('accessRevoked', r, s, {message: input.message || ''}, {token: false})
            const c = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, s.contact_id])
            await A('access.revoked', r.id, {room: r.name, to: nameOf(c.body), emailed: input.email === true}, {room: r.id, contact: c.id, org: c.organisation_id, example: r.example})
            n++
          }
          result = {revoked: n}; break
        }
        // Close: ends everyone's access now (a closing email, ticked by default); reopen: a new end date for those closed.
        case 'room.close': case 'room.reopen': {
          const r = await room(input.room), its = await items(r)
          check(text(input.message, R.LIMITS.message), 'The message is too long')
          if (op === 'room.close') {
            check(!r.closed_at, r.name + ' is already closed', 409)
            const shares = await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2 FOR UPDATE', [w, r.id])
            let n = 0
            for (const s of shares) {
              if (!openAccess(await accessOf(s, r, its))) continue
              await q('UPDATE fundraise.share SET closed_at=now() WHERE workspace_id=$1 AND id=$2', [w, s.id])
              await q('DELETE FROM fundraise.mail WHERE workspace_id=$1 AND share_id=$2 AND sent_at IS NULL', [w, s.id])
              if (input.email !== false) await mailShare('roomClosed', r, s, {message: input.message || ''}, {token: false})
              n++
            }
            await q("DELETE FROM fundraise.mail WHERE workspace_id=$1 AND room_id=$2 AND template='teamAccessEnded' AND sent_at IS NULL", [w, r.id])
            await q('UPDATE fundraise.room SET closed_at=now(),closed_by=$3,revision=revision+1 WHERE workspace_id=$1 AND id=$2', [w, r.id, me.name])
            await A(op, r.id, {name: r.name, closed: n, emailed: input.email !== false}, {room: r.id, example: r.example}); result = {closed: n}
          } else {
            check(r.closed_at, r.name + ' is open', 409)
            const ends = futureDate(input.endsOn, 'The new end date')
            await q('UPDATE fundraise.room SET closed_at=NULL,closed_by=NULL,revision=revision+1 WHERE workspace_id=$1 AND id=$2', [w, r.id])
            const reopened = {...r, closed_at: null}
            const shares = await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2 AND closed_at IS NOT NULL AND revoked_at IS NULL FOR UPDATE', [w, r.id])
            for (const s of shares) {
              await q('UPDATE fundraise.share SET closed_at=NULL,ends_on=$3,extended_at=now() WHERE workspace_id=$1 AND id=$2', [w, s.id, ends])
              const next = {...s, closed_at: null, ends_on: ends}
              if (input.email !== false) await mailShare('accessExtended', reopened, next, {message: input.message || '', previous: day(s.ends_on)})
              await schedule(next, reopened)
            }
            await A(op, r.id, {name: r.name, reopened: shares.length, until: ends, emailed: input.email !== false}, {room: r.id, example: r.example}); result = {reopened: shares.length}
          }
          break
        }
        // A CDA becomes final only when someone marks it: a person in the app, or an assistant when the user asks (the audit
        // keeps the source). email: roomCdaFinal to the holder's contacts whose documents waited (a send op).
        case 'cda.final': case 'cda.undo': {
          const h = holderInput(), holder = await holderCheck(h)
          const x = await cdaRow(h)
          const name = await holderName(h), refs = h.startsWith('o:') ? {org: holder.id, example: holder.example} : {contact: holder.id, example: holder.example}
          if (op === 'cda.undo') {
            check(x?.final, 'This CDA is not final', 409)
            await q('UPDATE fundraise.cda SET final=NULL WHERE workspace_id=$1 AND holder=$2', [w, h])
            await scheduleCda(h)
            await A(op, h, {holder: name}, refs); result = {status: AX.cdaStatus(cdaOf({...x, final: null}))}; break
          }
          check(!x?.final, 'This CDA is already final', 409)
          check(text(input.note, 1000) && text(input.message, R.LIMITS.message), 'The note is too long')
          const waited = await cdaWaitedFor(h)
          check(!input.email || waited.length, 'Nothing waited for this CDA, so there is no email to send', 400)
          // A signed copy uploaded with it (optional) goes to Documents › CDAs.
          let document = x?.returned?.document ?? null
          if (input.file) document = await newDocument(await cdaFolder(), 'CDA ' + name + ' (signed) ' + today, (await fileRow(input.file)).id, holder.example)
          const final = {at: now.toISOString(), by: me.name, byId: me.id, source, note: String(input.note || '').trim(), document}
          await q('INSERT INTO fundraise.cda(workspace_id,holder,final) VALUES($1,$2,$3) ON CONFLICT(workspace_id,holder) DO UPDATE SET final=excluded.final', [w, h, json(final)])
          await scheduleCda(h)
          if (input.email) for (const s of waited) { const r = await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id]); await mailShare('roomCdaFinal', r, s, {message: input.message || ''}) }
          await A(op, h, {holder: name, note: final.note || undefined, emailed: Boolean(input.email), signedCopy: Boolean(document)}, refs)
          result = {status: 'Final', opened: waited.length}; break
        }
        // A signed copy received another way: Returned, kept in Documents › CDAs.
        case 'cda.upload': {
          const h = holderInput(), holder = await holderCheck(h), name = await holderName(h)
          const f = await fileRow(input.file)
          const document = await newDocument(await cdaFolder(), 'CDA ' + name + ' (signed) ' + today, f.id, holder.example)
          const returned = {at: now.toISOString(), by: me.name, side: 'team', document}
          await q('INSERT INTO fundraise.cda(workspace_id,holder,returned) VALUES($1,$2,$3) ON CONFLICT(workspace_id,holder) DO UPDATE SET returned=excluded.returned', [w, h, json(returned)])
          await scheduleCda(h)
          await A(op, h, {holder: name, file: f.name}, h.startsWith('o:') ? {org: holder.id, example: holder.example} : {contact: holder.id, example: holder.example}); result = {document, status: 'Returned'}; break
        }
        // The CDA set by hand from the Investors table: its status (none, sent, partially signed = returned, fully signed =
        // final) and the document it names. Never emails anyone. Fully signed opens what waited for it, as cda.final does;
        // a lower status holds it again.
        case 'cda.set': {
          const h = holderInput(), holder = await holderCheck(h), name = await holderName(h), x = await cdaRow(h)
          const refs = h.startsWith('o:') ? {org: holder.id, example: holder.example} : {contact: holder.id, example: holder.example}
          check(input.status === undefined || ['none', 'sent', 'partial', 'full'].includes(input.status), 'Choose a CDA status')
          let document = x?.document ?? null
          if (input.document !== undefined) {
            if (input.document) { check(uuid(input.document), 'Choose a document'); await load('document', input.document, 'document', false) }
            document = input.document || null
          }
          const was = !x ? 'none' : x.final ? 'full' : x.returned ? 'partial' : 'sent', status = input.status ?? was
          const opened = status === 'full' && was !== 'full' ? (await cdaWaitedFor(h)).length : 0
          if (status === 'none') {
            await q('DELETE FROM fundraise.cda WHERE workspace_id=$1 AND holder=$2', [w, h])
          } else {
            const returned = status === 'sent' ? null : x?.returned ?? (status === 'partial' || status === 'full' ? {at: now.toISOString(), by: me.name, side: 'team', document: null} : null)
            const final = status !== 'full' ? null : x?.final ?? {at: now.toISOString(), by: me.name, byId: me.id, source, note: '', document: null}
            await q(`INSERT INTO fundraise.cda(workspace_id,holder,sent_at,returned,final,document) VALUES($1,$2,now(),$3,$4,$5)
              ON CONFLICT(workspace_id,holder) DO UPDATE SET sent_at=coalesce(fundraise.cda.sent_at,now()),returned=excluded.returned,final=excluded.final,document=excluded.document`,
              [w, h, returned && json(returned), final && json(final), document])
          }
          await scheduleCda(h)
          const docName = document ? (await one(q, 'SELECT name FROM fundraise.document WHERE workspace_id=$1 AND id=$2', [w, document]))?.name : undefined
          await A(op, h, {holder: name, status: {none: 'No CDA', sent: 'Sent', partial: 'Partially signed', full: 'Fully signed'}[status], from: status === was ? undefined : was, document: docName}, refs)
          result = {status, opened}; break
        }
        // Questions: one at a time; the answer goes to the contact who asked and the colleagues they added to the room.
        case 'question.assign': case 'question.close': case 'question.answer': {
          const qn = await load('question', input.question, 'question'), r = await room(qn.room_id), s = await share(qn.share_id)
          const c = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, s.contact_id])
          const refs = {room: r.id, contact: c.id, org: c.organisation_id, example: r.example}
          if (op === 'question.assign') {
            const to = input.assignee ? (await memberRows()).find(x => x.user_id === input.assignee) : null
            check(!input.assignee || to, 'Choose a team member')
            await q('UPDATE fundraise.question SET assignee=$3 WHERE workspace_id=$1 AND id=$2', [w, qn.id, to?.user_id ?? null])
            if (to && to.user_id !== user.id && !qn.answer) await mailTeam('teamQuestion', 'question', {asked: qn.asked_by, room: r.name, question: qn.text, link: appLink(w, 'room/' + r.id + '/questions')}, {only: to.user_id, example: r.example})
            await A(op, qn.id, {room: r.name, assignee: to?.display_name ?? ''}, refs); break
          }
          if (op === 'question.close') {
            await q('UPDATE fundraise.question SET closed_at=now() WHERE workspace_id=$1 AND id=$2', [w, qn.id])
            await A(op, qn.id, {room: r.name}, refs); break
          }
          check(!qn.answer, 'This question is already answered', 409)
          check(title(input.text, R.LIMITS.answer), 'Write the answer first')
          const files = input.files ?? []
          check(R.ids(files, 10), 'Up to 10 files')
          const fs = []; for (const f of files) { const row = await fileRow(f); fs.push({id: row.id, name: row.name, size: Number(row.size)}) }
          const answer = {text: input.text.trim(), files: fs, by: me.name, byId: me.id, at: now.toISOString()}
          await q('UPDATE fundraise.question SET answer=$3,closed_at=NULL WHERE workspace_id=$1 AND id=$2', [w, qn.id, json(answer)])
          // The contact who asked, and the colleagues they added to this room.
          const docName = qn.document_id ? (await one(q, 'SELECT name FROM fundraise.document WHERE workspace_id=$1 AND id=$2', [w, qn.document_id]))?.name : ''
          const people = [s, ...await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND colleague_of=$2', [w, s.id])]
          for (const p of people) {
            if (!openAccess(await accessOf(p, r))) continue
            await mailShare('questionAnswer', r, p, {question: qn.text, answer: answer.text, asked: qn.asked_by, doc: docName})
          }
          await A(op, qn.id, {room: r.name, question: qn.text}, refs); break
        }

        // Delete example data: Lumen Bio's records go; the log keeps their entries (hidden from Logs once it is gone).
        case 'example.remove': {
          check(m.example, 'The example data is already deleted', 409)
          const ex = 'WHERE workspace_id=$1 AND example'
          const exampleFiles = (await q('SELECT id FROM fundraise.file ' + ex, [w])).map(r => r.id)
          const exShares = (await q('SELECT id FROM fundraise.share ' + ex, [w])).map(r => r.id)
          const exContacts = (await q('SELECT id,organisation_id FROM fundraise.contact ' + ex, [w]))
          await q('DELETE FROM fundraise.view WHERE workspace_id=$1 AND (share_id=ANY($2::uuid[]) OR contact_id=ANY($3::uuid[]))', [w, exShares, exContacts.map(c => c.id)])
          await q('DELETE FROM fundraise.download WHERE workspace_id=$1 AND (share_id=ANY($2::uuid[]) OR contact_id=ANY($3::uuid[]))', [w, exShares, exContacts.map(c => c.id)])
          await q('DELETE FROM fundraise.question WHERE workspace_id=$1 AND share_id=ANY($2::uuid[])', [w, exShares])
          await q('DELETE FROM fundraise.cda WHERE workspace_id=$1 AND holder=ANY($2::text[])', [w, exContacts.map(holderOf)])
          for (const t of ['share', 'room', 'investor_update', 'document', 'folder', 'segment', 'contact', 'organisation']) await q('DELETE FROM fundraise.' + t + ' ' + ex, [w])
          await q('DELETE FROM fundraise.segment_member WHERE workspace_id=$1 AND NOT EXISTS(SELECT 1 FROM fundraise.segment g WHERE g.workspace_id=$1 AND g.id=segment_id)', [w])
          await q('DELETE FROM fundraise.blob WHERE workspace_id=$1 AND file_id=ANY($2::uuid[])', [w, exampleFiles])
          await q('DELETE FROM fundraise.file ' + ex, [w])
          // Statuses and labels came with the example; the list starts empty.
          const clean = {...settings, orgStatuses: [], contactStatuses: [], labels: [], updateStatuses: []}
          await q("UPDATE fundraise.workspace SET example=false,settings=$2,org_name=CASE WHEN org_name='Lumen Bio' THEN '' ELSE org_name END WHERE id=$1", [w, json(clean)])
          await A(op, w, {}); break
        }

        case 'team.invite': {
          check(plan === 'premium', 'Team members are not included in this workspace’s plan', 402)
          const email = String(input.email ?? '').trim().toLowerCase()
          check(R.email(email) && ['editor', 'reader'].includes(input.role), 'Enter an email and role')
          check(!(await one(q, 'SELECT 1 FROM fundraise.member WHERE workspace_id=$1 AND email=$2', [w, email])), 'Already a member', 409)
          await q('DELETE FROM fundraise.invitation WHERE workspace_id=$1 AND email=$2', [w, email])
          const token = randomBytes(32).toString('base64url'), id = randomUUID(), expires = new Date(Date.now() + 7 * 86400000)
          await q('INSERT INTO fundraise.invitation VALUES($1,$2,$3,$4,$5,$6)', [id, w, email, input.role, hash(token), expires])
          await queueMail(q, w, {template: 'teamInvite', to: email, invitation: id, dedupe: 'invite:' + id,
            context: {...sender, org: m.org_name || m.title, role: input.role === 'editor' ? 'Editor' : 'Read only', expires: day(expires), link: origin + '/?invite=' + token}})
          await A(op, id, {email, role: input.role}); result = {id}; break
        }
        case 'team.revoke':
          check(uuid(input.id), 'Invalid invitation')
          await q('DELETE FROM fundraise.invitation WHERE workspace_id=$1 AND id=$2', [w, input.id]); await A(op, input.id); break
        case 'team.member': {
          check(['editor', 'reader', 'remove'].includes(input.role), 'Invalid role')
          const target = await one(q, 'SELECT role FROM fundraise.member WHERE workspace_id=$1 AND user_id=$2', [w, input.user])
          check(target && target.role !== 'owner', 'Select an invited member')
          if (input.role === 'remove') await q('DELETE FROM fundraise.member WHERE workspace_id=$1 AND user_id=$2', [w, input.user])
          else await q('UPDATE fundraise.member SET role=$3 WHERE workspace_id=$1 AND user_id=$2', [w, input.user, input.role])
          await A(op, input.user, {before: target.role, after: input.role}); break
        }
        default: check(false, 'Unknown operation')
      }
      await q('INSERT INTO fundraise.receipt VALUES($1,$2,$3,$4,$5)', [w, user.id, request.requestId, fingerprint, json(result)])
      return result

      // A contact created whole: in an organisation or individual, with statuses by name or id.
      async function createContact(x) {
        const body = R.contact(x)
        const orgId = x.organisation || null
        if (orgId) {
          const o = await org(orgId); check(!o.archived_at, o.body.name + ' is archived', 409)
          check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.contact WHERE workspace_id=$1 AND organisation_id=$2', [w, orgId])).n < R.LIMITS.perOrganisation, 'An organisation has up to 100 contacts')
        }
        check((await one(q, 'SELECT count(*)::int AS n FROM fundraise.contact WHERE workspace_id=$1', [w])).n < R.LIMITS.contacts, 'A workspace has up to 20,000 contacts')
        if (body.email) check(!(await one(q, "SELECT 1 FROM fundraise.contact WHERE workspace_id=$1 AND lower(body->>'email')=$2 AND archived_at IS NULL", [w, body.email])), body.email + ' is already a contact', 409)
        const id = randomUUID(), statuses = x.statuses ? await ensureOptions('contact', x.statuses) : []
        await q('INSERT INTO fundraise.contact(workspace_id,id,organisation_id,body,statuses) VALUES($1,$2,$3,$4,$5)', [w, id, orgId, json(body), statuses])
        await A('contact.created', id, {name: nameOf(body), by: ASSISTANTS.includes(source) ? source : undefined}, {contact: id, org: orgId})
        return id
      }
    })
  }
}
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]))
async function roomHolders(q, w, roomId) {
  return [...new Set((await q('SELECT c.id,c.organisation_id FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id WHERE s.workspace_id=$1 AND s.room_id=$2', [w, roomId])).map(holderOf))]
}
// Whether a send op names example records: the room, update, share, question or CDA holder it acts on.
async function isExampleTarget(q, w, op, input) {
  const ex = async (table, id) => uuid(id) && Boolean((await one(q, 'SELECT example FROM fundraise.' + table + ' WHERE workspace_id=$1 AND id=$2', [w, id]))?.example)
  if (await ex('room', input.room) || await ex('investor_update', input.update) || await ex('share', input.share)) return true
  if (uuid(input.question)) { const x = await one(q, 'SELECT r.example FROM fundraise.question x JOIN fundraise.room r ON r.workspace_id=x.workspace_id AND r.id=x.room_id WHERE x.workspace_id=$1 AND x.id=$2', [w, input.question]); if (x?.example) return true }
  if (await ex('organisation', input.organisation) || await ex('contact', input.contact)) return true
  // Whom it goes to: an example segment, organisation or contact in the audience given, or in the update's own audience.
  let aud = input.audience
  if (!aud && uuid(input.update)) aud = (await one(q, 'SELECT audience FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [w, input.update]))?.audience
  if (aud && typeof aud === 'object') {
    const any = async (table, ids) => { for (const id of Array.isArray(ids) ? ids.slice(0, 2000) : []) if (await ex(table, id)) return true; return false }
    if (await any('segment', aud.segments) || await any('organisation', aud.orgs) || await any('contact', aud.contacts)) return true
  }
  return false
}

async function accept(q, u, input, source) {
  check(typeof input.token === 'string' && /^[\w-]{43}$/.test(input.token), 'Invalid invitation')
  const lookup = await one(q, 'SELECT workspace_id FROM fundraise.invitation WHERE digest=$1', [hash(input.token)])
  if (!lookup) {
    const receipt = await one(q, 'SELECT workspace_id FROM fundraise.accepted_invitation WHERE digest=$1 AND user_id=$2 AND expires>now()', [hash(input.token), u.id])
    check(receipt, 'Invitation expired or revoked', 410)
    await membership(q, receipt.workspace_id, u); return {workspace: receipt.workspace_id}
  }
  const w = lookup.workspace_id, m = await one(q, 'SELECT * FROM fundraise.workspace WHERE id=$1 FOR UPDATE', [w])
  check(paidPlan(m) === 'premium', 'Team members are not included in this workspace’s plan', 402)
  const inv = await one(q, 'DELETE FROM fundraise.invitation WHERE digest=$1 AND lower(email)=lower($2) AND expires>now() RETURNING *', [hash(input.token), u.email])
  check(inv, 'Sign in with the invited email or request a fresh invitation', 403)
  await q('INSERT INTO fundraise.member(workspace_id,user_id,email,display_name,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [w, u.id, u.email.toLowerCase(), person(u), inv.role])
  await q('INSERT INTO fundraise.accepted_invitation VALUES($1,$2,$3,$4)', [hash(input.token), w, u.id, inv.expires])
  await audit(q, w, {id: u.id, name: person(u)}, source, 'team.join', u.id, {role: inv.role}); return {workspace: w}
}

// The retention job (and only it) may remove log entries older than the retention period.
export async function pruneAudit(db, before) {
  return db.transaction(async q => {
    await q("SELECT set_config('fundraise.retention','on',true)", [])
    return (await q('DELETE FROM fundraise.audit WHERE happened_at<$1 RETURNING id', [before])).length
  })
}
