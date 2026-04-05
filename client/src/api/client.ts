const BASE = import.meta.env.VITE_API_URL ?? ''

const TOKEN_KEY = 'rrcloud_token'
const USER_KEY = 'rrcloud_user'

export type User = {
  id: string
  name: string
  email: string
  role: 'admin' | 'user'
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

export function setStoredUser(user: User) {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export async function api<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers)
  if (!options.skipAuth) {
    const t = getToken()
    if (t) headers.set('Authorization', `Bearer ${t}`)
  }
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  if (res.status === 401 && !options.skipAuth) {
    clearAuth()
    window.dispatchEvent(new CustomEvent('rrcloud:unauthorized'))
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const message =
      typeof body.message === 'string'
        ? body.message
        : `Request failed (${res.status})`
    throw new ApiError(message, res.status, body)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}
