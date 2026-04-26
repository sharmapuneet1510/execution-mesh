import React, { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { aiApi } from '../../api/ai'
import { Sparkles, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import Button from '../ui/Button'
import clsx from 'clsx'

interface AIPanelProps {
  storyId: string
  onTranslationGenerated?: () => void
}

export default function AIPanel({ storyId, onTranslationGenerated }: AIPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const [testCases, setTestCases] = useState<string[]>([])
  const queryClient = useQueryClient()

  const generateMutation = useMutation({
    mutationFn: () => aiApi.generateTechTranslation(storyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['story', storyId] })
      onTranslationGenerated?.()
    },
  })

  const testCaseMutation = useMutation({
    mutationFn: () => aiApi.suggestTestCases(storyId),
    onSuccess: (data) => {
      setTestCases(data.test_cases)
      setExpanded(true)
    },
  })

  return (
    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-4 w-4 text-indigo-600" />
        <span className="text-sm font-semibold text-indigo-800">AI Assistant</span>
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        <Button
          size="sm"
          variant="primary"
          loading={generateMutation.isPending}
          onClick={() => generateMutation.mutate()}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          Generate Technical Translation
        </Button>
        <Button
          size="sm"
          variant="outline"
          loading={testCaseMutation.isPending}
          onClick={() => testCaseMutation.mutate()}
        >
          Suggest Test Cases
        </Button>
      </div>

      {generateMutation.isError && (
        <p className="text-xs text-red-600 mb-2">
          Failed to generate translation. Please try again.
        </p>
      )}

      {generateMutation.isSuccess && (
        <p className="text-xs text-green-700 mb-2 font-medium">
          Technical translation generated successfully.
        </p>
      )}

      {testCases.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded(v => !v)}
            className="flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-800 transition-colors"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {testCases.length} suggested test cases
          </button>
          {expanded && (
            <ul className="mt-2 space-y-1.5">
              {testCases.map((tc, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                  <span className="flex-shrink-0 w-4 h-4 bg-indigo-200 text-indigo-700 rounded-full flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <span>{tc}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
