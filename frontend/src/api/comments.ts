import apiClient from './client'
import type { Comment } from '../types/common.types'

export const commentsApi = {
  list: (itemType: string, itemId: string) =>
    apiClient.get<Comment[]>('/api/comments', { params: { work_item_id: itemId, work_item_type: itemType } }).then(r => r.data),
  create: (itemType: string, itemId: string, content: string) =>
    apiClient.post<Comment>('/api/comments', { work_item_id: itemId, work_item_type: itemType, content }).then(r => r.data),
  update: (commentId: string, content: string) =>
    apiClient.patch<Comment>(`/api/comments/${commentId}`, { content }).then(r => r.data),
  delete: (commentId: string) =>
    apiClient.delete(`/api/comments/${commentId}`).then(r => r.data),
}
