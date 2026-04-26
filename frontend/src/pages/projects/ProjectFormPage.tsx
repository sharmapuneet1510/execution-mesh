import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { projectsApi } from '../../api/projects'
import Button from '../../components/ui/Button'
import { useToast } from '../../hooks/useToast'

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  key: z.string().min(2, 'Key must be at least 2 chars').max(20).toUpperCase(),
  description: z.string().optional(),
})

type FormData = z.infer<typeof schema>

export default function ProjectFormPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { showToast } = useToast()
  const isEdit = Boolean(projectId)

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: isEdit,
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  useEffect(() => {
    if (project) reset({ name: project.name, key: project.key, description: project.description || '' })
  }, [project])

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      isEdit ? projectsApi.update(projectId!, data) : projectsApi.create(data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      showToast(`Project ${isEdit ? 'updated' : 'created'}`, 'success')
      navigate(`/projects/${result.id}`)
    },
    onError: () => showToast('Failed to save project', 'error'),
  })

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{isEdit ? 'Edit Project' : 'New Project'}</h1>
      <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Project Name *</label>
          <input {...register('name')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. ExecPlane Platform" />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Project Key *</label>
          <input {...register('key')} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. EXECP" />
          {errors.key && <p className="text-red-500 text-xs mt-1">{errors.key.message}</p>}
          <p className="text-xs text-gray-400 mt-1">Short uppercase key used to prefix work item IDs</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea {...register('description')} rows={4} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Describe this project..." />
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={mutation.isPending}>
            {isEdit ? 'Save Changes' : 'Create Project'}
          </Button>
          <Button variant="secondary" type="button" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </div>
  )
}
