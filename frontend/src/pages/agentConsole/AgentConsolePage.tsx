import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bot, Heart, Zap, ClipboardList, CheckCircle, Clock } from 'lucide-react'
import { agentApi } from '../../api/agent'
import { activitiesApi } from '../../api/activities'
import { projectsApi } from '../../api/projects'
import Spinner from '../../components/ui/Spinner'
import StatusBadge from '../../components/ui/StatusBadge'
import Badge from '../../components/ui/Badge'
import { formatDate, formatRelative } from '../../utils/dateFormat'

export default function AgentConsolePage() {
  const [selectedProjectId, setSelectedProjectId] = useState('')

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: current, isLoading: loadingCurrent } = useQuery({
    queryKey: ['agent', 'current'],
    queryFn: () => agentApi.getCurrent(),
    refetchInterval: 10_000,
  })

  const { data: next } = useQuery({
    queryKey: ['agent', 'next', selectedProjectId],
    queryFn: () => agentApi.getNext(selectedProjectId),
    enabled: Boolean(selectedProjectId),
    refetchInterval: selectedProjectId ? 30_000 : false,
  })

  const { data: recentActivities = [] } = useQuery({
    queryKey: ['activities', 'agent'],
    queryFn: () => activitiesApi.listRecent({ actor_type: 'claude_agent', limit: 30 }),
  })

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Agent Console</h1>
        <p className="text-sm text-gray-500 mt-1">Monitor Claude Code execution activity and work queue</p>
      </div>

      {/* Project Selector */}
      <div className="mb-6 flex items-center gap-3">
        <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Working Project:</label>
        <select
          value={selectedProjectId}
          onChange={e => setSelectedProjectId(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-[200px]"
        >
          <option value="">Select a project…</option>
          {(projects as any[]).map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {!selectedProjectId && (
          <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-1">
            Select a project to see available work items
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Current Claimed Item */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 bg-blue-100 rounded-lg"><Zap className="h-4 w-4 text-blue-600" /></div>
            <h2 className="font-semibold text-gray-900">Currently Claimed</h2>
            {current?.claim && <span className="ml-auto flex items-center gap-1 text-xs text-green-600"><span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>Active</span>}
          </div>
          {loadingCurrent ? <Spinner /> : !current?.claim ? (
            <p className="text-sm text-gray-400 text-center py-4">No item currently claimed</p>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="default">{current.item?.type}</Badge>
                <StatusBadge status={current.item?.status || ''} />
              </div>
              <p className="font-medium text-gray-900">{current.item?.title}</p>
              {current.claim.last_heartbeat_at && (
                <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
                  <Heart className="h-3 w-3" /> Last heartbeat {formatRelative(current.claim.last_heartbeat_at)}
                </p>
              )}
              {current.latest_heartbeat && (
                <div className="mt-3 bg-blue-50 rounded-lg p-3">
                  <p className="text-xs font-medium text-blue-800">Latest Status</p>
                  <p className="text-sm text-blue-700 mt-1">{current.latest_heartbeat.status_message || 'Working...'}</p>
                  {current.latest_heartbeat.progress_pct != null && (
                    <div className="mt-2">
                      <div className="flex justify-between text-xs text-blue-600 mb-1">
                        <span>Progress</span>
                        <span>{current.latest_heartbeat.progress_pct}%</span>
                      </div>
                      <div className="h-1.5 bg-blue-200 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${current.latest_heartbeat.progress_pct}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
              {current.latest_plan && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-gray-500 mb-1">Current Plan</p>
                  <pre className="text-xs text-gray-700 bg-gray-50 rounded p-2 overflow-auto max-h-32">{current.latest_plan.content}</pre>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Next Available Item */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 bg-emerald-100 rounded-lg"><ClipboardList className="h-4 w-4 text-emerald-600" /></div>
            <h2 className="font-semibold text-gray-900">Next Available</h2>
          </div>
          {!selectedProjectId ? (
            <p className="text-sm text-gray-400 text-center py-4">Select a project above to see next available work</p>
          ) : !next ? (
            <p className="text-sm text-gray-400 text-center py-4">No items ready for execution</p>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="default">{next.type}</Badge>
                <StatusBadge status="ready_for_execution" />
              </div>
              <p className="font-medium text-gray-900">{next.item?.business_title || next.item?.title || next.title}</p>
              {next.priority && <Badge variant="default" className="mt-2">{next.priority}</Badge>}
            </div>
          )}
        </div>
      </div>

      {/* Recent Agent Activity */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 bg-purple-100 rounded-lg"><Bot className="h-4 w-4 text-purple-600" /></div>
          <h2 className="font-semibold text-gray-900">Recent Agent Activity</h2>
        </div>
        {recentActivities.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">No Claude agent activity yet</p>
        ) : (
          <div className="space-y-3">
            {recentActivities.map((activity: any) => (
              <div key={activity.id} className="flex items-start gap-3 pb-3 border-b border-gray-100 last:border-0">
                <div className="p-1.5 bg-gray-100 rounded-lg mt-0.5">
                  <Bot className="h-3 w-3 text-gray-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">{activity.action.replace(/_/g, ' ')}</p>
                  {activity.from_value && activity.to_value && (
                    <p className="text-xs text-gray-500">{activity.from_value} → {activity.to_value}</p>
                  )}
                  <p className="text-xs text-gray-400 mt-0.5">{formatRelative(activity.created_at)} · {activity.work_item_type}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
