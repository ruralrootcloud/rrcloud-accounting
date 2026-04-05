import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  api,
  clearAuth,
  getStoredUser,
  getToken,
  setStoredUser,
  setToken as persistToken,
  type User,
} from '../api/client'

type AuthState = {
  user: User | null
  token: string | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

type AuthResponse = {
  token: string
  user: User
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setTokenState] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const t = getToken()
    const u = getStoredUser()
    if (t && u) {
      setTokenState(t)
      setUser(u)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null)
      setTokenState(null)
    }
    window.addEventListener('rrcloud:unauthorized', onUnauthorized)
    return () => window.removeEventListener('rrcloud:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    })
    persistToken(data.token)
    setTokenState(data.token)
    setStoredUser(data.user)
    setUser(data.user)
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const data = await api<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
      skipAuth: true,
    })
    persistToken(data.token)
    setTokenState(data.token)
    setStoredUser(data.user)
    setUser(data.user)
  }, [])

  const logout = useCallback(() => {
    clearAuth()
    setUser(null)
    setTokenState(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      ready,
      login,
      register,
      logout,
    }),
    [user, token, ready, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
