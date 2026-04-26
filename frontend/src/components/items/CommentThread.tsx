import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { commentsApi } from '../../api/comments'
import type { Comment } from '../../types/common.types'
import { formatRelative } from '../../utils/dateFormat'
import { Bot, Send, User } from 'lucide-react'
import Spinner from '../ui/Spinner'
import clsx from 'clsx'

interface CommentThreadProps {
  itemType: string
  itemId: string
}

function CommentItem({ comment }: { comment: Comment }) {
  const isAI = comment.is_ai_generated
  return (
    <div className={clsx('flex gap-3 p-3 rounded-lg', isAI ? 'bg-indigo-50' : 'bg-white')}>
      <div className={clsx(
        'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold',
        isAI ? 'bg-indigo-200 text-indigo-700' : 'bg-gray-200 text-gray-700'
      )}>
        {isAI ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-gray-900">
            {isAI ? 'AI Assistant' : comment.author?.full_name || 'Unknown'}
          </span>
          {isAI && (
            <span className="text-xs bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full font-medium">
              AI
            </span>
          )}
          <span className="text-xs text-gray-400">{formatRelative(comment.created_at)}</span>
        </div>
        <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{comment.content}</p>
      </div>
    </div>
  )
}

export default function CommentThread({ itemType, itemId }: CommentThreadProps) {
  const [newComment, setNewComment] = useState('')
  const queryClient = useQueryClient()

  const { data: comments = [], isLoading } = useQuery<Comment[]>({
    queryKey: ['comments', itemType, itemId],
    queryFn: () => commentsApi.list(itemType, itemId),
  })

  const addMutation = useMutation({
    mutationFn: (content: string) => commentsApi.create(itemType, itemId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', itemType, itemId] })
      setNewComment('')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return
    addMutation.mutate(newComment.trim())
  }

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : comments.length === 0 ? (
        <p className="text-center text-sm text-gray-400 py-8">No comments yet. Be the first to comment.</p>
      ) : (
        <div className="space-y-2">
          {comments.map(comment => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="border border-gray-200 rounded-lg overflow-hidden">
        <textarea
          value={newComment}
          onChange={e => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          rows={3}
          className="w-full px-3 py-2 text-sm text-gray-700 placeholder-gray-400 border-none focus:outline-none resize-none"
        />
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-t border-gray-200">
          <p className="text-xs text-gray-400">
            {newComment.length}/2000 chars
          </p>
          <button
            type="submit"
            disabled={!newComment.trim() || addMutation.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium rounded-md transition-colors"
          >
            {addMutation.isPending ? <Spinner size="sm" className="text-white" /> : <Send className="h-3.5 w-3.5" />}
            Post
          </button>
        </div>
      </form>
    </div>
  )
}
