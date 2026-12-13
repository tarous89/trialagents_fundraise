// Streamable HTTP MCP endpoint: one handler per assistant audience, the same store. Served by the Intel web service at
// /fundraise/claude and /fundraise/chatgpt, forwarded from mcp.trialagents.com. The audience decides the host
// (assistantFor): its tools, instructions, panel address and metadata, and the source recorded for every change
// ("Claude"/"ChatGPT", "… workspace" for the panel). Copied from TrialAgents Feasibility's mcp/http.mjs; Fundraise adds
// files: uploads from a tool call (up to 8 MB, streamed into the document storage) and the text of a document.
import {createHash, createHmac, randomUUID} from 'node:crypto'
import {Server, createMcpHandler} from '@modelcontextprotocol/server'
import {toolListFor, templateUriFor, invoke, invokeWorkspaceRequest, describe, instructionsFor, origin, panelUri, isPanelUri, workspaceRequestTool} from './tools.mjs'
import {receive, fromBytes, readTicket} from '../app/server/files.mjs'
import {extractText} from '../app/server/extract.mjs'

export const claudeResource = 'https://mcp.trialagents.com/fundraise/claude'
export const chatgptResource = 'https://mcp.trialagents.com/fundraise/chatgpt'
const mime = 'text/html;profile=mcp-app'
// Claude's own sandbox host for this server URL, <first 32 hex of sha256(server URL)>.claudemcpcontent.com; with any other
// value Claude does not display the view. The bundled panel makes no requests, so it declares no connect or frame origins.
export const claudeDomain = audience => createHash('sha256').update(audience).digest('hex').slice(0, 32) + '.claudemcpcontent.com'
export const assistantFor = audience => new URL(audience).pathname === '/fundraise/chatgpt' ? 'ChatGPT' : 'Claude'
export const metadataPath = audience => '/.well-known/oauth-protected-resource' + new URL(audience).pathname
const claudeMeta = audience => ({ui: {domain: claudeDomain(audience), csp: {connectDomains: [], resourceDomains: []}, preferredDisplayMode: 'fullscreen'}})
export const chatgptMeta = {ui: {domain: origin, csp: {connectDomains: [], resourceDomains: []}}, 'openai/widgetDomain': origin,
  'openai/widgetCSP': {connect_domains: [], resource_domains: [], redirect_domains: [origin, 'https://intel.trialagents.com']},
  'openai/ui': {preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen']}}

export function protectedResource(issuer = 'https://intel.trialagents.com/oauth/intel', audience = claudeResource) {
  return Response.json({
    resource: audience, authorization_servers: [issuer], scopes_supported: ['mcp:tools'], bearer_methods_supported: ['header'],
    resource_documentation: origin + '/connectors', resource_policy_uri: origin + '/privacy', resource_tos_uri: origin + '/terms',
  }, {headers: {'Cache-Control': 'no-store'}})
}

const MAX_UPLOAD = 8 * 1024 * 1024, MAX_TEXT_SOURCE = 40 * 1024 * 1024
// The person's own file helpers for the tools: an upload checked as the web app checks it (upload.check: an editor of the
// workspace), and a document's text read through a ticket the store issues to the person (document.ticket: a member).
export function fileHelpers({db, storages, ticketKey, run}) {
  return user => ({
    async upload(w, name, bytes) {
      const {limit} = await run(user, {op: 'upload.check', workspace: w})
      return receive(db, storages, {workspace: w, by: user.id, name: String(name).slice(0, 240), source: fromBytes(bytes), max: Math.min(limit, MAX_UPLOAD)})
    },
    async text(w, document) {
      const t = await run(user, {op: 'document.ticket', workspace: w, input: {document, purpose: 'download'}})
      const {file: id} = readTicket(ticketKey, t.ticket)
      const [file] = await db.transaction(q => q('SELECT * FROM fundraise.file WHERE workspace_id=$1 AND id=$2', [w, id]))
      if (!['PDF', 'HTML', 'Text', 'CSV'].includes(file.type)) return {text: null, note: file.type + ' files have no text here; open it in the panel.'}
      if (Number(file.size) > MAX_TEXT_SOURCE) return {text: null, note: 'Too large to read here; open it in the panel.'}
      const chunks = []; for await (const c of storages.of(file).get(w, file)) chunks.push(c)
      const r = await extractText(Buffer.concat(chunks), file.type)
      return {text: r.text, truncated: r.truncated || undefined}
    },
    // A file by a ticket issued to this person (document.ticket, file.ticket), for the panel: up to 8 MB as a data URL.
    async read(w, value) {
      const t = readTicket(ticketKey, value)
      if (t.workspace !== w || t.who !== 'm:' + user.id) throw Object.assign(new Error('This link is for someone else. Open the document again.'), {status: 403})
      const [file] = await db.transaction(q => q('SELECT * FROM fundraise.file WHERE workspace_id=$1 AND id=$2', [w, t.file]))
      if (!file) throw Object.assign(new Error('This file is no longer available'), {status: 404})
      if (Number(file.size) > MAX_UPLOAD) throw Object.assign(new Error('Files over 8 MB open on the website.'), {status: 413, code: 'too_large'})
      const chunks = []; for await (const c of storages.of(file).get(w, file)) chunks.push(c)
      return {name: t.name || file.name, type: file.type, mime: file.mime, size: Number(file.size), content: 'data:' + file.mime + ';base64,' + Buffer.concat(chunks).toString('base64')}
    },
  })
}

// authorize(token, audience) -> user {id, email, firstName, lastName} or null
// run(user, request, source) -> the store's execute; readWidget() -> this host's bundled panel. contextKey: a server secret
// for workspace_context and panel instances. files(user) -> {upload, text} (fileHelpers above), or none.
export function fundraiseMcp({authorize, run, readWidget, audience = claudeResource, version = '0.1.0', contextKey = 'trialagents-fundraise-workspace', files, fetcher = fetch}) {
  const assistant = assistantFor(audience), instructions = instructionsFor(assistant)
  const meta = assistant === 'ChatGPT' ? chatgptMeta : claudeMeta(audience), template = templateUriFor(assistant)
  let panel = null
  const current = () => panel ??= Promise.resolve(readWidget ? readWidget() : '').then(html => ({html, uri: panelUri(createHash('sha256').update(html).digest('hex').slice(0, 12), assistant)}), e => { panel = null; throw e })
  const swap = (m, uri) => ({...m, ui: {...m.ui, resourceUri: uri}, ...(m['openai/outputTemplate'] ? {'openai/outputTemplate': uri} : {})})
  const tools = async () => { const {uri} = await current(); return toolListFor(assistant).map(t => t._meta?.ui?.resourceUri === template ? {...t, _meta: swap(t._meta, uri)} : t) }
  return async request => {
    if (new URL(request.url).pathname !== new URL(audience).pathname) return new Response(null, {status: 404})
    const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    let user
    try { if (token) user = await authorize(token, audience) } catch { return Response.json({error: 'Authorization temporarily unavailable'}, {status: 503}) }
    if (!user) return Response.json({error: 'Connect TrialAgents Fundraise'}, {status: 401, headers: {
      'WWW-Authenticate': 'Bearer resource_metadata="' + new URL(metadataPath(audience), audience).href + '", scope="mcp:tools"', 'Cache-Control': 'no-store'}})
    const handler = createMcpHandler(() => {
      const server = new Server({name: 'TrialAgents Fundraise', version}, {capabilities: {tools: {}, resources: {}}, instructions})
      server.setRequestHandler('tools/list', async () => ({tools: await tools()}))
      server.setRequestHandler('tools/call', async ({params}) => {
        if (params.name === workspaceRequestTool) return invokeWorkspaceRequest(params.arguments, r => run(user, r, assistant + ' workspace'), {assistant, files: files?.(user)})
        // workspace_context ties later calls to a workspace shown in this conversation. It is made from the person and the
        // host's conversation, never from the access token, which is refreshed mid-conversation.
        const session = params._meta?.['openai/session']
        const context = createHmac('sha256', contextKey).update(JSON.stringify(['fundraise-presentation-v1', user.id, typeof session === 'string' ? session : null])).digest('base64url').slice(0, 24)
        // A panel instance names one shown panel; the signature ties it to this conversation.
        const sign = (w, id) => createHmac('sha256', contextKey).update(JSON.stringify(['fundraise-panel-v1', context, w, id])).digest('base64url').slice(0, 22)
        const panelOk = (w, instance) => { const [id, signature] = String(instance ?? '').split('.'); return Boolean(id) && signature === sign(w, id) }
        const reply = await invoke(params.name, params.arguments, r => run(user, r, assistant), {context, assistant, panelOk, files: files?.(user), fetcher})
        const shown = reply._meta?.fundraise
        if (shown?.workspace) {
          const id = randomUUID(), instance = id + '.' + sign(shown.workspace, id)
          shown.panel_instance = instance; reply.structuredContent.result.panel_instance = instance; describe(reply)
        }
        return reply
      })
      server.setRequestHandler('resources/list', async () => ({resources: [{uri: (await current()).uri, name: 'TrialAgents Fundraise workspace', mimeType: mime, _meta: meta}]}))
      server.setRequestHandler('resources/read', async ({params}) => {
        if (!isPanelUri(params.uri, assistant) || !readWidget) throw new Error('Unknown TrialAgents Fundraise resource')
        return {contents: [{uri: params.uri, mimeType: mime, text: (await current()).html, _meta: meta}]}
      })
      return server
    }, {legacy: 'stateless', maxRequestBodySize: 32_000_000}) // an upload_file call carries up to 8 MB as base64
    const response = await handler.fetch(request)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }
}
export {origin}
