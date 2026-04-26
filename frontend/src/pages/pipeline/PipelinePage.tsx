import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Sparkles, CheckCircle, Clock, AlertTriangle, Loader2, RefreshCw, Zap, BookOpen, CheckSquare } from 'lucide-react'
import { pipelineApi } from '../../api/pipeline'
import type { EnhancementItem } from '../../api/pipeline'
import Button from '../../components/ui/Button'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/dateFormat'

const TYPE_ICON: Record<string, React.ReactNode> = {
  epic: <Zap className="h-3.5 w-3.5 text-purple-500" />,
  story: <BookOpen className="h-3.5 w-3.5 text-blue-500" />,
  task: <CheckSquare className="h-3.5 w-3.5 text-green-500" />,
}

const TYPE_COLOUR: Record<string, string> = {
  epic: 'bg-purple-100 text-purple-700',
  story: 'bg-blue-100 text-blue-700',
  task: 'bg-green-100 text-green-700',
}

function ItemRow({ item }: { item: EnhancementItem }) {
  return (
    <div className="flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors">
      <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0 ${TYPE_COLOUR[item.item_type]}`}>
        {TYPE_ICON[item.item_type]}
        {item.item_type}
      </span>
      <span className="flex-1 text-sm text-gray-800 truncate min-w-0">{item.item_title || '(untitled)'}</span>
      {item.retry_count > 0 && (
        <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded flex-shrink-0">
          retry {item.retry_count}/{item.max_retries}
        </span>
      )}
      {item.status === 'processing' && (
        <Loader2 className="h-4 w-4 text-blue-500 animate-spin flex-shrink-0" />
      )}
      {item.status === 'done' && item.done_at && (
        <span className="text-xs text-gray-400 flex-shrink-0">{formatDate(item.done_at)}</span>
      )}
      {item.status === 'failed' && (
        <span className="text-xs text-red-500 max-w-[160px] truncate flex-shrink-0" title={item.error_msg || ''}>{item.error_msg}</span>
      )}
    </div>
  )
}

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <div className={`rounded-xl border p-4 flex items-center gap-3 ${color}`}>
      <div>{icon}</div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs font-medium opacity-70">{label}</p>
      </div>
    </div>
  )
}

export default function PipelinePage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['enhancement-queue'],
    queryFn: pipelineApi.getQueue,
    refetchInterval: 8000,   // auto-refresh every 8s
  })

  const retryMutation = useMutation({
    mutationFn: pipelineApi.retryFailed,
    onSuccess: (res) => {
      showToast(`${res.requeued} items re-queued`, 'success')
      queryClient.invalidateQueries({ queryKey: ['enhancement-queue'] })
    },
  })

  const isActive = (data?.counts.pending ?? 0) > 0 || (data?.counts.processing ?? 0) > 0

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 text-gray-300 animate-spin" />
      </div>
    )
  }

  const counts = data?.counts ?? { pending: 0, processing: 0, done: 0, failed: 0 }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-purple-600 to-blue-600 p-2.5 rounded-xl">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">AI Enhancement Pipeline</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Ollama automatically enriches epics, stories, and tasks with better descriptions and acceptance criteria
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1.5 rounded-full font-medium">
            {data?.worker_count ?? 3} workers
          </span>
          {isActive ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-100 px-3 py-1.5 rounded-full">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              {counts.processing} active
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500 bg-gray-100 px-3 py-1.5 rounded-full">
              Idle
            </span>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['enhancement-queue'] })}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Pending"
          value={counts.pending}
          icon={<Clock className="h-6 w-6 text-amber-500" />}
          color="bg-amber-50 border-amber-200 text-amber-900"
        />
        <StatCard
          label="Processing"
          value={counts.processing}
          icon={<Loader2 className={`h-6 w-6 text-blue-500 ${counts.processing > 0 ? 'animate-spin' : ''}`} />}
          color="bg-blue-50 border-blue-200 text-blue-900"
        />
        <StatCard
          label="Done"
          value={counts.done}
          icon={<CheckCircle className="h-6 w-6 text-green-500" />}
          color="bg-green-50 border-green-200 text-green-900"
        />
        <StatCard
          label="Failed"
          value={counts.failed}
          icon={<AlertTriangle className="h-6 w-6 text-red-500" />}
          color="bg-red-50 border-red-200 text-red-900"
        />
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Queue */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <h2 className="text-sm font-semibold text-gray-700">Queue</h2>
            <span className="text-xs text-gray-400">{(data?.pending ?? []).length} items</span>
          </div>
          <div className="p-2 max-h-96 overflow-y-auto">
            {(data?.pending ?? []).length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">Queue is empty</p>
            ) : (
              (data?.pending ?? []).map(item => <ItemRow key={item.id} item={item} />)
            )}
          </div>
        </div>

        {/* Recently Enhanced */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <h2 className="text-sm font-semibold text-gray-700">Recently Enhanced</h2>
            <span className="text-xs text-gray-400">{(data?.recent_done ?? []).length} items</span>
          </div>
          <div className="p-2 max-h-96 overflow-y-auto">
            {(data?.recent_done ?? []).length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">Nothing enhanced yet</p>
            ) : (
              (data?.recent_done ?? []).map(item => <ItemRow key={item.id} item={item} />)
            )}
          </div>
        </div>
      </div>

      {/* Failed */}
      {(data?.failed ?? []).length > 0 && (
        <div className="mt-6 bg-white border border-red-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-red-100 flex items-center justify-between bg-red-50">
            <h2 className="text-sm font-semibold text-red-700">Failed</h2>
            <Button
              size="sm"
              variant="danger"
              loading={retryMutation.isPending}
              onClick={() => retryMutation.mutate()}
            >
              Retry All
            </Button>
          </div>
          <div className="p-2">
            {(data?.failed ?? []).map(item => <ItemRow key={item.id} item={item} />)}
          </div>
        </div>
      )}

      {/* How it works */}
      <div className="mt-8 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">How it works</h3>
        <div className="grid grid-cols-3 gap-4 text-xs text-gray-600">
          <div>
            <p className="font-semibold text-gray-800 mb-1">1. Auto-enqueue</p>
            <p>Every epic, story, or task created (manually or via bulk upload) is automatically added to the queue.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-800 mb-1">2. Ollama enrichment</p>
            <p>The background worker picks one item every 5–30 seconds and sends it to Ollama to improve descriptions and add acceptance criteria.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-800 mb-1">3. In-place update</p>
            <p>Results are written back to the item's description and acceptance criteria fields — visible immediately on the detail page.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
