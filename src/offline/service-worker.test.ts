import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import source from './service-worker.js?raw'

type Res = { ok: boolean; status: number; type: string; body: string }
type FetchEvent = { request: { method: string; url: string; mode: string }; respondWith: (r: Promise<Res>) => void }
const res = (body: string, status = 200): Res => ({ ok: status < 400, status, type: 'basic', body })

const SITE = 'https://game.test'
const FILES = { '/index.html': 'h1', '/assets/app.js': 'h2' }

/** Runs the real worker source against stand-ins for the browser's caches and network. */
function boot(version = 'v2') {
  const stores = new Map<string, Map<string, Res>>()
  const listeners: Record<string, (e: never) => void> = {}
  const fetch = vi.fn<(r: unknown, init?: unknown) => Promise<Res>>()
  const caches = {
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, Res>()
      stores.set(name, store)
      return { put: async (k: string, r: Res) => void store.set(k, r), match: async (k: string) => store.get(k) }
    },
    keys: async () => [...stores.keys()],
    delete: async (k: string) => stores.delete(k),
  }
  const self = {
    location: { origin: SITE },
    clients: { claim: async () => {} },
    addEventListener: (type: string, fn: (e: never) => void) => (listeners[type] = fn),
  }
  const code = source.replace("'__VERSION__'", `'${version}'`).replace('= __FILES__', `= ${JSON.stringify(FILES)}`)
  new Function('self', 'caches', 'fetch', code)(self, caches, fetch)

  const lifecycle = async (type: 'install' | 'activate') => {
    let work: Promise<unknown> = Promise.resolve()
    listeners[type]({ waitUntil: (p: Promise<unknown>) => (work = p) } as never)
    await work
  }
  /** What the worker answers with, or null when it leaves the request to the browser. */
  const request = (path: string, mode = 'no-cors', method = 'GET') => {
    let out: Promise<Res> | null = null
    const e: FetchEvent = { request: { method, url: new URL(path, SITE).href, mode }, respondWith: (r) => (out = r) }
    listeners.fetch(e as never)
    return out as Promise<Res> | null
  }
  return { stores, fetch, lifecycle, request }
}

async function installed() {
  const w = boot()
  w.fetch.mockImplementation(async (r) => res(`saved ${String(r)}`))
  await w.lifecycle('install')
  w.fetch.mockReset()
  return w
}

describe('service worker', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('saves every built file, skipping stale CDN copies', async () => {
    const w = boot()
    w.fetch.mockImplementation(async (r) => res(String(r)))
    await w.lifecycle('install')
    expect([...w.stores.get('wasteland-net-v2')!.keys()].sort()).toEqual(['/assets/app.js', '/index.html'])
    expect(w.fetch).toHaveBeenCalledWith('/assets/app.js?v=h2', { cache: 'reload' })
  })

  it('fails the install rather than keep a partial copy', async () => {
    const w = boot()
    w.fetch.mockImplementation(async (r) => res('', String(r).startsWith('/assets') ? 502 : 200))
    await expect(w.lifecycle('install')).rejects.toThrow('502')
  })

  it('removes only its own old copies', async () => {
    const w = await installed()
    w.stores.set('wasteland-net-v1', new Map()).set('something-else', new Map())
    await w.lifecycle('activate')
    expect([...w.stores.keys()].sort()).toEqual(['something-else', 'wasteland-net-v2'])
  })

  it('serves pages from the network when it works, so updates show right away', async () => {
    const w = await installed()
    w.fetch.mockResolvedValue(res('fresh'))
    expect((await w.request('/', 'navigate'))!.body).toBe('fresh')
  })

  it('serves the saved page offline and when the server is down', async () => {
    const w = await installed()
    w.fetch.mockRejectedValue(new TypeError('offline'))
    expect((await w.request('/', 'navigate'))!.body).toBe('saved /index.html?v=h1')
    w.fetch.mockResolvedValue(res('Cloudflare 502', 502))
    expect((await w.request('/', 'navigate'))!.body).toBe('saved /index.html?v=h1')
  })

  it('stops waiting on a very slow signal', async () => {
    const w = await installed()
    w.fetch.mockReturnValue(new Promise(() => {}))
    const page = w.request('/', 'navigate')!
    await vi.advanceTimersByTimeAsync(3000)
    expect((await page).body).toBe('saved /index.html?v=h1')
  })

  it('serves built files from the saved copy without the network', async () => {
    const w = await installed()
    expect((await w.request('/assets/app.js'))!.body).toBe('saved /assets/app.js?v=h2')
    expect(w.fetch).not.toHaveBeenCalled()
  })

  it('leaves analytics, other sites, and non-GET requests alone', async () => {
    const w = await installed()
    expect(w.request('/analytics.js')).toBeNull()
    expect(w.request('https://umami.test/script.js')).toBeNull()
    expect(w.request('/', 'navigate', 'POST')).toBeNull()
  })
})
