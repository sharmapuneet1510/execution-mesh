import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { bugsApi } from '../../api/bugs'
import type { Bug } from '../../types/bug.types'
import StatusBadge from '../ui/StatusBadge'
import Button from '../ui/Button'
import { Bug as BugIcon, ExternalLink, Plus } from 'lucide-react'
import Spinner from '../ui/Spinner'
import { formatDate } from '../../utils/dateFormat'

interface LinkedBugsProps {
  storyId: string
  onCreateBug?: () => void
}

export default function LinkedBugs({ storyId, onCreateBug }: LinkedBugsProps) {
  const navigate = useNavigate()

  const { data: bugs = [], isLoading } = useQuery<Bug[]>({
    queryKey: ['bugs', 'story', storyId],
    queryFn: () => bugsApi.list({ story_id: storyId, limit: 50 }),
  })

  if (isLoading) {
    return <div className="flex justify-center py-8"><Spinner /></div>
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{bugs.length} bug{bugs.length !== 1 ? 's' : ''} linked to this story</p>
        {onCreateBug && (
          <Button variant="outline" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={onCreateBug}>
            Create Bug
          </Button>
        )}
      </div>

      {bugs.length === 0 ? (
        <div className="text-center py-10">
          <BugIcon className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-400">No bugs linked to this story</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
          {bugs.map(bug => (
            <div
              key={bug.id}
              className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer group"
              onClick={() => navigate(`/bugs/${bug.id}`)}
            >
              <BugIcon className="h-4 w-4 text-red-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{bug.title}</p>
                <p className="text-xs text-gray-400">{bug.key || bug.id.slice(0, 8)} &bull; {formatDate(bug.created_at)}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {bug.severity && <StatusBadge status={bug.severity} type="severity" />}
                <StatusBadge status={bug.status} />
                <ExternalLink className="h-3.5 w-3.5 text-gray-300 group-hover:text-gray-500 transition-colors" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
