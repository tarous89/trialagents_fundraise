// TrialAgents Fundraise web client: the transport to /api/fundraise (team) and /api/fundraise/view (contacts), and an
// adapter that turns the server's snapshot into the shape the interface renders (the reviewed prototype's model,
// prototype/src/data.js), so the screens stay as they were reviewed. Copied from TrialAgents Feasibility's client.
(() => {
const API = '/api/fundraise'
const ROLE = {owner: 'Owner', editor: 'Editor', reader: 'Read-only'}
class ApiError extends Error { constructor(status, message, extra) { super(message); this.status = status; Object.assign(this, extra || {}) } }
const uuid = () => crypto.randomUUID()
// Inside an assistant's panel, requests run through the panel's own tool on the MCP connection (app/web/panel-host.js):
// the same operations, as the signed-in person. Files travel inside them (panel.upload, panel.file), up to 8 MB each.
const panelT = () => window.fundraiseTransport
const PANEL_FILE = 8 * 1024 * 1024
async function post(path, body) {
  const T = panelT()
  if (T) { try { return await T(body) } catch (e) { throw new ApiError(e.status ?? 0, e.message || 'Something went wrong. Try again.', e.code ? {code: e.code} : undefined) } }
  let res
  try { res = await fetch(path, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}) }
  catch { throw new ApiError(0, 'You appear to be offline. Try again.') }
  const data = await res.json().catch(() => ({}))
  if (res.status === 401 && path === API) { signIn(); throw new ApiError(401, 'Sign in to continue') }
  if (!res.ok) throw new ApiError(res.status, data.error || 'Something went wrong. Try again.', data)
  return data
}
// Team members usually have an account and log in. Contacts never come here: the viewer page signs them in itself.
// Intel's sign-in page returns only to a path and query, so the screen (the hash) waits in this tab until the app is back.
function signIn() {
  if (panelT()) return
  const back = location.pathname + location.search
  try { if (location.hash.length > 1) sessionStorage.setItem('fundraise.return', location.hash) } catch {}
  location.assign('/auth?mode=login&fundraise=1' + (back !== '/' ? '&return=' + encodeURIComponent(back) : ''))
}
try { const h = sessionStorage.getItem('fundraise.return'); if (h) { sessionStorage.removeItem('fundraise.return'); if (location.hash.length < 2 && /^#[\w/%.=&-]+$/.test(h)) history.replaceState(null, '', location.pathname + location.search + h) } } catch {}
const initials = n => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()

// The server's snapshot (store.mjs bootstrap) → the interface's model.
function toModel(b) {
  const s = b.settings
  return {
    workspace: b.workspace, workspaces: b.workspaces, role: b.role, today: b.today, company: b.company || b.title, example: b.example, plan: b.plan, billing: b.billing, limits: b.limits,
    user: {id: b.user.id, name: b.user.name, email: b.user.email, initials: initials(b.user.name)},
    team: b.members.map(m => ({id: m.id, name: m.name, email: m.email, role: ROLE[m.role], key: m.role, title: ''})),
    settings: {sender: b.orgName || '', accessDays: s.accessDays, downloads: s.downloads, watermark: s.watermark, cdaRemindDays: s.cdaRemindDays, updateLinkOpens: s.updateLinkOpens, orgTypes: s.orgTypes, raw: s},
    orgStatuses: s.orgStatuses, contactStatuses: s.contactStatuses, labels: s.labels, updateStatuses: s.updateStatuses || [], prefs: b.preferences,
    orgs: b.orgs, contacts: b.contacts, segments: b.segments, folders: b.folders, documents: b.documents, rooms: b.rooms, shares: b.shares, cdas: b.cdas,
    views: b.views, downloads: b.downloads, questions: b.questions, updates: b.updates, more: b.more, log: [], invitations: [],
  }
}

const C = {
  ApiError, signIn, uuid, state: null,
  // Loads can overlap (a live update while the user's own refresh runs): only the latest one is kept.
  loads: 0, landed: 0,
  async load(workspace) {
    const n = ++C.loads
    const boot = await post(API, {op: 'bootstrap', ...(workspace ? {workspace} : {})})
    // Long lists come in pages of 500.
    for (const list of ['orgs', 'contacts']) {
      let more = boot.more?.[list], offset = boot[list].length
      while (more) { const p = await post(API, {op: 'list.more', workspace: boot.workspace, input: {list, offset}}); boot[list].push(...p.rows); offset += p.rows.length; more = p.more }
    }
    const D = toModel(boot)
    if (n < C.landed) return C.state
    C.landed = n
    // Bodies read earlier stay until the next reload of that update.
    for (const u of D.updates) { const old = C.state?.updates.find(x => x.id === u.id); if (old?.loaded && old.revision === u.revision && old.state === u.state) Object.assign(u, {body: old.body, notes: old.notes, loaded: true}) }
    return (C.state = D)
  },
  query: (op, input = {}) => post(API, {op, workspace: C.state.workspace, input}),
  // Every write carries a fresh request ID. writing and wrote: live updates skip the notice of this tab's own change.
  writing: 0, wrote: 0,
  async write(op, input = {}, revision) {
    C.writing++
    try { return await post(API, {op, workspace: C.state.workspace, input, requestId: uuid(), ...(revision === undefined ? {} : {revision})}) }
    finally { C.writing--; C.wrote = Date.now() }
  },
  async readUpdate(id) {
    const u = await C.query('update.read', {update: id}), mine = C.state.updates.find(x => x.id === id)
    if (mine) Object.assign(mine, {body: u.body, notes: u.notes, revision: u.revision, loaded: true})
    return u
  },
  async team() {
    const t = await C.query('team.list')
    C.state.invitations = t.invitations.map(i => ({id: i.id, email: i.email, role: ROLE[i.role], expires: String(i.expires).slice(0, 10)}))
    C.state.team = t.members.map(m => ({id: m.user_id, name: m.display_name, email: m.email, role: ROLE[m.role], key: m.role, title: ''}))
  },
  async signOut() { await fetch('/api/auth/logout', {method: 'POST', credentials: 'same-origin'}).catch(() => {}); signIn() },
  accept: token => post(API, {op: 'team.accept', input: {token}, requestId: uuid()}),
  // Uploads: the file itself as the request body, streamed to storage; the answer names the stored file.
  async upload(file, params) {
    if (panelT()) {
      if (file.size > PANEL_FILE) throw new ApiError(413, file.name + ' is over 8 MB. Upload it on the website (Open app), then come back here.')
      const bytes = new Uint8Array(await file.arrayBuffer()); let bin = ''
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return post(API, {op: 'panel.upload', workspace: params.workspace, input: {name: file.name, content_base64: btoa(bin)}, requestId: uuid()})
    }
    const q = new URLSearchParams({...params, name: file.name})
    let res
    try { res = await fetch(API + '/upload?' + q, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/octet-stream'}, body: file}) }
    catch { throw new ApiError(0, 'The upload stopped. Check your connection and try again.') }
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(res.status, data.error || 'The upload failed', data)
    return data
  },
  fileUrl: t => API + '/file/' + encodeURIComponent(t),
  // A download through the browser: the file route answers with Content-Disposition: attachment.
  download(t) {
    if (panelT()) return C.fileData(t).then(f => window.fundraiseHost?.download ? window.fundraiseHost.download(f) : (() => { const a = document.createElement('a'); a.href = f.content; a.download = f.name; document.body.append(a); a.click(); a.remove() })())
    const a = document.createElement('a'); a.href = C.fileUrl(t); a.rel = 'noopener'; document.body.append(a); a.click(); a.remove()
  },
  // In a panel: a file by its ticket as a data URL (up to 8 MB; larger ones are opened on the website).
  fileData: t => post(API, {op: 'panel.file', workspace: C.state?.workspace, input: {ticket: t}}),
  inPanel: () => Boolean(panelT()),
  // Contacts (viewer page)
  view: (op, input = {}) => post(API + '/view', {op, input}),
}
window.FUNDRAISE_CLIENT = C
})()
