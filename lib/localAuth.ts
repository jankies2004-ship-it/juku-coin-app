const KEY = 'juku_session'

export interface LocalSession {
  id: string
  role: 'child' | 'parent'
}

export function getLocalSession(): LocalSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as LocalSession) : null
  } catch {
    return null
  }
}

export function saveLocalSession(session: LocalSession): void {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function clearLocalSession(): void {
  localStorage.removeItem(KEY)
}
