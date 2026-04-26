// frontend/src/api/intake.ts
import apiClient from './client'

export interface IntakeRequest {
  project_id: string
  requirements: string
  assignee_ids: string[]
}

export interface AssigneeInfo {
  id: string
  full_name: string | null
  email: string
}

export interface IntakeItemOut {
  temp_id: number
  parent_temp_id: number | null
  type: 'epic' | 'story' | 'task' | 'bug' | 'test_plan'
  title: string
  description: string | null
  priority: string
  confidence: number
  suggested_assignee_index: number | null
  assignee: AssigneeInfo | null
}

export interface IntakeChunkDebug {
  chunk: number
  total_chunks: number
  chars: number
  items_found: number
  ollama_summary: string
  warning: string | null
}

export interface IntakeAnalyseResponse {
  summary: string
  model_used: string
  items: IntakeItemOut[]
  chunks: IntakeChunkDebug[] | null
  warnings: string[] | null
}

export interface IntakeCreateItem {
  temp_id: number
  parent_temp_id: number | null
  type: string
  title: string
  description: string | null
  priority: string
  assignee_id: string | null
}

export interface CreatedItemRef {
  temp_id: number
  type: string
  id: string
  title: string
  url: string
}

export interface IntakeCreateResponse {
  created: CreatedItemRef[]
  failed: { temp_id: number; reason: string }[]
}

// ── Bulk CSV Upload ───────────────────────────────────────────────────────────

export interface BulkCsvItem {
  ref: string
  parent_ref: string | null
  type: 'epic' | 'story' | 'task' | 'bug'
  title: string
  description: string | null
  priority: string
}

export interface BulkReviewedItem extends BulkCsvItem {
  original_title: string
  original_description: string | null
  ai_notes: string | null
}

export interface BulkReviewResponse {
  model_used: string
  items: BulkReviewedItem[]
  warning: string | null
}

export interface BulkReviewRequest {
  project_id: string
  items: BulkCsvItem[]
}

export interface BulkCreateRequest {
  project_id: string
  items: BulkCsvItem[]
}

export const intakeApi = {
  analyse: (data: IntakeRequest): Promise<IntakeAnalyseResponse> =>
    apiClient.post<IntakeAnalyseResponse>('/api/ai/intake', data).then(r => r.data),

  create: (project_id: string, items: IntakeCreateItem[]): Promise<IntakeCreateResponse> =>
    apiClient.post<IntakeCreateResponse>('/api/ai/intake/create', { project_id, items }).then(r => r.data),

  bulkReview: (data: BulkReviewRequest): Promise<BulkReviewResponse> =>
    apiClient.post<BulkReviewResponse>('/api/ai/bulk-review', data).then(r => r.data),

  bulkCreate: (data: BulkCreateRequest): Promise<IntakeCreateResponse> =>
    apiClient.post<IntakeCreateResponse>('/api/ai/bulk-create', data).then(r => r.data),
}
