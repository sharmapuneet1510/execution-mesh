// frontend/src/pages/intake/IntakeReviewStep.tsx
import { useState } from 'react'
import { Plus, CheckCircle, ArrowLeft, ChevronDown, ChevronRight, AlertTriangle, Info } from 'lucide-react'
import RequirementCard from '../../components/intake/RequirementCard'
import Button from '../../components/ui/Button'
import type { IntakeAnalyseResponse, IntakeItemOut, IntakeCreateItem, CreatedItemRef, IntakeChunkDebug } from '../../api/intake'

interface User {
  id: string
  full_name: string | null
  email: string
}

interface Props {
  response: IntakeAnalyseResponse
  users: User[]
  onConfirm: (items: IntakeCreateItem[]) => void
  onBack: () => void
  loading: boolean
  created: CreatedItemRef[]
}

type EditableItem = IntakeItemOut & { assignee_id: string | null }

// ── Ollama Debug Panel ────────────────────────────────────────────────────────

function OllamaDebugPanel({
  modelUsed,
  chunks,
  warnings,
}: {
  modelUsed: string
  chunks: IntakeChunkDebug[] | null
  warnings: string[] | null
}) {
  const [open, setOpen] = useState(false)
  const hasWarnings = warnings && warnings.length > 0
  const multiChunk = chunks && chunks.length > 1

  return (
    <div className={`rounded-xl border text-xs ${hasWarnings ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-gray-50'}`}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left"
      >
        <div className="flex items-center gap-2">
          {hasWarnings
            ? <AlertTriangle className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
            : <Info className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
          }
          <span className={`font-medium ${hasWarnings ? 'text-amber-700' : 'text-gray-600'}`}>
            Ollama: <span className="font-mono">{modelUsed}</span>
            {multiChunk && ` · ${chunks!.length} sections`}
            {hasWarnings && ` · ${warnings!.length} warning${warnings!.length > 1 ? 's' : ''}`}
          </span>
        </div>
        {open
          ? <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
          : <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
        }
      </button>

      {open && (
        <div className="px-4 pb-3 space-y-2 border-t border-inherit pt-2">
          {/* Warnings */}
          {hasWarnings && (
            <div className="space-y-1">
              {warnings!.map((w, i) => (
                <div key={i} className="flex gap-2 bg-amber-100 border border-amber-200 rounded-lg px-3 py-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-amber-800 break-words">{w}</p>
                </div>
              ))}
            </div>
          )}

          {/* Per-chunk breakdown */}
          {chunks && chunks.length > 0 && (
            <div className="space-y-1">
              {chunks.map(c => (
                <div
                  key={c.chunk}
                  className={`flex items-start gap-3 rounded-lg px-3 py-2 border ${
                    c.warning ? 'bg-amber-50 border-amber-200' : 'bg-white border-gray-200'
                  }`}
                >
                  <span className="font-mono text-gray-400 flex-shrink-0 w-12">
                    {c.total_chunks > 1 ? `${c.chunk}/${c.total_chunks}` : 'result'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-700">{c.ollama_summary}</p>
                    <p className="text-gray-400 mt-0.5">
                      {c.chars.toLocaleString()} chars · {c.items_found} items found
                    </p>
                    {c.warning && (
                      <p className="text-amber-700 mt-0.5">{c.warning}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function IntakeReviewStep({
  response, users, onConfirm, onBack, loading, created,
}: Props) {
  const [items, setItems] = useState<EditableItem[]>(
    response.items.map(item => ({
      ...item,
      assignee_id: item.assignee?.id ?? null,
    }))
  )

  function updateItem(idx: number, patch: Partial<EditableItem>) {
    setItems(prev => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  function addBlankItem() {
    const maxId = items.reduce((m, it) => Math.max(m, it.temp_id), 0)
    setItems(prev => [
      ...prev,
      {
        temp_id: maxId + 1,
        parent_temp_id: null,
        type: 'story' as const,
        title: '',
        description: null,
        priority: 'medium',
        confidence: 5,
        suggested_assignee_index: null,
        assignee: null,
        assignee_id: null,
      },
    ])
  }

  function handleConfirm() {
    const createItems: IntakeCreateItem[] = items.map(it => ({
      temp_id: it.temp_id,
      parent_temp_id: it.parent_temp_id,
      type: it.type,
      title: it.title,
      description: it.description,
      priority: it.priority,
      assignee_id: it.assignee_id,
    }))
    onConfirm(createItems)
  }

  const byType = (type: string) => items.filter(it => it.type === type)

  if (created.length > 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-green-600">
          <CheckCircle className="h-5 w-5" />
          <h3 className="font-semibold">Created {created.length} items successfully</h3>
        </div>
        <div className="space-y-2">
          {created.map(ref => (
            <a
              key={ref.temp_id}
              href={ref.url}
              className="flex items-center gap-2 text-sm text-red-600 hover:underline"
            >
              <span className="capitalize font-medium">{ref.type}:</span>
              {ref.title}
            </a>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Summary bar */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-700">{response.summary}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            Analysed by <span className="font-mono">{response.model_used}</span>
          </p>
        </div>
        <span className="text-xs text-gray-400">{items.length} items</span>
      </div>

      {/* Ollama debug / status panel */}
      <OllamaDebugPanel
        modelUsed={response.model_used}
        chunks={response.chunks ?? null}
        warnings={response.warnings ?? null}
      />

      {/* Grouped cards */}
      {(['epic', 'story', 'task', 'bug'] as const).map(type => {
        const group = byType(type)
        if (group.length === 0) return null
        return (
          <div key={type}>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
              {type}s ({group.length})
            </h4>
            <div className="space-y-3">
              {group.map(item => {
                const idx = items.findIndex(it => it.temp_id === item.temp_id)
                return (
                  <RequirementCard
                    key={item.temp_id}
                    item={item}
                    users={users}
                    onChange={patch => updateItem(idx, patch)}
                    onRemove={() => removeItem(idx)}
                  />
                )
              })}
            </div>
          </div>
        )
      })}

      {/* Add item */}
      <button
        type="button"
        onClick={addBlankItem}
        className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-red-300 hover:text-red-500 transition-colors"
      >
        <Plus className="h-4 w-4" /> Add item
      </button>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button
          variant="secondary"
          onClick={onBack}
          icon={<ArrowLeft className="h-4 w-4" />}
        >
          Back
        </Button>
        <Button
          onClick={handleConfirm}
          loading={loading}
          disabled={items.length === 0}
          variant="danger"
          className="flex-1 justify-center rounded-xl font-semibold"
        >
          Create All ({items.length})
        </Button>
      </div>
    </div>
  )
}
