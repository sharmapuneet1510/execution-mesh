import { useQuery } from '@tanstack/react-query'
import { activitiesApi } from '../../api/activities'
import type { Activity } from '../../types/common.types'
import { formatRelative } from '../../utils/dateFormat'
import {
  Edit3,
  CheckCircle,
  AlertCircle,
  MessageSquare,
  ArrowRight,
  Plus,
  Trash2,
  User,
  Zap,
} from 'lucide-react'
import Spinner from '../ui/Spinner'
import clsx from 'clsx'

interface ActivityLogProps {
  itemType: string
  itemId: string
}

function getActivityIcon(action: string) {
  const lower = action.toLowerCase()
  if (lower.includes('creat') || lower.includes('add')) return { icon: Plus, color: 'bg-green-100 text-green-600' }
  if (lower.includes('delet') || lower.includes('remov')) return { icon: Trash2, color: 'bg-red-100 text-red-600' }
  if (lower.includes('status') || lower.includes('moved')) return { icon: ArrowRight, color: 'bg-blue-100 text-blue-600' }
  if (lower.includes('comment')) return { icon: MessageSquare, color: 'bg-purple-100 text-purple-600' }
  if (lower.includes('approv')) return { icon: CheckCircle, color: 'bg-green-100 text-green-600' }
  if (lower.includes('block') || lower.includes('reject')) return { icon: AlertCircle, color: 'bg-red-100 text-red-600' }
  if (lower.includes('assign')) return { icon: User, color: 'bg-indigo-100 text-indigo-600' }
  if (lower.includes('ai') || lower.includes('generat') || lower.includes('translat')) return { icon: Zap, color: 'bg-amber-100 text-amber-600' }
  return { icon: Edit3, color: 'bg-gray-100 text-gray-600' }
}

function ActivityItem({ activity }: { activity: Activity }) {
  const { icon: Icon, color } = getActivityIcon(activity.action)
  const actorName = activity.actor?.full_name || 'System'

  return (
    <div className="flex gap-3 py-3">
      <div className={clsx('flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center', color)}>
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-700">
          <span className="font-medium">{actorName}</span>{' '}
          <span>{activity.action.replace(/_/g, ' ')}</span>
          {activity.old_value && activity.new_value && (
            <span className="text-gray-500">
              {' '}from <span className="font-mono text-xs bg-gray-100 px-1 py-0.5 rounded">{activity.old_value}</span>{' '}
              to <span className="font-mono text-xs bg-gray-100 px-1 py-0.5 rounded">{activity.new_value}</span>
            </span>
          )}
        </p>
        <p className="text-xs text-gray-400 mt-0.5">{formatRelative(activity.created_at)}</p>
      </div>
    </div>
  )
}

export default function ActivityLog({ itemType, itemId }: ActivityLogProps) {
  const { data: activities = [], isLoading } = useQuery<Activity[]>({
    queryKey: ['activities', itemType, itemId],
    queryFn: () => activitiesApi.list(itemId, itemType),
  })

  if (isLoading) {
    return <div className="flex justify-center py-8"><Spinner /></div>
  }

  if (activities.length === 0) {
    return (
      <p className="text-center text-sm text-gray-400 py-8">No activity recorded yet.</p>
    )
  }

  return (
    <div className="divide-y divide-gray-100">
      {activities.map(activity => (
        <ActivityItem key={activity.id} activity={activity} />
      ))}
    </div>
  )
}
