import apiClient from './client'
import type { Story } from '../types/story.types'
import type { Bug } from '../types/bug.types'
import type { Task } from '../types/task.types'

export interface BoardColumn {
  status: string
  items: (Story | Bug | Task)[]
}

export const boardApi = {
  getIntakeBoard: (project_id?: string) =>
    apiClient.get('/api/board/intake', { params: project_id ? { project_id } : {} }).then(r => r.data),
  getExecutionBoard: (project_id?: string) =>
    apiClient.get('/api/board/execution', { params: project_id ? { project_id } : {} }).then(r => r.data),
  getBugBoard: (project_id?: string) =>
    apiClient.get('/api/board/bugs', { params: project_id ? { project_id } : {} }).then(r => r.data),
  getIntake: (project_id?: string) =>
    apiClient.get('/api/board/intake', { params: project_id ? { project_id } : {} }).then(r => r.data),
  getExecution: (project_id?: string) =>
    apiClient.get('/api/board/execution', { params: project_id ? { project_id } : {} }).then(r => r.data),
  getBugs: (project_id?: string) =>
    apiClient.get('/api/board/bugs', { params: project_id ? { project_id } : {} }).then(r => r.data),
}
