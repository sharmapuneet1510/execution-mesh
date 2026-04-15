import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Plus, Pencil, BookOpen, Bug, Zap, Users } from 'lucide-react'
import { projectsApi } from '../../api/projects'
import { epicsApi } from '../../api/epics'
import { storiesApi } from '../../api/stories'
import { bugsApi } from '../../api/bugs'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import StatusBadge from '../../components/ui/StatusBadge'
import Tabs from '../../components/ui/Tabs'
import ProjectMembersTab from './ProjectMembersTab'
import ProjectIntegrationTab from './ProjectIntegrationTab'
import { useAuth } from '../../auth/AuthContext'
import { formatDate } from '../../utils/dateFormat'

export default function ProjectDetailPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const { isRole } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')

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
    queryFn: () => epicsApi.list({ project_id: projectId }),
    enabled: Boolean(projectId),
  })

  const { data: stories = [] } = useQuery({
    queryKey: ['stories', { project_id: projectId }],
    queryFn: () => storiesApi.list({ project_id: projectId, limit: 5 }),
    enabled: Boolean(projectId),
  })

  const { data: bugs = [] } = useQuery({
    queryKey: ['bugs', { project_id: projectId }],
    queryFn: () => bugsApi.list({ project_id: projectId, limit: 5 }),
    enabled: Boolean(projectId),
  })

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
          <div className="grid grid-cols-3 gap-4 mb-8">
            {[
              { label: 'Epics', value: epics.length, icon: <Zap className="h-5 w-5 text-purple-600" />, color: 'bg-purple-50' },
              { label: 'Stories', value: stories.length, icon: <BookOpen className="h-5 w-5 text-blue-600" />, color: 'bg-blue-50' },
              { label: 'Bugs', value: bugs.length, icon: <Bug className="h-5 w-5 text-red-600" />, color: 'bg-red-50' },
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

          {/* Epics */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">Epics</h2>
              <Button size="sm" icon={<Plus className="h-3 w-3" />} onClick={() => navigate(`/stories/new?project_id=${projectId}`)}>Add Epic</Button>
            </div>
            {epics.length === 0 ? (
              <p className="text-sm text-gray-400">No epics yet</p>
            ) : (
              <div className="space-y-2">
                {epics.map((epic: any) => (
                  <Link key={epic.id} to={`/epics/${epic.id}`} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                    <span className="font-medium text-gray-900 text-sm">{epic.title}</span>
                    <StatusBadge status={epic.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent Stories */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-900">Recent Stories</h2>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/stories?project_id=${projectId}`)}>View All</Button>
            </div>
            {stories.length === 0 ? (
              <p className="text-sm text-gray-400">No stories yet</p>
            ) : (
              <div className="space-y-2">
                {stories.map((story: any) => (
                  <Link key={story.id} to={`/stories/${story.id}`} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                    <div>
                      {story.key && <span className="text-xs font-mono text-gray-400 mr-2">{story.key}</span>}
                      <span className="font-medium text-gray-900 text-sm">{story.business_title}</span>
                    </div>
                    <StatusBadge status={story.status} />
                  </Link>
                ))}
              </div>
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
