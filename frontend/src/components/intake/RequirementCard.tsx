// frontend/src/components/intake/RequirementCard.tsx
import { Trash2 } from 'lucide-react'
import ConfidenceBar from './ConfidenceBar'
import type { IntakeItemOut } from '../../api/intake'

const TYPE_COLORS: Record<string, string> = {
  epic: 'bg-purple-100 text-purple-700 border-purple-200',
  story: 'bg-blue-100 text-blue-700 border-blue-200',
  task: 'bg-green-100 text-green-700 border-green-200',
  bug: 'bg-red-100 text-red-700 border-red-200',
}

const PRIORITY_COLORS: Record<string, string> = {
  high: 'bg-red-50 text-red-600 border border-red-200',
  medium: 'bg-amber-50 text-amber-600 border border-amber-200',
  low: 'bg-gray-50 text-gray-500 border border-gray-200',
}

interface User {
  id: string
  full_name: string | null
  email: string
}

interface RequirementCardProps {
  item: IntakeItemOut & { assignee_id?: string | null }
  users: User[]
  onChange: (updated: Partial<IntakeItemOut & { assignee_id?: string | null }>) => void
  onRemove: () => void
}

export default function RequirementCard({ item, users, onChange, onRemove }: RequirementCardProps) {
  const priorities = ['high', 'medium', 'low']

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
      {/* Header row */}
      <div className="flex items-start gap-3">
        {/* Type selector */}
        <select
          value={item.type}
          onChange={e => onChange({ type: e.target.value as IntakeItemOut['type'] })}
          className={`text-xs font-semibold px-2 py-1 rounded-lg border cursor-pointer ${TYPE_COLORS[item.type] ?? 'bg-gray-100 text-gray-600'}`}
        >
          {['epic', 'story', 'task', 'bug'].map(t => (
            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>

        {/* Priority chip */}
        <button
          type="button"
          onClick={() => {
            const idx = priorities.indexOf(item.priority)
            onChange({ priority: priorities[(idx + 1) % priorities.length] })
          }}
          className={`text-xs px-2 py-0.5 rounded-full cursor-pointer ${PRIORITY_COLORS[item.priority] ?? ''}`}
        >
          {item.priority}
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={onRemove}
          className="text-gray-300 hover:text-red-500 transition-colors"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Confidence bar */}
      <ConfidenceBar score={item.confidence} />

      {/* Title */}
      <input
        type="text"
        value={item.title}
        onChange={e => onChange({ title: e.target.value })}
        placeholder="Title"
        className="w-full text-sm font-medium text-gray-900 border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500"
      />

      {/* Description */}
      <textarea
        value={item.description ?? ''}
        onChange={e => onChange({ description: e.target.value })}
        placeholder="Description"
        rows={2}
        className="w-full text-sm text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
      />

      {/* Assignee */}
      <select
        value={item.assignee_id ?? ''}
        onChange={e => onChange({ assignee_id: e.target.value || null })}
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-700"
      >
        <option value="">Unassigned</option>
        {users.map(u => (
          <option key={u.id} value={u.id}>
            {u.full_name ?? u.email}
          </option>
        ))}
      </select>
    </div>
  )
}
