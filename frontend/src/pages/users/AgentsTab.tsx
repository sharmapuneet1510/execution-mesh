// frontend/src/pages/users/AgentsTab.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bot, ExternalLink, Plus, Copy, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { agentsApi } from '../../api/agents'
import type { AgentStatusItem } from '../../api/agents'
import { usersApi } from '../../api/users'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../hooks/useToast'

function StatusDot({ status }: { status: AgentStatusItem['status'] }) {
  const colors = {
    active: 'bg-green-500',
    idle: 'bg-amber-400',
    offline: 'bg-gray-400',
  }
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      {status === 'active' && (
        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${colors[status]} opacity-60`} />
      )}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${colors[status]}`} />
    </span>
  )
}

function statusLabel(status: AgentStatusItem['status']) {
  return { active: 'Active', idle: 'Idle', offline: 'Offline' }[status]
}

function workItemUrl(type: string, id: string) {
  const map: Record<string, string> = {
    story: `/stories/${id}`,
    task: `/tasks/${id}`,
    bug: `/bugs/${id}`,
  }
  return map[type] ?? '#'
}

function relativeTime(isoString: string | null) {
  if (!isoString) return '—'
  const diff = Date.now() - new Date(isoString).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ago`
}

function claimDuration(claimedAt: string | null) {
  if (!claimedAt) return '—'
  const diff = Date.now() - new Date(claimedAt).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

function CopyableId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="flex items-center gap-1 group">
      <span className="font-mono text-xs text-gray-400 truncate max-w-[120px]" title={id}>
        {id.slice(0, 8)}…
      </span>
      <button
        onClick={handleCopy}
        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-gray-100"
        title="Copy full ID"
      >
        {copied
          ? <Check className="h-3 w-3 text-green-500" />
          : <Copy className="h-3 w-3 text-gray-400" />}
      </button>
    </div>
  )
}

export default function AgentsTab() {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [showCreate, setShowCreate] = useState(false)

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ['agents-status'],
    queryFn: agentsApi.status,
    refetchInterval: 30_000,
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<any>({
    defaultValues: { role: 'claude_agent', is_active: true },
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => usersApi.create({ ...data, role: 'claude_agent' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents-status'] })
      qc.invalidateQueries({ queryKey: ['users'] })
      showToast('Agent created', 'success')
      setShowCreate(false)
      reset()
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to create agent', 'error'),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">{agents.length} agent{agents.length !== 1 ? 's' : ''}</p>
        <Button onClick={() => setShowCreate(true)} icon={<Plus className="h-4 w-4" />}>
          Create Agent
        </Button>
      </div>

      {agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 gap-2 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <Bot className="h-10 w-10" />
          <p className="text-sm">No agents registered yet.</p>
          <p className="text-xs">Click "Create Agent" to add a Claude agent user.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Agent</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Agent ID</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Current Work</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Last Heartbeat</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Claim Duration</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {agents.map(agent => (
                <tr key={agent.user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <Bot className="h-4 w-4 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{agent.user.full_name ?? '—'}</p>
                        <p className="text-xs text-gray-400">{agent.user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <CopyableId id={agent.user.id} />
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <StatusDot status={agent.status} />
                      {statusLabel(agent.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {agent.claim ? (
                      <span className="capitalize">{agent.claim.work_item_type}</span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">
                    {relativeTime(agent.last_heartbeat_at)}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">
                    {claimDuration(agent.claim?.claimed_at ?? null)}
                  </td>
                  <td className="px-4 py-3">
                    {agent.claim && (
                      <Link
                        to={workItemUrl(agent.claim.work_item_type, agent.claim.work_item_id)}
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                      >
                        View <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create Agent">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-4">
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-700">
            Creates a user with the <span className="font-mono font-semibold">claude_agent</span> role.
            Use the generated ID + password to authenticate Claude via the API.
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              {...register('full_name')}
              placeholder="e.g. Claude Agent 1"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input
              {...register('email', { required: 'Email is required' })}
              type="email"
              placeholder="e.g. agent1@execplane.local"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{(errors.email as any).message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
            <input
              {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Min 6 characters' } })}
              type="password"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.password && <p className="text-red-500 text-xs mt-1">{(errors.password as any).message}</p>}
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={createMutation.isPending}>Create Agent</Button>
            <Button variant="secondary" type="button" onClick={() => { setShowCreate(false); reset() }}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
