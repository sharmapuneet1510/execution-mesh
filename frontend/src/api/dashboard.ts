import apiClient from './client'

export interface DashboardStats {
  total_epics: number
  total_stories: number
  total_tasks: number
  total_bugs: number
  total_members: number
  total_agents: number
  stories_by_status: Record<string, number>
  bugs_by_status: Record<string, number>
  quality: {
    open_bugs: number
    critical_bugs: number
    done_stories: number
    in_progress_stories: number
    completion_rate: number
  }
  recent_activities: any[]
}

export const dashboardApi = {
  getStats: (projectId?: string) =>
    apiClient
      .get<DashboardStats>('/api/dashboard/stats', {
        params: projectId ? { project_id: projectId } : undefined,
      })
      .then(r => r.data),
}
