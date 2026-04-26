import apiClient from './client'
import type { Subtask, CreateSubtaskRequest } from '../types/task.types'

export const subtasksApi = {
  list: (taskId: string) =>
    apiClient.get<Subtask[]>(`/api/tasks/${taskId}/subtasks`).then(r => r.data),
  create: (data: CreateSubtaskRequest) =>
    apiClient.post<Subtask>(`/api/tasks/${data.task_id}/subtasks`, data).then(r => r.data),
  update: (taskId: string, id: string, data: Partial<CreateSubtaskRequest>) =>
    apiClient.patch<Subtask>(`/api/tasks/${taskId}/subtasks/${id}`, data).then(r => r.data),
  updateStatus: (taskId: string, id: string, status: string) =>
    apiClient.patch<Subtask>(`/api/tasks/${taskId}/subtasks/${id}/status`, { status }).then(r => r.data),
  delete: (taskId: string, id: string) =>
    apiClient.delete(`/api/tasks/${taskId}/subtasks/${id}`).then(r => r.data),
}
