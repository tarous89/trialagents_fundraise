// Outbox delivery. Rows are written by store.mjs and view.mjs in the transaction that causes them; this sends due rows,
// rechecking at send time what may have changed since (NOTIFICATIONS.md › Delivery):
// - team emails: the member still belongs to the workspace (Premium for non-owners) and has not switched the category off;
// - invitations: Premium and the invitation still pending;
// - contact emails with a link: the share's or update's link is still current (not re-shared), and not revoked or closed;
// - scheduled emails (automatic): also Premium, and still applicable: a heads-up only while the share is open and its end
//   date is the one it was written for; a CDA reminder only while the CDA is neither returned nor final and documents wait;
//   the team's Access ended only for shares that did end on that date; a next step only while it is unchanged;
// - the weekly summary: worked out now, and dropped when there is nothing to report.
// The provider idempotency key ties an accepted email to its outbox row, so a retry after a crash cannot send twice.
// Copied from TrialAgents Feasibility.
import '../shared/emails.js'
import {paidPlan, day} from './store.mjs'
import {accessOfRows, openAccess, holderOf, cdaOf} from './model.mjs'
import {today as todayOf, addDays, dayOf, AX, AC} from './rules.mjs'
export const EMAILS = globalThis.FUNDRAISE_EMAILS
export const LOGO = 'https://intel.trialagents.com/trialagents-mark-black.png'
export const ADDRESS = 'fundraise@trialagents.com'
const one = async (q, s, p) => (await q(s, p))[0]

