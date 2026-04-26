import apiClient from './client'
import type { Story, CreateStoryRequest, UpdateStoryRequest, BulkValidateResult, TechnicalTranslation } from '../types/story.types'

export const storiesApi = {
  list: (params?: {
    skip?: number
    limit?: number
    status?: string
    project_id?: string
    epic_id?: string
  }) =>
    apiClient.get<Story[]>('/api/stories', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<Story>(`/api/stories/${id}`).then(r => r.data),
  create: (data: CreateStoryRequest) =>
    apiClient.post<Story>('/api/stories', data).then(r => r.data),
  update: (id: string, data: UpdateStoryRequest) =>
    apiClient.patch<Story>(`/api/stories/${id}`, data).then(r => r.data),
  updateStatus: (id: string, status: string, cascade = false) =>
    apiClient.patch(`/api/stories/${id}/status`, { status, cascade }).then(r => r.data),
  updateTechTranslation: (id: string, data: Partial<TechnicalTranslation>) =>
    apiClient.put<TechnicalTranslation>(`/api/stories/${id}/technical-translation`, data).then(r => r.data),
  bulkValidate: (formData: FormData) =>
    apiClient.post<BulkValidateResult>('/api/stories/bulk-validate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }).then(r => r.data),
  bulkUpload: (data: { rows: Record<string, unknown>[]; project_id: string }) =>
    apiClient.post<{ created: number; errors: string[] }>('/api/stories/bulk-upload', data).then(r => r.data),
  bulkStatus: (ids: string[], status: string) =>
    apiClient.patch('/api/stories/bulk-status', { ids, status }).then(r => r.data),
  delete: (id: string) =>
    apiClient.delete(`/api/stories/${id}`).then(r => r.data),
}
