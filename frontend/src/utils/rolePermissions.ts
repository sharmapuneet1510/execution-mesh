import type { RoleName } from '../types/auth.types'

type Permission =
  | 'story:create'
  | 'story:edit'
  | 'story:delete'
  | 'story:approve'
  | 'story:mark_ready'
  | 'story:submit_review'
  | 'bug:create'
  | 'bug:edit'
  | 'bug:delete'
  | 'task:create'
  | 'task:edit'
  | 'user:manage'
  | 'project:create'
  | 'project:edit'
  | 'project:delete'
  | 'bulk:upload'
  | 'agent:view'
  | 'review:access'

const rolePermissions: Record<RoleName, Permission[]> = {
  admin: [
    'story:create', 'story:edit', 'story:delete', 'story:approve', 'story:mark_ready', 'story:submit_review',
    'bug:create', 'bug:edit', 'bug:delete',
    'task:create', 'task:edit',
    'user:manage',
    'project:create', 'project:edit', 'project:delete',
    'bulk:upload', 'agent:view', 'review:access'
  ],
  pm: [
    'story:create', 'story:edit', 'story:approve', 'story:mark_ready', 'story:submit_review',
    'bug:create', 'bug:edit',
    'task:create', 'task:edit',
    'project:create', 'project:edit',
    'bulk:upload', 'review:access'
  ],
  tech_lead: [
    'story:edit', 'story:mark_ready',
    'bug:create', 'bug:edit',
    'task:create', 'task:edit',
    'review:access', 'agent:view'
  ],
  developer: [
    'story:edit',
    'bug:create', 'bug:edit',
    'task:create', 'task:edit',
    'agent:view'
  ],
  qa: [
    'bug:create', 'bug:edit',
    'story:submit_review'
  ],
  viewer: [],
  agent: ['agent:view'],
}

export function hasPermission(role: RoleName | string | null | undefined, permission: Permission): boolean {
  if (!role) return false
  const perms = rolePermissions[role as RoleName]
  if (!perms) return false
  return perms.includes(permission)
}

export function canAccess(roleName: string | null | undefined, ...permissions: Permission[]): boolean {
  return permissions.some(p => hasPermission(roleName, p))
}

export const canApproveStory = (role: string | null | undefined) => hasPermission(role, 'story:approve')
export const canMarkReadyForExecution = (role: string | null | undefined) => hasPermission(role, 'story:mark_ready')
export const canCreateBug = (role: string | null | undefined) => hasPermission(role, 'bug:create')
