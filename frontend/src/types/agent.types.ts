import type { WorkItemClaim, Plan, CompletionSummary } from './common.types'

export interface AgentWorkItem {
  id: string
  type: 'story' | 'task' | 'bug'
  title: string
  status: string
  priority?: string
  claim?: WorkItemClaim | null
  plan?: Plan | null
  completion_summary?: CompletionSummary | null
}

export interface HeartbeatRequest {
  claim_id: string
  status_message?: string
  progress_pct?: number
}

export interface AgentStatus {
  current_items: AgentWorkItem[]
  available_count: number
  last_heartbeat: string | null
}

export interface ClaimRequest {
  work_item_type: string
}

export interface ReleaseRequest {
  reason?: string
}

export interface PlanRequest {
  content: string
}

export interface CompletionSummaryRequest {
  summary: string
  files_changed?: string[]
  tests_written?: string[]
  notes?: string
}

export interface BulkSubtasksRequest {
  subtasks: Array<{ title: string; description?: string }>
}
