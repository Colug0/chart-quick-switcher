import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin, ServerAPI } from '@signalk/server-api'
import { assetHandler } from './assets.js'
import { ASSET_BASE, buildManifest, EXTENSION_ID } from './manifest.js'

function packageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version?: string }
    return pkg.version ?? '0.0.0'
  } catch {
    return '0.0.0'
  }
}

const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url))

/** The server's plugin `app` is a copy of its Express app, so it has `use`. */
type ExpressLike = { use(path: string, handler: ReturnType<typeof assetHandler>): void }

export default function (app: ServerAPI): Plugin {
  let running = false
  let mounted = false
  const version = packageVersion()

  return {
    id: EXTENSION_ID,
    name: 'Chart Quick Switcher',
    description: 'A Freeboard-SK widget that switches charts with one tap.',
    schema: () => ({ type: 'object', properties: {} }),

    start: () => {
      running = true
      if (!mounted) {
        ;(app as unknown as ExpressLike).use(ASSET_BASE, assetHandler(PUBLIC_DIR, () => running))
        mounted = true
      }
      app.registerResourceProvider({
        type: 'plotterExtensions' as never,
        methods: {
          listResources: async () => (running ? { [EXTENSION_ID]: buildManifest(version) } : {}),
          getResource: async (id: string) => {
            if (!running || id !== EXTENSION_ID) throw new Error(`No such plotterExtensions resource: ${id}`)
            return buildManifest(version)
          },
          setResource: async () => {
            throw new Error(`${EXTENSION_ID} is a read-only provider`)
          },
          deleteResource: async () => {
            throw new Error(`${EXTENSION_ID} is a read-only provider`)
          }
        }
      })
      app.setPluginStatus('Widget available in Freeboard-SK')
    },

    stop: () => {
      running = false
    }
  }
}
