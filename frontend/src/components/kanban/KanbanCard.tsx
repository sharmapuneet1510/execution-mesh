import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import clsx from 'clsx'
import StatusBadge from '../ui/StatusBadge'
import { formatRelative } from '../../utils/dateFormat'

interface KanbanCardItem {
  id: string
  key?: string | null
  title?: string
  business_title?: string
  status: string
  priority?: string
  created_at: string
  assignee?: { full_name: string } | null
  assignee_id?: string
}

interface KanbanCardProps {
  item: KanbanCardItem
  onClick?: () => void
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

const avatarColors = [
  'bg-blue-500', 'bg-purple-500', 'bg-green-500', 'bg-orange-500',
  'bg-pink-500', 'bg-teal-500', 'bg-indigo-500', 'bg-red-500'
]

function getAvatarColor(name: string) {
  const index = name.charCodeAt(0) % avatarColors.length
  return avatarColors[index]
}

export default function KanbanCard({ item, onClick }: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const title = item.business_title || item.title || 'Untitled'
  const displayKey = item.key || item.id.slice(0, 8).toUpperCase()
  const assigneeName = item.assignee?.full_name

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={clsx(
        'bg-white rounded-lg border border-gray-200 p-3 shadow-sm cursor-pointer',
        'hover:shadow-md hover:border-blue-200 transition-all duration-150',
        isDragging && 'opacity-50 shadow-xl rotate-2 scale-105'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs text-gray-400 font-mono font-medium">{displayKey}</span>
        {item.priority && (
          <StatusBadge status={item.priority} type="priority" />
        )}
      </div>

      {/* Title */}
      <p className="text-sm font-medium text-gray-800 line-clamp-2 mb-3 leading-snug">
        {title}
      </p>

      {/* Footer */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">{formatRelative(item.created_at)}</span>
        {assigneeName && (
          <div
            className={clsx(
              'w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0',
              getAvatarColor(assigneeName)
            )}
            title={assigneeName}
          >
            {getInitials(assigneeName)}
          </div>
        )}
      </div>
    </div>
  )
}
