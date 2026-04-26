import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Pencil, ChevronRight, Sparkles, Bug, CheckCircle, Play } from 'lucide-react'
import { storiesApi } from '../../api/stories'
import { aiApi } from '../../api/ai'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Tabs from '../../components/ui/Tabs'
import CommentThread from '../../components/items/CommentThread'
import ActivityLog from '../../components/items/ActivityLog'
import WorklogList from '../../components/items/WorklogList'
import AttachmentPanel from '../../components/items/AttachmentPanel'
import LinkedBugs from '../../components/items/LinkedBugs'
import SubtaskList from '../../components/items/SubtaskList'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../hooks/useToast'
import { canApproveStory, canMarkReadyForExecution, canCreateBug } from '../../utils/rolePermissions'
import { formatDate } from '../../utils/dateFormat'
import { getStatusBorderColor } from '../../utils/statusColors'

const STORY_TRANSITIONS: Record<string, string[]> = {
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

export default function StoryDetailPage() {
  const { storyId } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user, isRole } = useAuth()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState('business')

  const { data: story, isLoading } = useQuery({
    queryKey: ['story', storyId],
    queryFn: () => storiesApi.get(storyId!),
  })

  const statusMutation = useMutation({
    mutationFn: (status: string) => storiesApi.updateStatus(storyId!, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['story', storyId] })
      showToast('Status updated', 'success')
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to update status', 'error'),
  })

  const translateMutation = useMutation({
    mutationFn: () => aiApi.generateTechnicalTranslation(storyId!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['story', storyId] })
      showToast('Technical translation generated', 'success')
      setActiveTab('technical')
    },
    onError: () => showToast('Translation failed — check Ollama connection', 'error'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  if (!story) return <div className="p-6 text-gray-500">Story not found</div>

  const tt = story.technical_translation
  const allowedTransitions = STORY_TRANSITIONS[story.status] || []

  const tabs = [
    { id: 'business', label: 'Business Requirement' },
    { id: 'technical', label: 'Technical Translation' },
    { id: 'execution', label: 'Execution' },
    { id: 'bugs', label: 'Linked Bugs' },
    { id: 'attachments', label: 'Attachments' },
    { id: 'worklogs', label: 'Worklogs' },
    { id: 'comments', label: 'Comments' },
    { id: 'activity', label: 'Activity' },
  ]

  return (
    <div className="p-6 max-w-5xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-xs text-gray-400 mb-4">
        <Link to="/stories" className="hover:text-gray-600">Stories</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-gray-600">{story.key || story.id.slice(0, 8)}</span>
      </div>

      {/* Modern header card */}
      <div className={`bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 ${getStatusBorderColor(story.status)} mb-6 p-5`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {story.key && <span className="font-mono text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{story.key}</span>}
              <StatusBadge status={story.status} />
              {story.priority && <Badge variant="default">{story.priority}</Badge>}
              {story.criticality && <Badge variant="default">{story.criticality}</Badge>}
            </div>
            <h1 className="text-xl font-bold text-gray-900 leading-snug">{story.business_title}</h1>
            <div className="flex flex-wrap gap-4 mt-3 text-xs text-gray-500">
              <span>Created {formatDate(story.created_at)}</span>
              {story.updated_at !== story.created_at && <span>Updated {formatDate(story.updated_at)}</span>}
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0 flex-wrap justify-end">
            <Button variant="secondary" size="sm" icon={<Pencil className="h-3 w-3" />} onClick={() => navigate(`/stories/${storyId}/edit`)}>Edit</Button>
            {!tt && (
              <Button variant="secondary" size="sm" icon={<Sparkles className="h-3 w-3" />} loading={translateMutation.isPending} onClick={() => translateMutation.mutate()}>Generate Translation</Button>
            )}
          </div>
        </div>

        {/* Status transitions */}
        {allowedTransitions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-gray-100">
            <span className="text-xs text-gray-500 font-medium self-center">Transition:</span>
            {allowedTransitions.map(t => (
              <button
                key={t}
                onClick={() => statusMutation.mutate(t)}
                disabled={statusMutation.isPending}
                className="text-xs px-3 py-1 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200 transition-colors disabled:opacity-50 font-medium"
              >
                {t.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6">
        {activeTab === 'business' && (
          <dl className="grid grid-cols-1 gap-0">
            <FieldRow label="Summary" value={story.business_summary} />
            <FieldRow label="Objective" value={story.business_objective} />
            <FieldRow label="Description" value={story.business_description} />
            <FieldRow label="Actor / User Persona" value={story.business_actor} />
            <FieldRow label="Business Value" value={story.business_value} />
            <FieldRow label="Acceptance Criteria" value={story.business_acceptance_criteria} />
            <FieldRow label="Business Rules" value={story.business_rules} />
            <FieldRow label="Notes" value={story.business_notes} />
            {!story.business_summary && !story.business_description && (
              <p className="text-sm text-gray-400">No business requirement details yet. <Link to={`/stories/${storyId}/edit`} className="text-blue-600 hover:underline">Edit story</Link> to add them.</p>
            )}
          </dl>
        )}

        {activeTab === 'technical' && (
          <div>
            {!tt ? (
              <div className="text-center py-12">
                <Sparkles className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-4">No technical translation yet</p>
                <Button icon={<Sparkles className="h-4 w-4" />} loading={translateMutation.isPending} onClick={() => translateMutation.mutate()}>Generate with AI</Button>
              </div>
            ) : (
              <dl>
                <FieldRow label="Technical Summary" value={tt.technical_summary} />
                <FieldRow label="Execution Scope" value={tt.execution_scope} />
                {tt.impacted_repositories?.length ? <div className="mb-4"><dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Impacted Repositories</dt><dd className="flex flex-wrap gap-1">{tt.impacted_repositories.map((r: string) => <span key={r} className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{r}</span>)}</dd></div> : null}
                {tt.impacted_modules?.length ? <div className="mb-4"><dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Impacted Modules</dt><dd className="flex flex-wrap gap-1">{tt.impacted_modules.map((m: string) => <span key={m} className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded">{m}</span>)}</dd></div> : null}
                <FieldRow label="API Impact" value={tt.api_impact} />
                <FieldRow label="DB Impact" value={tt.db_impact} />
                <FieldRow label="UI Impact" value={tt.ui_impact} />
                <FieldRow label="Validation Rules" value={tt.validation_rules} />
                <FieldRow label="Edge Cases" value={tt.edge_cases} />
                <FieldRow label="Dependencies" value={tt.dependencies} />
                <FieldRow label="Constraints" value={tt.constraints} />
                <FieldRow label="Non-Functional Requirements" value={tt.non_functional_requirements} />
                <FieldRow label="Test Guidance" value={tt.test_guidance} />
                <FieldRow label="Claude Execution Notes" value={tt.claude_execution_notes} />
                {(tt.suggested_subtasks?.length ?? 0) > 0 && (
                  <div className="mb-4">
                    <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Suggested Subtasks</dt>
                    <dd className="space-y-2">
                      {(tt.suggested_subtasks ?? []).map((sub: any, i: number) => (
                        <div key={i} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                          <p className="font-medium text-sm text-gray-900">{sub.title}</p>
                          {sub.description && <p className="text-xs text-gray-500 mt-1">{sub.description}</p>}
                        </div>
                      ))}
                    </dd>
                  </div>
                )}
                {tt.generated_by && <p className="text-xs text-gray-400 mt-4">Generated by: {tt.generated_by} {tt.generated_at ? `on ${formatDate(tt.generated_at)}` : ''}</p>}
                <div className="mt-4">
                  <Button variant="secondary" size="sm" icon={<Sparkles className="h-3 w-3" />} loading={translateMutation.isPending} onClick={() => translateMutation.mutate()}>Regenerate</Button>
                </div>
              </dl>
            )}
          </div>
        )}

        {activeTab === 'execution' && (
          <div className="text-sm text-gray-500 py-4">
            Tasks and subtasks for this story are managed by Claude and developers during execution.
            Use the <a href="/board/execution" className="text-blue-600 hover:underline">Execution Board</a> to track progress.
          </div>
        )}

        {activeTab === 'bugs' && (
          <LinkedBugs storyId={storyId!} />
        )}

        {activeTab === 'attachments' && (
          <AttachmentPanel itemId={storyId!} itemType="story" />
        )}

        {activeTab === 'worklogs' && (
          <WorklogList itemType="story" itemId={storyId!} />
        )}

        {activeTab === 'comments' && (
          <CommentThread itemType="story" itemId={storyId!} />
        )}

        {activeTab === 'activity' && (
          <ActivityLog itemType="story" itemId={storyId!} />
        )}
      </div>
    </div>
  )
}
