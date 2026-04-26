// frontend/src/pages/bulkUpload/BulkUploadPage.tsx
import { useState, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  FileSpreadsheet, Upload, Sparkles, CheckCircle,
  ArrowLeft, AlertTriangle, ChevronDown, ChevronRight,
  Pencil, X, Check, Loader2, ExternalLink,
} from 'lucide-react'
import { intakeApi } from '../../api/intake'
import type { BulkCsvItem, BulkReviewedItem, BulkReviewResponse } from '../../api/intake'
import { projectsApi } from '../../api/projects'
import Button from '../../components/ui/Button'
import { useToast } from '../../hooks/useToast'

type Step = 'upload' | 'analysing' | 'review' | 'creating' | 'done'

const PRIORITY_COLOURS: Record<string, string> = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-gray-100 text-gray-500',
}
const TYPE_COLOURS: Record<string, string> = {
  epic: 'bg-purple-100 text-purple-700',
  story: 'bg-blue-100 text-blue-700',
  task: 'bg-green-100 text-green-700',
  bug: 'bg-red-100 text-red-700',
}

// ── CSV Parser ────────────────────────────────────────────────────────────────

function parseCsv(text: string): { items: BulkCsvItem[]; errors: string[] } {
  const lines = text.trim().split('\n').filter(l => l.trim())
  if (lines.length < 2) return { items: [], errors: ['CSV must have a header row and at least one data row.'] }

  const header = lines[0].split(',').map(h => h.trim().toLowerCase())
  const missing = ['type', 'ref', 'title'].filter(r => !header.includes(r))
  if (missing.length > 0)
    return { items: [], errors: [`Missing required columns: ${missing.join(', ')}. Required: type, ref, title`] }

  const col = (name: string) => header.indexOf(name)
  const items: BulkCsvItem[] = []
  const errors: string[] = []

  lines.slice(1).forEach((line, i) => {
    const parts: string[] = []
    let cur = '', inQ = false
    for (const ch of line) {
      if (ch === '"') { inQ = !inQ; continue }
      if (ch === ',' && !inQ) { parts.push(cur.trim()); cur = ''; continue }
      cur += ch
    }
    parts.push(cur.trim())
    const get = (name: string) => (col(name) >= 0 ? parts[col(name)]?.trim() || '' : '')

    const type = get('type').toLowerCase()
    if (!['epic', 'story', 'task', 'bug'].includes(type)) {
      errors.push(`Row ${i + 2}: invalid type "${type}". Must be epic|story|task|bug.`)
      return
    }
    const ref = get('ref')
    if (!ref) { errors.push(`Row ${i + 2}: ref is required.`); return }
    const title = get('title')
    if (!title) { errors.push(`Row ${i + 2}: title is required.`); return }

    const priority = get('priority').toLowerCase()
    items.push({
      ref,
      parent_ref: get('parent_ref') || null,
      type: type as BulkCsvItem['type'],
      title,
      description: get('description') || null,
      priority: ['high', 'medium', 'low'].includes(priority) ? priority : 'medium',
    })
  })
  return { items, errors }
}

// ── Review Card ───────────────────────────────────────────────────────────────

