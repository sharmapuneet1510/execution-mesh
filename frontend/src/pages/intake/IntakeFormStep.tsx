// frontend/src/pages/intake/IntakeFormStep.tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Brain } from 'lucide-react'
import { projectsApi } from '../../api/projects'
import Button from '../../components/ui/Button'

interface Props {
  onSubmit: (data: {
    projectId: string
    requirements: string
    assigneeIds: string[]
  }) => void
  loading: boolean
}

export default function IntakeFormStep({ onSubmit, loading }: Props) {
  const [projectId, setProjectId] = useState('')
  const [requirements, setRequirements] = useState('')
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([])

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: members = [] } = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectsApi.listMembers(projectId),
    enabled: Boolean(projectId),
  })

  const canSubmit = projectId && requirements.trim().length >= 10

  function toggleAssignee(id: string) {
    setSelectedAssignees(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function handleProjectChange(newProjectId: string) {
    setProjectId(newProjectId)
    setSelectedAssignees([])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit({ projectId, requirements, assigneeIds: selectedAssignees })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Project */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Project <span className="text-red-500">*</span>
        </label>
        <select
          value={projectId}
          onChange={e => handleProjectChange(e.target.value)}
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500"
        >
          <option value="">Select a project…</option>
          {(projects as any[]).map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Assignees */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Assignees <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <div className={`border border-gray-200 rounded-xl p-3 max-h-40 overflow-y-auto space-y-1.5 ${!projectId ? 'opacity-50 pointer-events-none' : ''}`}>
          {!projectId && (
            <p className="text-xs text-gray-400">Select a project first</p>
          )}
          {projectId && (members as any[]).length === 0 && (
            <p className="text-xs text-gray-400">No members in this project</p>
          )}
          {(members as any[]).map((m: any) => (
            <label key={m.user_id} className="flex items-center gap-2.5 cursor-pointer group">
              <input
                type="checkbox"
                checked={selectedAssignees.includes(m.user_id)}
                onChange={() => toggleAssignee(m.user_id)}
                className="accent-red-600 h-3.5 w-3.5"
              />
              <span className="text-sm text-gray-700 group-hover:text-gray-900">
                {m.user.full_name ?? m.user.email}
              </span>
              {m.user.role && (
                <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                  {m.user.role}
                </span>
              )}
            </label>
          ))}
        </div>
        {selectedAssignees.length > 0 && (
          <p className="text-xs text-gray-500 mt-1">{selectedAssignees.length} selected</p>
        )}
      </div>

      {/* Requirements */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Requirements <span className="text-red-500">*</span>
        </label>
        <textarea
          value={requirements}
          onChange={e => setRequirements(e.target.value)}
          placeholder="Paste or type your requirements here. Be as detailed as possible — Ollama will break them down into epics, stories, tasks and bugs."
          rows={8}
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-1">{requirements.length} chars · min 10</p>
      </div>

      <Button
        type="submit"
        disabled={!canSubmit || loading}
        loading={loading}
        icon={<Brain className="h-4 w-4" />}
        variant="primary"
        className="w-full justify-center !bg-red-600 hover:!bg-red-700 rounded-xl py-2.5 font-semibold"
      >
        Analyse Requirements
      </Button>
    </form>
  )
}
