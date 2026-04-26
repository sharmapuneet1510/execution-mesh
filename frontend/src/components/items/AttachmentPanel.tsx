import { useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Paperclip, Upload, Trash2, FileText, Image, File } from 'lucide-react'
import { attachmentsApi, type Attachment } from '../../api/attachments'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/dateFormat'
import Spinner from '../ui/Spinner'

interface Props {
  itemId: string
  itemType: string
}

function FileIcon({ filename }: { filename: string | null }) {
  if (!filename) return <File className="h-4 w-4 text-gray-400" />
  const ext = filename.split('.').pop()?.toLowerCase()
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext ?? '')) return <Image className="h-4 w-4 text-blue-400" />
  if (ext === 'pdf') return <FileText className="h-4 w-4 text-red-400" />
  return <File className="h-4 w-4 text-gray-400" />
}

export default function AttachmentPanel({ itemId, itemType }: Props) {
  const qc = useQueryClient()
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const { data: attachments = [], isLoading } = useQuery({
    queryKey: ['attachments', itemId, itemType],
    queryFn: () => attachmentsApi.list(itemId, itemType),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => attachmentsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attachments', itemId, itemType] })
      showToast('Attachment deleted', 'success')
    },
    onError: () => showToast('Failed to delete attachment', 'error'),
  })

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      await attachmentsApi.upload(itemId, itemType, file)
      qc.invalidateQueries({ queryKey: ['attachments', itemId, itemType] })
      showToast('File uploaded', 'success')
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Upload failed', 'error')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  if (isLoading) return <div className="flex justify-center py-8"><Spinner /></div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Paperclip className="h-4 w-4" />
          <span className="font-medium">{attachments.length} attachment{attachments.length !== 1 ? 's' : ''}</span>
        </div>
        <div>
          <input ref={inputRef} type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.md,.docx,.xlsx,.zip" />
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {uploading ? <Spinner size="sm" /> : <Upload className="h-3.5 w-3.5" />}
            Upload File
          </button>
        </div>
      </div>

      {attachments.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl">
          <Paperclip className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500 font-medium">No attachments yet</p>
          <p className="text-xs text-gray-400 mt-1">Upload requirements docs, screenshots, or test evidence</p>
          <button
            onClick={() => inputRef.current?.click()}
            className="mt-4 text-xs text-blue-600 hover:underline"
          >
            Choose a file to upload
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {(attachments as Attachment[]).map(a => (
            <div key={a.id} className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 hover:bg-gray-100 transition-colors">
              <div className="flex items-center gap-2 min-w-0">
                <FileIcon filename={a.filename} />
                <div className="min-w-0">
                  <a
                    href={attachmentsApi.downloadUrl(a.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-gray-900 hover:text-blue-600 truncate block"
                  >
                    {a.filename || 'Unnamed file'}
                  </a>
                  <span className="text-xs text-gray-400">{formatDate(a.created_at)}{a.attachment_type ? ` · ${a.attachment_type}` : ''}</span>
                </div>
              </div>
              <button
                onClick={() => deleteMutation.mutate(a.id)}
                disabled={deleteMutation.isPending}
                className="text-gray-400 hover:text-red-500 transition-colors p-1 flex-shrink-0"
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