export async function deliverMail(db, send, {limit = 25, logo = LOGO, now = () => new Date(), origin = 'https://fundraise.trialagents.com'} = {}) {
  let sent = 0
  for (let i = 0; i < limit; i++) {
    const found = await db.transaction(async q => {
      const job = await one(q, `SELECT j.*,w.plan,w.paid_until,w.suspended FROM fundraise.mail j JOIN fundraise.workspace w ON w.id=j.workspace_id
        WHERE j.sent_at IS NULL AND j.due_at<=now() ORDER BY j.due_at,j.id LIMIT 1 FOR UPDATE OF j SKIP LOCKED`, [])
      if (!job) return false
      const plan = paidPlan(job), t = EMAILS.T[job.template], today = todayOf(now()), w = job.workspace_id
      let allowed = Boolean(t), context = job.context
      if (allowed && job.automatic && t.audience === 'contact') allowed = plan === 'premium'
      if (allowed && job.invitation_id) {
        allowed = plan === 'premium' && Boolean(await one(q, 'SELECT 1 FROM fundraise.invitation WHERE id=$1 AND expires>now()', [job.invitation_id]))
      } else if (allowed && job.user_id) {
        const member = await one(q, 'SELECT role,preferences FROM fundraise.member WHERE workspace_id=$1 AND user_id=$2', [w, job.user_id])
        allowed = Boolean(member) && (member.role === 'owner' || plan === 'premium') && (!job.category || member.preferences[job.category] !== false)
      }
      // A share's email: the link is still current, and (for scheduled ones) still applies.
      if (allowed && job.share_id) {
        const s = await one(q, 'SELECT * FROM fundraise.share WHERE workspace_id=$1 AND id=$2', [w, job.share_id])
        const r = s && await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, s.room_id])
        const c = s && await one(q, 'SELECT * FROM fundraise.contact WHERE workspace_id=$1 AND id=$2', [w, s.contact_id])
        allowed = Boolean(s && r && c) && !r.example && !s.example && !c.archived_at && (!job.token || s.token === job.token)
        if (allowed && job.token) {
          const items = await q('SELECT * FROM fundraise.room_item WHERE workspace_id=$1 AND room_id=$2', [w, r.id])
          const cda = await one(q, 'SELECT * FROM fundraise.cda WHERE workspace_id=$1 AND holder=$2', [w, holderOf(c)])
          const a = accessOfRows({room: r, items, share: s, contact: c, cda, today})
          allowed = openAccess(a)
          if (allowed && job.template === 'accessEnding') { allowed = dayOf(s.ends_on) === context.until_on || day(s.ends_on) === context.until; context = {...context, until: day(s.ends_on)} }
          if (allowed && job.template === 'roomCdaReminder') allowed = a === 'CDA pending' && ['Sent', 'Downloaded'].includes(AX.cdaStatus(cda && cdaOf(cda)))
        }
      }
      if (allowed && job.update_id && job.contact_id) {
        const r = await one(q, 'SELECT * FROM fundraise.update_recipient WHERE workspace_id=$1 AND update_id=$2 AND contact_id=$3', [w, job.update_id, job.contact_id])
        const u = await one(q, 'SELECT example FROM fundraise.investor_update WHERE workspace_id=$1 AND id=$2', [w, job.update_id])
        allowed = Boolean(r && u) && !u.example && !r.revoked_at && (!job.token || r.token === job.token)
      }
      // The team's Access ended: the shares of that room that ended on that date and were not extended, worked out now.
      if (allowed && job.template === 'teamAccessEnded') {
        const r = await one(q, 'SELECT * FROM fundraise.room WHERE workspace_id=$1 AND id=$2', [w, context.roomId])
        const ended = r && !r.closed_at && !r.example ? await q(`SELECT s.*,c.body,c.organisation_id,o.body AS org FROM fundraise.share s JOIN fundraise.contact c ON c.workspace_id=s.workspace_id AND c.id=s.contact_id
          LEFT JOIN fundraise.organisation o ON o.workspace_id=c.workspace_id AND o.id=c.organisation_id WHERE s.workspace_id=$1 AND s.room_id=$2 AND s.ends_on=$3::date AND s.revoked_at IS NULL AND s.closed_at IS NULL`, [w, r.id, context.date]) : []
        allowed = ended.length > 0
        context = {...context, items: ended.map(s => [s.body.firstName, s.body.lastName].filter(Boolean).join(' ') + (s.org ? ' · ' + s.org.name : ''))}
      }
      if (allowed && job.template === 'teamNextStep') {
        const o = await one(q, 'SELECT * FROM fundraise.organisation WHERE workspace_id=$1 AND id=$2', [w, job.organisation_id])
        allowed = Boolean(o) && !o.archived_at && !o.example && o.owner === job.user_id && o.next_step?.date === context.date && o.next_step?.text === context.step
      }
      if (allowed && job.template === 'teamWeekly') {
        context = {...context, items: await weeklyItems(q, w, today)}
        allowed = context.items.length > 0
      }
      if (!allowed) { await q('DELETE FROM fundraise.mail WHERE id=$1', [job.id]); return true }
      const m = EMAILS.render(job.template, context, logo)
      try {
        await send({id: job.id, to: job.recipient, from: m.from, replyTo: m.replyTo, subject: m.subject, html: m.html, text: m.text})
        // The link, code and message are not kept once sent; the audit row records what went where.
        await q("UPDATE fundraise.mail SET sent_at=now(),context='{}' WHERE id=$1", [job.id])
        await q(`INSERT INTO fundraise.audit(workspace_id,actor,actor_name,source,action,target,organisation_id,contact_id,room_id,details) VALUES($1,'system','TrialAgents','email','email.sent',$2,$3,$4,$5,$6)`,
          [w, job.share_id ?? job.update_id ?? job.user_id ?? null, job.organisation_id, job.contact_id, job.room_id,
            JSON.stringify({template: job.template, to: t.audience === 'team' ? 'team member' : job.recipient, subject: job.template === 'contactCode' ? 'Email code' : m.subject, audience: t.audience, automatic: job.automatic || undefined})])
        sent++
      } catch {
        await q("UPDATE fundraise.mail SET attempts=attempts+1,due_at=now()+least(3600,30*(attempts+1))*interval '1 second' WHERE id=$1", [job.id])
      }
      return true
    })
    if (!found) break
  }
  return sent
}

