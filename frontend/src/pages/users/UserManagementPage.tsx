// frontend/src/pages/users/UserManagementPage.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, User as UserIcon, Bot, FolderOpen } from 'lucide-react'
import { usersApi } from '../../api/users'
import { projectsApi } from '../../api/projects'
import AgentsTab from './AgentsTab'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import Tabs from '../../components/ui/Tabs'
import { useToast } from '../../hooks/useToast'
import { useForm } from 'react-hook-form'
import { formatDate } from '../../utils/dateFormat'

const ROLES = ['admin', 'po', 'reviewer', 'developer', 'qa', 'viewer', 'claude_agent']

function roleBadgeVariant(roleName: string): 'danger' | 'info' | 'default' {
  if (roleName === 'admin') return 'danger'
  if (roleName === 'claude_agent') return 'info'
  return 'default'
}

function UserTypeIcon({ roleName }: { roleName?: string }) {
  if (roleName === 'claude_agent') return <Bot className="h-3.5 w-3.5 text-blue-500" />
  return <UserIcon className="h-3.5 w-3.5 text-gray-400" />
}

const TAB_LIST = [
  { id: 'users', label: 'All Users' },
  { id: 'agents', label: 'Agents' },
]

// ── Project Assignment Modal ────────────────────────────────────────────────

interface AssignProjectsModalProps {
  user: any
  onClose: () => void
}

function AssignProjectsModal({ user, onClose }: AssignProjectsModalProps) {
  const qc = useQueryClient()
  const { showToast } = useToast()

  const { data: allProjects = [], isLoading: loadingProjects } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: userProjects = [], isLoading: loadingMemberships } = useQuery({
    queryKey: ['user-projects', user.id],
    queryFn: () => usersApi.getProjects(user.id),
  })

  const memberProjectIds = new Set((userProjects as any[]).map((m: any) => m.project_id))

  const addMutation = useMutation({
    mutationFn: (projectId: string) => projectsApi.addMember(projectId, user.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-projects', user.id] }),
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to add', 'error'),
  })

  const removeMutation = useMutation({
    mutationFn: (projectId: string) => projectsApi.removeMember(projectId, user.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-projects', user.id] }),
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to remove', 'error'),
  })

  function toggle(projectId: string, currently: boolean) {
    if (currently) {
      removeMutation.mutate(projectId)
    } else {
      addMutation.mutate(projectId)
    }
  }

  const loading = loadingProjects || loadingMemberships

  return (
    <Modal
      open
      onClose={onClose}
      title={`Assign Projects — ${user.full_name || user.email}`}
    >
      <div className="space-y-3">
        <p className="text-xs text-gray-500">
          Toggle projects to add or remove this {user.role?.name === 'claude_agent' ? 'agent' : 'user'} as a member.
        </p>

        {loading ? (
          <div className="flex justify-center py-8"><Spinner size="lg" /></div>
        ) : (allProjects as any[]).length === 0 ? (
          <p className="text-sm text-gray-400 py-4 text-center">No projects found</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {(allProjects as any[]).map((p: any) => {
              const isMember = memberProjectIds.has(p.id)
              const busy = addMutation.isPending || removeMutation.isPending
              return (
                <label
                  key={p.id}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                    isMember
                      ? 'border-red-200 bg-red-50'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isMember}
                    disabled={busy}
                    onChange={() => toggle(p.id, isMember)}
                    className="accent-red-600 h-4 w-4 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{p.name}</p>
                    {p.description && (
                      <p className="text-xs text-gray-400 truncate">{p.description}</p>
                    )}
                  </div>
                  {isMember && (
                    <span className="text-xs text-red-600 font-medium flex-shrink-0">member</span>
                  )}
                </label>
              )
            })}
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <Button variant="secondary" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function UserManagementPage() {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [showCreate, setShowCreate] = useState(false)
  const [assignUser, setAssignUser] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState('users')

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<any>({
    defaultValues: { role: 'developer', is_active: true },
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => usersApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      showToast('User created', 'success')
      setShowCreate(false)
      reset()
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed', 'error'),
  })

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      usersApi.update(id, { is_active }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      showToast('User updated', 'success')
    },
    onError: () => showToast('Failed to update user', 'error'),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-sm text-gray-500 mt-1">{users.length} users</p>
        </div>
        <Button onClick={() => setShowCreate(true)} icon={<Plus className="h-4 w-4" />}>
          Add User
        </Button>
      </div>

      <Tabs tabs={TAB_LIST} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-4">
        {activeTab === 'users' && (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">User</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Joined</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(users as any[]).map((user: any) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <UserTypeIcon roleName={user.role?.name} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-700 font-semibold text-sm">
                          {user.full_name?.charAt(0) || user.email.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{user.full_name || '—'}</p>
                          <p className="text-xs text-gray-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {user.role ? (
                        <Badge variant={roleBadgeVariant(user.role.name)}>
                          {user.role.name}
                        </Badge>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                        user.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400">{formatDate(user.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setAssignUser(user)}
                          className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          Projects
                        </button>
                        <span className="text-gray-200">|</span>
                        <button
                          onClick={() => toggleActiveMutation.mutate({ id: user.id, is_active: !user.is_active })}
                          className="text-xs text-gray-500 hover:text-gray-700 hover:underline"
                        >
                          {user.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'agents' && <AgentsTab />}
      </div>

      {/* Create User Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create User">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              {...register('full_name')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input
              {...register('email', { required: 'Email is required' })}
              type="email"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{(errors.email as any).message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
            <input
              {...register('password', { required: 'Password is required' })}
              type="password"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select
              {...register('role')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={createMutation.isPending}>Create User</Button>
            <Button variant="secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Projects Modal */}
      {assignUser && (
        <AssignProjectsModal user={assignUser} onClose={() => setAssignUser(null)} />
      )}
    </div>
  )
}
