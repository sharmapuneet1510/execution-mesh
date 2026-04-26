import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { subtasksApi } from '../../api/subtasks'
import type { Subtask } from '../../types/task.types'
import StatusBadge from '../ui/StatusBadge'
import { Check, Plus, Trash2 } from 'lucide-react'
import Spinner from '../ui/Spinner'
import clsx from 'clsx'

interface SubtaskListProps {
  taskId: string
  readonly?: boolean
}

export default function SubtaskList({ taskId, readonly = false }: SubtaskListProps) {
  const [newTitle, setNewTitle] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const queryClient = useQueryClient()

  const { data: subtasks = [], isLoading } = useQuery<Subtask[]>({
    queryKey: ['subtasks', taskId],
    queryFn: () => subtasksApi.list(taskId),
  })

  const createMutation = useMutation({
    mutationFn: (title: string) => subtasksApi.create({ task_id: taskId, title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subtasks', taskId] })
      setNewTitle('')
      setIsAdding(false)
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      subtasksApi.updateStatus(taskId, id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['subtasks', taskId] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => subtasksApi.delete(taskId, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['subtasks', taskId] }),
  })

  const done = subtasks.filter(s => s.status === 'done').length
  const progress = subtasks.length > 0 ? Math.round((done / subtasks.length) * 100) : 0

  if (isLoading) return <div className="flex justify-center py-4"><Spinner size="sm" /></div>

  return (
    <div className="space-y-3">
      {subtasks.length > 0 && (
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs text-gray-500 font-medium w-10 text-right">{progress}%</span>
        </div>
      )}

      <div className="space-y-1.5">
        {subtasks.map(subtask => {
          const isDone = subtask.status === 'done'
          return (
            <div key={subtask.id} className="flex items-start gap-2 group py-1">
              <button
                onClick={() => !readonly && statusMutation.mutate({
                  id: subtask.id,
                  status: isDone ? 'in_progress' : 'done'
                })}
                className={clsx(
                  'mt-0.5 flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-colors',
                  isDone
                    ? 'bg-green-500 border-green-500'
                    : 'border-gray-300 hover:border-green-400',
                  readonly && 'cursor-default'
                )}
              >
                {isDone && <Check className="h-2.5 w-2.5 text-white" />}
              </button>
              <span className={clsx(
                'flex-1 text-sm',
                isDone ? 'line-through text-gray-400' : 'text-gray-700'
              )}>
                {subtask.title}
              </span>
              <StatusBadge status={subtask.status} className="hidden group-hover:inline-flex" />
              {!readonly && (
                <button
                  onClick={() => deleteMutation.mutate(subtask.id)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-all"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {!readonly && (
        isAdding ? (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && newTitle.trim()) createMutation.mutate(newTitle.trim())
                if (e.key === 'Escape') setIsAdding(false)
              }}
              placeholder="Subtask title... (Enter to save, Esc to cancel)"
              className="flex-1 text-sm border border-gray-300 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={() => newTitle.trim() && createMutation.mutate(newTitle.trim())}
              disabled={!newTitle.trim() || createMutation.isPending}
              className="text-xs px-2 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              Add
            </button>
            <button
              onClick={() => setIsAdding(false)}
              className="text-xs px-2 py-1.5 bg-gray-100 text-gray-600 rounded hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add subtask
          </button>
        )
      )}
    </div>
  )
}