// The weekly summary: questions open, CDAs to confirm, access ending this week, most engaged.
async function weeklyItems(q, w, today) {
  const n = async (sql, p = [w]) => Number((await one(q, sql, p)).n)
  const questions = await n('SELECT count(*) AS n FROM fundraise.question x JOIN fundraise.room r ON r.workspace_id=x.workspace_id AND r.id=x.room_id WHERE x.workspace_id=$1 AND x.answer IS NULL AND x.closed_at IS NULL AND NOT r.example')
  const cdas = await n("SELECT count(*) AS n FROM fundraise.cda c WHERE c.workspace_id=$1 AND c.returned IS NOT NULL AND c.final IS NULL AND NOT EXISTS(SELECT 1 FROM fundraise.organisation o WHERE o.workspace_id=c.workspace_id AND 'o:'||o.id=c.holder AND o.example) AND NOT EXISTS(SELECT 1 FROM fundraise.contact x WHERE x.workspace_id=c.workspace_id AND 'c:'||x.id=c.holder AND x.example)")
  const ending = await n('SELECT count(*) AS n FROM fundraise.share s JOIN fundraise.room r ON r.workspace_id=s.workspace_id AND r.id=s.room_id WHERE s.workspace_id=$1 AND NOT s.example AND s.revoked_at IS NULL AND s.closed_at IS NULL AND r.closed_at IS NULL AND s.ends_on BETWEEN $2::date AND $3::date', [w, today, addDays(today, 7)])
  const top = await one(q, `SELECT coalesce(o.body->>'name',c.body->>'firstName'||' '||(c.body->>'lastName')) AS name,sum(v.seconds)::int AS s FROM fundraise.view v JOIN fundraise.contact c ON c.workspace_id=v.workspace_id AND c.id=v.contact_id
    LEFT JOIN fundraise.organisation o ON o.workspace_id=c.workspace_id AND o.id=c.organisation_id WHERE v.workspace_id=$1 AND v.share_id IS NOT NULL AND v.started_at>$2::date - 7 AND NOT c.example GROUP BY 1 ORDER BY 2 DESC LIMIT 1`, [w, today])
  return [['Open questions', questions], ['Signed CDAs to confirm', cdas], ['Access ending this week', ending]].filter(([, v]) => v).map(([k, v]) => [k, String(v)])
    .concat(top?.s ? [['Most engaged', top.name + ' · ' + AC.mins(top.s)]] : [])
}

// Queues next Monday's weekly summary (08:00 UTC) for every member who turned it on. Run hourly by the worker; the dedupe
// key weekly:<workspace>:<member>:<week> makes it idempotent.
export async function scheduleWeekly(db, {origin = 'https://fundraise.trialagents.com', now = new Date()} = {}) {
  const t = todayOf(now), dow = new Date(t + 'T00:00:00Z').getUTCDay(), monday = addDays(t, ((8 - dow) % 7) || 7)
  return db.transaction(async q => {
    const rows = await q(`SELECT m.workspace_id,m.user_id,m.email,m.display_name,m.role,w.org_name,w.title,w.plan,w.paid_until,w.suspended FROM fundraise.member m JOIN fundraise.workspace w ON w.id=m.workspace_id
      WHERE (m.preferences->>'weekly')='true'`, [])
    let queued = 0
    for (const r of rows) {
      if (r.role !== 'owner' && paidPlan(r) !== 'premium') continue
      const res = await q(`INSERT INTO fundraise.mail(id,workspace_id,template,recipient,context,dedupe,category,user_id,automatic,due_at) VALUES(gen_random_uuid(),$1,'teamWeekly',$2,$3,$4,'weekly',$5,true,$6::timestamptz) ON CONFLICT(dedupe) DO NOTHING RETURNING id`,
        [r.workspace_id, r.email, JSON.stringify({org: r.org_name || r.title, user: r.display_name, items: [], link: origin + '/?workspace=' + r.workspace_id, automatic: true}), 'weekly:' + r.workspace_id + ':' + r.user_id + ':' + monday, r.user_id, monday + 'T08:00:00Z'])
      queued += res.length
    }
    return queued
  })
}

// Resend API sender. `from` is the deployment's verified sender (AUTH_FROM_EMAIL): its address replaces the default one and
// the email keeps its "<company> via TrialAgents" display name. No new sender variable.
export function resendSender({apiKey, from, fetch = globalThis.fetch}) {
  const address = from && (/<([^<>\s]+@[^<>\s]+)>/.exec(from)?.[1] || (/^[^<>\s"]+@[^<>\s"]+$/.test(from.trim()) ? from.trim() : null))
  const sender = f => address ? f.replace(/<[^<>]*>\s*$/, '<' + address + '>') : f
  return async mail => {
    const response = await fetch('https://api.resend.com/emails', {method: 'POST',
      headers: {Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Idempotency-Key': 'fundraise/' + mail.id},
      body: JSON.stringify({from: sender(mail.from), to: [mail.to], reply_to: mail.replyTo || undefined, subject: mail.subject, html: mail.html, text: mail.text}), signal: AbortSignal.timeout(10000)})
    if (!response.ok) throw new Error('Email provider returned ' + response.status)
  }
}
