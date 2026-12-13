import type { Action, Book, Save } from './chronicle'

// The same reader can use the published edition and a private on-device save on
// installations without cloud storage. No account or identifying data is needed.
const db = new Promise<IDBDatabase | null>(resolve => {
  if (typeof indexedDB === 'undefined') { resolve(null); return }
  try {
    const open = indexedDB.open('Kaze-Ronin', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('shelf')
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => resolve(null)
    open.onblocked = () => resolve(null)
  } catch { resolve(null) }
})

const memory = new Map<string, unknown>()
export async function shelf<T>(key: string, value?: T): Promise<T | undefined> {
  const handle = await db
  if (value) memory.set(key, value)
  if (handle) {
    try {
      const tx = handle.transaction('shelf', value ? 'readwrite' : 'readonly')
      const store = tx.objectStore('shelf')
      const request = value ? store.put(value, key) : store.get(key)
      return await new Promise<T | undefined>((resolve, reject) => {
        tx.oncomplete = () => resolve(value || request.result)
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
    } catch { /* Storage may be restricted by private browsing. */ }
  }
  try {
    if (value) localStorage.setItem(`ronin-${key}`, JSON.stringify(value))
    else if (localStorage.getItem(`ronin-${key}`)) return JSON.parse(localStorage.getItem(`ronin-${key}`)!)
  } catch { /* Keep playing in memory for this session. */ }
  return memory.get(key) as T | undefined
}

export async function publishedEdition(): Promise<Book> {
  const cached = await shelf<Book>('edition')
  if (cached?.chapters.length && cached.art.some(a => a.kind === 'seal')) return cached
  const result = await fetch('/library/ronin.json').catch(() => null)
  if (!result?.ok) {
    if (cached?.chapters.length) return cached
    throw new Error('edition')
  }
  const book: Book = await result.json()
  await shelf('edition', book)
  return book
}

export async function readOffline(slot?: Save, change?: Action): Promise<Save> {
  const state = slot ?? { node: null, endings: [], language: 'tr' }
  if (!change) return state
  const { chapters } = await publishedEdition()
  if (change.action === 'language') state.language = change.language
  else if (change.action === 'choose') {
    const current = chapters.find(ch => ch.id === state.node)
    const next = chapters.find(ch => ch.id === change.to)
    if (change.from !== state.node || !current?.choices.some(c => c.to === next?.id) || !next) throw new Error('409')
    state.node = next.id
    if (next.choices.length === 0) state.endings = [...new Set([...state.endings, next.id])]
  } else if (!state.node || change.action === 'restart') state.node = chapters.find(ch => ch.step === 1)!.id
  await shelf('bookmark', state)
  return state
}
