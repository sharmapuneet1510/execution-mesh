import apiClient from './client'
import type { User } from '../types/common.types'

export const usersApi = {
  list: (params?: { skip?: number; limit?: number; is_active?: boolean }) =>
    apiClient.get<User[]>('/api/users', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<User>(`/api/users/${id}`).then(r => r.data),
  create: (data: { email: string; full_name?: string; password: string; role?: string }) =>
    apiClient.post<User>('/api/users', data).then(r => r.data),
  update: (id: string, data: { full_name?: string; role_id?: string; is_active?: boolean }) =>
    apiClient.patch<User>(`/api/users/${id}`, data).then(r => r.data),
  listRoles: () =>
    apiClient.get<Array<{ id: string; name: string }>>('/api/roles').then(r => r.data),
  getProjects: (userId: string) =>
    apiClient.get<Array<{ project_id: string; name: string }>>(`/api/users/${userId}/projects`).then(r => r.data),
}
