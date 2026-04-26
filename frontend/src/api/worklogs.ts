import apiClient from './client'

export interface Worklog {
  id: string
  work_item_id: string
  work_item_type: string
  agent_id: string
  description: string
  started_at: string
  ended_at: string | null
  created_at: string
  agent?: {
    id: string
    email: string
    full_name: string
  }
}

export const worklogsApi = {
  list: (workItemId: string, workItemType: string) =>
    apiClient.get<Worklog[]>('/api/worklogs', {
      params: { work_item_id: workItemId, work_item_type: workItemType },
    }).then(r => r.data),
}
