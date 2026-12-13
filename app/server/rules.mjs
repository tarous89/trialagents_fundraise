// Validation for TrialAgents Fundraise. Every write goes through these checks, whoever sends it: the web app, an
// assistant or a contact on the viewer page. Errors carry an HTTP status for the API route.
// Copied from TrialAgents Feasibility's rules; the list, statuses, segments, updates, documents and rooms are Fundraise's.
import '../shared/access.js'
import '../shared/activity.js'
import '../shared/audience.js'
import '../shared/sanitize.js'
export const AX = globalThis.FUNDRAISE_ACCESS
export const AC = globalThis.FUNDRAISE_ACTIVITY
export const AU = globalThis.FUNDRAISE_AUDIENCE
export const SN = globalThis.FUNDRAISE_SANITIZE

export class FundraiseError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; if (extra) Object.assign(this, extra) }
}
export function check(condition, message, status = 400, extra) {
  if (!condition) throw new FundraiseError(status, message, extra)
}
export const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export const key = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v)
export const title = (v, max = 240) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
export const text = (v, max = 20000) => v === undefined || v === null || (typeof v === 'string' && v.length <= max)
export const email = v => typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
export const isoDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v
export const plain = v => v && typeof v === 'object' && !Array.isArray(v)
const list = (v, max) => Array.isArray(v) && v.length <= max
const only = (o, keys) => Object.keys(o).every(k => keys.includes(k))
export const ids = (v, max = 500) => v === undefined || (list(v, max) && v.every(uuid))

// Limits (PRODUCTION.md › Limits).
export const LIMITS = {organisations: 20000, contacts: 20000, perOrganisation: 100, segments: 200, statuses: 50, labels: 50, recipients: 500, rooms: 200, documents: 5000,
  items: 1000, depth: 3, message: 10000, answer: 10000, written: 100000, screen: 24000, page: 500, logPage: 10, importRows: 500}
export const BUCKET_FILE_BYTES = 100 * 1024 * 1024
export const PG_FILE_BYTES = 25 * 1024 * 1024
export const ASSISTANT_FILE_BYTES = 8 * 1024 * 1024
export const PALETTE = ['#5b7bd0', '#2f8a64', '#8a5a2b', '#1f7a8c', '#8538a4', '#cd6835', '#c8553f', '#536478', '#e0a72e', '#7fb89c']
export const freeColour = list => PALETTE.find(c => !list.some(s => String(s.colour).toLowerCase() === c)) || PALETTE[list.length % PALETTE.length]

export const ORG_TYPES = ['Investor fund', 'Angel network', 'Pharma or corporate', 'Grant body', 'Advisory firm', 'Other']
export const NOTICE_KEYS = ['question', 'cda', 'colleague', 'firstOpen', 'accessEnded', 'nextStep', 'comment', 'weekly']
export const DEFAULT_PREFERENCES = {question: true, cda: true, colleague: true, firstOpen: false, accessEnded: true, nextStep: true, comment: true, weekly: false}
// Nothing about statuses, labels or segments comes predefined; only the organisation types start with a list.
export const DEFAULT_SETTINGS = {currency: 'EUR', dateFormat: 'short', accessDays: 30, downloads: true, watermark: false, cdaRemindDays: 7, updateLinkOpens: false,
  orgTypes: ORG_TYPES, orgStatuses: [], contactStatuses: [], labels: [], updateStatuses: []}
export const HEADS_UP_DAYS = [3, 1]
export const RECORD_HOW = ['Meeting', 'Call', 'Video call', 'Conference', 'Own email', 'Other']

