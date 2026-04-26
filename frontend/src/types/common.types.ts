export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
  pages: number
}

export interface ApiError {
  detail: string
  status_code?: number
}

export interface SelectOption {
  label: string
  value: string
}

export interface User {
  id: string
  email: string
  full_name: string
  is_active: boolean
  role: { id: string; name: string } | null
  created_at: string
  updated_at: string
}

export interface Comment {
  id: string
  content: string
  author_id: string
  author_type: string
  author: { id: string; full_name: string | null; email: string } | null
  work_item_id: string
  work_item_type: string
  is_internal: boolean
  is_ai_generated: boolean
  created_at: string
  updated_at: string
}

export interface Activity {
  id: string
  action: string
  actor_id: string | null
  actor_type: string
  actor: { id: string; full_name: string | null; email: string } | null
  work_item_id: string
  work_item_type: string
  from_value: string | null
  to_value: string | null
  old_value: string | null
  new_value: string | null
  metadata_: Record<string, unknown> | null
  created_at: string
}

export interface WorkItemClaim {
  id: string
  work_item_id: string
  work_item_type: string
  claimed_by: string
  status: string
  progress_pct: number
  status_message: string | null
  claimed_at: string
  released_at: string | null
  last_heartbeat_at: string | null
}

export interface Plan {
  id: string
  work_item_id: string
  work_item_type: string
  content: string
  created_by: string
  created_at: string
}

export interface CompletionSummary {
  id: string
  work_item_id: string
  work_item_type: string
  summary: string
  files_changed: string[]
  tests_written: string[]
  notes: string | null
  created_by: string
  created_at: string
}
