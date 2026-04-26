import apiClient from './client'

export interface EnhancementItem {
  id: string
  item_type: 'epic' | 'story' | 'task'
  item_id: string
  item_title: string | null
  project_id: string | null
  status: 'pending' | 'processing' | 'done' | 'failed'
  created_at: string | null
  started_at: string | null
  done_at: string | null
  error_msg: string | null
  retry_count: number
  max_retries: number
}

export interface QueueStats {
  counts: { pending: number; processing: number; done: number; failed: number }
  worker_count: number
  pending: EnhancementItem[]
  recent_done: EnhancementItem[]
  failed: EnhancementItem[]
}

export const pipelineApi = {
  getQueue: (): Promise<QueueStats> =>
    apiClient.get<QueueStats>('/api/ai/enhancement/queue').then(r => r.data),

  retryFailed: (): Promise<{ requeued: number }> =>
    apiClient.post('/api/ai/enhancement/retry').then(r => r.data),
}
