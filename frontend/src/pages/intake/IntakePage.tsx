// frontend/src/pages/intake/IntakePage.tsx
import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Brain } from 'lucide-react'
import IntakeFormStep from './IntakeFormStep'
import IntakeReviewStep from './IntakeReviewStep'
import { intakeApi } from '../../api/intake'
import type { IntakeAnalyseResponse, IntakeCreateItem, CreatedItemRef } from '../../api/intake'
import { usersApi } from '../../api/users'
import { useToast } from '../../hooks/useToast'

type Step = 'form' | 'review'

interface FormData {
  projectId: string
  requirements: string
  assigneeIds: string[]
}

export default function IntakePage() {
  const { showToast } = useToast()
  const [step, setStep] = useState<Step>('form')
  const [formData, setFormData] = useState<FormData | null>(null)
  const [analysisResult, setAnalysisResult] = useState<IntakeAnalyseResponse | null>(null)
  const [created, setCreated] = useState<CreatedItemRef[]>([])

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
  })

  const humanUsers = (users as any[]).filter((u: any) => u.role?.name !== 'claude_agent')

  const analyseMutation = useMutation({
    mutationFn: (data: FormData) =>
      intakeApi.analyse({
        project_id: data.projectId,
        requirements: data.requirements,
        assignee_ids: data.assigneeIds,
      }),
    onSuccess: (result) => {
      setAnalysisResult(result)
      setStep('review')
    },
    onError: (err: any) => {
      showToast(err?.response?.data?.detail || 'Failed to analyse requirements', 'error')
    },
  })

  const createMutation = useMutation({
    mutationFn: (items: IntakeCreateItem[]) =>
      intakeApi.create(formData!.projectId, items),
    onSuccess: (result) => {
      setCreated(result.created)
      if (result.failed.length > 0) {
        showToast(`${result.failed.length} items failed to create`, 'error')
      } else {
        showToast(`${result.created.length} items created successfully`, 'success')
      }
    },
    onError: (err: any) => {
      showToast(err?.response?.data?.detail || 'Failed to create items', 'error')
    },
  })

  function handleFormSubmit(data: FormData) {
    setFormData(data)
    analyseMutation.mutate(data)
  }

  function handleBack() {
    setStep('form')
    setAnalysisResult(null)
    setCreated([])
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="bg-red-600 p-2 rounded-xl">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">AI Requirements Intake</h1>
        </div>
        <p className="text-sm text-gray-500 ml-12">
          Paste requirements and Ollama will break them into epics, stories, tasks and bugs.
        </p>
      </div>

      {/* Step progress */}
      <div className="flex items-center gap-2 mb-8">
        {['Input', 'Review'].map((label, i) => {
          const isActive = (i === 0 && step === 'form') || (i === 1 && step === 'review')
          const isDone = i === 0 && step === 'review'
          return (
            <div key={label} className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isActive ? 'bg-red-600 text-white' :
                isDone ? 'bg-red-100 text-red-600' :
                'bg-gray-100 text-gray-400'
              }`}>
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  isActive ? 'bg-white text-red-600' :
                  isDone ? 'bg-red-200 text-red-700' :
                  'bg-gray-200 text-gray-500'
                }`}>
                  {i + 1}
                </span>
                {label}
              </div>
              {i < 1 && <div className={`h-px w-6 ${step === 'review' ? 'bg-red-300' : 'bg-gray-200'}`} />}
            </div>
          )
        })}
      </div>

      {/* Step content */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        {step === 'form' && (
          <IntakeFormStep
            onSubmit={handleFormSubmit}
            loading={analyseMutation.isPending}
          />
        )}
        {step === 'review' && analysisResult && (
          <IntakeReviewStep
            response={analysisResult}
            users={humanUsers}
            onConfirm={items => createMutation.mutate(items)}
            onBack={handleBack}
            loading={createMutation.isPending}
            created={created}
          />
        )}
      </div>
    </div>
  )
}
