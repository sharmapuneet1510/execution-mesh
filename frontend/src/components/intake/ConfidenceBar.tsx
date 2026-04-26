// frontend/src/components/intake/ConfidenceBar.tsx
interface ConfidenceBarProps {
  score: number // 1-10
}

export default function ConfidenceBar({ score }: ConfidenceBarProps) {
  const pct = (score / 10) * 100
  const color =
    score >= 7 ? 'bg-green-500' :
    score >= 4 ? 'bg-amber-400' :
    'bg-red-500'

  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-400 w-6 text-right">{score}/10</span>
    </div>
  )
}
