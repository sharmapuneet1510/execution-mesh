import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search, Bug } from 'lucide-react'
import { bugsApi } from '../../api/bugs'
import { projectsApi } from '../../api/projects'
import Spinner from '../../components/ui/Spinner'
import EmptyState from '../../components/ui/EmptyState'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import { formatDate } from '../../utils/dateFormat'

const SEVERITIES = ['critical', 'major', 'minor', 'trivial']
const BUG_STATUSES = ['created','under_review','needs_clarification','approved','ready_for_execution','dev_claimed','in_progress','dev_done','ready_for_qa','qa_claimed','under_testing','test_passed','test_failed','completed','closed','reopened']

export default function BugListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterSeverity, setFilterSeverity] = useState('')
  const [filterProject, setFilterProject] = useState('')

  const { data: bugs = [], isLoading } = useQuery({
    queryKey: ['bugs', { search, status: filterStatus, severity: filterSeverity, project_id: filterProject }],
    queryFn: () => bugsApi.list({ status: filterStatus || undefined, severity: filterSeverity || undefined, project_id: filterProject || undefined }),
  })

  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: () => projectsApi.list() })

  if (isLoading) return <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bugs</h1>
          <p className="text-sm text-gray-500 mt-1">{bugs.length} bugs</p>
        </div>
        <Button onClick={() => navigate('/bugs/new')} icon={<Plus className="h-4 w-4" />}>Report Bug</Button>
      </div>

      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search bugs..." className="pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64" />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Statuses</option>
          {BUG_STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Severities</option>
          {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterProject} onChange={e => setFilterProject(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Projects</option>
          {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {bugs.length === 0 ? (
        <EmptyState icon={<Bug className="h-10 w-10" />} title="No bugs found" description="No bugs match your filters" action={<Button onClick={() => navigate('/bugs/new')} icon={<Plus className="h-4 w-4" />}>Report Bug</Button>} />
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Title</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Severity</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Priority</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bugs.map((bug: any) => (
                <tr key={bug.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <Link to={`/bugs/${bug.id}`} className="font-medium text-gray-900 hover:text-blue-600 transition-colors">{bug.title}</Link>
                    {bug.story_id && <p className="text-xs text-gray-400">Linked to story</p>}
                  </td>
                  <td className="px-4 py-3">{bug.severity ? <Badge variant={bug.severity === 'critical' ? 'danger' : 'default'}>{bug.severity}</Badge> : '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={bug.status} /></td>
                  <td className="px-4 py-3">{bug.priority ? <Badge variant="default">{bug.priority}</Badge> : '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{formatDate(bug.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
