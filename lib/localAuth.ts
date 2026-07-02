const KEY = 'juku_session'
const LEGACY_COOKIE_KEY = 'juku_session'
const EXPIRY_DAYS = 30

export interface LocalSession {
  id: string
  role: 'child' | 'parent'
}

interface StoredSession extends LocalSession {
  expiresAt: number
}

function readLegacyCookieSession(): LocalSession | null {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${LEGACY_COOKIE_KEY}=([^;]*)`))
    return match ? (JSON.parse(decodeURIComponent(match[1])) as LocalSession) : null
  } catch {
    return null
  }
}

export function getLocalSession(): LocalSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const stored = JSON.parse(raw) as StoredSession
      if (Date.now() > stored.expiresAt) {
        localStorage.removeItem(KEY)
        return null
      }
      return { id: stored.id, role: stored.role }
    }
    // Migrate a pre-existing cookie-based session (older versions stored it
    // via document.cookie, which Safari caps at 7 days regardless of the
    // requested expiry — localStorage does not have that limitation).
    const legacy = readLegacyCookieSession()
    if (legacy) {
      saveLocalSession(legacy)
      document.cookie = `${LEGACY_COOKIE_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
      return legacy
    }
    return null
  } catch {
    return null
  }
}

export function saveLocalSession(session: LocalSession): void {
  if (typeof window === 'undefined') return
  const expiresAt = Date.now() + EXPIRY_DAYS * 24 * 60 * 60 * 1000
  localStorage.setItem(KEY, JSON.stringify({ ...session, expiresAt }))
}

export function clearLocalSession(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(KEY)
}
