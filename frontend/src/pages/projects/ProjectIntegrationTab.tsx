// frontend/src/pages/projects/ProjectIntegrationTab.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy, Check, ExternalLink, Bot, Plus, Eye, EyeOff, X, Download } from 'lucide-react'
import { projectsApi, type ProjectMember } from '../../api/projects'
import { usersApi } from '../../api/users'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../hooks/useToast'

interface Props {
  projectId: string
  projectName: string
}

function CopyableField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg px-4 py-3">
      <div>
        <p className="text-xs text-gray-400 mb-0.5">{label}</p>
        <p className="font-mono text-sm text-gray-900 break-all">{value}</p>
      </div>
      <button
        onClick={() => {
          navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
        className="ml-3 flex-shrink-0 p-1.5 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-600"
        title="Copy"
      >
        {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  )
}

function downloadInstructions(projectName: string, projectId: string, apiUrl: string) {
  const content = `# ExecPlane Agent Setup — ${projectName}

## 1. Add credentials to your \`.env\` file

\`\`\`
EXECPLANE_API_URL=${apiUrl}
EXECPLANE_PROJECT_ID=${projectId}
EXECPLANE_EMAIL=<agent-email>
EXECPLANE_PASSWORD=<agent-password>
\`\`\`

> ⚠️  Do NOT commit \`.env\` to version control.

## 2. Authentication

\`\`\`
POST ${apiUrl}/api/auth/login
Content-Type: application/json

{ "email": "$EXECPLANE_EMAIL", "password": "$EXECPLANE_PASSWORD" }
\`\`\`

Response: \`{ "access_token": "..." }\`
Use header: \`Authorization: Bearer <token>\`

## 3. Agent Workflow

### Step 1 — Get next work item
\`\`\`
GET ${apiUrl}/api/agent/work-items/next?project_id=${projectId}
\`\`\`
Returns: \`{ type, id, title, priority, status, project_id }\`
Returns all nulls when queue is empty.

### Step 2 — Claim it
\`\`\`
POST ${apiUrl}/api/agent/work-items/{id}/claim?work_item_type={type}
\`\`\`
Save \`claim.id\` for heartbeats.

### Step 3 — Send heartbeats (every 30–60s)
\`\`\`
POST ${apiUrl}/api/agent/heartbeat
{ "claim_id": "...", "status_message": "Working on X", "progress_pct": 40 }
\`\`\`
Agent goes idle after 60s silence, offline after 600s.

### Step 4 — Submit plan (optional)
\`\`\`
POST ${apiUrl}/api/agent/work-items/{id}/plan
{ "content": "## Plan\\n1. ...", "work_item_type": "{type}" }
\`\`\`

### Step 5 — Update status to in_progress
\`\`\`
POST ${apiUrl}/api/stories/{id}/status      # or /tasks/ or /bugs/
{ "status": "in_progress" }
\`\`\`

### Step 6 — Submit completion summary
\`\`\`
POST ${apiUrl}/api/agent/work-items/{id}/completion-summary
{
  "summary": "Implemented X",
  "work_item_type": "{type}",
  "outcome": "success",
  "files_changed": { "modified": ["src/foo.py"] }
}
\`\`\`

### Step 7 — Mark done + release
\`\`\`
POST ${apiUrl}/api/stories/{id}/status   { "status": "done" }
POST ${apiUrl}/api/agent/work-items/{id}/release?work_item_type={type}
  { "reason": "Completed" }
\`\`\`

Then loop back to Step 1.

## 4. Status Transitions

| Type | Flow |
|------|------|
| Story | \`ready_for_execution → in_progress → in_review → done\` |
| Task | \`ready_for_execution → in_progress → in_review → done\` |
| Bug | \`ready_for_execution → in_progress → in_review → done\` |

## 5. API Reference

Full interactive docs: ${apiUrl}/api/docs
`
  const blob = new Blob([content], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `execplane-agent-${projectName.toLowerCase().replace(/\s+/g, '-')}.md`
  a.click()
  URL.revokeObjectURL(url)
}

interface CredentialsBanner {
  email: string
  password: string
}

export default function ProjectIntegrationTab({ projectId, projectName }: Props) {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const apiUrl = window.location.origin

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [formData, setFormData] = useState({ full_name: '', email: '', password: '' })
  const [formError, setFormError] = useState('')
  const [credentialsBanner, setCredentialsBanner] = useState<CredentialsBanner | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectsApi.listMembers(projectId),
  })

  const agentMembers = (members as ProjectMember[]).filter(
    m => m.user.role === 'claude_agent'
  )

  const createAgentMutation = useMutation({
    mutationFn: async () => {
      const newUser = await usersApi.create({
        full_name: formData.full_name,
        email: formData.email,
        password: formData.password,
        role: 'claude_agent',
      })
      await projectsApi.addMember(projectId, newUser.id)
      return { email: formData.email, password: formData.password }
    },
    onSuccess: (creds) => {
      setCredentialsBanner(creds)
      setShowCreateModal(false)
      setFormData({ full_name: '', email: '', password: '' })
      setFormError('')
      qc.invalidateQueries({ queryKey: ['project-members', projectId] })
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.detail || 'Failed to create agent')
    },
  })

  function handleSubmit() {
    if (!formData.full_name.trim()) { setFormError('Full name is required'); return }
    if (!formData.email.trim()) { setFormError('Email is required'); return }
    if (formData.password.length < 8) { setFormError('Password must be at least 8 characters'); return }
    setFormError('')
    createAgentMutation.mutate()
  }

  if (isLoading) return <div className="flex items-center justify-center h-48"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      {/* Credentials Banner */}
      {credentialsBanner && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 relative">
          <button
            onClick={() => setCredentialsBanner(null)}
            className="absolute top-3 right-3 p-1 rounded hover:bg-green-100 text-green-400 hover:text-green-600"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-start gap-3">
            <Check className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
            <div className="space-y-2 w-full pr-6">
              <p className="font-semibold text-green-800">Agent created and added to project.</p>
              <p className="text-sm text-green-700">Save these credentials — the password will NOT be shown again.</p>
              <div className="space-y-2 mt-3">
                <div className="flex items-center justify-between bg-white border border-green-200 rounded-lg px-3 py-2">
                  <div>
                    <p className="text-xs text-gray-400 mb-0.5">Email</p>
                    <p className="font-mono text-sm text-gray-900">{credentialsBanner.email}</p>
                  </div>
                  <button
                    onClick={() => { navigator.clipboard.writeText(credentialsBanner.email); showToast('Copied', 'success') }}
                    className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between bg-white border border-green-200 rounded-lg px-3 py-2">
                  <div>
                    <p className="text-xs text-gray-400 mb-0.5">Password</p>
                    <p className="font-mono text-sm text-gray-900">
                      {showPassword ? credentialsBanner.password : '●'.repeat(credentialsBanner.password.length)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setShowPassword(v => !v)}
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => { navigator.clipboard.writeText(credentialsBanner.password); showToast('Copied', 'success') }}
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* API Info Card */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">API Info</h2>
        <CopyableField label="API Base URL" value={apiUrl} />
        <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg px-4 py-3">
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Interactive Docs</p>
            <p className="font-mono text-sm text-gray-900">{apiUrl}/api/docs</p>
          </div>
          <a
            href={`${apiUrl}/api/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3 flex-shrink-0 p-1.5 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-600"
            title="Open Swagger docs"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Project ID Card */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Project ID</h2>
        <CopyableField label="Project UUID" value={projectId} />
      </div>

      {/* Claude Agents Section */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Claude Agents</h2>
            <p className="text-xs text-gray-400 mt-0.5">Project members with the <code className="bg-gray-100 px-1 rounded">claude_agent</code> role</p>
          </div>
          <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setShowCreateModal(true)}>
            Create Agent
          </Button>
        </div>

        {agentMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 gap-2 text-gray-400 border border-dashed border-gray-200 rounded-xl">
            <Bot className="h-8 w-8" />
            <p className="text-sm">No Claude agents yet.</p>
            <p className="text-xs">Create one to let AI agents work on this project.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {agentMembers.map(member => (
              <div key={member.user_id} className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg px-4 py-3">
                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-700">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 text-sm">{member.user.full_name || '—'}</p>
                  <p className="text-xs text-gray-400">{member.user.email}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Download Instructions */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Agent Setup Guide</h2>
            <p className="text-xs text-gray-400 mt-0.5">Download a Markdown file with the full agent integration guide for this project</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download className="h-3.5 w-3.5" />}
            onClick={() => downloadInstructions(projectName, projectId, apiUrl)}
          >
            Download Instructions
          </Button>
        </div>
      </div>

      {/* Create Agent Modal */}
      <Modal
        open={showCreateModal}
        onClose={() => { setShowCreateModal(false); setFormData({ full_name: '', email: '', password: '' }); setFormError('') }}
        title="Create Claude Agent"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              type="text"
              value={formData.full_name}
              onChange={e => setFormData(d => ({ ...d, full_name: e.target.value }))}
              placeholder="e.g. Claude Dev Agent"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={e => setFormData(d => ({ ...d, email: e.target.value }))}
              placeholder="agent@example.com"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={formData.password}
              onChange={e => setFormData(d => ({ ...d, password: e.target.value }))}
              placeholder="Min 8 characters"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-400 mt-1">At least 8 characters. Save this — it won't be shown again.</p>
          </div>
          {formError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{formError}</p>
          )}
          <div className="flex gap-3 pt-2">
            <Button
              onClick={handleSubmit}
              loading={createAgentMutation.isPending}
            >
              Create Agent
            </Button>
            <Button
              variant="secondary"
              onClick={() => { setShowCreateModal(false); setFormData({ full_name: '', email: '', password: '' }); setFormError('') }}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
