// Local server for development and the browser test (copied from TrialAgents Feasibility's): the built page (npm run
// build), the APIs on the real server code (app/server/http.mjs, the same handlers the Intel routes use) with an
// in-memory PGlite database behind the host-db stand-in, a stand-in sign-in, and the outbox delivered to memory instead
// of Resend. Not used in production, where the Intel app serves Fundraise (integration/intel-app).
//   node scripts/dev-server.mjs [port]
// Sign in at /auth with any email. /dev/plan?plan=premium makes your workspace paid (plan=free lapses it); /dev/mail lists
// delivered emails (with links and codes) as JSON; /dev/time?days=N moves end dates and heads-ups as if N days passed.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {Readable} from 'node:stream'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from '../tests/host-db.mjs'
import {fundraise, DEV_SECRET} from '../app/server/store.mjs'
import {viewer} from '../app/server/view.mjs'
import {deliverMail} from '../app/server/mail.mjs'
import {storageFor} from '../app/server/storage.mjs'
import {fundraiseHttp} from '../app/server/http.mjs'
import {liveHub, openStream, streamHeaders, UUID} from '../app/server/live.mjs'

export async function startDevServer(port = 4317, {log = false} = {}) {
  const here = p => new URL(p, import.meta.url)
  const pg = new PGlite()
  await pg.exec(await readFile(here('../app/server/schema.sql'), 'utf8'))
  const db = hostDb(pg)
  const origin = 'http://localhost:' + port
  const people = new Map(), support = []
  const account = {read: async u => people.get(u.id) ?? {email: u.email, firstName: u.firstName ?? '', lastName: u.lastName ?? '', organization: ''},
    save: async (u, x) => { people.set(u.id, {email: u.email, ...x}); return people.get(u.id) }, support: async (u, message) => { support.push({email: u.email, message}) }}
  const storages = storageFor(db)
  const secret = DEV_SECRET, contextKey = DEV_SECRET + '-files'
  const run = fundraise(db, {origin, account, secret, contextKey, storageLimit: storages.current.limit})
  const view = viewer(db, {origin, secret, contextKey})
  const hub = liveHub((channel, fn) => pg.listen(channel, fn))
  const mail = []
  const timer = setInterval(() => deliverMail(db, async m => { mail.push(m) }, {origin}).catch(() => {}), 300)
  const userOf = req => {
    const email = /(?:^|;\s*)dev_user=([^;]+)/.exec(req.headers.cookie || '')?.[1]
    if (!email) return null
    const e = decodeURIComponent(email), [first, last = 'Example'] = e.split('@')[0].split(/[._]/).map(w => w.replace(/^./, c => c.toUpperCase()))
    return {id: 'dev:' + createHash('sha256').update(e).digest('hex').slice(0, 16), email: e, firstName: first, lastName: last}
  }
  const http = fundraiseHttp({db, run, view, storages, secret, contextKey, origin, secure: false, user: async request => userOf({headers: {cookie: request.headers.get('cookie')}})})
  const toRequest = (req, url) => new Request(url, {method: req.method, headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string'), ...(req.method === 'GET' || req.method === 'HEAD' ? {} : {body: Readable.toWeb(req), duplex: 'half'})})
  const sendResponse = async (res, response) => {
    res.writeHead(response.status, Object.fromEntries(response.headers))
    if (!response.body) return res.end()
    for await (const chunk of response.body) res.write(chunk)
    res.end()
  }
  const body = req => new Promise((ok, fail) => { let s = ''; req.on('data', c => { s += c; if (s.length > 1e6) fail(new Error('Too large')) }); req.on('end', () => ok(s)); req.on('error', fail) })
  const send = (res, status, type, data, headers = {}) => { res.writeHead(status, {'Content-Type': type, 'Cache-Control': 'no-store', ...headers}); res.end(data) }
  const json = (res, status, data) => send(res, status, 'application/json', JSON.stringify(data))
  const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"
  const ASSETS = {'fundraise.js': 'text/javascript', 'pdf.min.mjs': 'text/javascript', 'pdf.worker.min.mjs': 'text/javascript'}
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, origin), user = userOf(req)
    try {
      if (log) console.log(req.method, url.pathname)
      if (req.method === 'POST' && url.pathname === '/api/fundraise') return sendResponse(res, await http.team(toRequest(req, url)))
      if (req.method === 'POST' && url.pathname === '/api/fundraise/view') return sendResponse(res, await http.viewer(toRequest(req, url)))
      if (req.method === 'POST' && url.pathname === '/api/fundraise/upload') return sendResponse(res, await http.upload(toRequest(req, url)))
      if (req.method === 'GET' && url.pathname.startsWith('/api/fundraise/file/')) return sendResponse(res, await http.file(toRequest(req, url), decodeURIComponent(url.pathname.slice('/api/fundraise/file/'.length))))
      if (req.method === 'GET' && url.pathname === '/api/fundraise/events') {
        const workspace = url.searchParams.get('workspace') || ''
        if (!user) return json(res, 401, {error: 'Sign in to continue'})
        if (!UUID.test(workspace)) return json(res, 400, {error: 'Choose a workspace'})
        const latest = async () => (await run(user, {op: 'activity.latest', workspace}, 'web')).latest
        try { await latest() } catch (e) { return json(res, e.status || 500, {error: e.message}) }
        res.writeHead(200, streamHeaders)
        const stop = await openStream({hub, workspace, latest, write: t => res.write(t)})
        req.on('close', stop)
        return
      }
      if (url.pathname === '/api/auth/logout') return send(res, 200, 'text/plain', 'ok', {'Set-Cookie': 'dev_user=; Path=/; Max-Age=0'})
      if (url.pathname === '/auth') {
        if (req.method === 'POST') { const f = new URLSearchParams(await body(req)), back = f.get('return') || '/'; return send(res, 303, 'text/plain', '', {'Set-Cookie': 'dev_user=' + encodeURIComponent(f.get('email')) + '; Path=/; SameSite=Lax', Location: back.startsWith('/') ? back : '/'}) }
        return send(res, 200, 'text/html', '<!doctype html><title>Sign in</title><form method="post"><h1>Sign in (development)</h1><input type="hidden" name="return" value="' + (url.searchParams.get('return') || '/').replace(/"/g, '') + '"><input name="email" type="email" required placeholder="you@example.com"><button>Sign in</button></form>')
      }
      if (url.pathname === '/dev/plan' && user) {
        if (url.searchParams.get('plan') === 'free') await pg.query("UPDATE fundraise.workspace SET paid_until=now()-interval '1 day' WHERE owner_id=$1", [user.id])
        else await pg.query("UPDATE fundraise.workspace SET plan='premium',paid_until=now()+interval '1 month',suspended=false WHERE owner_id=$1", [user.id])
        return json(res, 200, {ok: true})
      }
      if (url.pathname === '/dev/mail') return json(res, 200, mail.map(m => ({to: m.to, subject: m.subject, from: m.from, text: m.text, link: (m.text.match(/https?:\/\/\S+\/r\/[\w-]+/) || [])[0] || null, code: (m.text.match(/\b(\d{3} \d{3})\b/) || [])[1]?.replace(' ', '') || null})))
      if (url.pathname === '/dev/sql' && req.method === 'POST') { const {sql, params} = JSON.parse(await body(req)); return json(res, 200, (await pg.query(sql, params || [])).rows) }
      if (url.pathname.startsWith('/fundraise-assets/') && ASSETS[url.pathname.slice(18)]) return send(res, 200, ASSETS[url.pathname.slice(18)], await readFile(here('../dist/' + url.pathname.slice(18))))
      if (url.pathname === '/pipeline-account') return send(res, 200, 'text/html', '<!doctype html><div class="pipeline-account"><p>TrialAgents account settings appear here in production.</p></div>')
      if (url.pathname === '/' || /^\/r\/[\w-]{20,64}\/?$/.test(url.pathname))
        return send(res, 200, 'text/html; charset=utf-8', await readFile(here('../dist/fundraise.html')), {'Content-Security-Policy': CSP})
      send(res, 404, 'text/plain', 'Not found')
    } catch (e) {
      if (!res.headersSent) json(res, 500, {error: e.message})
    }
  })
  await new Promise(ok => server.listen(port, ok))
  return {origin, pg, db, mail, support, close: () => new Promise(ok => { clearInterval(timer); server.closeAllConnections?.(); server.close(() => pg.close().then(ok, ok)) })}
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const s = await startDevServer(Number(process.argv[2]) || 4317, {log: true})
  console.log('Fundraise on ' + s.origin + ' · sign in at /auth with any email')
}