const option = (o, what) => {
  check(plain(o) && key(o.id) && title(o.name, 60) && typeof o.colour === 'string' && /^#[0-9a-f]{6}$/i.test(o.colour), 'Each ' + what + ' needs a name of up to 60 characters and a colour')
  return {id: o.id, name: o.name.trim(), colour: o.colour.toLowerCase()}
}
export function options(arr, what, max) {
  check(list(arr, max), 'A list has up to ' + max + (what === 'status' ? ' statuses' : ' ' + what + 's'))
  const seen = new Set(), names = new Set()
  return arr.map(o => {
    const x = option(o, what)
    check(!seen.has(x.id), 'Duplicate ' + what); seen.add(x.id)
    check(!names.has(x.name.toLowerCase()), x.name + ' is in the list twice'); names.add(x.name.toLowerCase())
    return x
  })
}
export function settings(input) {
  check(plain(input), 'Invalid settings')
  const value = {...DEFAULT_SETTINGS, ...input}
  check(only(value, Object.keys(DEFAULT_SETTINGS)), 'Unknown setting')
  check(['EUR', 'USD', 'GBP', 'CHF'].includes(value.currency), 'Unknown currency')
  check(['short', 'dmy', 'mdy', 'iso'].includes(value.dateFormat), 'Unknown date format')
  check(Number.isInteger(value.accessDays) && value.accessDays >= 1 && value.accessDays <= 365, 'Access lasts 1 to 365 days')
  check(typeof value.downloads === 'boolean' && typeof value.watermark === 'boolean' && typeof value.updateLinkOpens === 'boolean', 'Invalid setting')
  check(Number.isInteger(value.cdaRemindDays) && value.cdaRemindDays >= 0 && value.cdaRemindDays <= 30, 'CDA reminders go 0 to 30 days after sharing (0 turns them off)')
  check(list(value.orgTypes, 30) && value.orgTypes.every(t => title(t, 60)) && new Set(value.orgTypes.map(t => t.toLowerCase())).size === value.orgTypes.length, 'Organisation types are up to 30 distinct names')
  value.orgTypes = value.orgTypes.map(t => t.trim())
  value.orgStatuses = options(value.orgStatuses, 'status', LIMITS.statuses)
  value.contactStatuses = options(value.contactStatuses, 'status', LIMITS.statuses)
  value.labels = options(value.labels, 'label', LIMITS.labels)
  value.updateStatuses = options(value.updateStatuses, 'status', LIMITS.statuses)
  return value
}
export function preferences(input) {
  check(plain(input) && Object.entries(input).every(([k, v]) => NOTICE_KEYS.includes(k) && typeof v === 'boolean'), 'Invalid notification preference')
  return input
}
// Room settings: the defaults come from Settings › App.
export function roomSettings(input, defaults) {
  const v = {accessDays: defaults.accessDays, downloads: defaults.downloads, watermark: defaults.watermark, colleagues: true, ...(input || {})}
  check(only(v, ['accessDays', 'downloads', 'watermark', 'colleagues']), 'Unknown room setting')
  check(Number.isInteger(v.accessDays) && v.accessDays >= 1 && v.accessDays <= 365, 'Access lasts 1 to 365 days')
  check(['downloads', 'watermark', 'colleagues'].every(k => typeof v[k] === 'boolean'), 'Invalid room setting')
  return v
}

export function organisation(input, types) {
  check(plain(input), 'Invalid organisation')
  check(title(input.name, 200), 'Name the organisation')
  check(text(input.website, 300) && text(input.location, 200) && text(input.focus, 1000), 'The website, location and focus are too long')
  const type = input.type || 'Other'
  check(title(type, 60), 'Invalid organisation type')
  const out = {name: input.name.trim(), type: types?.includes(type) ? type : type.trim(), website: String(input.website || '').trim(), location: String(input.location || '').trim(), focus: String(input.focus || '').trim()}
  // Provenance of an organisation an assistant suggested (ASSISTANTS.md): kept as it was set when it was added.
  if (input.suggested) {
    const g = input.suggested
    check(plain(g) && title(g.by, 40) && isoDate(g.date) && list(g.sources, 10) && g.sources.every(x => title(x, 300)), 'Invalid sources')
    out.suggested = {by: g.by, date: g.date, sources: g.sources.map(x => x.trim())}
  }
  return out
}
export function contact(input) {
  check(plain(input), 'Invalid contact')
  const firstName = String(input.firstName ?? input.first ?? '').trim(), lastName = String(input.lastName ?? input.last ?? '').trim()
  check(firstName && firstName.length <= 120 && lastName.length <= 120, 'A contact needs a first name')
  const mail = String(input.email ?? '').trim().toLowerCase()
  check(!mail || email(mail), mail + ' is not an email address')
  check(text(input.title, 240) && text(input.phone, 60), 'The title or phone is too long')
  return {firstName, lastName, title: String(input.title || '').trim(), email: mail, phone: String(input.phone || '').trim()}
}
// An audience as the user chose it. A whole organisation reaches its contacts now and later, minus excluded ones.
export function audience(input) {
  const a = input ?? {}
  check(plain(a) && only(a, ['segments', 'orgs', 'contacts', 'excluded', 'everyone']), 'Invalid audience')
  for (const k of ['segments', 'orgs', 'contacts', 'excluded']) check(ids(a[k], 1000), 'Invalid audience')
  return {segments: a.segments || [], orgs: a.orgs || [], contacts: a.contacts || [], excluded: a.excluded || [], ...(a.everyone ? {everyone: true} : {})}
}
export const written = (html, max = LIMITS.written) => { check(text(html, max * 2), 'The text is too long'); try { return SN.sanitize(html || '', {max}) } catch (e) { check(false, e.message) } }

// Calendar dates. An end date passes when that day ends in UTC.
export const today = (now = new Date()) => now.toISOString().slice(0, 10)
export const dayOf = v => v == null ? null : typeof v === 'string' ? v.slice(0, 10) : new Date(v).toISOString().slice(0, 10)
export const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }
// Heads-ups 3 days and 1 day before an end date, at 08:00 UTC.
export const headsUpAt = (endsOn, days) => new Date(addDays(dayOf(endsOn), -days) + 'T08:00:00Z')
