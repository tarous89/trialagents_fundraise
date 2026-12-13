// Viewer identity (PRODUCTION.md › Viewer identity). New in Fundraise: contacts need no TrialAgents account.
// - Email codes: 6 digits, stored as digests, valid 10 minutes, 5 attempts; at most 5 codes an hour per email and 30 an
//   hour per IP address. A request for an email without a share answers the same and sends nothing.
// - Viewer sessions: a row per session (30 days); the cookie fundraise_viewer holds its id, signed, for up to five
//   workspaces. A signed-in TrialAgents account whose email matches counts as a session too (view.mjs).
import {createHmac, randomInt, randomUUID, timingSafeEqual} from 'node:crypto'
import {check, FundraiseError} from './rules.mjs'

export const CODE_MINUTES = 10, CODE_ATTEMPTS = 5, CODES_PER_EMAIL = 5, CODES_PER_IP = 30, SESSION_DAYS = 30
export const COOKIE = 'fundraise_viewer'
const one = async (q, s, p) => (await q(s, p))[0]
const digest = (secret, w, email, code) => createHmac('sha256', secret).update(['fundraise-code-v1', w, email.toLowerCase(), code].join(':')).digest('hex')
const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y) }

// A new code for an email in a workspace, or null when the limits are reached. The caller emails it.
export async function issueCode(q, secret, {workspace, email, ip = ''}) {
  const perEmail = Number((await one(q, "SELECT count(*) AS n FROM fundraise.email_code WHERE lower(email)=lower($1) AND created_at>now()-interval '1 hour'", [email])).n)
  const perIp = ip ? Number((await one(q, "SELECT count(*) AS n FROM fundraise.email_code WHERE ip=$1 AND created_at>now()-interval '1 hour'", [ip])).n) : 0
  check(perEmail < CODES_PER_EMAIL && perIp < CODES_PER_IP, 'Too many codes were asked for. Try again in an hour.', 429)
  const code = String(randomInt(0, 1000000)).padStart(6, '0')
  await q("INSERT INTO fundraise.email_code(id,workspace_id,email,digest,ip,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '" + CODE_MINUTES + " minutes')", [randomUUID(), workspace, email.toLowerCase(), digest(secret, workspace, email, code), ip])
  return code
}
// Counts an attempt for every guess an IP makes without an email on record too, so guessing is limited either way.
export async function noteAttempt(q, {ip = ''}) {
  if (!ip) return
  const n = Number((await one(q, "SELECT count(*) AS n FROM fundraise.email_code WHERE ip=$1 AND created_at>now()-interval '1 hour'", [ip])).n)
  check(n < CODES_PER_IP, 'Too many codes were asked for. Try again in an hour.', 429)
}

// Checks a code: the newest live code for that email, 5 attempts, 10 minutes. Returns true, or an error to report.
export async function checkCode(q, secret, {workspace, email, code}) {
  check(typeof code === 'string' && /^\d{6}$/.test(code.replace(/\s+/g, '')), 'Enter the 6-digit code from the email')
  const c = code.replace(/\s+/g, '')
  const row = await one(q, 'SELECT * FROM fundraise.email_code WHERE workspace_id=$1 AND lower(email)=lower($2) ORDER BY created_at DESC LIMIT 1 FOR UPDATE', [workspace, email])
  check(row && !row.used_at, 'This code was already used. Ask for a new one.', 410)
  check(new Date(row.expires_at) > new Date(), 'This code has expired. Ask for a new one.', 410)
  check(row.attempts < CODE_ATTEMPTS, 'Too many wrong codes. Ask for a new one.', 429)
  // A wrong code is counted, and the count is kept: the caller commits, then reports the error (returned, not thrown).
  if (!safeEqual(row.digest, digest(secret, workspace, email, c))) {
    await q('UPDATE fundraise.email_code SET attempts=attempts+1 WHERE id=$1', [row.id])
    return new FundraiseError(row.attempts + 1 >= CODE_ATTEMPTS ? 429 : 403, row.attempts + 1 >= CODE_ATTEMPTS ? 'Too many wrong codes. Ask for a new one.' : 'That code is not right. Check the email and try again.')
  }
  await q('UPDATE fundraise.email_code SET used_at=now() WHERE id=$1', [row.id])
  return true
}

// Sessions: the cookie holds up to five "<id>.<signature>" values, one per workspace, newest first.
const sign = (secret, id) => id + '.' + createHmac('sha256', secret).update('fundraise-viewer-v1.' + id).digest('base64url')
export const readCookie = (secret, value) => String(value || '').split('|').map(v => {
  const [id, sig] = v.split('.')
  return id && sig && safeEqual(sign(secret, id), v) ? id : null
}).filter(Boolean).slice(0, 5)
export async function startSession(q, secret, {workspace, email, cookie}) {
  const id = randomUUID()
  await q("INSERT INTO fundraise.viewer_session(id,workspace_id,email,expires_at) VALUES($1,$2,$3,now()+interval '" + SESSION_DAYS + " days')", [id, workspace, email.toLowerCase()])
  // Keep the sessions of other workspaces; replace this workspace's.
  const others = []
  for (const sid of readCookie(secret, cookie)) {
    const s = await one(q, 'SELECT workspace_id FROM fundraise.viewer_session WHERE id=$1', [sid])
    if (s && s.workspace_id !== workspace) others.push(sid)
  }
  return {value: [id, ...others].slice(0, 5).map(x => sign(secret, x)).join('|'), maxAge: SESSION_DAYS * 86400}
}
// The live session of this workspace in the cookie: its email, or null.
export async function sessionEmail(q, secret, {workspace, cookie}) {
  for (const id of readCookie(secret, cookie)) {
    const s = await one(q, 'SELECT email,workspace_id FROM fundraise.viewer_session WHERE id=$1 AND expires_at>now() AND ended_at IS NULL', [id])
    if (s && s.workspace_id === workspace) return {id, email: s.email}
  }
  return null
}
export async function endSession(q, secret, {workspace, cookie}) {
  const kept = []
  for (const id of readCookie(secret, cookie)) {
    const s = await one(q, 'SELECT workspace_id FROM fundraise.viewer_session WHERE id=$1', [id])
    if (s?.workspace_id === workspace) await q('UPDATE fundraise.viewer_session SET ended_at=now() WHERE id=$1', [id]); else if (s) kept.push(id)
  }
  return kept.length ? {value: kept.map(x => sign(secret, x)).join('|'), maxAge: SESSION_DAYS * 86400} : {value: '', maxAge: 0}
}
