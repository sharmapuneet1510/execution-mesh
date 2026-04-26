import apiClient from './client'
import type { Bug, CreateBugRequest, UpdateBugRequest } from '../types/bug.types'

export const bugsApi = {
  list: (params?: {
    skip?: number
    limit?: number
    status?: string
    project_id?: string
    story_id?: string
    severity?: string
    priority?: string
  }) =>
    apiClient.get<Bug[]>('/api/bugs', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<Bug>(`/api/bugs/${id}`).then(r => r.data),
  create: (data: CreateBugRequest) =>
    apiClient.post<Bug>('/api/bugs', data).then(r => r.data),
  update: (id: string, data: UpdateBugRequest) =>
    apiClient.patch<Bug>(`/api/bugs/${id}`, data).then(r => r.data),
  updateStatus: (id: string, status: string) =>
    apiClient.patch<Bug>(`/api/bugs/${id}/status`, { status }).then(r => r.data),
  delete: (id: string) =>
    apiClient.delete(`/api/bugs/${id}`).then(r => r.data),
}
