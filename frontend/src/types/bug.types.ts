export interface Bug {
  id: string
  key?: string | null
  story_id?: string | null
  task_id?: string | null
  subtask_id?: string | null
  project_id: string
  title: string
  description?: string
  steps_to_reproduce?: string
  expected_result?: string
  actual_result?: string
  severity?: string
  priority?: string
  environment?: string
  module?: string
  repo?: string
  notes?: string
  status: string
  assignee_id?: string
  created_by: string
  updated_by?: string | null
  created_at: string
  updated_at: string
}

export interface CreateBugRequest {
  project_id: string
  story_id?: string
  task_id?: string
  title: string
  description?: string
  steps_to_reproduce?: string
  expected_result?: string
  actual_result?: string
  severity?: string
  priority?: string
  environment?: string
  module?: string
  repo?: string
  notes?: string
  assignee_id?: string
}

export interface UpdateBugRequest extends Partial<CreateBugRequest> {}
