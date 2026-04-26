import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ClipboardCheck, CheckCheck, MessageSquare, Play, Users } from 'lucide-react'
import { storiesApi } from '../../api/stories'
import { projectsApi } from '../../api/projects'
import Spinner from '../../components/ui/Spinner'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/dateFormat'

const REVIEW_STATUSES = ['created', 'under_review', 'needs_clarification', 'approved', 'ready_for_execution', 'dev_claimed', 'in_progress', 'dev_done', 'ready_for_qa', 'qa_claimed', 'under_testing', 'test_passed', 'test_failed', 'completed', 'closed', 'reopened']

export default function ReviewConsolePage() {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [filterStatus, setFilterStatus] = useState('under_review')
  const [filterProject, setFilterProject] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const { data: stories = [], isLoading } = useQuery({
    queryKey: ['stories', 'review', filterStatus, filterProject],
    queryFn: () => storiesApi.list({ status: filterStatus || undefined, project_id: filterProject || undefined }),
  })

  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: () => projectsApi.list() })

  const bulkMutation = useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: string }) => storiesApi.bulkStatus(ids, status),
    onSuccess: (result: any[], vars) => {
      qc.invalidateQueries({ queryKey: ['stories', 'review'] })
      setSelected(new Set())
      const updated = result?.length ?? 0
      const skipped = vars.ids.length - updated
      if (updated === 0) {
        showToast(`No stories updated — transitions may be invalid from current status`, 'error')
      } else if (skipped > 0) {
        showToast(`${updated} updated, ${skipped} skipped (invalid transition)`, 'success')
      } else {
        showToast(`${updated} stories moved to ${vars.status.replace(/_/g, ' ')}`, 'success')
      }
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Bulk update failed', 'error'),
  })

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const selectAll = () => setSelected(new Set(stories.map((s: any) => s.id)))
  const clearAll = () => setSelected(new Set())

  const bulkAction = (status: string) => {
    if (selected.size === 0) return showToast('Select at least one story', 'error')
    bulkMutation.mutate({ ids: Array.from(selected), status })
  }

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Review Console</h1>
        <p className="text-sm text-gray-500 mt-1">Manage story review lifecycle — approve, clarify, or mark ready for execution</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Review Statuses</option>
          {REVIEW_STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <select value={filterProject} onChange={e => setFilterProject(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Projects</option>
          {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 mb-4">
          <span className="text-sm font-medium text-blue-800">{selected.size} selected</span>
          <div className="h-4 w-px bg-blue-300" />
          <Button size="sm" onClick={() => bulkAction('approved')} loading={bulkMutation.isPending} icon={<CheckCheck className="h-3 w-3" />}>Approve</Button>
          <Button size="sm" variant="secondary" onClick={() => bulkAction('needs_clarification')} loading={bulkMutation.isPending} icon={<MessageSquare className="h-3 w-3" />}>Needs Clarification</Button>
          <Button size="sm" onClick={() => bulkAction('ready_for_execution')} loading={bulkMutation.isPending} icon={<Play className="h-3 w-3" />}>Mark Ready</Button>
          <button onClick={clearAll} className="text-xs text-blue-600 hover:underline ml-auto">Clear</button>
        </div>
      )}

      {stories.length === 0 ? (
        <EmptyState icon={<ClipboardCheck className="h-10 w-10" />} title="No stories to review" description="Change the status filter or create new stories" />
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <input type="checkbox" checked={selected.size === stories.length} onChange={e => e.target.checked ? selectAll() : clearAll()} className="rounded" />
              <span className="text-sm font-medium text-gray-600">{stories.length} stories</span>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="w-8 px-4 py-3"></th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Story</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Priority</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Has Tech Translation</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stories.map((story: any) => (
                <tr key={story.id} className={`hover:bg-gray-50 transition-colors ${selected.has(story.id) ? 'bg-blue-50' : ''}`}>
                  <td className="px-4 py-3">
                    <input type="checkbox" checked={selected.has(story.id)} onChange={() => toggleSelect(story.id)} className="rounded" />
                  </td>
                  <td className="px-4 py-3">
                    <Link to={`/stories/${story.id}`} className="font-medium text-gray-900 hover:text-blue-600 transition-colors">{story.business_title}</Link>
                    {story.key && <span className="text-xs font-mono text-gray-400 ml-2">{story.key}</span>}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={story.status} /></td>
                  <td className="px-4 py-3">{story.priority ? <Badge variant="default">{story.priority}</Badge> : '—'}</td>
                  <td className="px-4 py-3">
                    {story.technical_translation ? (
                      <span className="text-xs text-green-600 font-medium">✓ Yes</span>
                    ) : (
                      <span className="text-xs text-gray-400">No</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{formatDate(story.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
