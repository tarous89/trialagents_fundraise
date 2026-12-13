// The viewer page's operations (POST /api/fundraise/view; PRODUCTION.md › Viewer operations). New in Fundraise, after
// Feasibility's site page server (respond.mjs). A contact opens fundraise.trialagents.com/r/<token>:
// - the token finds the share (or the update recipient) and the email it was sent to;
// - the person proves that email with a code (codes.mjs) or a TrialAgents account under it;
// - every operation needs both: the token (or, on the person's page, the session's workspace) and a session whose email
//   matches a contact (or colleague) with an open share. Neither is enough alone.
// What waits for the CDA is removed here, on the server: a locked document is returned as its name and folder only.
// view(ctx, request) -> {result, cookie?}; ctx = {cookie, account: {id, email} | null, ip}.
import {randomBytes, randomUUID} from 'node:crypto'
import * as R from './rules.mjs'
import {holderOf, accessOfRows, openAccess, cdaOf} from './model.mjs'
import {linkToken, hash, queueMail, day, DEV_SECRET} from './store.mjs'
import {issueCode, checkCode, noteAttempt, startSession, sessionEmail, endSession} from './codes.mjs'
import {ticket, viewableType, STAMP_MAX_BYTES} from './files.mjs'
const {check, uuid, title, AX} = R
const one = async (q, s, p) => (await q(s, p))[0]
const json = JSON.stringify
const mask = e => String(e).replace(/^(.)[^@]*(@.*)$/, (m, a, b) => a + '•••' + b)
const nameOf = b => [b.firstName, b.lastName].filter(Boolean).join(' ')
const VISIT_GAP_MS = 30 * 60 * 1000, HEARTBEAT_MAX = 15

