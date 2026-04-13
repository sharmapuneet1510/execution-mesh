// frontend/src/pages/projects/ProjectMembersTab.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Plus, Trash2 } from 'lucide-react'
import { projectsApi, type ProjectMember } from '../../api/projects'
import { usersApi } from '../../api/users'
import Spinner from '../../components/ui/Spinner'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import Badge from '../../components/ui/Badge'
import { useToast } from '../../hooks/useToast'

interface Props {
  projectId: string
}

export default function ProjectMembersTab({ projectId }: Props) {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const [showAdd, setShowAdd] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState('')

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectsApi.listMembers(projectId),
  })

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
    enabled: showAdd,
  })

  const memberIds = new Set((members as ProjectMember[]).map(m => m.user_id))
  const eligibleUsers = (allUsers as any[]).filter(u => !memberIds.has(u.id))

  const addMutation = useMutation({
    mutationFn: () => projectsApi.addMember(projectId, selectedUserId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-members', projectId] })
      showToast('Member added', 'success')
      setShowAdd(false)
      setSelectedUserId('')
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to add member', 'error'),
  })

  const removeMutation = useMutation({
    mutationFn: (userId: string) => projectsApi.removeMember(projectId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-members', projectId] })
      showToast('Member removed', 'success')
    },
    onError: () => showToast('Failed to remove member', 'error'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-48"><Spinner size="lg" /></div>

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">{(members as ProjectMember[]).length} member{(members as ProjectMember[]).length !== 1 ? 's' : ''}</p>
        <Button onClick={() => setShowAdd(true)} icon={<Plus className="h-4 w-4" />}>Add Member</Button>
      </div>

      {(members as ProjectMember[]).length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 gap-2 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <Users className="h-10 w-10" />
          <p className="text-sm">No members yet.</p>
          <p className="text-xs">Click "Add Member" to grant project access.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">User</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Added</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(members as ProjectMember[]).map(member => (
                <tr key={member.user_id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm">
                        {member.user.full_name?.charAt(0)?.toUpperCase() || member.user.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{member.user.full_name || '—'}</p>
                        <p className="text-xs text-gray-400">{member.user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {member.user.role ? <Badge variant="default">{member.user.role}</Badge> : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">
                    {new Date(member.added_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => removeMutation.mutate(member.user_id)}
                      className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                      title="Remove member"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setSelectedUserId('') }} title="Add Member">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select User</label>
            <select
              value={selectedUserId}
              onChange={e => setSelectedUserId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— Select a user —</option>
              {eligibleUsers.map((u: any) => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.email} ({u.role?.name || 'no role'})
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              onClick={() => addMutation.mutate()}
              loading={addMutation.isPending}
              disabled={!selectedUserId}
            >
              Add Member
            </Button>
            <Button variant="secondary" onClick={() => { setShowAdd(false); setSelectedUserId('') }}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
