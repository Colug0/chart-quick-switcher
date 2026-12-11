import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml'
}

/** The part of an Express request and response the handler uses. */
export interface Req {
  method: string
  path: string
}
export interface Res {
  status(code: number): Res
  type(value: string): Res
  set(field: string, value: string): Res
  send(body: string | Buffer): unknown
}

/**
 * Serves the files of `dir` by name only (no subfolders, no dot files), so a
 * request can never leave the folder. Answers 404 while `enabled()` is false:
 * a route stays mounted after the plugin stops, Express cannot remove it.
 */
export function assetHandler(dir: string, enabled: () => boolean) {
  return async (req: Req, res: Res, next: () => void): Promise<void> => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    const name = req.path.replace(/^\//, '')
    const ext = /^[a-z0-9-]+(\.[a-z]+)$/i.exec(name)?.[1]
    const type = ext ? TYPES[ext.toLowerCase()] : undefined
    if (!enabled() || !type) {
      res.status(404).send('Not found')
      return
    }
    try {
      const body = await readFile(join(dir, name))
      res.status(200).type(type).set('Cache-Control', 'no-cache').send(body)
    } catch {
      res.status(404).send('Not found')
    }
  }
}
