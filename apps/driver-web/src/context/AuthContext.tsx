import { createContext, useState, ReactNode, useEffect, useContext } from 'react'
import { jwtDecode } from 'jwt-decode'

interface User {
  id: string
  email: string
  role: string
  name?: string
  phone?: string
  avatar_url?: string
  // add other fields as needed
}

interface AuthContextType {
  user: User | null
  token: string | null
  login: (token: string) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('token')
  })
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    if (token) {
      try {
        const decoded = jwtDecode(token) as User
        setUser(decoded)
      } catch {
        setUser(null)
        localStorage.removeItem('token')
      }
    }
  }, [token])

  const login = (newToken: string) => {
    localStorage.setItem('token', newToken)
    setToken(newToken)
    try {
      const decoded = jwtDecode(newToken) as User
      setUser(decoded)
    } catch {
      setUser(null)
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('refreshToken')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useSession = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useSession must be used within AuthProvider')
  }
  return context
}
