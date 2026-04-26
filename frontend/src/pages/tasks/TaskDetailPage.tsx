import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { tasksApi } from '../../api/tasks'
import Spinner from '../../components/ui/Spinner'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Tabs from '../../components/ui/Tabs'
import CommentThread from '../../components/items/CommentThread'
import ActivityLog from '../../components/items/ActivityLog'
import SubtaskList from '../../components/items/SubtaskList'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/dateFormat'
import { getStatusBorderColor } from '../../utils/statusColors'

const TASK_TRANSITIONS: Record<string, string[]> = {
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

export default function TaskDetailPage() {
  const { taskId } = useParams()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState('details')

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasksApi.get(taskId!),
  })

  const statusMutation = useMutation({
    mutationFn: (status: string) => tasksApi.updateStatus(taskId!, status),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['task', taskId] }); showToast('Status updated', 'success') },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed', 'error'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  if (!task) return <div className="p-6 text-gray-500">Task not found</div>

  const transitions = TASK_TRANSITIONS[task.status] || []

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-1 text-xs text-gray-400 mb-4">
        {task.story_id && <Link to={`/stories/${task.story_id}`} className="hover:text-gray-600">Parent Story</Link>}
        {task.story_id && <span>/</span>}
        <span className="text-gray-600">Task</span>
      </div>

      {/* Modern header card */}
      <div className={`bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 ${getStatusBorderColor(task.status)} mb-6 p-5`}>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <StatusBadge status={task.status} />
          {task.priority && <Badge variant="default">{task.priority}</Badge>}
          {task.estimated_hours && <span className="text-xs text-gray-400">{task.estimated_hours}h estimated</span>}
        </div>
        <h1 className="text-xl font-bold text-gray-900 leading-snug">{task.title}</h1>
        {task.description && <p className="text-sm text-gray-500 mt-2">{task.description}</p>}
        <p className="text-xs text-gray-400 mt-3">Created {formatDate(task.created_at)}</p>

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

      <Tabs tabs={[{ id: 'details', label: 'Subtasks' }, { id: 'comments', label: 'Comments' }, { id: 'activity', label: 'Activity' }]} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6">
        {activeTab === 'details' && <SubtaskList taskId={taskId!} />}
        {activeTab === 'comments' && <CommentThread itemType="task" itemId={taskId!} />}
        {activeTab === 'activity' && <ActivityLog itemType="task" itemId={taskId!} />}
      </div>
    </div>
  )
}
