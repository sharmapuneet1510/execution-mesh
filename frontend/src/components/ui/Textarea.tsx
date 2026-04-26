import React from 'react'
import clsx from 'clsx'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  helperText?: string
}

export default function Textarea({ label, error, helperText, className, id, ...props }: TextareaProps) {
  const textareaId = id || label?.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={textareaId} className="block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={4}
        className={clsx(
          'block w-full rounded-lg border text-sm px-3 py-2 transition focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y',
          error
            ? 'border-red-300 text-red-900 placeholder-red-300 bg-red-50'
            : 'border-gray-300 text-gray-900 placeholder-gray-400 bg-white',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      {helperText && !error && <p className="text-xs text-gray-500">{helperText}</p>}
    </div>
  )
}
