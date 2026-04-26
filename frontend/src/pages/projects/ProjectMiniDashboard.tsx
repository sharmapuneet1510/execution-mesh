/**
 * Compact project health dashboard.
 * Shows every status individually (not just 4 buckets).
 * All data from already-fetched arrays — zero extra API calls.
 */

const STATUS_COLOURS: Record<string, { bar: string; dot: string; label: string }> = {
  open:                { bar: 'bg-gray-300',   dot: 'bg-gray-400',   label: 'text-gray-500' },
  created:             { bar: 'bg-gray-300',   dot: 'bg-gray-400',   label: 'text-gray-500' },
  under_review:        { bar: 'bg-yellow-400', dot: 'bg-yellow-400', label: 'text-yellow-700' },
  needs_clarification: { bar: 'bg-orange-400', dot: 'bg-orange-400', label: 'text-orange-700' },
  approved:            { bar: 'bg-teal-400',   dot: 'bg-teal-500',   label: 'text-teal-700' },
  ready_for_execution: { bar: 'bg-blue-400',   dot: 'bg-blue-500',   label: 'text-blue-700' },
  dev_claimed:         { bar: 'bg-indigo-400', dot: 'bg-indigo-500', label: 'text-indigo-700' },
  in_progress:         { bar: 'bg-amber-400',  dot: 'bg-amber-500',  label: 'text-amber-700' },
  dev_done:            { bar: 'bg-cyan-400',   dot: 'bg-cyan-500',   label: 'text-cyan-700' },
  ready_for_qa:        { bar: 'bg-purple-400', dot: 'bg-purple-400', label: 'text-purple-700' },
  qa_claimed:          { bar: 'bg-purple-500', dot: 'bg-purple-600', label: 'text-purple-800' },
  under_testing:       { bar: 'bg-violet-400', dot: 'bg-violet-500', label: 'text-violet-700' },
  test_passed:         { bar: 'bg-green-400',  dot: 'bg-green-500',  label: 'text-green-700' },
  test_failed:         { bar: 'bg-red-400',    dot: 'bg-red-500',    label: 'text-red-700' },
  completed:           { bar: 'bg-green-500',  dot: 'bg-green-600',  label: 'text-green-800' },
  closed:              { bar: 'bg-gray-400',   dot: 'bg-gray-500',   label: 'text-gray-600' },
  reopened:            { bar: 'bg-red-300',    dot: 'bg-red-400',    label: 'text-red-600' },
}

const DEFAULT_COLOUR = { bar: 'bg-gray-300', dot: 'bg-gray-400', label: 'text-gray-500' }
const DONE_SET = new Set(['test_passed', 'completed', 'closed'])

function fmt(s: string) { return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) }
function c(s: string) { return STATUS_COLOURS[s] ?? DEFAULT_COLOUR }

function statusCounts(items: any[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const it of items) {
    const s = it.status || 'created'
    out[s] = (out[s] || 0) + 1
  }
  return out
}

function countAssignment(items: any[]) {
  const assigned = items.filter(i => i.assignee_id).length
  return { assigned, unassigned: items.length - assigned, total: items.length }
}

// ── Status breakdown card ─────────────────────────────────────────────────────

