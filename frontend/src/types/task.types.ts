export interface Subtask {
  id: string
  task_id: string
  title: string
  description?: string
  status: string
  assignee_id?: string
  assignee?: { id: string; full_name: string } | null
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  story_id: string
  title: string
  description?: string
  status: string
  priority?: string
  assignee_id?: string
  assignee?: { id: string; full_name: string; email: string } | null
  estimated_hours?: number
  actual_hours?: number
  created_by: string
  created_at: string
  updated_at: string
  subtasks?: Subtask[]
  story?: { id: string; business_title: string; key: string | null }
}

export interface CreateTaskRequest {
  story_id: string
  title: string
  description?: string
  status?: string
  priority?: string
  assignee_id?: string
  estimated_hours?: number
}

export interface CreateSubtaskRequest {
  task_id: string
  title: string
  description?: string
  status?: string
  assignee_id?: string
}
