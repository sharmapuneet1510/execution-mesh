import React, { useState } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  closestCorners,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import KanbanColumn from './KanbanColumn'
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

interface Column {
  id: string
  label: string
  items: KanbanItem[]
}

interface KanbanBoardProps {
  columns: Column[]
  onStatusChange: (itemId: string, newStatus: string) => void
  onCardClick?: (item: KanbanItem) => void
}

export default function KanbanBoard({ columns: initialColumns, onStatusChange, onCardClick }: KanbanBoardProps) {
  const [columns, setColumns] = useState<Column[]>(initialColumns)
  const [activeItem, setActiveItem] = useState<KanbanItem | null>(null)

  // Sync columns when props change
  React.useEffect(() => {
    setColumns(initialColumns)
  }, [initialColumns])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  )

  function findColumnByItemId(id: string): Column | undefined {
    return columns.find(col => col.items.some(item => item.id === id))
  }

  function handleDragStart(event: DragStartEvent) {
    const { active } = event
    const col = findColumnByItemId(active.id as string)
    const item = col?.items.find(i => i.id === active.id)
    setActiveItem(item ?? null)
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    if (!over) return

    const activeCol = findColumnByItemId(active.id as string)
    const overId = over.id as string

    // Over a column directly
    const overCol = columns.find(c => c.id === overId)
    // Over an item
    const overItemCol = findColumnByItemId(overId)

    const targetCol = overCol || overItemCol
    if (!targetCol || !activeCol || activeCol.id === targetCol.id) return

    setColumns(cols =>
      cols.map(col => {
        if (col.id === activeCol.id) {
          return { ...col, items: col.items.filter(i => i.id !== active.id) }
        }
        if (col.id === targetCol.id) {
          const item = activeCol.items.find(i => i.id === active.id)!
          return { ...col, items: [...col.items, item] }
        }
        return col
      })
    )
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveItem(null)

    if (!over) return

    const overId = over.id as string
    const overCol = columns.find(c => c.id === overId)
    const overItemCol = findColumnByItemId(overId)
    const targetCol = overCol || overItemCol

    if (targetCol) {
      onStatusChange(active.id as string, targetCol.id)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4 h-full">
        {columns.map(col => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            label={col.label}
            items={col.items}
            onCardClick={onCardClick}
          />
        ))}
      </div>
      <DragOverlay>
        {activeItem ? (
          <div className="rotate-3 scale-105">
            <KanbanCard item={activeItem} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
