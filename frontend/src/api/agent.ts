import apiClient from './client'

export const agentApi = {
  getNext: (projectId: string) =>
    apiClient.get('/api/agent/work-items/next', { params: { project_id: projectId } }).then(r => r.data),
  getCurrent: () =>
    apiClient.get('/api/agent/work-items/current').then(r => r.data),
  claim: (id: string, type: string) =>
    apiClient.post(`/api/agent/work-items/${id}/claim`, null, { params: { work_item_type: type } }).then(r => r.data),
  release: (id: string, reason?: string) =>
    apiClient.post(`/api/agent/work-items/${id}/release`, { reason }, { params: { work_item_type: 'story' } }).then(r => r.data),
  heartbeat: (claimId: string, message?: string, progress?: number) =>
    apiClient.post('/api/agent/heartbeat', {
      claim_id: claimId,
      status_message: message,
      progress_pct: progress
    }).then(r => r.data),
  addPlan: (id: string, content: string, workItemType = 'story') =>
    apiClient.post(`/api/agent/work-items/${id}/plan`, { content, work_item_type: workItemType }).then(r => r.data),
  addCompletionSummary: (id: string, data: {
    summary: string
    outcome?: string
    work_item_type?: string
    files_changed?: unknown
  }) =>
    apiClient.post(`/api/agent/work-items/${id}/completion-summary`, { work_item_type: 'story', ...data }).then(r => r.data),
  bulkSubtasks: (id: string, task_id: string, subtasks: Array<{ title: string; description?: string }>) =>
    apiClient.post(`/api/agent/work-items/${id}/subtasks/bulk`, { task_id, subtasks }).then(r => r.data),
}
