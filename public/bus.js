// Minimal client for the Plotter Extensions message bus: JSON-RPC 2.0 inside
// { bus: 'plotterExt/1', msg } envelopes over postMessage to the parent frame
// (Freeboard-SK docs/api/plotter-extensions-api.md, "Communication").

const BUS = 'plotterExt/1'

export function connectPlotterBus(timeoutMs = 15000) {
  const pending = new Map()
  const listeners = []
  let seq = 0
  let handshake

  const post = (msg) => window.parent.postMessage({ bus: BUS, msg }, location.origin)

  const client = {
    get context() {
      return handshake?.context ?? {}
    },
    has(capability) {
      return Array.isArray(handshake?.capabilities) && handshake.capabilities.includes(capability)
    },
    call(method, params, ms = 10000) {
      const id = `cqs-${Date.now().toString(36)}-${++seq}`
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id)
          reject(new Error(`${method}: no answer from host`))
        }, ms)
        pending.set(id, { resolve, reject, timer })
        post({ jsonrpc: '2.0', id, method, params })
      })
    },
    async subscribe(patterns, cb) {
      for (const p of patterns) listeners.push({ re: patternRegExp(p), cb })
      return client.call('events.subscribe', { patterns })
    }
  }

  return new Promise((resolve, reject) => {
    const ready = setInterval(() => post({ jsonrpc: '2.0', method: 'bus.ready' }), 250)
    const giveUp = setTimeout(() => {
      clearInterval(ready)
      reject(new Error('no Plotter Extensions host answered'))
    }, timeoutMs)

    window.addEventListener('message', (event) => {
      if (event.source !== window.parent || event.data?.bus !== BUS) return
      const msg = event.data.msg || {}
      if (msg.method === 'bus.handshake') {
        if (!handshake) {
          handshake = msg.params
          clearInterval(ready)
          clearTimeout(giveUp)
          resolve(client)
        }
        return
      }
      if (msg.id !== undefined && pending.has(msg.id)) {
        const p = pending.get(msg.id)
        pending.delete(msg.id)
        clearTimeout(p.timer)
        if (msg.error) {
          const err = new Error(msg.error.message || 'host error')
          err.reason = msg.error.data?.reason
          p.reject(err)
        } else {
          p.resolve(msg.result)
        }
        return
      }
      if (msg.method && msg.id === undefined) {
        for (const l of listeners) if (l.re.test(msg.method)) l.cb(msg.method, msg.params)
      }
    })
    post({ jsonrpc: '2.0', method: 'bus.ready' })
  })
}

/** eventemitter2-style wildcards: `*` one segment, `**` any remainder. */
export function patternRegExp(pattern) {
  const parts = pattern.split('.').map((s) =>
    s === '**' ? '.*' : s === '*' ? '[^.]+' : s.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&')
  )
  return new RegExp(`^${parts.join('\\.')}$`)
}
