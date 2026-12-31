import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Rewritten by the container at startup (docker/40-umami.sh), so it must always come from the server. */
const NOT_SAVED = ['analytics.js', 'service-worker.js']

const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex').slice(0, 12)

/** After a build, writes dist/service-worker.js with the list of every file to save for offline use. */
export function offline(template = 'src/offline/service-worker.js'): Plugin {
  return {
    name: 'wasteland-net-offline',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) throw new Error('offline plugin: no output directory')
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name).slice(join(dir).length + 1).replaceAll('\\', '/'))
        .filter((f) => !NOT_SAVED.includes(f))
        .sort()
      const source = readFileSync(template, 'utf8')
      const list = JSON.stringify(Object.fromEntries(files.map((f) => [`/${f}`, hash(readFileSync(join(dir, f)))])))
      writeFileSync(join(dir, 'service-worker.js'), source.replace("'__VERSION__'", `'${hash(source + list)}'`).replace('= __FILES__', () => `= ${list}`))
    },
  }
}
