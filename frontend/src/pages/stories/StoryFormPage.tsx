import { useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { storiesApi } from '../../api/stories'
import { projectsApi } from '../../api/projects'
import { epicsApi } from '../../api/epics'
import Button from '../../components/ui/Button'
import { useToast } from '../../hooks/useToast'

const PRIORITIES = ['critical', 'high', 'medium', 'low']
const CRITICALITIES = ['critical', 'high', 'medium', 'low']

export default function StoryFormPage() {
  const { storyId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const isEdit = Boolean(storyId)

  const { data: story } = useQuery({ queryKey: ['story', storyId], queryFn: () => storiesApi.get(storyId!), enabled: isEdit })
  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: () => projectsApi.list() })

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<any>({
    defaultValues: { priority: 'medium', criticality: 'medium', project_id: searchParams.get('project_id') || '' }
  })

  const projectId = watch('project_id')
  const { data: epics = [] } = useQuery({ queryKey: ['epics', { project_id: projectId }], queryFn: () => epicsApi.list({ project_id: projectId }), enabled: Boolean(projectId) })

  useEffect(() => {
    if (story) reset({
      project_id: story.project_id, epic_id: story.epic_id || '',
      business_title: story.business_title, business_summary: story.business_summary || '',
      business_objective: story.business_objective || '', business_description: story.business_description || '',
      business_actor: story.business_actor || '', business_value: story.business_value || '',
      business_acceptance_criteria: story.business_acceptance_criteria || '',
      business_rules: story.business_rules || '', business_notes: story.business_notes || '',
      priority: story.priority || 'medium', criticality: story.criticality || 'medium',
    })
  }, [story])

  const mutation = useMutation({
    mutationFn: (data: any) => isEdit ? storiesApi.update(storyId!, data) : storiesApi.create(data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['stories'] })
      showToast(`Story ${isEdit ? 'updated' : 'created'}`, 'success')
      navigate(`/stories/${result.id}`)
    },
    onError: (err: any) => showToast(err?.response?.data?.detail || 'Failed to save', 'error'),
  })

  const field = (name: string, label: string, required = false, hint?: string) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}{required && ' *'}</label>
      {hint && <p className="text-xs text-gray-400 mb-1">{hint}</p>}
      <textarea {...register(name, required ? { required: `${label} is required` } : {})} rows={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      {errors[name] && <p className="text-red-500 text-xs mt-1">{(errors[name] as any).message}</p>}
    </div>
  )

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{isEdit ? 'Edit Story' : 'New Story'}</h1>
      <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-6">

        {/* Project & Epic */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Project *</label>
            <select {...register('project_id', { required: 'Project is required' })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Select project...</option>
              {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {errors.project_id && <p className="text-red-500 text-xs mt-1">{(errors.project_id as any).message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Epic (optional)</label>
            <select {...register('epic_id')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">No epic</option>
              {epics.map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Business Title *</label>
          <input {...register('business_title', { required: 'Title is required' })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="As a user, I want to..." />
          {errors.business_title && <p className="text-red-500 text-xs mt-1">{(errors.business_title as any).message}</p>}
        </div>

        {/* Priority & Criticality */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
            <select {...register('priority')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Criticality</label>
            <select {...register('criticality')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {CRITICALITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-4">
          <h2 className="text-base font-semibold text-gray-800 mb-4">Business Requirement (Part A)</h2>
          <div className="space-y-4">
            {field('business_summary', 'Summary')}
            {field('business_objective', 'Objective')}
            {field('business_description', 'Description')}
            {field('business_actor', 'Actor / User Persona')}
            {field('business_value', 'Business Value')}
            {field('business_acceptance_criteria', 'Acceptance Criteria')}
            {field('business_rules', 'Business Rules')}
            {field('business_notes', 'Notes')}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={mutation.isPending}>{isEdit ? 'Save Changes' : 'Create Story'}</Button>
          <Button variant="secondary" type="button" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </div>
  )
}
