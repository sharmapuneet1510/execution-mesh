import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { dashboardApi } from '../../api/dashboard'
import { projectsApi } from '../../api/projects'
import {
  BookOpen, Zap, Play, Bug, Users, Bot,
  ArrowRight, TrendingUp, CheckCircle,
} from 'lucide-react'
import Spinner from '../../components/ui/Spinner'
import { formatRelative } from '../../utils/dateFormat'
import { formatStatus, getStatusColor } from '../../utils/statusColors'
import clsx from 'clsx'

function StatCard({
  label, value, icon, color, sub, onClick,
}: {
  label: string
  value: number | string
  icon: React.ReactNode
  color: string
  sub?: string
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={clsx(
        'bg-white rounded-xl border border-gray-200 p-5 flex items-start justify-between shadow-sm',
        onClick && 'cursor-pointer hover:shadow-md hover:border-gray-300 transition-all',
      )}
    >
      <div>
        <p className="text-sm text-gray-500 font-medium mb-1">{label}</p>
        <p className="text-3xl font-bold text-gray-900">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
      </div>
      <div className={clsx('p-2.5 rounded-xl', color)}>{icon}</div>
    </div>
  )
}

function StatusBar({ byStatus }: { byStatus: Record<string, number> }) {
  const entries = Object.entries(byStatus).filter(([, v]) => v > 0)
  const total = entries.reduce((s, [, v]) => s + v, 0)
  if (total === 0) return null
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 mb-4">Stories by Status</h3>
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-4">
        {entries.map(([status, count]) => (
          <div
            key={status}
            style={{ width: `${(count / total) * 100}%` }}
            className={clsx('h-full rounded-sm', getStatusColor(status).split(' ')[0])}
            title={`${formatStatus(status)}: ${count}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {entries.map(([status, count]) => (
          <div key={status} className="flex items-center gap-2">
            <div className={clsx('w-2.5 h-2.5 rounded-full flex-shrink-0', getStatusColor(status).split(' ')[0])} />
            <span className="text-xs text-gray-600 truncate">{formatStatus(status)}</span>
            <span className="text-xs font-semibold text-gray-900 ml-auto">{count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ActivityFeed({ activities }: { activities: any[] }) {
  if (activities.length === 0) {
    return <p className="text-center text-xs text-gray-400 py-8">No activity yet</p>
  }
  return (
    <div className="space-y-3 overflow-y-auto max-h-80 scrollbar-thin">
      {activities.map((a: any, i: number) => (
        <div key={a.id ?? i} className="flex items-start gap-2.5">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-2 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-700 leading-relaxed">
              <span className="font-medium">{a.actor?.full_name || a.actor?.email || 'System'}</span>{' '}
              {a.action.replace(/_/g, ' ')}{' '}
              <span className="text-gray-400 capitalize">{a.work_item_type}</span>
            </p>
            {(a.from_value || a.to_value) && (
              <p className="text-xs text-gray-400 mt-0.5">
                {a.from_value && <span className="font-mono bg-gray-100 px-1 rounded">{a.from_value}</span>}
                {a.from_value && a.to_value && ' → '}
                {a.to_value && <span className="font-mono bg-gray-100 px-1 rounded">{a.to_value}</span>}
              </p>
            )}
            <p className="text-xs text-gray-400">{formatRelative(a.created_at)}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const [projectId, setProjectId] = useState<string>('')

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard', 'stats', projectId],
    queryFn: () => dashboardApi.getStats(projectId || undefined),
  })

  const selectedProject = projects.find((p: any) => p.id === projectId)

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      {/* Header + project selector */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {selectedProject ? `${selectedProject.name} — project overview` : 'All projects — global overview'}
          </p>
        </div>
        <select
          value={projectId}
          onChange={e => setProjectId(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white min-w-[200px]"
        >
          <option value="">All Projects</option>
          {(projects as any[]).map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatCard
              label="Epics"
              value={stats?.total_epics ?? 0}
              icon={<Zap className="h-5 w-5 text-purple-600" />}
              color="bg-purple-50"
            />
            <StatCard
              label="Stories"
              value={stats?.total_stories ?? 0}
              icon={<BookOpen className="h-5 w-5 text-blue-600" />}
              color="bg-blue-50"
              onClick={() => navigate('/stories')}
            />
            <StatCard
              label="Tasks"
              value={stats?.total_tasks ?? 0}
              icon={<Play className="h-5 w-5 text-indigo-600" />}
              color="bg-indigo-50"
            />
            <StatCard
              label="Bugs"
              value={stats?.total_bugs ?? 0}
              icon={<Bug className="h-5 w-5 text-red-500" />}
              color="bg-red-50"
              onClick={() => navigate('/bugs')}
            />
            <StatCard
              label="Members"
              value={stats?.total_members ?? 0}
              icon={<Users className="h-5 w-5 text-teal-600" />}
              color="bg-teal-50"
            />
            <StatCard
              label="Agents"
              value={stats?.total_agents ?? 0}
              icon={<Bot className="h-5 w-5 text-amber-600" />}
              color="bg-amber-50"
              onClick={() => navigate('/admin/users')}
            />
          </div>

          {/* Quality row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-green-600">{stats?.quality.completion_rate ?? 0}%</p>
              <p className="text-xs text-gray-500 mt-1">Completion Rate</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-gray-900">{stats?.quality.done_stories ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Done Stories</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-orange-500">{stats?.quality.open_bugs ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Open Bugs</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-red-600">{stats?.quality.critical_bugs ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Critical Bugs</p>
            </div>
          </div>

          {/* Main content */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: status bar + quick actions */}
            <div className="lg:col-span-2 space-y-4">
              {stats?.stories_by_status && Object.keys(stats.stories_by_status).length > 0 && (
                <StatusBar byStatus={stats.stories_by_status} />
              )}

              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-gray-700 mb-4">Quick Actions</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Intake Board', sub: 'Review & approve stories', href: '/board/intake', color: 'bg-yellow-50 hover:bg-yellow-100 border-yellow-200', text: 'text-yellow-800', sub2: 'text-yellow-600', arrow: 'text-yellow-600' },
                    { label: 'Execution Board', sub: 'Track active work', href: '/board/execution', color: 'bg-blue-50 hover:bg-blue-100 border-blue-200', text: 'text-blue-800', sub2: 'text-blue-600', arrow: 'text-blue-600' },
                    { label: 'Review Console', sub: 'Bulk review stories', href: '/review', color: 'bg-purple-50 hover:bg-purple-100 border-purple-200', text: 'text-purple-800', sub2: 'text-purple-600', arrow: 'text-purple-600' },
                    { label: 'AI Intake', sub: 'Analyse requirements', href: '/intake', color: 'bg-green-50 hover:bg-green-100 border-green-200', text: 'text-green-800', sub2: 'text-green-600', arrow: 'text-green-600' },
                  ].map(item => (
                    <button
                      key={item.href}
                      onClick={() => navigate(item.href)}
                      className={clsx('flex items-center justify-between p-3 rounded-lg border transition-colors group', item.color)}
                    >
                      <div className="text-left">
                        <p className={clsx('text-sm font-semibold', item.text)}>{item.label}</p>
                        <p className={clsx('text-xs', item.sub2)}>{item.sub}</p>
                      </div>
                      <ArrowRight className={clsx('h-4 w-4 group-hover:translate-x-1 transition-transform', item.arrow)} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: recent activity */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-700">Recent Activity</h3>
                <button
                  onClick={() => navigate('/audit')}
                  className="text-xs text-blue-600 hover:underline"
                >
                  View all →
                </button>
              </div>
              <ActivityFeed activities={stats?.recent_activities ?? []} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
