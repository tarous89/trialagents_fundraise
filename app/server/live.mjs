// Live updates for the web app (copied from TrialAgents Outsource). The audit trigger (schema.sql) sends NOTIFY fundraise_activity '<workspace>:<id>'
// when a change commits; one LISTEN connection per server process fans it out to the open tabs of that workspace,
// each holding a Server-Sent Events stream (GET /api/fundraise/events?workspace=<id>). A tab reloads its data once
// the newest audit ID moves, so changes made in Claude, ChatGPT, by teammates or by contacts show without a delay.
//   listen(channel, onPayload) -> Promise: the database's LISTEN (postgres.js sql.listen, PGlite pg.listen).
export function liveHub(listen) {
  const subs = new Map()
  let started = null
  const start = () => started ??= Promise.resolve(listen('fundraise_activity', payload => {
    const [workspace, id] = String(payload).split(':')
    for (const fn of subs.get(workspace) ?? []) { try { fn(id) } catch {} }
  })).catch(e => { started = null; throw e })
  return {
    async subscribe(workspace, fn) {
      await start()
      let set = subs.get(workspace)
      if (!set) subs.set(workspace, set = new Set())
      set.add(fn)
      return () => { set.delete(fn); if (!set.size && subs.get(workspace) === set) subs.delete(workspace) }
    },
    get size() { let n = 0; for (const s of subs.values()) n += s.size; return n },
  }
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const streamHeaders = {'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no'}

// One tab's stream: the newest audit ID first (read after subscribing, so nothing in between is missed), then each
// new one, with a comment every 20 s so proxies keep the connection open. write(text) sends; returns stop().
export async function openStream({hub, workspace, latest, write, heartbeat = 20000}) {
  const off = await hub.subscribe(workspace, id => write('event: latest\ndata: ' + id + '\n\n'))
  let beat = null
  try { write('retry: 3000\nevent: latest\ndata: ' + (await latest()) + '\n\n') } catch (e) { off(); throw e }
  beat = setInterval(() => write(': keep-alive\n\n'), heartbeat)
  beat.unref?.()
  return () => { clearInterval(beat); off() }
}

// The same stream as a web Response (Next.js route handlers).
export async function eventResponse({hub, workspace, latest, signal}) {
  const enc = new TextEncoder()
  let stop = () => {}, controller
  const stream = new ReadableStream({start(c) { controller = c }, cancel() { stop() }})
  const write = s => { try { controller.enqueue(enc.encode(s)) } catch { stop() } }
  stop = await openStream({hub, workspace, latest, write})
  const end = () => { stop(); try { controller.close() } catch {} }
  if (signal?.aborted) end(); else signal?.addEventListener('abort', end, {once: true})
  return new Response(stream, {headers: streamHeaders})
}
