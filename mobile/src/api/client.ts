import AsyncStorage from '@react-native-async-storage/async-storage'

const BASE = process.env.EXPO_PUBLIC_API_URL ?? ''

const TOKEN_KEY = 'rrcloud_token'
const USER_KEY = 'rrcloud_user'

export type User = {
  id: string
  name: string
  email: string
  role: 'admin' | 'user'
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY)
}

export async function setToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token)
}

export async function clearAuth(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY])
}

export async function getStoredUser(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

export async function setStoredUser(user: User): Promise<void> {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user))
}

let unauthorizedHandler: (() => void) | null = null

/** Call once from AuthProvider to sync React state when a 401 clears the session. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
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
  const headers = new Headers(options.headers as HeadersInit)
  if (!options.skipAuth) {
    const t = await getToken()
    if (t) headers.set('Authorization', `Bearer ${t}`)
  }
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  if (res.status === 401 && !options.skipAuth) {
    await clearAuth()
    unauthorizedHandler?.()
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const message =
      typeof (body as { message?: unknown }).message === 'string'
        ? (body as { message: string }).message
        : `Request failed (${res.status})`
    throw new ApiError(message, res.status, body)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}
