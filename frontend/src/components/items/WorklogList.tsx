import { useQuery } from '@tanstack/react-query'
import { worklogsApi, type Worklog } from '../../api/worklogs'
import { Bot, Clock } from 'lucide-react'
import Spinner from '../ui/Spinner'

interface Props {
  itemType: string
  itemId: string
}

function duration(started: string, ended: string | null): string {
  if (!ended) return 'ongoing'
  const ms = new Date(ended).getTime() - new Date(started).getTime()
  const totalMinutes = Math.round(ms / 60000)
  if (totalMinutes < 60) return `${totalMinutes}m`
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function WorklogItem({ log }: { log: Worklog }) {
  return (
    <div className="py-4 flex gap-3">
      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-purple-100 flex items-center justify-center">
        <Bot className="h-3.5 w-3.5 text-purple-600" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="text-sm font-medium text-gray-900">
            {log.agent?.full_name || log.agent?.email || 'Agent'}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            <Clock className="h-3 w-3" />
            {duration(log.started_at, log.ended_at)}
          </span>
          <span className="text-xs text-gray-400">
            {formatDateTime(log.started_at)}
            {log.ended_at && ` → ${formatDateTime(log.ended_at)}`}
          </span>
        </div>
        <p className="text-sm text-gray-700 whitespace-pre-wrap">{log.description}</p>
      </div>
    </div>
  )
}

export default function WorklogList({ itemType, itemId }: Props) {
  const { data: logs = [], isLoading } = useQuery<Worklog[]>({
    queryKey: ['worklogs', itemType, itemId],
    queryFn: () => worklogsApi.list(itemId, itemType),
  })

  if (isLoading) return <div className="flex justify-center py-8"><Spinner /></div>

  if (logs.length === 0) {
    return (
      <div className="text-center py-10">
        <Bot className="h-10 w-10 text-gray-200 mx-auto mb-2" />
        <p className="text-sm text-gray-400">No work logged yet.</p>
        <p className="text-xs text-gray-300 mt-1">Agent worklogs appear here as agents work on this item.</p>
      </div>
    )
  }

  const totalMs = logs.reduce((sum, log) => {
    if (!log.ended_at) return sum
    return sum + (new Date(log.ended_at).getTime() - new Date(log.started_at).getTime())
  }, 0)
  const totalMinutes = Math.round(totalMs / 60000)
  const totalHours = (totalMinutes / 60).toFixed(1)

  return (
    <div>
      <div className="flex items-center gap-2 mb-3 pb-3 border-b border-gray-100">
        <span className="text-xs font-medium text-gray-500">{logs.length} log{logs.length !== 1 ? 's' : ''}</span>
        {totalMinutes > 0 && (
          <>
            <span className="text-gray-300">·</span>
            <span className="text-xs text-gray-500">{totalHours}h total logged</span>
          </>
        )}
      </div>
      <div className="divide-y divide-gray-100">
        {logs.map(log => <WorklogItem key={log.id} log={log} />)}
      </div>
    </div>
  )
}
