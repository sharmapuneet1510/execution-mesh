import apiClient from './client'
import type { BulkValidateResult } from '../types/story.types'

export const bulkUploadApi = {
  validateFile: (formData: FormData) =>
    apiClient.post<BulkValidateResult>('/api/stories/bulk-validate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }).then(r => r.data),
  // Alias used by BulkUploadPage
  validate: (formData: FormData) =>
    apiClient.post<BulkValidateResult>('/api/stories/bulk-validate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }).then(r => r.data),
  importStories: (data: { rows: Record<string, unknown>[]; project_id: string }) =>
    apiClient.post<{ created: number; failed: number; story_ids: string[] }>('/api/stories/bulk-import', data).then(r => r.data),
  // Alias used by BulkUploadPage — maps created→imported for page compatibility
  upload: (data: { rows: Record<string, unknown>[]; project_id: string }) =>
    apiClient.post<{ created: number; failed: number; story_ids: string[] }>('/api/stories/bulk-import', data)
      .then(r => ({ ...r.data, imported: r.data.created })),
}
