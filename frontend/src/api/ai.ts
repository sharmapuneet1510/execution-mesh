import apiClient from './client'
import type { TechnicalTranslation } from '../types/story.types'

export const aiApi = {
  generateTechTranslation: (storyId: string) =>
    apiClient.post<TechnicalTranslation>(`/api/ai/stories/${storyId}/technical-translation/generate`).then(r => r.data),
  generateTechnicalTranslation: (storyId: string) =>
    apiClient.post<TechnicalTranslation>(`/api/ai/stories/${storyId}/technical-translation/generate`).then(r => r.data),
  suggestTestCases: (storyId: string) =>
    apiClient.post<{ test_cases: string[] }>(`/api/ai/stories/${storyId}/suggest-test-cases`).then(r => r.data),
  suggestSubtasks: (storyId: string) =>
    apiClient.post<{ subtasks: Array<{ title: string; description: string }> }>(
      `/api/ai/stories/${storyId}/suggest-subtasks`
    ).then(r => r.data),
}
