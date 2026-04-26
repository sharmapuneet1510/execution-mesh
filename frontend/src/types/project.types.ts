export interface Project {
  id: string
  name: string
  key: string
  description: string | null
  status: string
  owner_id: string
  created_at: string
  updated_at: string
}

export interface EpicAssignee {
  id: string
  email: string
  full_name: string | null
}

export interface Epic {
  id: string
  project_id: string
  name: string
  description: string | null
  status: string
  priority: string | null
  sequence: number | null
  assignee_id: string | null
  assignee: EpicAssignee | null
  created_by: string
  created_at: string
  updated_at: string
}

export interface CreateProjectRequest {
  name: string
  key: string
  description?: string
  status?: string
}

export interface CreateEpicRequest {
  project_id: string
  name: string
  description?: string
  status?: string
  priority?: string
  assignee_id?: string | null
}
