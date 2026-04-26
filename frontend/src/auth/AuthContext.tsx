import React, { createContext, useContext, useState, useEffect } from 'react'
import apiClient from '../api/client'
import type { AuthUser } from '../types/auth.types'

interface AuthContextType {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  isRole: (...roles: string[]) => boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (token) {
      apiClient.get<AuthUser>('/api/auth/me')
        .then(res => setUser(res.data))
        .catch(() => localStorage.removeItem('access_token'))
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (email: string, password: string) => {
    const res = await apiClient.post<{ access_token: string }>('/api/auth/login', { email, password })
    localStorage.setItem('access_token', res.data.access_token)
    const me = await apiClient.get<AuthUser>('/api/auth/me')
    setUser(me.data)
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    setUser(null)
  }

  const isRole = (...roles: string[]) => {
    if (!user?.role) return false
    const roleName = typeof user.role === 'string' ? user.role : user.role.name
    return roles.includes(roleName)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isRole }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
