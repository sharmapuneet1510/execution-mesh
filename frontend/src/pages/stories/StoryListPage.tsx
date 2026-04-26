import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search, BookOpen, Pencil } from 'lucide-react'
import { storiesApi } from '../../api/stories'
import { projectsApi } from '../../api/projects'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import InlineStatusSelect, { validNextStatuses } from '../../components/ui/InlineStatusSelect'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/dateFormat'

const STATUSES = [
  'created','under_review','needs_clarification','approved','ready_for_execution',
  'dev_claimed','in_progress','dev_done','ready_for_qa','qa_claimed','under_testing',
  'test_passed','test_failed','completed','closed','reopened',
]
const PRIORITIES = ['critical','high','medium','low']

function fmt(s: string) { return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) }

export default function StoryListPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState(searchParams.get('status') || '')
  const [filterPriority, setFilterPriority] = useState('')
  const [filterProject, setFilterProject] = useState(searchParams.get('project_id') || '')

  const { data: rawStories = [], isLoading } = useQuery({
    queryKey: ['stories', { status: filterStatus, project_id: filterProject }],
    queryFn: () => storiesApi.list({
      status: filterStatus || undefined,
      project_id: filterProject || undefined,
      limit: 500,
    }),
  })

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  // Client-side filter for priority + search
  const stories = useMemo(() => {
    let list = rawStories as any[]
    if (filterPriority) {
      list = list.filter(s => s.priority === filterPriority)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(s =>
        (s.business_title || '').toLowerCase().includes(q) ||
        (s.key || '').toLowerCase().includes(q)
      )
    }
    return list
  }, [rawStories, filterPriority, search])

  async function handleStatusChange(storyId: string, newStatus: string) {
    const result: any = await storiesApi.updateStatus(storyId, newStatus, true)
    const msg = result.tasks_updated > 0
      ? `Story updated · ${result.tasks_updated} tasks cascaded`
      : 'Story status updated'
    showToast(msg, 'success')
    queryClient.invalidateQueries({ queryKey: ['stories'] })
  }

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>

  const hasFilters = Boolean(search || filterStatus || filterPriority || filterProject)

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stories</h1>
          <p className="text-sm text-gray-500 mt-1">
            {stories.length}{hasFilters ? ` of ${(rawStories as any[]).length}` : ''} stories
          </p>
        </div>
        <Button onClick={() => navigate('/stories/new')} icon={<Plus className="h-4 w-4" />}>New Story</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <select
          value={filterProject}
          onChange={e => setFilterProject(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Projects</option>
          {(projects as any[]).map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        <select
          value={filterPriority}
          onChange={e => setFilterPriority(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Priorities</option>
          {PRIORITIES.map(p => <option key={p} value={p}>{fmt(p)}</option>)}
        </select>

        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{fmt(s)}</option>)}
        </select>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title or key…"
            className="pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
          />
        </div>

        {hasFilters && (
          <button
            onClick={() => { setSearch(''); setFilterStatus(''); setFilterPriority(''); setFilterProject('') }}
            className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </div>

      {stories.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-10 w-10" />}
          title="No stories found"
          description={hasFilters ? 'Try adjusting your filters' : 'Create your first story'}
          action={<Button onClick={() => navigate('/stories/new')} icon={<Plus className="h-4 w-4" />}>New Story</Button>}
        />
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-24">Key</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Title</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-48">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-28">Priority</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-32">Created</th>
                <th className="px-4 py-3 w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stories.map((story: any) => (
                <tr key={story.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">{story.key || '—'}</td>
                  <td className="px-4 py-3">
                    <Link to={`/stories/${story.id}`} className="font-medium text-gray-900 hover:text-blue-600 transition-colors">
                      {story.business_title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <InlineStatusSelect
                      status={story.status}
                      options={validNextStatuses(story.status)}
                      onChange={(s) => handleStatusChange(story.id, s)}
                      size="xs"
                    />
                  </td>
                  <td className="px-4 py-3">
                    {story.priority
                      ? <Badge variant="default">{fmt(story.priority)}</Badge>
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(story.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => navigate(`/stories/${story.id}/edit`)}
                      className="p-1.5 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-700 transition-colors"
                      title="Edit story"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
