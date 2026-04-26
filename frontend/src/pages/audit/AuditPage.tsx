import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { activitiesApi } from '../../api/activities'
import { attachmentsApi, type Attachment } from '../../api/attachments'
import { projectsApi } from '../../api/projects'
import type { Activity } from '../../types/common.types'
import Spinner from '../../components/ui/Spinner'
import { formatRelative } from '../../utils/dateFormat'
import { ExternalLink, Download, FileText, Paperclip } from 'lucide-react'
import clsx from 'clsx'

const ITEM_TYPE_OPTS = ['', 'epic', 'story', 'task', 'bug', 'subtask']
const ACTOR_TYPE_OPTS = ['', 'human', 'claude_agent', 'system']

const ITEM_LINK: Record<string, (id: string) => string> = {
  epic: id => `/epics/${id}`,
  story: id => `/stories/${id}`,
  task: id => `/tasks/${id}`,
  bug: id => `/bugs/${id}`,
}

function actionBadgeColor(action: string) {
  const a = action.toLowerCase()
  if (a.includes('creat')) return 'bg-green-100 text-green-700'
  if (a.includes('delet') || a.includes('remov')) return 'bg-red-100 text-red-700'
  if (a.includes('status') || a.includes('moved') || a.includes('transition')) return 'bg-blue-100 text-blue-700'
  if (a.includes('assign')) return 'bg-indigo-100 text-indigo-700'
  if (a.includes('approv')) return 'bg-emerald-100 text-emerald-700'
  if (a.includes('comment')) return 'bg-purple-100 text-purple-700'
  return 'bg-gray-100 text-gray-600'
}

type Tab = 'activity' | 'uploads'

export default function AuditPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('activity')
  const [projectId, setProjectId] = useState('')
  const [workItemType, setWorkItemType] = useState('')
  const [actorType, setActorType] = useState('')
  const [limit, setLimit] = useState(50)

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: activities = [], isLoading: activityLoading } = useQuery<Activity[]>({
    queryKey: ['activities', 'recent', { workItemType, actorType, limit }],
    queryFn: () =>
      activitiesApi.listRecent({
        actor_type: actorType || undefined,
        limit,
      }),
    enabled: tab === 'activity',
  })

  const { data: uploads = [], isLoading: uploadsLoading } = useQuery<Attachment[]>({
    queryKey: ['attachments', 'project', projectId],
    queryFn: () => attachmentsApi.listProjectUploads(projectId),
    enabled: tab === 'uploads' && Boolean(projectId),
  })

  const filtered = workItemType
    ? activities.filter(a => a.work_item_type === workItemType)
    : activities

  return (
    <div className="p-6 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
        <p className="text-sm text-gray-500 mt-1">Complete history of all changes and uploaded documents</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 w-fit">
        <button
          onClick={() => setTab('activity')}
          className={clsx(
            'flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
            tab === 'activity' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          )}
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Activity Log
        </button>
        <button
          onClick={() => setTab('uploads')}
          className={clsx(
            'flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
            tab === 'uploads' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          )}
        >
          <Paperclip className="h-3.5 w-3.5" />
          Project Uploads
        </button>
      </div>

      {/* ── Activity Log Tab ──────────────────────────────────────────── */}
      {tab === 'activity' && (
        <>
          <div className="flex flex-wrap gap-3 mb-6">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Item Type</label>
              <select
                value={workItemType}
                onChange={e => setWorkItemType(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {ITEM_TYPE_OPTS.map(v => (
                  <option key={v} value={v}>{v || 'All Types'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Actor Type</label>
              <select
                value={actorType}
                onChange={e => setActorType(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {ACTOR_TYPE_OPTS.map(v => (
                  <option key={v} value={v}>{v || 'All Actors'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Show</label>
              <select
                value={limit}
                onChange={e => setLimit(Number(e.target.value))}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {[50, 100, 200].map(v => (
                  <option key={v} value={v}>{v} entries</option>
                ))}
              </select>
            </div>
            <div className="ml-auto flex items-end">
              <span className="text-xs text-gray-400">{filtered.length} entries</span>
            </div>
          </div>

          {activityLoading ? (
            <div className="flex justify-center py-16"><Spinner size="lg" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">No audit entries found</div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-36">When</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actor</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Action</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">Type</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Change</th>
                    <th className="px-4 py-3 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map(a => {
                    const link = ITEM_LINK[a.work_item_type]?.(a.work_item_id)
                    return (
                      <tr
                        key={a.id}
                        className={clsx('hover:bg-gray-50 transition-colors', link && 'cursor-pointer')}
                        onClick={() => link && navigate(link)}
                      >
                        <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                          {formatRelative(a.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-gray-800 text-xs">
                              {a.actor?.full_name || a.actor?.email || 'System'}
                            </span>
                            {a.actor_type === 'claude_agent' && (
                              <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">agent</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', actionBadgeColor(a.action))}>
                            {a.action.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-gray-500 capitalize">{a.work_item_type}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">
                          {a.from_value && a.to_value ? (
                            <span>
                              <span className="font-mono bg-gray-100 px-1 rounded">{a.from_value}</span>
                              {' → '}
                              <span className="font-mono bg-gray-100 px-1 rounded">{a.to_value}</span>
                            </span>
                          ) : (a.to_value || a.from_value || '—')}
                        </td>
                        <td className="px-4 py-3">
                          {link && <ExternalLink className="h-3.5 w-3.5 text-gray-300 hover:text-gray-500" />}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── Uploads Tab ──────────────────────────────────────────────── */}
      {tab === 'uploads' && (
        <>
          <div className="flex flex-wrap gap-3 mb-6">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Project</label>
              <select
                value={projectId}
                onChange={e => setProjectId(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white min-w-[200px]"
              >
                <option value="">Select a project…</option>
                {(projects as any[]).map((p: any) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            {projectId && (
              <div className="ml-auto flex items-end">
                <span className="text-xs text-gray-400">{uploads.length} file{uploads.length !== 1 ? 's' : ''}</span>
              </div>
            )}
          </div>

          {!projectId ? (
            <div className="text-center py-16 text-gray-400 text-sm">Select a project to view uploaded documents</div>
          ) : uploadsLoading ? (
            <div className="flex justify-center py-16"><Spinner size="lg" /></div>
          ) : uploads.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">No documents uploaded for this project yet</div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">File</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-28">Type</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-36">Uploaded</th>
                    <th className="px-4 py-3 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {uploads.map(att => (
                    <tr key={att.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-gray-400 flex-shrink-0" />
                          <span className="text-gray-800 font-medium truncate max-w-xs">
                            {att.filename || att.id}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {att.attachment_type ? (
                          <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full capitalize">
                            {att.attachment_type}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                        {formatRelative(att.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={attachmentsApi.downloadUrl(att.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-gray-400 hover:text-blue-600 transition-colors"
                          title="Download"
                          onClick={e => e.stopPropagation()}
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
