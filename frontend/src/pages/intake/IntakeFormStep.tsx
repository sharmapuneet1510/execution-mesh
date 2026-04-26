// frontend/src/pages/intake/IntakeFormStep.tsx
import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Brain, Upload, X, FileText, CheckCircle2 } from 'lucide-react'
import { projectsApi } from '../../api/projects'
import { attachmentsApi } from '../../api/attachments'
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
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  const [uploadedFileRef, setUploadedFileRef] = useState<File | null>(null)
  const [minioUploading, setMinioUploading] = useState(false)
  const [minioUploaded, setMinioUploaded] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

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
    // If a file was already selected, upload it now that we have a project
    if (uploadedFileRef && newProjectId) {
      uploadToMinio(uploadedFileRef, newProjectId)
    }
  }

  async function uploadToMinio(file: File, pid: string) {
    setMinioUploading(true)
    setMinioUploaded(false)
    try {
      await attachmentsApi.upload(pid, 'project', file, 'requirement')
      setMinioUploaded(true)
    } catch {
      // silent — text was already read; MinIO upload is best-effort
    } finally {
      setMinioUploading(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit({ projectId, requirements, assigneeIds: selectedAssignees })
  }

  function readFileAsText(file: File) {
    setUploadedFileRef(file)
    setMinioUploaded(false)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      setRequirements(text)
      setUploadedFileName(file.name)
    }
    reader.readAsText(file)
    // Upload to MinIO immediately if project is already selected
    if (projectId) {
      uploadToMinio(file, projectId)
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) readFileAsText(file)
    e.target.value = ''
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) readFileAsText(file)
  }

  function clearFile() {
    setUploadedFileName(null)
    setUploadedFileRef(null)
    setMinioUploaded(false)
    setRequirements('')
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
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-sm font-semibold text-gray-700">
            Requirements <span className="text-red-500">*</span>
          </label>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 text-xs text-red-600 hover:text-red-700 font-medium"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload BRD / .txt file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.csv,.log,text/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Drag-and-drop zone + uploaded file badge */}
        {uploadedFileName ? (
          <div className="flex items-center gap-2 mb-2 px-3 py-2 bg-red-50 border border-red-200 rounded-xl">
            <FileText className="h-4 w-4 text-red-500 flex-shrink-0" />
            <span className="text-sm text-red-700 font-medium truncate flex-1">{uploadedFileName}</span>
            {minioUploading && (
              <span className="text-xs text-gray-400 flex-shrink-0">saving to storage…</span>
            )}
            {minioUploaded && !minioUploading && (
              <span title="Saved to project storage">
                <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
              </span>
            )}
            <button type="button" onClick={clearFile} className="text-red-400 hover:text-red-600 flex-shrink-0">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex items-center justify-center gap-2 mb-2 py-3 border-2 border-dashed rounded-xl cursor-pointer text-xs transition-colors ${
              dragOver
                ? 'border-red-400 bg-red-50 text-red-500'
                : 'border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-400'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Drop BRD / requirements file here, or click to browse
          </div>
        )}

        <textarea
          value={requirements}
          onChange={e => { setRequirements(e.target.value); if (uploadedFileName) setUploadedFileName(null) }}
          placeholder="Or paste your requirements here. Ollama will break them into epics, stories, tasks and test plans."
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
