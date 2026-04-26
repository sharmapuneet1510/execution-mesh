export const statusColors: Record<string, string> = {
  // ── Unified 16-state ItemStatus ──────────────────────────────────────────────
  created:              'bg-slate-100 text-slate-600',
  under_review:         'bg-amber-100 text-amber-700',
  needs_clarification:  'bg-orange-100 text-orange-700',
  approved:             'bg-sky-100 text-sky-700',
  ready_for_execution:  'bg-blue-100 text-blue-700 font-semibold',
  dev_claimed:          'bg-violet-100 text-violet-700',
  in_progress:          'bg-indigo-100 text-indigo-700',
  dev_done:             'bg-cyan-100 text-cyan-700',
  ready_for_qa:         'bg-teal-100 text-teal-700',
  qa_claimed:           'bg-purple-100 text-purple-700',
  under_testing:        'bg-fuchsia-100 text-fuchsia-700',
  test_passed:          'bg-green-100 text-green-700 font-semibold',
  test_failed:          'bg-red-100 text-red-700 font-semibold',
  completed:            'bg-emerald-100 text-emerald-700 font-semibold',
  closed:               'bg-gray-200 text-gray-500',
  reopened:             'bg-amber-100 text-amber-700',
  // ── Legacy / other ───────────────────────────────────────────────────────────
  active:               'bg-green-100 text-green-700',
  inactive:             'bg-gray-100 text-gray-500',
}

export const priorityColors: Record<string, string> = {
  critical: 'bg-red-100 text-red-700 font-semibold',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-gray-100 text-gray-600',
}

export const severityColors: Record<string, string> = {
  critical: 'bg-red-100 text-red-800 font-semibold',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-gray-100 text-gray-600',
}

export function getStatusColor(status: string): string {
  return statusColors[status] ?? 'bg-gray-100 text-gray-700'
}

export function getPriorityColor(priority: string): string {
  return priorityColors[priority] ?? 'bg-gray-100 text-gray-600'
}

export function getSeverityColor(severity: string): string {
  return severityColors[severity] ?? 'bg-gray-100 text-gray-600'
}

export function formatStatus(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}

const statusBorderColors: Record<string, string> = {
  created:             'border-l-slate-400',
  under_review:        'border-l-amber-400',
  needs_clarification: 'border-l-orange-400',
  approved:            'border-l-sky-400',
  ready_for_execution: 'border-l-blue-500',
  dev_claimed:         'border-l-violet-500',
  in_progress:         'border-l-indigo-500',
  dev_done:            'border-l-cyan-500',
  ready_for_qa:        'border-l-teal-500',
  qa_claimed:          'border-l-purple-500',
  under_testing:       'border-l-fuchsia-500',
  test_passed:         'border-l-green-500',
  test_failed:         'border-l-red-500',
  completed:           'border-l-emerald-500',
  closed:              'border-l-gray-400',
  reopened:            'border-l-amber-500',
  open:                'border-l-blue-400',
  active:              'border-l-green-400',
  inactive:            'border-l-gray-400',
}

export function getStatusBorderColor(status: string): string {
  return statusBorderColors[status] ?? 'border-l-gray-300'
}
