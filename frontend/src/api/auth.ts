import apiClient from './client'
import type { LoginRequest, LoginResponse, AuthUser } from '../types/auth.types'

export const authApi = {
  login: (data: LoginRequest) =>
    apiClient.post<LoginResponse>('/api/auth/login', data).then(r => r.data),
  me: () =>
    apiClient.get<AuthUser>('/api/auth/me').then(r => r.data),
}