function StatusCard({ label, items, accent }: { label: string; items: any[]; accent: string }) {
  const counts = statusCounts(items)
  const total = items.length
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])

  if (total === 0) return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <p className={`text-xs font-semibold uppercase tracking-wide mb-3 ${accent}`}>{label}</p>
      <p className="text-xs text-gray-400">None yet</p>
    </div>
  )

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className={`text-xs font-semibold uppercase tracking-wide ${accent}`}>{label}</p>
        <span className="text-xs text-gray-400">{total} total</span>
      </div>

      {/* Stacked bar */}
      <div className="h-2.5 rounded-full overflow-hidden flex w-full bg-gray-100 mb-3">
        {entries.map(([status, count]) => (
          <div
            key={status}
            className={`h-full ${c(status).bar} transition-all`}
            style={{ width: `${(count / total) * 100}%` }}
            title={`${fmt(status)}: ${count}`}
          />
        ))}
      </div>

      {/* Legend rows */}
      <div className="space-y-1">
        {entries.map(([status, count]) => (
          <div key={status} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-sm flex-shrink-0 ${c(status).bar}`} />
              <span className={c(status).label}>{fmt(status)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 tabular-nums text-[11px]">
                {Math.round((count / total) * 100)}%
              </span>
              <span className="font-semibold text-gray-700 tabular-nums w-5 text-right">{count}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Assignment bar ────────────────────────────────────────────────────────────

function AssignmentBar({ label, assigned, total }: { label: string; assigned: number; total: number }) {
  if (total === 0) return null
  const pct = Math.round((assigned / total) * 100)
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="text-gray-400">{pct}% assigned</span>
      </div>
      <div className="h-2.5 rounded-full overflow-hidden bg-gray-100 flex">
        <div className="h-full bg-blue-500" style={{ width: `${pct}%` }} title={`Assigned: ${assigned}`} />
      </div>
      <div className="flex items-center gap-4 mt-1.5 text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-blue-500" />Assigned <strong className="ml-0.5 text-gray-700">{assigned}</strong>
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-gray-200" />Unassigned <strong className="ml-0.5 text-gray-700">{total - assigned}</strong>
        </span>
      </div>
    </div>
  )
}

// ── Main export ───────────────────────────────────────────────────────────────

interface Props { stories: any[]; tasks: any[]; bugs: any[] }

export default function ProjectMiniDashboard({ stories, tasks, bugs }: Props) {
  const total = stories.length + tasks.length + bugs.length
  const done  = [...stories, ...tasks, ...bugs].filter(i => DONE_SET.has(i.status)).length
  const overallPct = total > 0 ? Math.round((done / total) * 100) : 0

  const allCounts = statusCounts([...stories, ...tasks, ...bugs])
  const inProgress = (allCounts['in_progress'] || 0) + (allCounts['dev_claimed'] || 0) +
    (allCounts['dev_done'] || 0) + (allCounts['ready_for_qa'] || 0) +
    (allCounts['qa_claimed'] || 0) + (allCounts['under_testing'] || 0)
  const issues = (allCounts['test_failed'] || 0) + (allCounts['reopened'] || 0)

  const sa = countAssignment(stories)
  const ta = countAssignment(tasks)

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 mb-8 space-y-5">
      {/* Header + overall progress */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-700">Project Health</h2>
        <div className="flex items-center gap-3 text-xs">
          {inProgress > 0 && <span className="text-amber-600 font-medium">{inProgress} in progress</span>}
          {issues > 0     && <span className="text-red-600 font-medium">{issues} issues</span>}
          <span className="text-green-700 font-semibold">{overallPct}% complete</span>
        </div>
      </div>

      {total > 0 && (
        <div>
          <div className="h-3 rounded-full overflow-hidden bg-gray-200">
            <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${overallPct}%` }} />
          </div>
          <div className="flex justify-between text-[10px] text-gray-400 mt-1">
            <span>{done} done</span>
            <span>{total - done} remaining</span>
          </div>
        </div>
      )}

      {/* Per-type breakdown */}
      <div className="grid grid-cols-3 gap-3">
        <StatusCard label="Stories" items={stories} accent="text-blue-600" />
        <StatusCard label="Tasks"   items={tasks}   accent="text-green-600" />
        <StatusCard label="Bugs"    items={bugs}    accent="text-red-600" />
      </div>

      {/* Assignment */}
      {(sa.total > 0 || ta.total > 0) && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Assignment</p>
          <AssignmentBar label="Stories" assigned={sa.assigned} total={sa.total} />
          <AssignmentBar label="Tasks"   assigned={ta.assigned} total={ta.total} />
        </div>
      )}
    </div>
  )
}
