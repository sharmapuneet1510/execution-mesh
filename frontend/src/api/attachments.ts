import apiClient from './client'

export interface Attachment {
  id: string
  work_item_id: string
  work_item_type: string
  filename: string | null
  file_url: string | null
  attachment_type: string | null
  uploaded_by: string | null
  created_at: string
}

export const attachmentsApi = {
  list: (workItemId: string, workItemType: string) =>
    apiClient
      .get<Attachment[]>('/api/attachments', {
        params: { work_item_id: workItemId, work_item_type: workItemType },
      })
      .then(r => r.data),

  upload: (workItemId: string, workItemType: string, file: File, attachmentType?: string) => {
    const form = new FormData()
    form.append('work_item_id', workItemId)
    form.append('work_item_type', workItemType)
    form.append('file', file)
    if (attachmentType) form.append('attachment_type', attachmentType)
    return apiClient.post<Attachment>('/api/attachments/upload', form).then(r => r.data)
  },

  listProjectUploads: (projectId: string) =>
    apiClient
      .get<Attachment[]>('/api/attachments', {
        params: { work_item_id: projectId, work_item_type: 'project' },
      })
      .then(r => r.data),

  downloadUrl: (attachmentId: string) => `/api/attachments/${attachmentId}/download`,

  delete: (attachmentId: string) => apiClient.delete(`/api/attachments/${attachmentId}`),
}