function ReviewCard({
  item, approved, onToggle, onEdit,
}: {
  item: BulkReviewedItem
  approved: boolean
  onToggle: () => void
  onEdit: (patch: Partial<BulkReviewedItem>) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(item.title)
  const [editDesc, setEditDesc] = useState(item.description || '')

  const aiChanged = item.title !== item.original_title || (item.description || '') !== (item.original_description || '')

  function save() {
    onEdit({ title: editTitle, description: editDesc || null })
    setEditing(false)
  }

  return (
    <div className={`rounded-xl border transition-colors ${approved ? 'border-green-300 bg-green-50/50' : 'border-gray-200 bg-white'}`}>
      <div className="flex items-start gap-3 px-4 py-3">
        {/* Approve checkbox */}
        <button type="button" onClick={onToggle}
          className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
            approved ? 'border-green-500 bg-green-500' : 'border-gray-300 bg-white hover:border-green-400'
          }`}>
          {approved && <Check className="h-3 w-3 text-white" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${TYPE_COLOURS[item.type]}`}>{item.type}</span>
            <span className={`text-[10px] font-medium uppercase px-2 py-0.5 rounded-full ${PRIORITY_COLOURS[item.priority]}`}>{item.priority}</span>
            <span className="text-xs text-gray-400 font-mono">{item.ref}</span>
            {item.parent_ref && <span className="text-xs text-gray-400">↳ {item.parent_ref}</span>}
            {aiChanged && <span className="text-[10px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-medium">AI refined</span>}
          </div>

          {editing ? (
            <div className="mt-2 space-y-2">
              <input className="w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500"
                value={editTitle} onChange={e => setEditTitle(e.target.value)} />
              <textarea className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                rows={3} value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Description…" />
              <div className="flex gap-2">
                <button type="button" onClick={save}
                  className="flex items-center gap-1 text-xs bg-red-600 text-white px-3 py-1 rounded-lg hover:bg-red-700">
                  <Check className="h-3 w-3" /> Save
                </button>
                <button type="button" onClick={() => { setEditTitle(item.title); setEditDesc(item.description || ''); setEditing(false) }}
                  className="flex items-center gap-1 text-xs text-gray-500 px-3 py-1 rounded-lg hover:bg-gray-100">
                  <X className="h-3 w-3" /> Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm font-medium text-gray-900 mt-1">{item.title}</p>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
          {!editing && (
            <button type="button" onClick={() => setEditing(true)}
              className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          <button type="button" onClick={() => setExpanded(v => !v)}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-3 border-t border-gray-100 pt-2 space-y-2 text-xs">
          {aiChanged && (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-2 space-y-1">
              <p className="text-blue-700 font-semibold text-[11px] uppercase tracking-wide">AI changes</p>
              {item.title !== item.original_title && (
                <p className="text-blue-600">
                  <span className="line-through text-gray-400">{item.original_title}</span>
                  <span className="mx-1">→</span>{item.title}
                </p>
              )}
              {(item.description || '') !== (item.original_description || '') && (
                <p className="text-blue-600">Description expanded</p>
              )}
            </div>
          )}
          {item.description && (
            <div>
              <p className="font-semibold text-gray-600 mb-0.5">Description</p>
              <p className="text-gray-700 whitespace-pre-wrap">{item.description}</p>
            </div>
          )}
          {item.ai_notes && (
            <div>
              <p className="font-semibold text-gray-600 mb-0.5">Acceptance Criteria</p>
              <p className="text-gray-700 whitespace-pre-wrap">{item.ai_notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Loading Overlay ───────────────────────────────────────────────────────────

function LoadingOverlay({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 space-y-4">
      <div className="relative">
        <div className="w-16 h-16 rounded-full border-4 border-red-100 border-t-red-600 animate-spin" />
        <Sparkles className="absolute inset-0 m-auto h-6 w-6 text-red-500" />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-gray-800">{label}</p>
        <p className="text-xs text-gray-400 mt-1 max-w-xs">{sub}</p>
      </div>
    </div>
  )
}

// ── Template ──────────────────────────────────────────────────────────────────

const CSV_TEMPLATE = `type,ref,parent_ref,title,description,priority
epic,E1,,User Authentication,,high
story,S1,E1,Registration Flow,User can register with email and password,high
task,T1,S1,Create /auth/register endpoint,,medium
task,T2,S1,Add email validation,,medium
story,S2,E1,Login Flow,User can log in and receive a JWT,high
task,T3,S2,Create /auth/login endpoint,,high
bug,B1,S2,Login fails for uppercase emails,,high`

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function BulkUploadPage() {
  const { showToast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [step, setStep] = useState<Step>('upload')
  const [projectId, setProjectId] = useState('')
  const [csvText, setCsvText] = useState('')
  const [parseErrors, setParseErrors] = useState<string[]>([])
  const [parsedItems, setParsedItems] = useState<BulkCsvItem[]>([])
  const [reviewResult, setReviewResult] = useState<BulkReviewResponse | null>(null)
  const [reviewedItems, setReviewedItems] = useState<BulkReviewedItem[]>([])
  const [approved, setApproved] = useState<Set<string>>(new Set())
  const [createdCount, setCreatedCount] = useState(0)

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const reviewMutation = useMutation({
    mutationFn: (items: BulkCsvItem[]) =>
      intakeApi.bulkReview({ project_id: projectId, items }),
    onSuccess: (result) => {
      setReviewResult(result)
      setReviewedItems(result.items)
      setApproved(new Set(result.items.map(it => it.ref)))
      setStep('review')
    },
    onError: (err: any) => {
      showToast(err?.response?.data?.detail || 'AI review failed', 'error')
      setStep('upload')
    },
  })

  const createMutation = useMutation({
    mutationFn: (items: BulkCsvItem[]) =>
      intakeApi.bulkCreate({ project_id: projectId, items }),
    onSuccess: (result) => {
      setCreatedCount(result.created.length)
      // Invalidate all project-scoped queries so project page shows fresh data
      queryClient.invalidateQueries({ queryKey: ['epics', { project_id: projectId }] })
      queryClient.invalidateQueries({ queryKey: ['stories-count', { project_id: projectId }] })
      queryClient.invalidateQueries({ queryKey: ['bugs-count', { project_id: projectId }] })
      queryClient.invalidateQueries({ queryKey: ['tasks-count', { project_id: projectId }] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      if (result.failed.length > 0) {
        showToast(`${result.failed.length} items failed to create`, 'error')
      } else {
        showToast(`${result.created.length} items created and ready for agents`, 'success')
      }
      setStep('done')
    },
    onError: (err: any) => {
      showToast(err?.response?.data?.detail || 'Failed to create items', 'error')
      setStep('review')
    },
  })

  function handleFileUpload(file: File) {
    const reader = new FileReader()
    reader.onload = e => setCsvText(e.target?.result as string || '')
    reader.readAsText(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFileUpload(file)
  }

  // Auto-parse + start AI review in one click
  function handleStartReview() {
    if (!projectId) { showToast('Select a project first', 'error'); return }
    if (!csvText.trim()) { showToast('Paste or upload a CSV first', 'error'); return }

    const { items, errors } = parseCsv(csvText)
    setParseErrors(errors)
    if (errors.length > 0 || items.length === 0) return

    setParsedItems(items)
    setStep('analysing')
    reviewMutation.mutate(items)
  }

  // Skip Ollama — go straight to review with items as-is
  function handleSkipAI() {
    if (!projectId) { showToast('Select a project first', 'error'); return }
    if (!csvText.trim()) { showToast('Paste or upload a CSV first', 'error'); return }

    const { items, errors } = parseCsv(csvText)
    setParseErrors(errors)
    if (errors.length > 0 || items.length === 0) return

    const asReviewed = items.map(it => ({
      ...it,
      original_title: it.title,
      original_description: it.description,
      ai_notes: null,
    }))
    setParsedItems(items)
    setReviewResult({ model_used: 'none', items: asReviewed, warning: null })
    setReviewedItems(asReviewed)
    setApproved(new Set(asReviewed.map(it => it.ref)))
    setStep('review')
  }

  function handleConfirm() {
    const approvedItems = reviewedItems.filter(it => approved.has(it.ref))
    if (approvedItems.length === 0) { showToast('Approve at least one item', 'error'); return }
    setStep('creating')
    createMutation.mutate(approvedItems)
  }

  function updateItem(ref: string, patch: Partial<BulkReviewedItem>) {
    setReviewedItems(prev => prev.map(it => it.ref === ref ? { ...it, ...patch } : it))
  }

  function toggleApprove(ref: string) {
    setApproved(prev => {
      const next = new Set(prev)
      next.has(ref) ? next.delete(ref) : next.add(ref)
      return next
    })
  }

  const approvedCount = approved.size
  const stepIndex = step === 'upload' || step === 'analysing' ? 0
    : step === 'review' || step === 'creating' ? 1
    : 2

  // ── Done screen ──
  if (step === 'done') {
    const selectedProject = (projects as any[]).find((p: any) => p.id === projectId)
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 shadow-sm text-center space-y-4">
          <div className="flex justify-center">
            <div className="bg-green-100 p-4 rounded-full">
              <CheckCircle className="h-10 w-10 text-green-600" />
            </div>
          </div>
          <h2 className="text-xl font-bold text-gray-900">{createdCount} items created</h2>
          <p className="text-sm text-gray-500">
            They are in the backlog{selectedProject ? ` for ${selectedProject.name}` : ''} and ready for agent development.
          </p>
          <div className="flex gap-3 justify-center pt-2">
            {selectedProject && (
              <Button
                onClick={() => navigate(`/projects/${projectId}`)}
                icon={<ExternalLink className="h-4 w-4" />}
              >
                View {selectedProject.name}
              </Button>
            )}
            <Button onClick={() => { setStep('upload'); setCsvText(''); setParsedItems([]); setParseErrors([]) }}
              variant="secondary">
              Upload another CSV
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="bg-red-600 p-2 rounded-xl">
            <FileSpreadsheet className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Bulk CSV Upload</h1>
        </div>
        <p className="text-sm text-gray-500 ml-12">
          Upload a CSV of epics, stories and tasks — Ollama refines them, you approve, agents build.
        </p>
      </div>

      {/* Step bar */}
      <div className="flex items-center gap-2 mb-6">
        {['Upload CSV', 'AI Review', 'Approve & Create'].map((label, i) => {
          const isActive = i === stepIndex
          const isDone = i < stepIndex
          return (
            <div key={label} className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isActive ? 'bg-red-600 text-white' : isDone ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-400'
              }`}>
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  isActive ? 'bg-white text-red-600' : isDone ? 'bg-red-200 text-red-700' : 'bg-gray-200 text-gray-500'
                }`}>{isDone ? '✓' : i + 1}</span>
                {label}
              </div>
              {i < 2 && <div className={`h-px w-5 ${i < stepIndex ? 'bg-red-300' : 'bg-gray-200'}`} />}
            </div>
          )
        })}
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">

        {/* ── UPLOAD STEP ── */}
        {(step === 'upload' || step === 'analysing') && (
          <div className="p-6 space-y-5">
            {/* Project selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Project</label>
              <select value={projectId} onChange={e => setProjectId(e.target.value)}
                disabled={step === 'analysing'}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50">
                <option value="">Select a project…</option>
                {(projects as any[]).map((p: any) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            {step === 'analysing' ? (
              <LoadingOverlay
                label="Ollama is reviewing your items…"
                sub={`Analysing ${parsedItems.length} items — improving descriptions and adding acceptance criteria. This takes 1–3 minutes on CPU.`}
              />
            ) : (
              <>
                {/* Drop zone */}
                <div onDrop={handleDrop} onDragOver={e => e.preventDefault()}
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center cursor-pointer hover:border-red-300 hover:bg-red-50 transition-colors">
                  <Upload className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Drop a <strong>.csv</strong> file here, or click to browse</p>
                  <p className="text-xs text-gray-400 mt-1">Columns: type, ref, parent_ref, title, description, priority</p>
                  <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f) }} />
                </div>

                {/* Paste area */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-medium text-gray-700">Or paste CSV</label>
                    <button type="button" onClick={() => setCsvText(CSV_TEMPLATE)}
                      className="text-xs text-red-600 hover:underline">Load example</button>
                  </div>
                  <textarea value={csvText}
                    onChange={e => { setCsvText(e.target.value); setParseErrors([]) }}
                    rows={8}
                    placeholder={`type,ref,parent_ref,title,description,priority\nepic,E1,,My Epic,,high`}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
                </div>

                {/* Parse errors */}
                {parseErrors.length > 0 && (
                  <div className="space-y-1">
                    {parseErrors.map((e, i) => (
                      <div key={i} className="flex gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />{e}
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <Button onClick={handleSkipAI} disabled={!csvText.trim() || !projectId}
                    variant="primary" className="w-full justify-center rounded-xl font-semibold py-3"
                    icon={<CheckCircle className="h-4 w-4" />}>
                    Review & Create (Skip AI)
                  </Button>
                  <Button onClick={handleStartReview} disabled={!csvText.trim() || !projectId}
                    variant="secondary" className="w-full justify-center rounded-xl font-semibold py-3"
                    icon={<Sparkles className="h-4 w-4" />}>
                    Enhance with AI first (slow — may take 5-10 min)
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── AI REVIEW / APPROVE STEP ── */}
        {(step === 'review' || step === 'creating') && reviewResult && (
          <div>
            {/* Status bar */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
              <div>
                <p className="text-sm font-semibold text-gray-800">{reviewedItems.length} items reviewed by AI</p>
                {reviewResult.model_used !== 'none' && (
                  <p className="text-xs text-gray-400 mt-0.5">Model: <span className="font-mono">{reviewResult.model_used}</span></p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setApproved(new Set(reviewedItems.map(it => it.ref)))}
                  className="text-xs text-green-600 hover:underline font-medium">Approve all</button>
                <button type="button" onClick={() => setApproved(new Set())}
                  className="text-xs text-gray-400 hover:underline">None</button>
                <span className="text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-full px-2.5 py-0.5">
                  {approvedCount}/{reviewedItems.length} approved
                </span>
              </div>
            </div>

            {reviewResult.warning && (
              <div className="mx-6 mt-4 flex gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />{reviewResult.warning}
              </div>
            )}

            {/* Creating overlay */}
            {step === 'creating' && (
              <div className="mx-6 mt-4 bg-blue-50 border border-blue-200 rounded-xl px-4 py-4 flex items-center gap-3">
                <Loader2 className="h-5 w-5 text-blue-500 animate-spin flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-blue-700">Creating {approvedCount} items in the database…</p>
                  <p className="text-xs text-blue-500 mt-0.5">Epics → Stories → Tasks, linked by ref</p>
                </div>
              </div>
            )}

            {/* Items */}
            <div className="p-6 space-y-5">
              {(['epic', 'story', 'task', 'bug'] as const).map(type => {
                const group = reviewedItems.filter(it => it.type === type)
                if (group.length === 0) return null
                return (
                  <div key={type}>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                      {type}s ({group.length})
                    </h4>
                    <div className="space-y-2">
                      {group.map(item => (
                        <ReviewCard key={item.ref} item={item}
                          approved={approved.has(item.ref)}
                          onToggle={() => toggleApprove(item.ref)}
                          onEdit={patch => updateItem(item.ref, patch)} />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Sticky action bar */}
            <div className="sticky bottom-0 px-6 py-4 bg-white border-t border-gray-200 flex gap-3">
              <Button variant="secondary" disabled={step === 'creating'}
                onClick={() => setStep('upload')} icon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={handleConfirm}
                loading={step === 'creating'}
                disabled={approvedCount === 0 || step === 'creating'}
                variant="danger"
                className="flex-1 justify-center rounded-xl font-semibold"
                icon={step !== 'creating' ? <CheckCircle className="h-4 w-4" /> : undefined}>
                {step === 'creating'
                  ? `Creating ${approvedCount} items…`
                  : `Create ${approvedCount} approved items`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
