// The workspace as the interface draws it: the reviewed prototype's model (prototype/src/data.js), read from the
// database. bootstrap returns it; the client renders Overview, Investors, Updates, Documents and Data rooms from it, as
// the prototype does, and the server uses the same shape with the shared rules (access, audiences, activity).
// Lists are paged at 500 rows (LIMITS.page) with a `more` flag each; bodies, notes, the activity of a record and the log
// are read on demand (organisation.read, contact.read, update.read, activity.list, logs).
import {LIMITS, dayOf, AX} from './rules.mjs'

const iso = v => v ? new Date(v).toISOString() : null
const day = v => v ? dayOf(v) : null
const size = n => n == null ? '' : n < 1024 ? n + ' B' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
export const holderOf = c => c.organisation_id ? 'o:' + c.organisation_id : 'c:' + c.id
const holderKey = h => h.startsWith('o:') ? {org: h.slice(2)} : {contact: h.slice(2)}
const sequence = async fns => { const out = []; for (const f of fns) out.push(await f()); return out }

// Rows to the model's records.
export const orgOf = o => ({id: o.id, name: o.body.name, type: o.body.type || 'Other', website: o.body.website || '', location: o.body.location || '', focus: o.body.focus || '', ...(o.body.suggested ? {suggested: o.body.suggested} : {}),
  statuses: o.statuses || [], owner: o.owner || '', next: o.next_step ? {text: o.next_step.text, date: o.next_step.date} : null, created: day(o.created_at), archived: Boolean(o.archived_at), example: o.example,
  notes: (o.notes || []).map(n => ({text: n.text, by: n.by, date: day(n.at)})), files: (o.files || []).map(f => ({id: f.id, name: f.name, size: size(f.size)}))})
export const contactOf = c => ({id: c.id, org: c.organisation_id || '', first: c.body.firstName, last: c.body.lastName || '', title: c.body.title || '', email: c.body.email || '', phone: c.body.phone || '',
  statuses: c.statuses || [], archived: Boolean(c.archived_at), created: day(c.created_at), example: c.example})
export const cdaOf = x => ({...holderKey(x.holder), doc: x.document || null, sent: day(x.sent_at), downloaded: day(x.downloaded?.at), returned: x.returned ? {date: day(x.returned.at), by: x.returned.by, doc: x.returned.document || null, side: x.returned.side} : null,
  final: x.final ? {date: day(x.final.at), at: iso(x.final.at), by: x.final.by, note: x.final.note || undefined, source: x.final.source, doc: x.final.document || null} : null})
export const shareOf = s => ({id: s.id, room: s.room_id, contact: s.contact_id, by: s.by_name, byId: s.by_user, from: day(s.starts_at), fromAt: iso(s.starts_at), ends: day(s.ends_on), opened: day(s.opened_at), last: day(s.last_at), visits: s.visits,
  revoked: day(s.revoked_at), closedAt: day(s.closed_at), extended: day(s.extended_at), colleagueOf: s.colleague_of || undefined, skipCda: s.skip_cda || undefined, freshCda: s.fresh_cda || undefined})
export const roomOf = (r, items) => ({id: r.id, name: r.name, welcome: r.welcome, description: r.description || '', folders: r.folders || [], created: day(r.created_at), settings: r.settings, cda: r.cda_document || null, closed: day(r.closed_at), revision: r.revision,
  notifiedAt: iso(r.notified_at), example: r.example,
  items: items.filter(i => i.room_id === r.id).sort((a, b) => a.position - b.position).map(i => ({doc: i.document_id, wait: i.wait_for_cda, download: i.download, added: iso(i.added_at), folder: i.folder || undefined}))})
export const documentOf = (d, versions) => ({id: d.id, folder: d.folder_id, name: d.name, type: versions.at(-1)?.type || 'File', example: d.example,
  versions: versions.map(v => ({n: v.n, size: size(Number(v.size)), bytes: Number(v.size), by: v.by_name, date: day(v.at), at: iso(v.at), file: v.file_id, type: v.type}))})
export const updateOf = (u, recipients = []) => ({id: u.id, title: u.title, date: day(u.date), labels: u.labels || [], statuses: u.statuses || [], audience: {segments: [], orgs: [], contacts: [], excluded: [], ...u.audience}, state: u.state,
  shared: u.shared ? {...u.shared, date: day(u.shared.at)} : null, files: u.files || [], comments: (u.comments || []).map(c => ({...c, date: day(c.at)})), drafted: u.drafted_by || undefined, revision: u.revision,
  author: u.author || undefined, example: u.example, hasBody: Boolean(u.body), hasNotes: Boolean(u.notes),
  recipients: recipients.filter(r => r.update_id === u.id).map(r => [r.contact_id, day(r.opened_at)]), revoked: recipients.filter(r => r.update_id === u.id && r.revoked_at).map(r => r.contact_id)})
export const questionOf = q => ({id: q.id, room: q.room_id, share: q.share_id, doc: q.document_id || '', text: q.text, date: day(q.at), at: iso(q.at), assignee: q.assignee || '', files: q.files || [],
  by: q.asked_by, answer: q.answer ? {text: q.answer.text, by: q.answer.by, date: day(q.answer.at), files: q.answer.files || []} : null, closed: day(q.closed_at)})

