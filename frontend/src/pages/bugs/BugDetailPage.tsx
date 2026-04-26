import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Pencil } from 'lucide-react'
import { bugsApi } from '../../api/bugs'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Tabs from '../../components/ui/Tabs'
import CommentThread from '../../components/items/CommentThread'
import ActivityLog from '../../components/items/ActivityLog'
import WorklogList from '../../components/items/WorklogList'
import AttachmentPanel from '../../components/items/AttachmentPanel'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/dateFormat'
import { getStatusBorderColor } from '../../utils/statusColors'

const BUG_TRANSITIONS: Record<string, string[]> = {
  created:             ['under_review', 'closed'],
  under_review:        ['approved', 'needs_clarification', 'closed'],
  needs_clarification: ['under_review', 'created'],
  approved:            ['ready_for_execution', 'needs_clarification'],
  ready_for_execution: ['dev_claimed', 'approved'],
  dev_claimed:         ['in_progress', 'ready_for_execution'],
  in_progress:         ['dev_done', 'dev_claimed'],
  dev_done:            ['ready_for_qa', 'in_progress'],
  ready_for_qa:        ['qa_claimed', 'in_progress'],
  qa_claimed:          ['under_testing', 'ready_for_qa'],
  under_testing:       ['test_passed', 'test_failed'],
  test_passed:         ['completed'],
  test_failed:         ['reopened', 'in_progress'],
  completed:           ['closed', 'reopened'],
  closed:              ['reopened'],
  reopened:            ['ready_for_execution', 'in_progress'],
}

function FieldRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="mb-4">
      <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</dt>
      <dd className="text-sm text-gray-800 whitespace-pre-wrap">{value}</dd>
    </div>
  )
}

export default function BugDetailPage() {
  const { bugId } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState('details')

  const { data: bug, isLoading } = useQuery({
    queryKey: ['bug', bugId],
    queryFn: () => bugsApi.get(bugId!),
  })

  const statusMutation = useMutation({
    mutationFn: (status: string) => bugsApi.updateStatus(bugId!, status),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['bug', bugId] }); showToast('Status updated', 'success') },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed', 'error'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  if (!bug) return <div className="p-6 text-gray-500">Bug not found</div>

  const transitions = BUG_TRANSITIONS[bug.status] || []

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-1 text-xs text-gray-400 mb-4">
        <Link to="/bugs" className="hover:text-gray-600">Bugs</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-600">Bug Detail</span>
      </div>

      {/* Modern header card */}
      <div className={`bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 ${getStatusBorderColor(bug.status)} mb-6 p-5`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={bug.status} />
              {bug.severity && <Badge variant={bug.severity === 'critical' ? 'danger' : 'default'}>{bug.severity}</Badge>}
              {bug.priority && <Badge variant="default">{bug.priority}</Badge>}
            </div>
            <h1 className="text-xl font-bold text-gray-900 leading-snug">{bug.title}</h1>
            <div className="flex flex-wrap gap-4 mt-3 text-xs text-gray-500">
              <span>Reported {formatDate(bug.created_at)}</span>
              {bug.story_id && <Link to={`/stories/${bug.story_id}`} className="text-blue-600 hover:underline">Linked story</Link>}
              {bug.environment && <span>Env: {bug.environment}</span>}
              {bug.module && <span>Module: {bug.module}</span>}
            </div>
          </div>
          <Button variant="secondary" size="sm" icon={<Pencil className="h-3 w-3" />} onClick={() => navigate(`/bugs/${bugId}/edit`)}>Edit</Button>
        </div>

        {transitions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-gray-100">
            <span className="text-xs text-gray-500 font-medium self-center">Transition:</span>
            {transitions.map(t => (
              <button key={t} onClick={() => statusMutation.mutate(t)} disabled={statusMutation.isPending} className="text-xs px-3 py-1 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200 transition-colors disabled:opacity-50 font-medium">
                {t.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      <Tabs tabs={[{ id: 'details', label: 'Details' }, { id: 'attachments', label: 'Attachments' }, { id: 'worklogs', label: 'Worklogs' }, { id: 'comments', label: 'Comments' }, { id: 'activity', label: 'Activity' }]} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6">
        {activeTab === 'details' && (
          <dl>
            <FieldRow label="Description" value={bug.description} />
            <FieldRow label="Steps to Reproduce" value={bug.steps_to_reproduce} />
            <FieldRow label="Expected Result" value={bug.expected_result} />
            <FieldRow label="Actual Result" value={bug.actual_result} />
            <FieldRow label="Environment" value={bug.environment} />
            <FieldRow label="Module" value={bug.module} />
            <FieldRow label="Repository" value={bug.repo} />
            <FieldRow label="Notes" value={bug.notes} />
          </dl>
        )}
        {activeTab === 'attachments' && <AttachmentPanel itemId={bugId!} itemType="bug" />}
        {activeTab === 'worklogs' && <WorklogList itemType="bug" itemId={bugId!} />}
        {activeTab === 'comments' && <CommentThread itemType="bug" itemId={bugId!} />}
        {activeTab === 'activity' && <ActivityLog itemType="bug" itemId={bugId!} />}
      </div>
    </div>
  )
}
