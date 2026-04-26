/**
 * Clickable status badge that opens a dropdown for inline status changes.
 * Closes on outside-click or Escape.
 */
import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Loader2 } from 'lucide-react'

// Colour map covering all ItemStatus values + epic statuses
const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  // Epic-specific
  open:                   { bg: 'bg-gray-100',   text: 'text-gray-600',   dot: 'bg-gray-400' },
  // Shared unified statuses
  created:                { bg: 'bg-gray-100',   text: 'text-gray-600',   dot: 'bg-gray-400' },
  under_review:           { bg: 'bg-yellow-100', text: 'text-yellow-700', dot: 'bg-yellow-400' },
  needs_clarification:    { bg: 'bg-orange-100', text: 'text-orange-700', dot: 'bg-orange-400' },
  approved:               { bg: 'bg-teal-100',   text: 'text-teal-700',   dot: 'bg-teal-500' },
  ready_for_execution:    { bg: 'bg-blue-100',   text: 'text-blue-700',   dot: 'bg-blue-500' },
  dev_claimed:            { bg: 'bg-indigo-100', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  in_progress:            { bg: 'bg-amber-100',  text: 'text-amber-700',  dot: 'bg-amber-500' },
  dev_done:               { bg: 'bg-cyan-100',   text: 'text-cyan-700',   dot: 'bg-cyan-500' },
  ready_for_qa:           { bg: 'bg-purple-100', text: 'text-purple-700', dot: 'bg-purple-400' },
  qa_claimed:             { bg: 'bg-purple-100', text: 'text-purple-800', dot: 'bg-purple-600' },
  under_testing:          { bg: 'bg-violet-100', text: 'text-violet-700', dot: 'bg-violet-500' },
  test_passed:            { bg: 'bg-green-100',  text: 'text-green-700',  dot: 'bg-green-500' },
  test_failed:            { bg: 'bg-red-100',    text: 'text-red-700',    dot: 'bg-red-500' },
  completed:              { bg: 'bg-green-100',  text: 'text-green-800',  dot: 'bg-green-600' },
  closed:                 { bg: 'bg-gray-200',   text: 'text-gray-500',   dot: 'bg-gray-400' },
  reopened:               { bg: 'bg-red-100',    text: 'text-red-600',    dot: 'bg-red-400' },
}

const DEFAULT_STYLE = { bg: 'bg-gray-100', text: 'text-gray-600', dot: 'bg-gray-400' }

function style(status: string) {
  return STATUS_STYLES[status] ?? DEFAULT_STYLE
}

function fmt(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

// Epic statuses (simpler set)
export const EPIC_STATUSES = [
  'open', 'in_progress', 'under_review', 'approved', 'completed', 'closed',
]

// All unified item statuses
export const ITEM_STATUSES = [
  'created', 'under_review', 'needs_clarification', 'approved',
  'ready_for_execution', 'dev_claimed', 'in_progress', 'dev_done',
  'ready_for_qa', 'qa_claimed', 'under_testing',
  'test_passed', 'test_failed', 'completed', 'closed', 'reopened',
]

// Valid transitions for each item status (mirrors backend state machine)
const ITEM_TRANSITIONS: Record<string, string[]> = {
  created:              ['under_review', 'closed'],
  under_review:         ['approved', 'needs_clarification', 'closed'],
  needs_clarification:  ['under_review', 'created'],
  approved:             ['ready_for_execution', 'needs_clarification'],
  ready_for_execution:  ['dev_claimed', 'approved'],
  dev_claimed:          ['in_progress', 'ready_for_execution'],
  in_progress:          ['dev_done', 'dev_claimed'],
  dev_done:             ['ready_for_qa', 'in_progress'],
  ready_for_qa:         ['qa_claimed', 'in_progress'],
  qa_claimed:           ['under_testing', 'ready_for_qa'],
  under_testing:        ['test_passed', 'test_failed'],
  test_passed:          ['completed'],
  test_failed:          ['reopened', 'in_progress'],
  completed:            ['closed', 'reopened'],
  closed:               ['reopened'],
  reopened:             ['ready_for_execution', 'in_progress'],
}

/** Returns only the valid next states for a given current status. Falls back to full list if unknown. */
export function validNextStatuses(current: string): string[] {
  return ITEM_TRANSITIONS[current] ?? ITEM_STATUSES
}

interface Props {
  status: string
  options: string[]
  onChange: (newStatus: string) => Promise<void>
  size?: 'sm' | 'xs'
}

export default function InlineStatusSelect({ status, options, onChange, size = 'sm' }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const s = style(status)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function handler(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open])

  async function select(newStatus: string) {
    if (newStatus === status) { setOpen(false); return }
    setOpen(false)
    setLoading(true)
    try { await onChange(newStatus) } finally { setLoading(false) }
  }

  const pad = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'

  return (
    <div ref={ref} className="relative inline-block" onClick={e => e.preventDefault()}>
      <button
        type="button"
        onClick={e => { e.stopPropagation(); setOpen(v => !v) }}
        className={`inline-flex items-center gap-1 rounded-full font-medium transition-opacity ${s.bg} ${s.text} ${pad} ${loading ? 'opacity-60 cursor-wait' : 'hover:opacity-80 cursor-pointer'}`}
      >
        {loading
          ? <Loader2 className="h-3 w-3 animate-spin" />
          : <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />}
        {fmt(status)}
        {!loading && <ChevronDown className="h-2.5 w-2.5 opacity-60" />}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[180px]">
          {options.map(opt => {
            const os = style(opt)
            const isCurrent = opt === status
            return (
              <button
                key={opt}
                type="button"
                onClick={() => select(opt)}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors
                  ${isCurrent ? 'bg-gray-50 font-semibold' : 'hover:bg-gray-50'}`}
              >
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${os.dot}`} />
                <span className={os.text}>{fmt(opt)}</span>
                {isCurrent && <span className="ml-auto text-gray-400 text-[10px]">current</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
