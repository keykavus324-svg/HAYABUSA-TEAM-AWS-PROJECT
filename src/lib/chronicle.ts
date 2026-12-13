import { useCallback, useEffect, useRef, useState } from 'react'
import { publishedEdition, readOffline, shelf } from './device'

export type Language = 'tr' | 'en'
export type Copy = Record<Language, string>
export type Text = (tr: string, en: string) => string
export type Landmark = { x: number; y: number; film: number; note: Copy }
type RunRecord = { metres: number; cranes: number }
type SealRule = { metric: keyof RunRecord | 'endings'; goal: number; task: Copy }
export type Seal = { art: Artwork; rule: SealRule; progress: number; earned: boolean }
export type Artwork = {
  id: string
  kind: 'key' | 'world' | 'portrait' | 'seal'
  name: Copy
  focus: number
  details: { role: Copy; bio: Copy; kanji: string } | Landmark | SealRule | null
}
export type Place = Artwork & { details: Landmark }
export type Chapter = {
  id: string
  step: number
  art_id: string
  title: Copy
  story: Copy
  choices: { to: string; label: Copy }[]
}
export type Book = { art: Artwork[]; chapters: Chapter[] }
export type Save = { language: Language; node: string | null; endings: string[] }
export type Action = { action: 'begin' | 'restart' } | { action: 'choose'; from: string; to: string } | { action: 'language'; language: Language }
export const pad = (n: number) => String(n).padStart(2, '0')
export const image = (id: string) => `/art/${id}.webp`
export const thumb = (id: string) => `/art/small/${id}.webp`

let sessionKey: string | undefined
export function visitorKey() {
  if (sessionKey) return sessionKey
  try {
    const saved = localStorage.getItem('kaze-journey')
    if (saved && /^[0-9a-f]{64}$/.test(saved)) return (sessionKey = saved)
  } catch { /* Private windows can still play in memory. */ }
  sessionKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem('kaze-journey', sessionKey) } catch { /* Session only. */ }
  return sessionKey
}

async function journey(change?: Action): Promise<Save> {
  const bookmark = await shelf<Save>('bookmark')
  const query = !change && bookmark ? `?bookmark=${encodeURIComponent(JSON.stringify(bookmark))}` : ''
  const res = await fetch('/api/journey' + query, {
    method: change ? 'PUT' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${visitorKey()}` },
    body: change ? JSON.stringify({ ...change, bookmark }) : undefined,
    cache: 'no-store',
  }).catch(() => null)
  if (!res || res.status >= 500 || res.status === 404 || res.status === 405 || res.headers.get('content-type')?.includes('text/html')) return readOffline(bookmark, change)
  if (!res.ok) throw new Error(String(res.status))
  const next: Save = await res.json()
  await shelf('bookmark', next)
  return next
}

// Share the same personal bests between the game and the seal collection.
function useRecords() {
  const high = useRef<RunRecord>({ metres: 0, cranes: 0 })
  const [record, setRecord] = useState<RunRecord | null>(null)
  const [local, setLocal] = useState(false)
  const refresh = useCallback(async (run?: RunRecord) => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${visitorKey()}` }
    const merge = (result: RunRecord) => {
      high.current = { metres: Math.max(high.current.metres, result.metres), cranes: Math.max(high.current.cranes, result.cranes ?? 0) }
      setRecord(high.current)
    }
    try {
      if (run) {
        merge(run)
        void shelf('run-record', high.current)
        const sent = await fetch('/api/runs', { method:'POST', headers, body:JSON.stringify(run), keepalive:true })
        if (!sent.ok) throw new Error('run')
      } else {
        const cached = await shelf<RunRecord>('run-record')
        if (cached) merge(cached)
      }
      const response = await fetch('/api/runs', { headers, cache:'no-store' })
      if (!response.ok) throw new Error('records')
      const data = await response.json()
      merge({ metres:data.best, cranes:data.cranes })
      void shelf('run-record', high.current)
      setLocal(false)
    } catch {
      setRecord(high.current)
      setLocal(true)
    }
  }, [])
  const finish = useCallback(({ metres, cranes }: RunRecord) => {
    const newBest = metres > high.current.metres
    void refresh({ metres, cranes })
    return newBest
  }, [refresh])
  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void refresh() })
    return () => { active = false }
  }, [refresh])
  return { record, finish, local }
}

export function useChronicle() {
  const [book, setBook] = useState<Book | null>(null)
  const [save, setSave] = useState<Save | null>(null)
  const runs = useRecords()
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const request = useRef(false)
  const [error, setError] = useState<'load' | 'save' | 'changed' | null>(null)
  const [lang, setLang] = useState<Language>('tr')
  const t: Text = (tr, en) => lang === 'tr' ? tr : en
  const sync = useCallback(async () => {
    const state = await journey()
    setSave(state)
    setLang(state.language)
    return state
  }, [])
  const fetchBook = useCallback(async () => {
    try {
      const [world] = await Promise.all([fetch('/api/world').catch(() => null).then(async (response) => {
        if (!response || response.status >= 500 || response.status === 404 || response.headers.get('content-type')?.includes('text/html')) return publishedEdition()
        if (!response.ok) throw new Error('world')
        const data: Book = await response.json()
        if (!data.art?.length || !data.chapters?.length) throw new Error('world')
        await shelf('edition', data)
        return data
      }), sync()])
      setBook(world)
    } catch {
      setError('load')
    } finally {
      setLoading(false)
    }
  }, [sync])
  const load = useCallback(() => {
    setError(null)
    setLoading(true)
    return fetchBook()
  }, [fetchBook])
  useEffect(() => {
    // Defer to the end of the mount cycle so a discarded StrictMode mount
    // cannot race a second request for the same device bookmark.
    let mounted = true
    queueMicrotask(() => { if (mounted) void fetchBook() })
    return () => { mounted = false }
  }, [fetchBook])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = `RONIN — ${lang === 'tr' ? 'Küllerin Yolu' : 'Path of Ashes'} | Kaze Studios`
  }, [lang])
  const commit = useCallback(async (change: Action) => {
    if (request.current) return false
    request.current = true
    setBusy(true)
    setError(null)
    if (change.action === 'language') setLang(change.language)
    try {
      await journey(change)
      await sync()
      return true
    } catch (e) {
      try { await sync() } catch { setLang(save?.language ?? 'tr') }
      setError(e instanceof Error && e.message === '409' ? 'changed' : 'save')
      return false
    } finally {
      request.current = false
      setBusy(false)
    }
  }, [sync, save])
  const seals = (book?.art ?? []).flatMap<Seal>(art => {
    const rule = art.details
    if (art.kind !== 'seal' || !rule || !('metric' in rule)) return []
    const value = rule.metric === 'endings' ? save?.endings.length : runs.record?.[rule.metric]
    const progress = Math.min(value ?? 0, rule.goal)
    return [{ art, rule, progress, earned: progress === rule.goal }]
  })
  return { book, save, load, error, setError, loading, busy, commit, t, lang, runs, seals }
}

export function useSwipe(step: (by: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (e: React.TouchEvent) => { start.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null },
    onTouchEnd: (e: React.TouchEvent) => {
      if (start.current && e.changedTouches.length) {
        const dx = e.changedTouches[0].clientX - start.current.x
        const dy = e.changedTouches[0].clientY - start.current.y
        if (Math.abs(dx) > 56 && Math.abs(dx) > 1.7 * Math.abs(dy)) step(dx < 0 ? 1 : -1)
      }
      start.current = null
    },
  }
}
