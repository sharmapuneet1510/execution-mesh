export interface TechnicalTranslation {
  id: string
  story_id: string
  technical_summary?: string
  execution_scope?: string
  impacted_repositories?: string[]
  impacted_modules?: string[]
  api_impact?: string
  db_impact?: string
  ui_impact?: string
  validation_rules?: string
  edge_cases?: string
  dependencies?: string
  constraints?: string
  non_functional_requirements?: string
  test_guidance?: string
  suggested_subtasks?: Array<{ title: string; description: string }>
  claude_execution_notes?: string
  generated_by?: string
  generated_at?: string
  updated_at?: string
}

export interface Story {
  id: string
  key: string | null
  project_id: string
  epic_id: string | null
  business_title: string
  business_summary?: string
  business_objective?: string
  business_description?: string
  business_actor?: string
  business_value?: string
  business_acceptance_criteria?: string
  business_rules?: string
  business_notes?: string
  priority?: string
  criticality?: string
  status: string
  is_ready_for_execution: boolean
  assignee_id?: string
  assignee?: { id: string; full_name: string; email: string } | null
  created_by: string
  created_at: string
  updated_at: string
  technical_translation?: TechnicalTranslation
  project?: { id: string; name: string; key: string }
  epic?: { id: string; title: string }
}

export interface CreateStoryRequest {
  project_id: string
  epic_id?: string
  business_title: string
  business_summary?: string
  business_objective?: string
  business_description?: string
  business_actor?: string
  business_value?: string
  business_acceptance_criteria?: string
  business_rules?: string
  business_notes?: string
  priority?: string
  criticality?: string
  assignee_id?: string
}

export interface UpdateStoryRequest extends Partial<CreateStoryRequest> {}

export interface BulkValidateResult {
  total: number
  valid: number
  invalid: number
  valid_count: number
  error_count: number
  rows: Array<Record<string, unknown>>
  valid_rows: Array<Record<string, unknown>>
  errors: Array<{ row: number; message: string }>
}
