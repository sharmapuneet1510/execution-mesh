import apiClient from './client'
import type { Activity } from '../types/common.types'

export const activitiesApi = {
  list: (workItemId: string, workItemType: string) =>
    apiClient.get<Activity[]>('/api/activities', { params: { work_item_id: workItemId, work_item_type: workItemType } }).then(r => r.data),
  listGlobal: (params?: { limit?: number }) =>
    apiClient.get<Activity[]>('/api/activities/recent', { params }).then(r => r.data),
  listRecent: (params?: { actor_type?: string; limit?: number }) =>
    apiClient.get<Activity[]>('/api/activities/recent', { params }).then(r => r.data),
}
