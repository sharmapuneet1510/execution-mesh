// frontend/src/api/agents.ts
import apiClient from './client'

export interface AgentStatusItem {
  user: {
    id: string
    full_name: string | null
    email: string
  }
  claim: {
    work_item_id: string
    work_item_type: string
    claimed_at: string
  } | null
  last_heartbeat_at: string | null
  status: 'active' | 'idle' | 'offline'
}

export const agentsApi = {
  status: (): Promise<AgentStatusItem[]> =>
    apiClient.get<AgentStatusItem[]>('/api/agent/agents/status').then(r => r.data),
}
