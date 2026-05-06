'use client'

import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Calendar, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Deadline {
  caseId: string
  caseName: string
  deadline: Date
  daysRemaining: number
}

interface UpcomingDeadlinesProps {
  deadlines: Deadline[]
}

export function UpcomingDeadlines({ deadlines }: UpcomingDeadlinesProps) {
  const getUrgencyClass = (days: number) => {
    if (days <= 7) return 'text-destructive border-destructive/30 bg-destructive/10'
    if (days <= 14) return 'text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30 bg-[oklch(0.75_0.15_85)]/10'
    return 'text-muted-foreground border-border bg-secondary'
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg font-semibold">Upcoming Deadlines</CardTitle>
        <Calendar className="h-5 w-5 text-muted-foreground" />
      </CardHeader>
      <CardContent className="space-y-3">
        {deadlines.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No upcoming deadlines
          </p>
        ) : (
          deadlines.map((item) => (
            <Link
              key={item.caseId}
              href={`/dashboard/cases/${item.caseId}`}
              className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors group"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-card-foreground truncate group-hover:text-primary transition-colors">
                  {item.caseName}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {item.deadline.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <div className="flex items-center gap-2 ml-3">
                <Badge
                  variant="outline"
                  className={cn('text-xs font-medium', getUrgencyClass(item.daysRemaining))}
                >
                  {item.daysRemaining}d
                </Badge>
                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  )
}
