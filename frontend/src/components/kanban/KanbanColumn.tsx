import React from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import clsx from 'clsx'
import KanbanCard from './KanbanCard'

interface KanbanItem {
  id: string
  key?: string | null
  title?: string
  business_title?: string
  status: string
  priority?: string
  created_at: string
  assignee?: { full_name: string } | null
}

interface KanbanColumnProps {
  id: string
  label: string
  items: KanbanItem[]
  color?: string
  onCardClick?: (item: KanbanItem) => void
}

const columnColors: Record<string, string> = {
  draft: 'bg-gray-400',
  uploaded: 'bg-blue-400',
  under_review: 'bg-yellow-400',
  needs_clarification: 'bg-orange-400',
  approved: 'bg-green-400',
  ready_for_execution: 'bg-emerald-500',
  planning: 'bg-indigo-400',
  in_progress: 'bg-blue-500',
  blocked: 'bg-red-400',
  in_review: 'bg-purple-400',
  done: 'bg-gray-500',
  new: 'bg-gray-400',
  triaged: 'bg-blue-300',
  fixed: 'bg-green-400',
  in_qa: 'bg-purple-400',
  reopened: 'bg-amber-400',
  cancelled: 'bg-gray-300',
}

export default function KanbanColumn({ id, label, items, onCardClick }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id })
  const dotColor = columnColors[id] || 'bg-gray-400'

  return (
    <div className="flex flex-col w-72 flex-shrink-0">
      {/* Column header */}
      <div className="flex items-center gap-2 mb-3 px-1">
        <div className={clsx('w-2.5 h-2.5 rounded-full flex-shrink-0', dotColor)} />
        <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide flex-1">{label}</span>
        <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full font-medium">
          {items.length}
        </span>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={clsx(
          'flex-1 rounded-xl p-2 min-h-[200px] transition-colors',
          isOver ? 'bg-blue-50 border-2 border-blue-300 border-dashed' : 'bg-gray-100/50'
        )}
      >
        <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {items.map(item => (
              <KanbanCard
                key={item.id}
                item={item}
                onClick={() => onCardClick?.(item)}
              />
            ))}
          </div>
        </SortableContext>

        {items.length === 0 && (
          <div className="flex items-center justify-center h-24">
            <p className="text-xs text-gray-400 italic">Drop items here</p>
          </div>
        )}
      </div>
    </div>
  )
}
