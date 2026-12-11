import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { ServerAPI } from '@signalk/server-api'
import { describe, expect, it } from 'vitest'
import createPlugin from '../src/index.js'
import { assetHandler, type Res } from '../src/assets.js'
import { ASSET_BASE, buildManifest } from '../src/manifest.js'

type Provider = { type: string; methods: Record<string, (...a: unknown[]) => Promise<unknown>> }
type Handler = ReturnType<typeof assetHandler>

function fakeApp() {
  const providers: Provider[] = []
  const mounts: Array<{ path: string; handler: Handler }> = []
  const app = {
    registerResourceProvider: (p: Provider) => providers.push(p),
    use: (path: string, handler: Handler) => mounts.push({ path, handler }),
    setPluginStatus: () => {},
    setPluginError: () => {}
  }
  return { app: app as unknown as ServerAPI, providers, mounts }
}

function fakeRes() {
  const r = { code: 0, type: '', body: '' as string | Buffer }
  const res: Res = {
    status: (c) => ((r.code = c), res),
    type: (t) => ((r.type = t), res),
    set: () => res,
    send: (b) => (r.body = b)
  }
  return { r, res }
}

async function get(handler: Handler, path: string) {
  const { r, res } = fakeRes()
  let nextCalled = false
  await handler({ method: 'GET', path }, res, () => (nextCalled = true))
  return { ...r, nextCalled }
}

describe('manifest', () => {
  it('declares a 1x1 widget with its configuration panel', () => {
    const m = buildManifest('1.2.3') as Record<string, any>
    expect(m).toMatchObject({ apiVersion: '1', version: '1.2.3', requires: ['widgets', 'panels.iframe', 'charts'] })
    expect(m.widgets[0]).toMatchObject({ size: '1x1', configPanel: 'switcher-config', url: `${ASSET_BASE}/widget.html` })
    expect(m.panels[0]).toMatchObject({ id: 'switcher-config', url: `${ASSET_BASE}/config.html` })
  })

  it('points only at files the package ships', async () => {
    const m = buildManifest('0') as Record<string, any>
    for (const entry of [...m.widgets, ...m.panels]) {
      const file = String(entry.url).replace(`${ASSET_BASE}/`, '')
      await expect(readFile(new URL(`../public/${file}`, import.meta.url), 'utf8')).resolves.toContain('<html')
    }
  })
})

describe('plugin', () => {
  it('offers the manifest only while running', async () => {
    const { app, providers } = fakeApp()
    const plugin = createPlugin(app)
    await plugin.start({}, () => {})
    const methods = providers[0]!.methods
    expect(providers[0]!.type).toBe('plotterExtensions')
    expect(Object.keys((await methods.listResources!()) as object)).toEqual(['chart-quick-switcher'])
    await plugin.stop()
    expect(await methods.listResources!()).toEqual({})
    await expect(methods.getResource!('chart-quick-switcher')).rejects.toThrow()
  })

  it('mounts the pages once, however often it starts', async () => {
    const { app, mounts } = fakeApp()
    const plugin = createPlugin(app)
    await plugin.start({}, () => {})
    await plugin.stop()
    await plugin.start({}, () => {})
    expect(mounts.map((m) => m.path)).toEqual([ASSET_BASE])
  })

  it('refuses writes to the manifest', async () => {
    const { app, providers } = fakeApp()
    await createPlugin(app).start({}, () => {})
    await expect(providers[0]!.methods.setResource!('x', {})).rejects.toThrow(/read-only/)
  })
})

describe('assetHandler', () => {
  const dir = fileURLToPath(new URL('../public', import.meta.url))

  it('serves a page with its type', async () => {
    const r = await get(assetHandler(dir, () => true), '/widget.js')
    expect(r.code).toBe(200)
    expect(r.type).toMatch(/javascript/)
    expect(String(r.body)).toContain('connectPlotterBus')
  })

  it('answers 404 while the plugin is stopped', async () => {
    expect((await get(assetHandler(dir, () => false), '/widget.html')).code).toBe(404)
  })

  it('never leaves the folder', async () => {
    const h = assetHandler(dir, () => true)
    for (const p of ['/../package.json', '/..%2Fpackage.json', '/sub/x.js', '/.hidden.js', '/x.json']) {
      expect((await get(h, p)).code).toBe(404)
    }
  })

  it('leaves other methods to the next handler', async () => {
    const { res } = fakeRes()
    let next = false
    await assetHandler(dir, () => true)({ method: 'POST', path: '/widget.html' }, res, () => (next = true))
    expect(next).toBe(true)
  })
})