export function viewer(db, {origin = 'https://fundraise.trialagents.com', secret = DEV_SECRET, contextKey = DEV_SECRET + '-files', now: clock = () => new Date()} = {}) {
  const viewerLink = token => origin + '/r/' + token
  const appLink = (w, h) => origin + '/?workspace=' + w + (h ? '#' + h : '')

  return async function view(ctx = {}, request) {
    check(request && typeof request.op === 'string', 'Invalid request')
    const {op, input = {}} = request
    check(input && typeof input === 'object' && !Array.isArray(input), 'Invalid input')
    let cookie, failure = null
    const result = await db.transaction(async q => {
      const now = clock(), today = R.today(now)
      // The link: a share or an update recipient, by the digest of its token.
      const byToken = async token => {
        check(typeof token === 'string' && /^[\w-]{20,64}$/.test(token), 'This link is not valid', 404)
        const d = hash(token)
        const s = await one(q, 'SELECT s.*,c.body,c.organisation_id,c.archived_at AS contact_archived FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id WHERE s.token=$1', [d])
        if (s) return {kind: 'share', w: s.workspace_id, email: s.body.email, share: s}
        const r = await one(q, 'SELECT r.*,c.body FROM fundraise.update_recipient r JOIN fundraise.contact c ON c.workspace_id=r.workspace_id AND c.id=r.contact_id WHERE r.token=$1', [d])
        check(r, 'This link is not valid', 404)
        return {kind: 'update', w: r.workspace_id, email: r.email, recipient: r}
      }
      const workspaceRow = w => one(q, 'SELECT id,title,org_name,settings,plan,paid_until,suspended FROM fundraise.workspace WHERE id=$1', [w])
      // Who this is, in workspace w: a viewer session, or a TrialAgents account (the same email).
      const who = async w => {
        const s = await sessionEmail(q, secret, {workspace: w, cookie: ctx.cookie})
        const emails = [s?.email, ctx.account?.email?.toLowerCase()].filter(Boolean)
        return emails.length ? emails : null
      }
      const signedIn = async (w, email) => { const e = await who(w); check(e, 'Sign in to open this', 401); if (email) check(e.includes(String(email).toLowerCase()), 'This was shared with another email address. Sign in with that one.', 403); return e }
      const items = async (w, r) => q('SELECT i.*,d.name,d.folder_id,d.current_version,d.removed_at FROM fundraise.room_item i JOIN fundraise.document d ON d.workspace_id=i.workspace_id AND d.id=i.document_id WHERE i.workspace_id=$1 AND i.room_id=$2 ORDER BY i.position', [w, r.id])
      // A share this person may use now: theirs, open, the contact not archived. Otherwise 410 with the sharer's name.
      const myShare = async (w, id, emails) => {
        check(uuid(id), 'Invalid room')
        const s = await one(q, 'SELECT s.*,c.body,c.organisation_id,c.archived_at AS contact_archived FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id WHERE s.workspace_id=$1 AND s.id=$2', [w, id])
        check(s && emails.includes(String(s.body.email).toLowerCase()), 'Room unavailable', 404)
        const r = await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id]), its = await items(w, r)
        const contact = {id: s.contact_id, organisation_id: s.organisation_id, body: s.body, archived_at: s.contact_archived}
        const cda = await one(q, 'SELECT * FROM fundraise.cda WHERE workspace_id=$1 AND holder=$2', [w, holderOf(contact)])
        const access = accessOfRows({room: r, items: its, share: s, contact, cda, today})
        check(openAccess(access) && !s.contact_archived, 'Your access to ' + r.name + ' has ended. Ask ' + s.by_name + ' if you need more time.', 410, {sharer: s.by_name, room: r.name, access})
        return {s, r, its, contact, cda, access}
      }
      const locked = (x, i) => Boolean(x.r.cda_document) && i.wait_for_cda && x.access === 'CDA pending'
      const sender = async w => { const ws = await workspaceRow(w); return ws.org_name || ws.title }
      const mailContact = async (w, row, example) => { if (!example) await queueMail(q, w, row) }
      const mailTeam = async (w, template, category, context, {room, org, example} = {}) => {
        if (example) return
        const ws = await workspaceRow(w)
        for (const m of await q('SELECT user_id,email,role,preferences FROM fundraise.member WHERE workspace_id=$1', [w]))
          await queueMail(q, w, {template, to: m.email, userId: m.user_id, category, room, org, context: {org: ws.org_name || ws.title, user: ws.org_name || ws.title, ...context}})
      }
      const audit = (w, emails, action, target, details, refs = {}) => q('INSERT INTO fundraise.audit(workspace_id,actor,actor_name,source,action,target,organisation_id,contact_id,room_id,details,example) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [w, 'viewer', refs.name || emails[0], 'viewer', action, target ?? null, refs.org ?? null, refs.contact ?? null, refs.room ?? null, json(details), Boolean(refs.example)])
      const workspaceOf = async () => {
        if (input.token) return (await byToken(input.token)).w
        check(uuid(input.workspace), 'Open the link from your email', 400)
        return input.workspace
      }

      switch (op) {
        // What the sign-in card shows: who shared what, and the masked email it was shared with. No session needed.
        case 'link': {
          const L = await byToken(input.token), ws = await workspaceRow(L.w)
          const what = L.kind === 'share' ? (await one(q, 'SELECT name FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [L.w, L.share.room_id])).name
            : (await one(q, 'SELECT title FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [L.w, L.recipient.update_id])).title
          const emails = await who(L.w)
          const opensAlone = L.kind === 'update' && R.settings({...R.DEFAULT_SETTINGS, ...ws.settings}).updateLinkOpens && !L.recipient.revoked_at
          return {workspace: L.w, company: ws.org_name || ws.title, kind: L.kind, what, email: mask(L.email), signedIn: Boolean(emails?.includes(L.email.toLowerCase())),
            share: L.kind === 'share' ? L.share.id : undefined, update: L.kind === 'update' ? L.recipient.update_id : undefined, opensAlone, account: Boolean(ctx.account)}
        }
        // A code to the email the link was sent to. The answer is the same whether or not anything was sent.
        case 'code.request': {
          let L = null
          try { L = await byToken(input.token) } catch { await noteAttempt(q, ctx); return {sent: true} }
          const example = L.kind === 'share' ? L.share.example : (await one(q, 'SELECT example FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [L.w, L.recipient.update_id]))?.example
          const code = await issueCode(q, secret, {workspace: L.w, email: L.email, ip: ctx.ip})
          await mailContact(L.w, {template: 'contactCode', to: L.email, dedupe: 'code:' + randomUUID(), context: {org: await sender(L.w), user: L.kind === 'share' ? L.share.by_name : L.recipient.sent_by_name, code: code.slice(0, 3) + ' ' + code.slice(3)}}, example)
          return {sent: true}
        }
        case 'code.verify': {
          const L = await byToken(input.token)
          const ok = await checkCode(q, secret, {workspace: L.w, email: L.email, code: String(input.code ?? '')})
          if (ok !== true) { failure = ok; return null }
          cookie = await startSession(q, secret, {workspace: L.w, email: L.email, cookie: ctx.cookie})
          return {signedIn: true, workspace: L.w}
        }
        case 'signout': {
          const w = await workspaceOf()
          cookie = await endSession(q, secret, {workspace: w, cookie: ctx.cookie})
          return {signedOut: true}
        }
        // The person's page: every room shared with them and still open, and every update sent to them, newest first.
        case 'open': {
          const w = await workspaceOf()
          if (input.token) { const L = await byToken(input.token); await signedIn(w, L.email) }
          const emails = await signedIn(w)
          const ws = await workspaceRow(w)
          const me = await one(q, "SELECT c.*,o.body AS org FROM fundraise.contact c LEFT JOIN fundraise.organisation o ON o.workspace_id=c.workspace_id AND o.id=c.organisation_id WHERE c.workspace_id=$1 AND lower(c.body->>'email')=ANY($2::text[]) AND c.archived_at IS NULL ORDER BY c.created_at LIMIT 1", [w, emails])
          check(me, 'Nothing is shared with you here any more', 410)
          const rooms = []
          for (const s of await q("SELECT s.id FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id WHERE s.workspace_id=$1 AND lower(c.body->>'email')=ANY($2::text[]) ORDER BY s.starts_at DESC", [w, emails])) {
            try { const x = await myShare(w, s.id, emails); rooms.push({share: x.s.id, room: x.r.id, name: x.r.name, ends: R.dayOf(x.s.ends_on), by: x.s.by_name, access: x.access, opened: Boolean(x.s.opened_at)}) } catch {}
          }
          const updates = (await q("SELECT u.id,u.title,u.shared,r.sent_at,r.sent_by_name FROM fundraise.update_recipient r JOIN fundraise.investor_update u ON u.workspace_id=r.workspace_id AND u.id=r.update_id WHERE r.workspace_id=$1 AND lower(r.email)=ANY($2::text[]) AND r.revoked_at IS NULL ORDER BY r.sent_at DESC", [w, emails]))
            .map(u => ({update: u.id, title: u.title, date: R.dayOf(u.sent_at), by: u.sent_by_name}))
          // The first visit through the link marks the share opened (room.open does it for each room).
          return {workspace: w, company: ws.org_name || ws.title, today, me: {first: me.body.firstName, last: me.body.lastName || '', email: me.body.email, org: me.org?.name || '', domain: me.body.email.split('@')[1]},
            rooms, updates}
        }
        // One room as this person sees it now.
        case 'room.open': {
          const w = await workspaceOf(), emails = await signedIn(w), x = await myShare(w, input.share, emails)
          const {s, r, its, cda} = x
          const first = !s.opened_at, lastVisit = s.last_at
          const visit = !s.last_at || now - new Date(s.last_at) > VISIT_GAP_MS
          await q('UPDATE fundraise.share SET opened_at=coalesce(opened_at,now()),last_at=now(),visits=visits+$3 WHERE workspace_id=$1 AND id=$2', [w, s.id, visit ? 1 : 0])
          if (first) {
            await audit(w, emails, 'room.opened', r.id, {room: r.name}, {name: nameOf(s.body), room: r.id, contact: s.contact_id, org: s.organisation_id, example: r.example})
            const o = s.organisation_id && await one(q, 'SELECT body FROM fundraise.organisation WHERE workspace_id=$1 AND id=$2', [w, s.organisation_id])
            await mailTeam(w, 'teamFirstOpen', 'firstOpen', {asked: nameOf(s.body), contactOrg: o?.body.name || 'individual', room: r.name, link: appLink(w, 'room/' + r.id + '/activity')}, {room: r.id, org: s.organisation_id, example: r.example})
          }
          const versions = new Map((await q('SELECT v.document_id,v.n,v.at,f.type,f.size FROM fundraise.document_version v JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE v.workspace_id=$1 AND v.document_id=ANY($2::uuid[])', [w, its.map(i => i.document_id)]))
            .map(v => [v.document_id + ':' + v.n, v]))
          // The room's own folders, in their order; documents in no folder come last.
          const folders = r.folders || [], rank = i => { const n = folders.findIndex(f => f.id === i.folder); return n < 0 ? folders.length : n }
          const out = [], lockedOut = []
          for (const i of [...its].sort((a, b) => rank(a) - rank(b) || a.position - b.position)) {
            if (i.removed_at) continue
            const folder = folders.find(f => f.id === i.folder)?.name || ''
            if (locked(x, i)) { lockedOut.push({name: i.name, folder}); continue }
            const v = versions.get(i.document_id + ':' + i.current_version)
            // New since your last visit: added, or given a new version, after it.
            const since = lastVisit ? new Date(lastVisit) : null
            const label = !since ? '' : new Date(i.added_at) > since ? 'New' : new Date(v.at) > since ? (i.current_version > 1 ? 'New version' : 'New') : ''
            out.push({doc: i.document_id, name: i.name, folder, type: v.type, size: Number(v.size), version: i.current_version, download: i.download || !viewableType(v.type), viewable: viewableType(v.type), new: label})
          }
          const cdaDoc = r.cda_document && await one(q, 'SELECT d.name,f.type FROM fundraise.document d JOIN fundraise.document_version v ON v.workspace_id=d.workspace_id AND v.document_id=d.id AND v.n=d.current_version JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE d.workspace_id=$1 AND d.id=$2', [w, r.cda_document])
          const c = cda ? cdaOf(cda) : null
          // Questions: this person's, and those of the colleagues they added (and of the contact who added them).
          const circle = [s.id, s.colleague_of].filter(Boolean)
          const qs = await q('SELECT x.*,d.name AS doc_name FROM fundraise.question x LEFT JOIN fundraise.document d ON d.workspace_id=x.workspace_id AND d.id=x.document_id WHERE x.workspace_id=$1 AND (x.share_id=ANY($2::uuid[]) OR x.share_id IN (SELECT id FROM fundraise.share WHERE workspace_id=$1 AND colleague_of=ANY($2::uuid[]))) ORDER BY x.at', [w, circle])
          const ws = await workspaceRow(w)
          return {workspace: w, company: ws.org_name || ws.title, today, share: s.id, room: r.id, name: r.name, welcome: R.SN.sanitize(r.welcome || ''), ends: R.dayOf(s.ends_on), by: s.by_name, access: x.access,
            watermark: Boolean(r.settings.watermark), colleagues: Boolean(r.settings.colleagues) && Boolean(s.organisation_id), domain: String(s.body.email).split('@')[1],
            me: {first: s.body.firstName, last: s.body.lastName || '', email: s.body.email},
            cda: r.cda_document && x.access === 'CDA pending' ? {name: cdaDoc?.name || 'CDA', type: cdaDoc?.type || 'File', status: AX.cdaStatus(c) || 'Sent', downloaded: c?.downloaded || null,
              returned: c?.returned ? {date: c.returned.date, by: c.returned.by} : null, waiting: x.access === 'CDA pending', waits: its.filter(i => i.wait_for_cda).length} : null,
            items: out, locked: lockedOut,
            questions: qs.map(y => ({id: y.id, text: y.text, date: R.dayOf(y.at), doc: y.doc_name || '', by: y.asked_by, answer: y.answer ? {text: y.answer.text, by: y.answer.by, date: R.dayOf(y.answer.at)} : null}))}
        }
        // A document opened in the viewer: a view row, and a ticket to read the file (10 minutes).
        case 'doc.view': case 'doc.download': {
          const w = await workspaceOf(), emails = await signedIn(w), x = await myShare(w, input.share, emails)
          const i = x.its.find(y => y.document_id === input.document)
          check(i && !i.removed_at, 'Document unavailable', 404)
          check(!locked(x, i), 'This document opens once your CDA is confirmed', 403)
          const v = await one(q, 'SELECT v.n,v.file_id,f.type,f.size,f.name FROM fundraise.document_version v JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE v.workspace_id=$1 AND v.document_id=$2 AND v.n=$3', [w, i.document_id, i.current_version])
          const who = 'v:' + emails[0], wm = x.r.settings.watermark ? nameOf(x.s.body) + ' · ' + x.s.body.email + ' · ' + day(today) : ''
          const refs = {name: nameOf(x.s.body), room: x.r.id, contact: x.s.contact_id, org: x.s.organisation_id, example: x.r.example}
          if (op === 'doc.view') {
            check(viewableType(v.type), 'This file can’t be viewed online. Download it to open it on your computer.', 415)
            const id = randomUUID()
            await q('INSERT INTO fundraise.view(id,workspace_id,share_id,contact_id,document_id,version) VALUES($1,$2,$3,$4,$5,$6)', [id, w, x.s.id, x.s.contact_id, i.document_id, v.n])
            await audit(w, emails, 'document.viewed', i.document_id, {room: x.r.name, document: i.name, version: v.n}, refs)
            return {view: id, ticket: ticket(contextKey, {workspace: w, file: v.file_id, purpose: 'view', who, name: i.name}), type: v.type, name: i.name, watermark: wm}
          }
          // View only refuses a download ticket. Files that cannot be viewed online are always downloadable.
          check(i.download || !viewableType(v.type), 'This document is view only', 403)
          const stamp = x.r.settings.watermark && v.type === 'PDF' ? wm : ''
          check(!stamp || Number(v.size) <= STAMP_MAX_BYTES, 'This document is too large to download with its watermark. Ask ' + x.s.by_name + ' for a copy.', 413)
          await q('INSERT INTO fundraise.download(id,workspace_id,share_id,contact_id,document_id,version,stamped) VALUES($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), w, x.s.id, x.s.contact_id, i.document_id, v.n, Boolean(stamp)])
          await audit(w, emails, 'document.downloaded', i.document_id, {room: x.r.name, document: i.name, version: v.n, stamped: Boolean(stamp) || undefined}, refs)
          return {ticket: ticket(contextKey, {workspace: w, file: v.file_id, purpose: 'download', who, name: i.name, stamp}), name: i.name, type: v.type}
        }
        // While a document is visible, every 15 s: its view's time grows by at most 15 s, and not after 30 minutes away.
        case 'doc.heartbeat': {
          const w = await workspaceOf(), emails = await signedIn(w)
          check(uuid(input.view), 'Invalid view')
          const v = await one(q, "SELECT v.*,c.body FROM fundraise.view v JOIN fundraise.contact c ON c.workspace_id=v.workspace_id AND c.id=v.contact_id WHERE v.workspace_id=$1 AND v.id=$2 FOR UPDATE OF v", [w, input.view])
          check(v && emails.includes(String(v.body.email).toLowerCase()), 'View unavailable', 404)
          const gap = (now - new Date(v.last_at)) / 1000
          const add = gap > VISIT_GAP_MS / 1000 ? 0 : Math.max(0, Math.min(HEARTBEAT_MAX, Math.round(gap)))
          await q('UPDATE fundraise.view SET seconds=seconds+$3,last_at=now() WHERE workspace_id=$1 AND id=$2', [w, v.id, add])
          return {seconds: v.seconds + add}
        }
        // An update: by the session (its recipient's email), or by the link alone when the workspace allows it.
        case 'update.open': case 'update.file': {
          let w, r
          if (input.token) {
            const L = await byToken(input.token)
            check(L.kind === 'update', 'This link opens a data room', 400)
            w = L.w; r = L.recipient
            const ws = await workspaceRow(w), alone = R.settings({...R.DEFAULT_SETTINGS, ...ws.settings}).updateLinkOpens
            if (!alone) await signedIn(w, L.email)
          } else {
            w = await workspaceOf()
            const emails = await signedIn(w)
            check(uuid(input.update), 'Invalid update')
            r = await one(q, 'SELECT * FROM fundraise.update_recipient WHERE workspace_id=$1 AND update_id=$2 AND lower(email)=ANY($3::text[])', [w, input.update, emails])
            check(r, 'Update unavailable', 404)
          }
          check(!r.revoked_at, 'This update is no longer available online. The email you received stays yours.', 410)
          const u = await one(q, 'SELECT * FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [w, r.update_id])
          check(u && u.state === 'sent', 'Update unavailable', 404)
          const docs = await q('SELECT d.id,d.name,d.current_version,f.type,f.size,f.id AS file_id FROM fundraise.document d JOIN fundraise.document_version v ON v.workspace_id=d.workspace_id AND v.document_id=d.id AND v.n=d.current_version JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE d.workspace_id=$1 AND d.id=ANY($2::uuid[])', [w, (u.files || []).map(f => f.doc)])
          const c = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, r.contact_id])
          const refs = {name: nameOf(c.body), contact: c.id, org: c.organisation_id, example: u.example}
          if (op === 'update.file') {
            const d = docs.find(x => x.id === input.document)
            check(d, 'File unavailable', 404)
            const purpose = input.purpose === 'view' && viewableType(d.type) ? 'view' : 'download'
            if (purpose === 'download') await q('INSERT INTO fundraise.download(id,workspace_id,update_id,contact_id,document_id,version) VALUES($1,$2,$3,$4,$5,$6)', [randomUUID(), w, u.id, c.id, d.id, d.current_version])
            else await q('INSERT INTO fundraise.view(id,workspace_id,update_id,contact_id,document_id,version) VALUES($1,$2,$3,$4,$5,$6)', [randomUUID(), w, u.id, c.id, d.id, d.current_version])
            return {ticket: ticket(contextKey, {workspace: w, file: d.file_id, purpose, who: 'v:' + c.body.email, name: d.name}), type: d.type, name: d.name}
          }
          if (!r.opened_at) await audit(w, [c.body.email], 'update.opened', u.id, {title: u.title}, refs)
          await q('UPDATE fundraise.update_recipient SET opened_at=coalesce(opened_at,now()),last_at=now() WHERE workspace_id=$1 AND update_id=$2 AND contact_id=$3', [w, u.id, c.id])
          await q('INSERT INTO fundraise.view(id,workspace_id,update_id,contact_id) VALUES($1,$2,$3,$4)', [randomUUID(), w, u.id, c.id])
          const ws = await workspaceRow(w)
          return {workspace: w, company: ws.org_name || ws.title, update: u.id, title: u.title, date: R.dayOf(u.shared?.at || u.date), by: u.shared?.by || r.sent_by_name, body: R.SN.sanitize(u.body || ''),
            files: docs.map(d => ({doc: d.id, name: d.name, type: d.type, size: Number(d.size), viewable: viewableType(d.type)}))}
        }
        // The CDA: download (Downloaded the first time), upload the signed copy (Returned; kept in Documents › CDAs).
        case 'cda.download': case 'cda.upload': {
          const w = await workspaceOf(), emails = await signedIn(w), x = await myShare(w, input.share, emails)
          check(x.r.cda_document, 'This room has no CDA', 404)
          const h = holderOf(x.contact), refs = {name: nameOf(x.s.body), room: x.r.id, contact: x.s.contact_id, org: x.s.organisation_id, example: x.r.example}
          if (op === 'cda.download') {
            const v = await one(q, 'SELECT v.file_id,d.name FROM fundraise.document d JOIN fundraise.document_version v ON v.workspace_id=d.workspace_id AND v.document_id=d.id AND v.n=d.current_version WHERE d.workspace_id=$1 AND d.id=$2', [w, x.r.cda_document])
            check(v, 'The CDA is unavailable. Reply to the email to ask for it.', 404)
            if (!x.cda?.downloaded) {
              await q('INSERT INTO fundraise.cda(workspace_id,holder,sent_at,downloaded) VALUES($1,$2,now(),$3) ON CONFLICT(workspace_id,holder) DO UPDATE SET downloaded=coalesce(fundraise.cda.downloaded,excluded.downloaded)', [w, h, json({at: now.toISOString(), by: nameOf(x.s.body)})])
              await audit(w, emails, 'cda.downloaded', h, {room: x.r.name}, refs)
            }
            return {ticket: ticket(contextKey, {workspace: w, file: v.file_id, purpose: 'download', who: 'v:' + emails[0], name: v.name}), name: v.name}
          }
          check(x.access === 'CDA pending', 'Your CDA is already final', 409)
          const f = await uploadedFile(q, w, input.file, emails)
          let folder = (await one(q, "SELECT id FROM fundraise.folder WHERE workspace_id=$1 AND system='cdas'", [w]))?.id
          if (!folder) { folder = randomUUID(); await q("INSERT INTO fundraise.folder(workspace_id,id,name,system,position) VALUES($1,$2,'CDAs','cdas',1000)", [w, folder]) }
          const holderName = x.contact.organisation_id ? (await one(q, 'SELECT body FROM fundraise.organisation WHERE workspace_id=$1 AND id=$2', [w, x.contact.organisation_id])).body.name : nameOf(x.s.body)
          const doc = randomUUID()
          await q('INSERT INTO fundraise.document(workspace_id,id,folder_id,name,example) VALUES($1,$2,$3,$4,$5)', [w, doc, folder, 'CDA ' + holderName + ' (signed) ' + today, x.r.example])
          await q("INSERT INTO fundraise.document_version(workspace_id,document_id,n,file_id,by_user,by_name) VALUES($1,$2,1,$3,'viewer',$4)", [w, doc, f.id, nameOf(x.s.body)])
          const returned = {at: now.toISOString(), by: nameOf(x.s.body), side: 'contact', document: doc}
          await q('INSERT INTO fundraise.cda(workspace_id,holder,sent_at,returned) VALUES($1,$2,now(),$3) ON CONFLICT(workspace_id,holder) DO UPDATE SET returned=excluded.returned', [w, h, json(returned)])
          await q("DELETE FROM fundraise.mail WHERE workspace_id=$1 AND sent_at IS NULL AND template='roomCdaReminder' AND context->>'holder'=$2", [w, h])
          await mailTeam(w, 'teamCdaReturned', 'cda', {asked: nameOf(x.s.body), contactOrg: holderName, link: appLink(w, 'room/' + x.r.id + '/people')}, {room: x.r.id, org: x.contact.organisation_id, example: x.r.example})
          await audit(w, emails, 'cda.returned', h, {room: x.r.name, holder: holderName}, refs)
          return {status: 'Returned'}
        }
        // A question about the room or one document, with files; private to the asker and their colleagues.
        case 'ask': {
          const w = await workspaceOf(), emails = await signedIn(w), x = await myShare(w, input.share, emails)
          check(title(input.text, R.LIMITS.message), 'Write your question first')
          let docName = ''
          if (input.document) {
            const i = x.its.find(y => y.document_id === input.document)
            check(i && !locked(x, i), 'Choose a document you can open', 400)
            docName = i.name
          }
          const files = []
          for (const f of (input.files ?? []).slice(0, 10)) { const row = await uploadedFile(q, w, f, emails); files.push({id: row.id, name: row.name, size: Number(row.size)}) }
          const id = randomUUID(), asker = nameOf(x.s.body)
          await q('INSERT INTO fundraise.question(workspace_id,id,room_id,share_id,document_id,text,files,asked_by,asked_email) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [w, id, x.r.id, x.s.id, input.document || null, input.text.trim(), json(files), asker, x.s.body.email])
          const company = await sender(w)
          // The receipt follows from what was already shared, so it goes on any plan.
          await mailContact(w, {template: 'questionReceipt', to: x.s.body.email, share: x.s.id, contact: x.s.contact_id, room: x.r.id, token: x.s.token,
            context: {org: company, user: x.s.by_name, userEmail: x.s.by_email, contact: asker, room: x.r.name, question: input.text.trim(), link: viewerLink(linkToken(secret, w, 'share', x.s.id, x.s.nonce)), automatic: true}}, x.r.example)
          await mailTeam(w, 'teamQuestion', 'question', {asked: asker, room: x.r.name, question: input.text.trim(), doc: docName, link: appLink(w, 'room/' + x.r.id + '/questions')}, {room: x.r.id, org: x.s.organisation_id, example: x.r.example})
          await audit(w, emails, 'question.asked', id, {room: x.r.name, question: input.text.trim(), document: docName || undefined}, {name: asker, room: x.r.id, contact: x.s.contact_id, org: x.s.organisation_id, example: x.r.example})
          return {id}
        }
        // A colleague at the same organisation, with an address at the same domain, where the room allows it. Their access
        // ends when the inviter's does.
        case 'colleague.add': {
          const w = await workspaceOf(), emails = await signedIn(w), x = await myShare(w, input.share, emails)
          check(x.r.settings.colleagues, 'This room does not take colleagues. Ask ' + x.s.by_name + '.', 403)
          check(x.s.organisation_id, 'Ask ' + x.s.by_name + ' to share the room with your colleague', 403)
          const ws = await workspaceRow(w)
          check(!ws.suspended && ws.plan && new Date(ws.paid_until) > now, 'Adding colleagues is not available right now. Ask ' + x.s.by_name + '.', 402)
          const body = R.contact({firstName: input.firstName, lastName: input.lastName, email: input.email, title: input.title})
          const domain = String(x.s.body.email).split('@')[1]
          check(body.email && body.email.split('@')[1] === domain, 'Use an @' + domain + ' address', 400)
          let c = await one(q, "SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND lower(body->>'email')=$2 AND archived_at IS NULL", [w, body.email])
          check(!c || c.organisation_id === x.s.organisation_id, 'Ask ' + x.s.by_name + ' to share the room with ' + body.email, 409)
          if (!c) {
            const id = randomUUID()
            await q('INSERT INTO fundraise.contact(workspace_id,id,organisation_id,body,example) VALUES($1,$2,$3,$4,$5)', [w, id, x.s.organisation_id, json(body), x.r.example])
            c = await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, id])
          }
          const existing = await q('SELECT * FROM fundraise.share WHERE workspace_id=$1 AND room_id=$2 AND contact_id=$3', [w, x.r.id, c.id])
          for (const e of existing) { try { await myShare(w, e.id, [c.body.email]); check(false, nameOf(c.body) + ' can already open ' + x.r.name, 409) } catch (err) { if (err.status === 409) throw err } }
          const sid = randomUUID(), nonce = randomBytes(12).toString('base64url'), token = linkToken(secret, w, 'share', sid, nonce), asker = nameOf(x.s.body)
          await q('INSERT INTO fundraise.share(workspace_id,id,room_id,contact_id,colleague_of,token,nonce,by_user,by_name,by_email,ends_on,example) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
            [w, sid, x.r.id, c.id, x.s.id, hash(token), nonce, 'viewer', asker, x.s.by_email, R.dayOf(x.s.ends_on), x.r.example])
          await mailContact(w, {template: 'colleagueAdded', to: c.body.email, share: sid, contact: c.id, room: x.r.id, org: c.organisation_id, token: hash(token),
            context: {org: ws.org_name || ws.title, user: x.s.by_name, userEmail: x.s.by_email, contact: nameOf(c.body), asked: asker, room: x.r.name, until: day(x.s.ends_on), link: viewerLink(token)}}, x.r.example)
          await mailTeam(w, 'teamColleague', 'colleague', {asked: asker, colleague: nameOf(c.body), room: x.r.name, link: appLink(w, 'room/' + x.r.id + '/people')}, {room: x.r.id, org: c.organisation_id, example: x.r.example})
          await audit(w, emails, 'colleague.added', x.r.id, {room: x.r.name, colleague: nameOf(c.body)}, {name: asker, room: x.r.id, contact: c.id, org: c.organisation_id, example: x.r.example})
          return {share: sid, until: R.dayOf(x.s.ends_on)}
        }
        // Before an upload (a signed CDA, a question's files): the workspace, the person and the limit.
        case 'upload.check': {
          const w = await workspaceOf(), emails = await signedIn(w)
          await myShare(w, input.share, emails)
          return {workspace: w, by: 'viewer:' + emails[0], limit: R.PG_FILE_BYTES}
        }
        default: check(false, 'Unknown operation')
      }
    })
    if (failure) throw failure
    return {result, cookie}
  }
}
// A file this viewer uploaded in the last hour and has not used yet.
async function uploadedFile(q, w, id, emails) {
  check(uuid(id), 'Upload the file first')
  const f = await one(q, "SELECT * FROM fundraise.file WHERE workspace_id=$1 AND id=$2 AND uploaded_by=ANY($3::text[]) AND uploaded_at>now()-interval '1 hour'", [w, id, emails.map(e => 'viewer:' + e)])
  check(f, 'Upload the file first', 404)
  const used = await one(q, "SELECT 1 FROM fundraise.document_version WHERE workspace_id=$1 AND file_id=$2 UNION SELECT 1 FROM fundraise.question WHERE workspace_id=$1 AND files @> $3::jsonb", [w, id, JSON.stringify([{id}])])
  check(!used, 'This file was already sent', 409)
  return f
}
