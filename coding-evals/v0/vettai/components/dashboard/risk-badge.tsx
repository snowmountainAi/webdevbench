import { cn } from '@/lib/utils'

interface RiskBadgeProps {
  score: number
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
}

export function getRiskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
  if (score <= 3) return 'low'
  if (score <= 5) return 'medium'
  if (score <= 7) return 'high'
  return 'critical'
}

export function getRiskColor(level: 'low' | 'medium' | 'high' | 'critical') {
  const colors = {
    low: 'bg-[oklch(0.7_0.17_145)] text-[oklch(0.98_0_0)]',
    medium: 'bg-[oklch(0.75_0.15_85)] text-[oklch(0.15_0_0)]',
    high: 'bg-[oklch(0.7_0.18_45)] text-[oklch(0.15_0_0)]',
    critical: 'bg-[oklch(0.6_0.22_25)] text-[oklch(0.98_0_0)]',
  }
  return colors[level]
}

export function RiskBadge({ score, size = 'md', showLabel = true }: RiskBadgeProps) {
  const level = getRiskLevel(score)
  const labels = {
    low: 'Low Risk',
    medium: 'Medium Risk',
    high: 'High Risk',
    critical: 'Critical Risk',
  }

  const sizeClasses = {
    sm: 'h-6 w-6 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  }

  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          'rounded-lg font-bold flex items-center justify-center',
          getRiskColor(level),
          sizeClasses[size]
        )}
      >
        {score.toFixed(1)}
      </div>
      {showLabel && (
        <span className={cn(
          'font-medium',
          level === 'low' && 'text-[oklch(0.7_0.17_145)]',
          level === 'medium' && 'text-[oklch(0.75_0.15_85)]',
          level === 'high' && 'text-[oklch(0.7_0.18_45)]',
          level === 'critical' && 'text-[oklch(0.6_0.22_25)]'
        )}>
          {labels[level]}
        </span>
      )}
    </div>
  )
}