// One page of a list. offset 0 is what bootstrap returns.
export const LISTS = {
  orgs: ['SELECT * FROM fundraise.organisation WHERE workspace_id=$1 ORDER BY lower(body->>\'name\'),id', orgOf],
  contacts: ['SELECT * FROM fundraise.contact WHERE workspace_id=$1 ORDER BY lower(body->>\'lastName\'),lower(body->>\'firstName\'),id', contactOf],
}
export async function page(q, w, list, offset = 0) {
  const [sql, map] = LISTS[list]
  const rows = await q(sql + ' LIMIT ' + (LIMITS.page + 1) + ' OFFSET ' + Math.max(0, offset | 0), [w])
  return {rows: rows.slice(0, LIMITS.page).map(map), more: rows.length > LIMITS.page}
}

// The whole model, except bodies and the log. Views and downloads: per share or update, document and day, newest 5,000.
export async function snapshot(q, w, today) {
  const W = [w]
  const [orgs, contacts, segments, members, folders, docs, versions, rooms, items, shares, cdas, views, downloads, questions, updates, recipients] = await sequence([
    () => page(q, w, 'orgs'), () => page(q, w, 'contacts'),
    () => q('SELECT id,name,colour,example FROM fundraise.segment WHERE workspace_id=$1 ORDER BY lower(name),id', W),
    () => q('SELECT segment_id,organisation_id,contact_id,excluded FROM fundraise.segment_member WHERE workspace_id=$1', W),
    () => q('SELECT id,parent_id,name,system,position,example FROM fundraise.folder WHERE workspace_id=$1 ORDER BY system NULLS FIRST,position,lower(name)', W),
    () => q('SELECT id,folder_id,name,current_version,example,created_at FROM fundraise.document WHERE workspace_id=$1 AND removed_at IS NULL ORDER BY lower(name),id', W),
    () => q('SELECT v.document_id,v.n,v.file_id,v.by_name,v.at,f.size,f.type FROM fundraise.document_version v JOIN fundraise.file f ON f.workspace_id=v.workspace_id AND f.id=v.file_id WHERE v.workspace_id=$1 ORDER BY v.document_id,v.n', W),
    () => q('SELECT * FROM fundraise.room WHERE workspace_id=$1 ORDER BY created_at,id', W),
    () => q('SELECT room_id,document_id,folder,position,wait_for_cda,download,added_at FROM fundraise.room_item WHERE workspace_id=$1', W),
    () => q('SELECT * FROM fundraise.share WHERE workspace_id=$1 ORDER BY starts_at,id', W),
    () => q('SELECT * FROM fundraise.cda WHERE workspace_id=$1', W),
    () => q(`SELECT share_id,document_id,(started_at AT TIME ZONE 'UTC')::date::text AS d,sum(seconds)::int AS s FROM fundraise.view WHERE workspace_id=$1 AND share_id IS NOT NULL
      GROUP BY share_id,document_id,d ORDER BY d DESC LIMIT 5001`, W),
    () => q(`SELECT share_id,document_id,(at AT TIME ZONE 'UTC')::date::text AS d FROM fundraise.download WHERE workspace_id=$1 AND share_id IS NOT NULL ORDER BY at DESC LIMIT 5001`, W),
    () => q('SELECT * FROM fundraise.question WHERE workspace_id=$1 ORDER BY at,id', W),
    () => q('SELECT id,title,date,labels,statuses,audience,state,shared,files,comments,drafted_by,author,revision,example,created_at,body<>\'\' AS body,notes<>\'\' AS notes FROM fundraise.investor_update WHERE workspace_id=$1 ORDER BY date DESC,created_at DESC', W),
    () => q('SELECT update_id,contact_id,opened_at,revoked_at FROM fundraise.update_recipient WHERE workspace_id=$1 ORDER BY sent_at,contact_id', W),
  ])
  const vs = new Map()
  for (const v of versions) { if (!vs.has(v.document_id)) vs.set(v.document_id, []); vs.get(v.document_id).push(v) }
  const segs = segments.map(g => ({id: g.id, name: g.name, example: g.example, members: members.filter(m => m.segment_id === g.id).map(m => m.organisation_id ? {org: m.organisation_id, excluded: m.excluded || []} : {contact: m.contact_id})}))
  return {
    today,
    orgs: orgs.rows, contacts: contacts.rows, segments: segs,
    folders: folders.map(f => ({id: f.id, name: f.name, parent: f.parent_id || '', system: f.system || undefined, example: f.example})),
    documents: docs.map(d => documentOf(d, (vs.get(d.id) || []).filter(v => v.n <= d.current_version))),
    rooms: rooms.map(r => roomOf(r, items)), shares: shares.map(shareOf), cdas: cdas.map(cdaOf),
    views: views.slice(0, 5000).map(v => [v.share_id, v.document_id, v.d, v.s]), downloads: downloads.slice(0, 5000).map(v => [v.share_id, v.document_id, v.d]),
    questions: questions.map(questionOf),
    updates: updates.map(u => ({...updateOf({...u, body: u.body ? 'x' : '', notes: u.notes ? 'x' : ''}, recipients)})),
    more: {orgs: orgs.more, contacts: contacts.more, views: views.length > 5000, downloads: downloads.length > 5000},
  }
}

// The access of one share, by the shared rule, from rows.
export function accessOfRows({room, items, share, contact, cda, today}) {
  const D = {today, rooms: [roomOf(room, items)], contacts: [contactOf(contact)], cdas: cda ? [cdaOf(cda)] : []}
  return AX.accessOf(D, shareOf(share))
}
export const openAccess = a => AX.isOpenAccess(a)
