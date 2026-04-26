import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Pencil, Trash2, Check, X } from 'lucide-react'
import { epicsApi } from '../../api/epics'
import { storiesApi } from '../../api/stories'
import { projectsApi } from '../../api/projects'
import Spinner from '../../components/ui/Spinner'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Tabs from '../../components/ui/Tabs'
import ActivityLog from '../../components/items/ActivityLog'
import { useToast } from '../../hooks/useToast'
import { getStatusBorderColor } from '../../utils/statusColors'

const PRIORITIES = ['high', 'medium', 'low']
const STATUSES = ['open', 'in_progress', 'done', 'cancelled']

export default function EpicDetailPage() {
  const { epicId } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()

  const [activeTab, setActiveTab] = useState('details')
  const [editingAssignee, setEditingAssignee] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [draft, setDraft] = useState<{ name: string; description: string; status: string; priority: string }>({
    name: '', description: '', status: '', priority: '',
  })

  const { data: epic, isLoading } = useQuery({
    queryKey: ['epic', epicId],
    queryFn: () => epicsApi.get(epicId!),
  })

  const { data: stories = [] } = useQuery({
    queryKey: ['stories', { epic_id: epicId }],
    queryFn: () => storiesApi.list({ epic_id: epicId }),
    enabled: Boolean(epicId),
  })

  const { data: members = [] } = useQuery({
    queryKey: ['project-members', epic?.project_id],
    queryFn: () => projectsApi.listMembers(epic!.project_id),
    enabled: Boolean(epic?.project_id),
  })

  const updateMutation = useMutation({
    mutationFn: (data: any) => epicsApi.update(epicId!, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epic', epicId] })
      qc.invalidateQueries({ queryKey: ['epics'] })
      setEditing(false)
      showToast('Epic updated', 'success')
    },
    onError: (err: any) =>
      showToast(err?.response?.data?.detail || 'Failed to update', 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: () => epicsApi.delete(epicId!),
    onSuccess: () => {
      showToast('Epic deleted', 'success')
      navigate(-1)
    },
    onError: (err: any) =>
      showToast(err?.response?.data?.detail || 'Failed to delete', 'error'),
  })

  const assignMutation = useMutation({
    mutationFn: (assignee_id: string | null) => epicsApi.update(epicId!, { assignee_id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epic', epicId] })
      setEditingAssignee(false)
      showToast('Assignee updated', 'success')
    },
    onError: (err: any) =>
      showToast(err?.response?.data?.detail || 'Failed to update assignee', 'error'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  if (!epic) return <div className="p-6 text-gray-500">Epic not found</div>

  const statusCounts = (stories as any[]).reduce((acc: any, s: any) => {
    acc[s.status] = (acc[s.status] || 0) + 1
    return acc
  }, {})

  const currentAssignee = epic.assignee
    ? (epic.assignee.full_name || epic.assignee.email)
    : null

  const startEdit = () => {
    setDraft({
      name: epic.name,
      description: epic.description || '',
      status: epic.status,
      priority: epic.priority || '',
    })
    setEditing(true)
  }

  const saveEdit = () => updateMutation.mutate(draft)

  return (
    <div className="p-6 max-w-4xl">
      {/* Modern header card */}
      <div className={`bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 ${getStatusBorderColor(epic.status)} mb-6 p-5`}>
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Epic</span>
            {!editing && <StatusBadge status={epic.status} />}
            {!editing && epic.priority && <Badge variant="default">{epic.priority}</Badge>}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {editing ? (
              <>
                <button
                  onClick={saveEdit}
                  disabled={updateMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" /> Save
                </button>
                <button
                  onClick={() => setEditing(false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50"
                >
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={startEdit}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Delete?</span>
                    <button
                      onClick={() => deleteMutation.mutate()}
                      disabled={deleteMutation.isPending}
                      className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 disabled:opacity-50"
                    >
                      Yes, delete
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Name */}
        {editing ? (
          <input
            value={draft.name}
            onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
            className="w-full text-xl font-bold text-gray-900 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
          />
        ) : (
          <h1 className="text-xl font-bold text-gray-900 leading-snug">{epic.name}</h1>
        )}

        {/* Description */}
        {editing ? (
          <textarea
            value={draft.description}
            onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
            rows={3}
            placeholder="Description (optional)"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 mt-2"
          />
        ) : (
          epic.description
            ? <p className="text-gray-500 mt-2 text-sm">{epic.description}</p>
            : <p className="text-gray-400 mt-2 text-sm italic">No description</p>
        )}

        {/* Status + Priority in edit mode */}
        {editing && (
          <div className="flex gap-3 mt-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Status</label>
              <select
                value={draft.status}
                onChange={e => setDraft(d => ({ ...d, status: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Priority</label>
              <select
                value={draft.priority}
                onChange={e => setDraft(d => ({ ...d, priority: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">None</option>
                {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Assignee */}
      <div className="mb-6 flex items-center gap-3">
        <span className="text-sm font-medium text-gray-600 w-20">Assignee</span>
        {editingAssignee ? (
          <div className="flex items-center gap-2">
            <select
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              defaultValue={epic.assignee_id || ''}
              onChange={e => assignMutation.mutate(e.target.value || null)}
              disabled={assignMutation.isPending}
            >
              <option value="">Unassigned</option>
              {(members as any[]).map((m: any) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.user.full_name || m.user.email}
                  {m.user.role === 'claude_agent' ? ' 🤖' : ''}
                </option>
              ))}
            </select>
            <button onClick={() => setEditingAssignee(false)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
          </div>
        ) : (
          <button onClick={() => setEditingAssignee(true)} className="text-sm text-blue-600 hover:underline">
            {currentAssignee || <span className="text-gray-400 italic">Unassigned — click to assign</span>}
          </button>
        )}
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[{ id: 'details', label: 'Details' }, { id: 'activity', label: 'Activity' }]}
        activeTab={activeTab}
        onChange={setActiveTab}
        className="mb-6"
      />

      {activeTab === 'details' && (
        <>
          {Object.keys(statusCounts).length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              {Object.entries(statusCounts).map(([status, count]: any) => (
                <div key={status} className="flex items-center gap-1">
                  <StatusBadge status={status} />
                  <span className="text-xs text-gray-500">×{count}</span>
                </div>
              ))}
            </div>
          )}
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-3">Stories ({stories.length})</h2>
            {stories.length === 0 ? (
              <p className="text-sm text-gray-400">No stories in this epic</p>
            ) : (
              <div className="space-y-2">
                {(stories as any[]).map((story: any) => (
                  <Link
                    key={story.id}
                    to={`/stories/${story.id}`}
                    className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div>
                      {story.key && <span className="text-xs font-mono text-gray-400 mr-2">{story.key}</span>}
                      <span className="font-medium text-gray-900 text-sm">{story.business_title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {story.priority && <Badge variant="default" size="sm">{story.priority}</Badge>}
                      <StatusBadge status={story.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'activity' && (
        <ActivityLog itemType="epic" itemId={epicId!} />
      )}
    </div>
  )
}
