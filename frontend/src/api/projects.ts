import apiClient from './client'
import type { Project, CreateProjectRequest } from '../types/project.types'

export interface ProjectMember {
  project_id: string
  user_id: string
  added_at: string
  user: {
    id: string
    email: string
    full_name: string | null
    role: string | null
  }
}

export const projectsApi = {
  list: (params?: { skip?: number; limit?: number; status?: string }) =>
    apiClient.get<Project[]>('/api/projects', { params }).then(r => r.data),
  get: (id: string) =>
    apiClient.get<Project>(`/api/projects/${id}`).then(r => r.data),
  create: (data: CreateProjectRequest) =>
    apiClient.post<Project>('/api/projects', data).then(r => r.data),
  update: (id: string, data: Partial<CreateProjectRequest>) =>
    apiClient.patch<Project>(`/api/projects/${id}`, data).then(r => r.data),
  delete: (id: string) =>
    apiClient.delete(`/api/projects/${id}`).then(r => r.data),
  listMembers: (projectId: string) =>
    apiClient.get<ProjectMember[]>(`/api/projects/${projectId}/members`).then(r => r.data),
  addMember: (projectId: string, userId: string) =>
    apiClient.post<ProjectMember>(`/api/projects/${projectId}/members`, { user_id: userId }).then(r => r.data),
  removeMember: (projectId: string, userId: string) =>
    apiClient.delete(`/api/projects/${projectId}/members/${userId}`).then(r => r.data),
}
