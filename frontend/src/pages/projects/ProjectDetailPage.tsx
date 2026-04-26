import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Plus, Pencil, BookOpen, Bug, Zap, Users, CheckSquare, ChevronLeft, ChevronRight, ArrowUp, ArrowDown } from 'lucide-react'
import { projectsApi } from '../../api/projects'
import { epicsApi } from '../../api/epics'
import { storiesApi } from '../../api/stories'
import { bugsApi } from '../../api/bugs'
import { tasksApi } from '../../api/tasks'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Tabs from '../../components/ui/Tabs'
import InlineStatusSelect, { EPIC_STATUSES, validNextStatuses } from '../../components/ui/InlineStatusSelect'
import ProjectMembersTab from './ProjectMembersTab'
import ProjectIntegrationTab from './ProjectIntegrationTab'
import ProjectMiniDashboard from './ProjectMiniDashboard'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../hooks/useToast'

const PAGE_SIZE = 10

function Pagination({ page, total, pageSize, onChange }: {
  page: number; total: number; pageSize: number; onChange: (p: number) => void
}) {
  const totalPages = Math.ceil(total / pageSize)
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-between pt-2">
      <span className="text-xs text-gray-400">
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="h-3.5 w-3.5 text-gray-500" />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`w-6 h-6 rounded text-xs font-medium transition-colors ${
              p === page ? 'bg-gray-900 text-white' : 'hover:bg-gray-100 text-gray-600'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          onClick={() => onChange(page + 1)}
          disabled={page === totalPages}
          className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight className="h-3.5 w-3.5 text-gray-500" />
        </button>
      </div>
    </div>
  )
}

export default function ProjectDetailPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const { isRole } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState('overview')

  const [epicPage, setEpicPage] = useState(1)
  const [storyPage, setStoryPage] = useState(1)
  const [taskPage, setTaskPage] = useState(1)
  const [reordering, setReordering] = useState(false)

  function invalidateProject() {
    queryClient.invalidateQueries({ queryKey: ['epics', { project_id: projectId }] })
    queryClient.invalidateQueries({ queryKey: ['stories-count', { project_id: projectId }] })
    queryClient.invalidateQueries({ queryKey: ['tasks-count', { project_id: projectId }] })
    queryClient.invalidateQueries({ queryKey: ['bugs-count', { project_id: projectId }] })
  }

  async function handleMoveEpic(epicId: string, direction: 'up' | 'down') {
    const list = epicList.slice()
    const idx = list.findIndex((e: any) => e.id === epicId)
    if (idx < 0) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= list.length) return
    ;[list[idx], list[swapIdx]] = [list[swapIdx], list[idx]]
    setReordering(true)
    try {
      await epicsApi.reorder(projectId!, list.map((e: any) => e.id))
      queryClient.invalidateQueries({ queryKey: ['epics', { project_id: projectId }] })
    } finally {
      setReordering(false)
    }
  }

  async function handleEpicStatusChange(epicId: string, newStatus: string) {
    const result: any = await epicsApi.updateStatus(epicId, newStatus, true)
    let msg = 'Epic status updated'
    if (result.stories_updated > 0) {
      const target = newStatus === 'approved' ? 'ready_for_execution' : newStatus
      msg = `Epic ${newStatus} · ${result.stories_updated} stories + ${result.tasks_updated} tasks → ${target.replace(/_/g, ' ')}`
    }
    showToast(msg, 'success')
    invalidateProject()
  }

  async function handleStoryStatusChange(storyId: string, newStatus: string) {
    const result: any = await storiesApi.updateStatus(storyId, newStatus, true)
    const msg = result.tasks_updated > 0
      ? `Story updated · ${result.tasks_updated} tasks cascaded`
      : 'Story status updated'
    showToast(msg, 'success')
    invalidateProject()
  }

  async function handleTaskStatusChange(taskId: string, newStatus: string) {
    await tasksApi.updateStatus(taskId, newStatus)
    showToast('Task status updated', 'success')
    invalidateProject()
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    ...(isRole('admin') ? [
      { id: 'members', label: 'Members', icon: <Users className="h-3.5 w-3.5" /> },
      { id: 'integration', label: 'Integration', icon: <Zap className="h-3.5 w-3.5" /> },
    ] : []),
  ]

  const { data: project, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
  })

  const { data: epics = [] } = useQuery({
    queryKey: ['epics', { project_id: projectId }],
    queryFn: () => epicsApi.list({ project_id: projectId, limit: 200 }),
    enabled: Boolean(projectId),
  })

  const { data: allStories = [] } = useQuery({
    queryKey: ['stories-count', { project_id: projectId }],
    queryFn: () => storiesApi.list({ project_id: projectId, limit: 500 }),
    enabled: Boolean(projectId),
  })

  const { data: allBugs = [] } = useQuery({
    queryKey: ['bugs-count', { project_id: projectId }],
    queryFn: () => bugsApi.list({ project_id: projectId, limit: 500 }),
    enabled: Boolean(projectId),
  })

  const { data: allTasks = [] } = useQuery({
    queryKey: ['tasks-count', { project_id: projectId }],
    queryFn: () => tasksApi.list({ project_id: projectId, limit: 500 }),
    enabled: Boolean(projectId),
  })

  const epicList = epics as any[]
  const storyList = allStories as any[]
  const taskList = allTasks as any[]

  // Paginated slices
  const pagedEpics = epicList.slice((epicPage - 1) * PAGE_SIZE, epicPage * PAGE_SIZE)
  const pagedStories = storyList.slice((storyPage - 1) * PAGE_SIZE, storyPage * PAGE_SIZE)
  const pagedTasks = taskList.slice((taskPage - 1) * PAGE_SIZE, taskPage * PAGE_SIZE)

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  if (!project) return <div className="p-6 text-gray-500">Project not found</div>

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="text-xs font-mono bg-gray-100 text-gray-500 px-2 py-1 rounded">{project.key}</span>
            <Badge variant={project.status === 'active' ? 'success' : 'default'}>{project.status}</Badge>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
          {project.description && <p className="text-gray-500 mt-1 text-sm">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/projects/${projectId}/edit`)}>Edit</Button>
        </div>
      </div>

      {/* Tabs (admin only) */}
      {isRole('admin') && (
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} className="mb-6" />
      )}

      {/* Overview tab content */}
      {activeTab === 'overview' && (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Epics', value: epicList.length, icon: <Zap className="h-5 w-5 text-purple-600" />, color: 'bg-purple-50' },
              { label: 'Stories', value: storyList.length, icon: <BookOpen className="h-5 w-5 text-blue-600" />, color: 'bg-blue-50' },
              { label: 'Tasks', value: taskList.length, icon: <CheckSquare className="h-5 w-5 text-green-600" />, color: 'bg-green-50' },
              { label: 'Bugs', value: (allBugs as any[]).length, icon: <Bug className="h-5 w-5 text-red-600" />, color: 'bg-red-50' },
            ].map(stat => (
              <div key={stat.label} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-4">
                <div className={`p-2 rounded-lg ${stat.color}`}>{stat.icon}</div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                  <p className="text-sm text-gray-500">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Mini Dashboard */}
          <ProjectMiniDashboard
            stories={storyList}
            tasks={taskList}
            bugs={allBugs as any[]}
          />

          {/* Epics */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">Epics <span className="text-sm font-normal text-gray-400 ml-1">{epicList.length}</span></h2>
              <Button size="sm" icon={<Plus className="h-3 w-3" />} onClick={() => navigate(`/stories/new?project_id=${projectId}`)}>Add Epic</Button>
            </div>
            {epicList.length === 0 ? (
              <p className="text-sm text-gray-400">No epics yet</p>
            ) : (
              <>
                <div className="space-y-2">
                  {pagedEpics.map((epic: any, i: number) => {
                    const globalIdx = (epicPage - 1) * PAGE_SIZE + i
                    return (
                      <div key={epic.id} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                        {/* Sequence badge */}
                        <span className="text-xs font-mono text-gray-400 w-5 text-right flex-shrink-0">{epic.sequence ?? globalIdx + 1}</span>
                        {/* Reorder arrows */}
                        <div className="flex flex-col gap-0.5 flex-shrink-0">
                          <button
                            onClick={() => handleMoveEpic(epic.id, 'up')}
                            disabled={globalIdx === 0 || reordering}
                            className="p-0.5 rounded hover:bg-gray-200 disabled:opacity-20 disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="h-2.5 w-2.5 text-gray-500" />
                          </button>
                          <button
                            onClick={() => handleMoveEpic(epic.id, 'down')}
                            disabled={globalIdx === epicList.length - 1 || reordering}
                            className="p-0.5 rounded hover:bg-gray-200 disabled:opacity-20 disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="h-2.5 w-2.5 text-gray-500" />
                          </button>
                        </div>
                        <Link to={`/epics/${epic.id}`} className="font-medium text-gray-900 text-sm flex-1 min-w-0 truncate">
                          {epic.name}
                        </Link>
                        <InlineStatusSelect
                          status={epic.status}
                          options={EPIC_STATUSES}
                          onChange={(s) => handleEpicStatusChange(epic.id, s)}
                          size="xs"
                        />
                      </div>
                    )
                  })}
                </div>
                <Pagination page={epicPage} total={epicList.length} pageSize={PAGE_SIZE} onChange={setEpicPage} />
              </>
            )}
          </div>

          {/* Stories */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">Stories <span className="text-sm font-normal text-gray-400 ml-1">{storyList.length}</span></h2>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/stories?project_id=${projectId}`)}>
                View All
              </Button>
            </div>
            {storyList.length === 0 ? (
              <p className="text-sm text-gray-400">No stories yet</p>
            ) : (
              <>
                <div className="space-y-2">
                  {pagedStories.map((story: any) => (
                    <div key={story.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                      <Link to={`/stories/${story.id}`} className="font-medium text-gray-900 text-sm flex-1 min-w-0 truncate mr-3">
                        {story.key && <span className="text-xs font-mono text-gray-400 mr-2">{story.key}</span>}
                        {story.business_title}
                      </Link>
                      <InlineStatusSelect
                        status={story.status}
                        options={validNextStatuses(story.status)}
                        onChange={(s) => handleStoryStatusChange(story.id, s)}
                        size="xs"
                      />
                    </div>
                  ))}
                </div>
                <Pagination page={storyPage} total={storyList.length} pageSize={PAGE_SIZE} onChange={setStoryPage} />
              </>
            )}
          </div>

          {/* Tasks */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">Tasks <span className="text-sm font-normal text-gray-400 ml-1">{taskList.length}</span></h2>
            </div>
            {taskList.length === 0 ? (
              <p className="text-sm text-gray-400">No tasks yet</p>
            ) : (
              <>
                <div className="space-y-2">
                  {pagedTasks.map((task: any) => (
                    <div key={task.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                      <Link to={`/tasks/${task.id}`} className="font-medium text-gray-900 text-sm flex-1 min-w-0 truncate mr-3">
                        {task.key && <span className="text-xs font-mono text-gray-400 mr-2">{task.key}</span>}
                        {task.title}
                      </Link>
                      <InlineStatusSelect
                        status={task.status}
                        options={validNextStatuses(task.status)}
                        onChange={(s) => handleTaskStatusChange(task.id, s)}
                        size="xs"
                      />
                    </div>
                  ))}
                </div>
                <Pagination page={taskPage} total={taskList.length} pageSize={PAGE_SIZE} onChange={setTaskPage} />
              </>
            )}
          </div>
        </>
      )}

      {/* Members tab content (admin only) */}
      {activeTab === 'members' && isRole('admin') && (
        <ProjectMembersTab projectId={projectId!} />
      )}

      {/* Integration tab content (admin only) */}
      {activeTab === 'integration' && isRole('admin') && (
        <ProjectIntegrationTab projectId={projectId!} projectName={project.name} />
      )}
    </div>
  )
}
