import clsx from 'clsx'
import { getStatusColor, getPriorityColor, getSeverityColor, formatStatus } from '../../utils/statusColors'

interface StatusBadgeProps {
  status: string
  type?: 'status' | 'priority' | 'severity'
  className?: string
}

export default function StatusBadge({ status, type = 'status', className }: StatusBadgeProps) {
  let colorClass = ''
  if (type === 'priority') {
    colorClass = getPriorityColor(status)
  } else if (type === 'severity') {
    colorClass = getSeverityColor(status)
  } else {
    colorClass = getStatusColor(status)
  }

  return (
    <span
      className={clsx(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs',
        colorClass,
        className
      )}
    >
      {formatStatus(status)}
    </span>
  )
}
