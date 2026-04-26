import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { boardApi } from '../../api/board'
import { storiesApi } from '../../api/stories'
import { tasksApi } from '../../api/tasks'
import { projectsApi } from '../../api/projects'
import KanbanBoard from '../../components/kanban/KanbanBoard'
import Spinner from '../../components/ui/Spinner'
import { useToast } from '../../hooks/useToast'

export default function ExecutionBoardPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [projectId, setProjectId] = useState('')

  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: () => projectsApi.list() })

  const { data: board, isLoading } = useQuery({
    queryKey: ['board', 'execution', projectId],
    queryFn: () => boardApi.getExecution(projectId || undefined),
    refetchInterval: 15_000,
  })

  const statusMutation = useMutation<unknown, unknown, { id: string; status: string; type: string }>({
    mutationFn: ({ id, status, type }) => {
      if (type === 'task') return tasksApi.updateStatus(id, status)
      return storiesApi.updateStatus(id, status)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['board', 'execution'] }),
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Status update failed', 'error'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Execution Board</h1>
          <p className="text-sm text-gray-500">In-flight work items — Claude and team execution</p>
        </div>
        <select value={projectId} onChange={e => setProjectId(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Projects</option>
          {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {board && (
        <KanbanBoard
          columns={board.columns}
          onStatusChange={(id, status) => {
            const item = board.columns.flatMap((c: any) => c.items).find((i: any) => i.id === id)
            statusMutation.mutate({ id, status, type: item?.type || 'story' })
          }}
          onCardClick={item => navigate((item as any).type === 'task' ? `/tasks/${item.id}` : `/stories/${item.id}`)}
        />
      )}
    </div>
  )
}
