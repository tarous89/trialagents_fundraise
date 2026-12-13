// The Fundraise panel inside an assistant (claude.js, chatgpt.js): the whole web app is bundled into the MCP App view
// (scripts/build.mjs → dist/fundraise-<host>.html), so nothing is framed and nothing loads from the website. Its data
// travels through the app-only fundraise_workspace_request tool on the same MCP connection, as the signed-in person;
// files too, up to 8 MB (panel.upload, panel.file). Copied from TrialAgents Feasibility's panel-host.js.
// The view opens where each tool result points (a screen, a record, a send drawer with the assistant's draft); Open app
// opens fundraise.trialagents.com at the same screen; the assistant buttons send the prepared request into the chat; the
// screen is saved for the assistant to read (read_fundraise what: screen); changes made in the chat appear by themselves.
import {App} from '@modelcontextprotocol/ext-apps'

// assistant: the host's name, the only assistant the panel names. displayModes: what the view declares.
// fullscreenOnce: ask the host for full screen once, after the first render (ChatGPT; Claude refuses it without a click
// and opens the side panel from the resource's preferredDisplayMode). download: save a file through the host.
export function startPanel({assistant, displayModes = ['inline', 'fullscreen'], fullscreenOnce = false, download = false}) {
  const app = new App({name: 'TrialAgents Fundraise', version: '0.1.0'}, {tools: {}, availableDisplayModes: displayModes}, {autoResize: false})
  let instance = null, latest = null, watched = null, saved = '', expanded = false
  let resolveStart
  const start = new Promise(r => { resolveStart = r })
  // A view opened without a tool result (a reloaded conversation) shows the person's own workspace.
  setTimeout(() => resolveStart(null), 6000)

  const textOf = reply => reply.content?.find(c => c.type === 'text')?.text
  window.fundraiseTransport = async body => {
    const reply = await app.callServerTool({name: 'fundraise_workspace_request', arguments: {request: body}})
    if (reply.isError) throw Object.assign(new Error(textOf(reply) || 'Fundraise request failed'), {status: reply.structuredContent?.status, code: reply.structuredContent?.code})
    // The panel's own write already shows: its newest log entry becomes the baseline.
    if (body.requestId && body.op !== 'activity.latest' && watched === body.workspace) await baseline(body.workspace)
    return reply.structuredContent?.result
  }
  async function baseline(workspace) {
    try {
      const reply = await app.callServerTool({name: 'fundraise_workspace_request', arguments: {request: {op: 'activity.latest', workspace}}})
      if (!reply.isError && watched === workspace) latest = reply.structuredContent?.result?.latest ?? latest
    } catch {}
  }

  window.fundraiseHost = {
    assistant,
    start,
    async openLink(url) {
      if (!/^(https:|mailto:)/.test(String(url))) throw new Error('The link could not be opened.')
      const r = await app.openLink({url})
      if (r?.isError) throw new Error('The link could not be opened.')
    },
    // The prepared request, with where the user is, so the assistant can start at once (and read the screen if it needs more).
    async ask(prompt) {
      const sc = window.fundraise?.screen?.() || {}
      const where = [sc.screen && 'screen ' + sc.screen + (sc.room ? ' “' + sc.room.name + '”' : sc.update ? ' “' + sc.update.title + '”' : ''), sc.workspace && 'workspace ' + sc.workspace, instance && 'panel_instance ' + instance].filter(Boolean).join(', ')
      const r = await app.sendMessage({role: 'user', content: [{type: 'text', text: prompt + (where ? '\n\n[Fundraise panel: ' + where + ']' : '')}]})
      if (r?.isError) throw new Error('Message declined')
    },
    ...(download ? {async download(f) {
      if (!app.getHostCapabilities()?.downloadFile) { const a = document.createElement('a'); a.href = f.content; a.download = f.name; document.body.append(a); a.click(); a.remove(); return }
      const [, mimeType = 'application/octet-stream', blob = ''] = /^data:([^;,]+)?;base64,(.*)$/.exec(f.content || '') || []
      const r = await app.downloadFile({contents: [{type: 'resource', resource: {uri: 'file:///' + encodeURIComponent(f.name || 'file'), mimeType, blob}}]})
      if (r?.isError) throw new Error('The file could not be saved.')
    }} : {}),
  }

  app.ontoolresult = result => {
    const t = result._meta?.fundraise
    if (!t?.workspace) {
      // A tool that does not show the panel (an edit, an email): reload the records.
      if (result.structuredContent?.result?.workspace && window.fundraise?.D) void window.fundraise.refresh().catch(() => {})
      return
    }
    instance = t.panel_instance || instance
    if (latest === null) void window.fundraiseTransport({op: 'activity.latest', workspace: t.workspace}).then(r => { if (latest === null) { latest = r.latest; watched = t.workspace } }).catch(() => {})
    const target = {workspace: t.workspace, hash: t.hash, drawer: t.drawer, refresh: true}
    if (window.fundraise?.D) void window.fundraise.navigate(target).then(report).catch(() => {})
    else { resolveStart(target); expand() }
  }

  function expand() {
    if (!fullscreenOnce || expanded) return
    expanded = true
    const ask = () => {
      if (!window.fundraise?.D) return void setTimeout(ask, 300)
      if (app.getHostContext()?.displayMode !== 'fullscreen') void app.requestDisplayMode({mode: 'fullscreen'}).catch(() => {})
    }
    ask()
  }

  // The screen, saved (debounced) whenever the page or a drawer changes, for read_fundraise (what: screen).
  let pending
  function report() {
    clearTimeout(pending)
    pending = setTimeout(async () => {
      const o = window.fundraise
      if (!instance || !o?.D) return
      const state = o.screen(), json = JSON.stringify(state)
      if (json === saved) return
      saved = json
      try { await app.callServerTool({name: 'fundraise_workspace_request', arguments: {request: {op: 'screen.save', workspace: o.D.workspace, input: {instance, state}}}}) } catch { saved = '' }
    }, 700)
  }
  new MutationObserver(report).observe(document.getElementById('app'), {childList: true, subtree: true})
  new MutationObserver(report).observe(document.getElementById('drawer'), {childList: true, attributes: true, attributeFilter: ['open']})
  document.addEventListener('input', report, true)
  document.getElementById('drawer').addEventListener('close', report)

  // Changes made in the chat, by a teammate or a contact: reload when the workspace's newest log entry moves, unless the
  // user is mid-edit.
  const busy = () => {
    const o = window.fundraise, a = document.activeElement
    return document.getElementById('drawer').open || document.getElementById('ask')?.open || document.getElementById('confirm-dialog')?.open || o.S.busy || o.S.dirty || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))
  }
  setInterval(async () => {
    const o = window.fundraise
    if (document.hidden || !o?.D) return
    try {
      const {latest: now} = await window.fundraiseTransport({op: 'activity.latest', workspace: o.D.workspace})
      if (latest === null || now === latest || o.D.workspace !== watched) { latest = now; watched = o.D.workspace; return }
      if (!busy()) { await o.refresh(); latest = now }
    } catch {}
  }, 5000)

  function resize(ctx) {
    const d = ctx?.containerDimensions
    if (d?.height || ctx?.displayMode === 'fullscreen') return
    void app.sendSizeChanged({height: Math.min(d?.maxHeight || 760, 760)}).catch(() => {})
  }
  app.onhostcontextchanged = resize
  app.onteardown = async () => ({})
  app.connect().then(() => resize(app.getHostContext())).catch(() => resolveStart(null))
  return app
}
