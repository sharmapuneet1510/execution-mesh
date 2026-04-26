import { useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bugsApi } from '../../api/bugs'
import { projectsApi } from '../../api/projects'
import { storiesApi } from '../../api/stories'
import Button from '../../components/ui/Button'
import { useToast } from '../../hooks/useToast'

export default function BugFormPage() {
  const { bugId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const isEdit = Boolean(bugId)

  const { data: bug } = useQuery({ queryKey: ['bug', bugId], queryFn: () => bugsApi.get(bugId!), enabled: isEdit })
  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: () => projectsApi.list() })

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<any>({
    defaultValues: { severity: 'major', priority: 'medium', project_id: searchParams.get('project_id') || '', story_id: searchParams.get('story_id') || '' }
  })

  const projectId = watch('project_id')
  const { data: stories = [] } = useQuery({ queryKey: ['stories', { project_id: projectId }], queryFn: () => storiesApi.list({ project_id: projectId }), enabled: Boolean(projectId) })

  useEffect(() => {
    if (bug) reset({
      project_id: bug.project_id, story_id: bug.story_id || '',
      title: bug.title, description: bug.description || '',
      steps_to_reproduce: bug.steps_to_reproduce || '',
      expected_result: bug.expected_result || '', actual_result: bug.actual_result || '',
      severity: bug.severity || 'major', priority: bug.priority || 'medium',
      environment: bug.environment || '', module: bug.module || '',
      repo: bug.repo || '', notes: bug.notes || '',
    })
  }, [bug])

  const mutation = useMutation({
    mutationFn: (data: any) => isEdit ? bugsApi.update(bugId!, data) : bugsApi.create(data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['bugs'] })
      showToast(`Bug ${isEdit ? 'updated' : 'reported'}`, 'success')
      navigate(`/bugs/${result.id}`)
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to save', 'error'),
  })

  const textareaField = (name: string, label: string, rows = 3) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <textarea {...register(name)} rows={rows} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </div>
  )

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{isEdit ? 'Edit Bug' : 'Report Bug'}</h1>
      <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Project *</label>
            <select {...register('project_id', { required: 'Required' })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Select project...</option>
              {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Linked Story (optional)</label>
            <select {...register('story_id')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">None</option>
              {stories.map((s: any) => <option key={s.id} value={s.id}>{s.business_title}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
          <input {...register('title', { required: 'Title required' })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Brief description of the bug" />
          {errors.title && <p className="text-red-500 text-xs mt-1">{(errors.title as any).message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
            <select {...register('severity')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {['critical','major','minor','trivial'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
            <select {...register('priority')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {['critical','high','medium','low'].map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>

        {textareaField('description', 'Description')}
        {textareaField('steps_to_reproduce', 'Steps to Reproduce', 4)}
        {textareaField('expected_result', 'Expected Result', 2)}
        {textareaField('actual_result', 'Actual Result', 2)}

        <div className="grid grid-cols-3 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Environment</label><input {...register('environment')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. staging" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Module</label><input {...register('module')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Repository</label><input {...register('repo')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
        </div>

        {textareaField('notes', 'Notes', 2)}

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={mutation.isPending}>{isEdit ? 'Save Changes' : 'Report Bug'}</Button>
          <Button variant="secondary" type="button" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </div>
  )
}
