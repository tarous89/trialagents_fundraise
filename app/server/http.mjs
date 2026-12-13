// The HTTP side of Fundraise as web Request -> Response handlers, used by the Intel routes (integration/intel-app) and
// by the development server alike, so both behave the same:
//   POST /api/fundraise            team operations (store.mjs), JSON, the signed-in TrialAgents user
//   POST /api/fundraise/view       viewer operations (view.mjs), JSON, the fundraise_viewer cookie or the signed-in user
//   POST /api/fundraise/upload     a file as the request body, streamed to storage (no JSON body parser)
//   GET  /api/fundraise/file/<t>   a file by its ticket, streamed, with Range
// Rules carried over from Feasibility: the cookie API refuses any Authorization header and checks Origin; JSON only, with a
// 24 MiB cap; Cache-Control: private, no-store; a 500 gives a reference and logs nothing personal.
import {randomUUID} from 'node:crypto'
import {receive, serve, readTicket} from './files.mjs'
import {COOKIE, sessionEmail} from './codes.mjs'
import {PG_FILE_BYTES, uuid} from './rules.mjs'

const headers = {'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', Vary: 'Cookie'}
export const reply = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {status, headers: {...headers, ...extra}})
const cookieOf = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).map(c => c.split('=')).find(([k]) => k === name)?.slice(1).join('=') || ''
const failure = (e, what) => {
  if (e?.status) return reply({error: e.message, ...(e.code ? {code: e.code} : {}), ...(e.files ? {files: e.files} : {}), ...(e.rooms ? {rooms: e.rooms} : {}), ...(e.sharer ? {sharer: e.sharer} : {})}, e.status)
  const ref = randomUUID().slice(0, 8)
  console.error('fundraise_error', what, ref, e?.name || 'Error')
  return reply({error: 'Fundraise could not complete the request (reference ' + ref + ')'}, 500)
}
async function readJson(request, cap = 24 * 1024 * 1024) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return {response: reply({error: 'Use JSON'}, 415)}
  const reader = request.body?.getReader(); if (!reader) return {response: reply({error: 'Missing request body'}, 400)}
  let size = 0; const chunks = []
  for (;;) { const {done, value} = await reader.read(); if (done) break; size += value.byteLength; if (size > cap) { await reader.cancel(); return {response: reply({error: 'The request is too large'}, 413)} } chunks.push(value) }
  try { return {value: JSON.parse(Buffer.concat(chunks).toString('utf8'))} } catch { return {response: reply({error: 'Invalid JSON'}, 400)} }
}
// An async iterable of bytes as a web stream.
const toStream = it => { const i = it[Symbol.asyncIterator](); return new ReadableStream({async pull(c) { try { const {done, value} = await i.next(); if (done) c.close(); else c.enqueue(value) } catch (e) { c.error(e) } }, cancel() { i.return?.() }}) }

// options: {db, run, view, storages, secret (links and viewer sessions), contextKey (tickets), origin, user: request -> user | null, secure}
export function fundraiseHttp({db, run, view, storages, secret, contextKey, origin = 'https://fundraise.trialagents.com', user, secure = true}) {
  const allowedOrigin = request => { const o = request.headers.get('origin'); return o === origin || (process.env.NODE_ENV !== 'production' && o === new URL(request.url).origin) }
  const ip = request => (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || ''
  const setCookie = c => COOKIE + '=' + c.value + '; Path=/; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : '') + '; Max-Age=' + c.maxAge
  const viewerCtx = async request => ({cookie: cookieOf(request, COOKIE), account: await user(request).catch(() => null), ip: ip(request)})

  return {
    async team(request) {
      try {
        if (request.headers.get('authorization')) return reply({error: 'Connect Fundraise from the app'}, 401)
        if (!allowedOrigin(request)) return reply({error: 'Unexpected request origin'}, 403)
        const u = await user(request)
        if (!u) return reply({error: 'Sign in to Fundraise'}, 401)
        const body = await readJson(request); if (body.response) return body.response
        return reply(await run(u, body.value, 'web'))
      } catch (e) { return failure(e, 'team') }
    },
    async viewer(request) {
      try {
        if (request.headers.get('authorization')) return reply({error: 'Open the link from your email'}, 401)
        if (!allowedOrigin(request)) return reply({error: 'Unexpected request origin'}, 403)
        const body = await readJson(request, 1024 * 1024); if (body.response) return body.response
        const {result, cookie} = await view(await viewerCtx(request), body.value)
        return reply(result, 200, cookie ? {'Set-Cookie': setCookie(cookie)} : {})
      } catch (e) { return failure(e, 'viewer') }
    },
    // ?workspace=<id>&name=<file name> for the team; ?share=<id>&token=<link>&name= for a viewer. The body is the file.
    async upload(request) {
      try {
        if (request.headers.get('authorization')) return reply({error: 'Upload from the app'}, 401)
        if (!allowedOrigin(request)) return reply({error: 'Unexpected request origin'}, 403)
        const q = new URL(request.url).searchParams, name = (q.get('name') || 'file').slice(0, 240)
        const length = Number(request.headers.get('content-length') || 0)
        let workspace, by, max
        if (q.get('share')) {
          const {result} = await view(await viewerCtx(request), {op: 'upload.check', input: {share: q.get('share'), token: q.get('token') || undefined, workspace: q.get('workspace') || undefined}})
          workspace = result.workspace; by = result.by; max = Math.min(result.limit, PG_FILE_BYTES)
        } else {
          const u = await user(request)
          if (!u) return reply({error: 'Sign in to Fundraise'}, 401)
          workspace = q.get('workspace')
          if (!uuid(workspace)) return reply({error: 'Choose a workspace'}, 400)
          max = (await run(u, {op: 'upload.check', workspace}, 'web')).limit; by = u.id
        }
        if (length > max) return reply({error: 'Files are limited to ' + Math.round(max / 1048576) + ' MB each'}, 413)
        if (!request.body) return reply({error: 'Choose a file'}, 400)
        const f = await receive(db, storages, {workspace, by, name, source: request.body, max})
        return reply({id: f.id, name: f.name, type: f.type, size: f.size})
      } catch (e) { return failure(e, 'upload') }
    },
    async file(request, value) {
      try {
        const t = readTicket(contextKey, value)
        const who = []
        const u = await user(request).catch(() => null)
        if (u) who.push('m:' + u.id, 'v:' + String(u.email).toLowerCase())
        const s = await db.transaction(q => sessionEmail(q, secret, {workspace: t.workspace, cookie: cookieOf(request, COOKIE)})).catch(() => null)
        if (s) who.push('v:' + s.email)
        const out = await serve(db, storages, contextKey, value, {range: request.headers.get('range'), who})
        return new Response(out.body ? toStream(out.body) : null, {status: out.status, headers: out.headers})
      } catch (e) { return failure(e, 'file') }
    },
  }
}
