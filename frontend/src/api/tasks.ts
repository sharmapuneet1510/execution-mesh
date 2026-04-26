import apiClient from './client'
import type { Task, CreateTaskRequest } from '../types/task.types'

export const tasksApi = {
  list: (params?: { project_id?: string; story_id?: string; skip?: number; limit?: number; status?: string }) =>
    apiClient.get<Task[]>('/api/tasks', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<Task>(`/api/tasks/${id}`).then(r => r.data),
  create: (data: CreateTaskRequest) =>
    apiClient.post<Task>('/api/tasks', data).then(r => r.data),
  update: (id: string, data: Partial<CreateTaskRequest>) =>
    apiClient.patch<Task>(`/api/tasks/${id}`, data).then(r => r.data),
  updateStatus: (id: string, status: string) =>
    apiClient.patch<Task>(`/api/tasks/${id}/status`, { status }).then(r => r.data),
  delete: (id: string) =>
    apiClient.delete(`/api/tasks/${id}`).then(r => r.data),
}
