import apiClient from './client'
import type { Epic, CreateEpicRequest } from '../types/project.types'

export const epicsApi = {
  list: (params?: { project_id?: string; skip?: number; limit?: number; status?: string }) =>
    apiClient.get<Epic[]>('/api/epics', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<Epic>(`/api/epics/${id}`).then(r => r.data),
  create: (data: CreateEpicRequest) =>
    apiClient.post<Epic>('/api/epics', data).then(r => r.data),
  update: (id: string, data: Partial<CreateEpicRequest>) =>
    apiClient.patch<Epic>(`/api/epics/${id}`, data).then(r => r.data),
  updateStatus: (id: string, status: string, cascade = true) =>
    apiClient.patch(`/api/epics/${id}/status`, { status, cascade }).then(r => r.data),
  reorder: (projectId: string, orderedIds: string[]) =>
    apiClient.post(`/api/epics/reorder?project_id=${projectId}`, { ordered_ids: orderedIds }).then(r => r.data),
  delete: (id: string) =>
    apiClient.delete(`/api/epics/${id}`).then(r => r.data),
}
