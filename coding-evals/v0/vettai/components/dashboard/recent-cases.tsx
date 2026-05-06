'use client'

import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FolderKanban, Plus, Building2, User, Users, ArrowRight } from 'lucide-react'
import type { Case } from '@/lib/types'
import { cn } from '@/lib/utils'

interface RecentCasesProps {
  cases: Case[]
}

const entityTypeIcons = {
  company: Building2,
  individual: User,
  partnership_firm: Users,
}

const priorityColors = {
  critical: 'bg-destructive/20 text-destructive border-destructive/30',
  standard: 'bg-secondary text-muted-foreground border-border',
}

const investigationTypeLabels = {
  pre_investment: 'Pre-Investment',
  vendor_onboarding: 'Vendor Onboarding',
  partner_due_diligence: 'Partner DD',
  regulatory_compliance: 'Regulatory',
}

export function RecentCases({ cases }: RecentCasesProps) {
  const activeCases = cases.filter((c) => c.status === 'active').slice(0, 5)

  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg font-semibold">Active Cases</CardTitle>
        <Link href="/dashboard/cases">
          <Button variant="outline" size="sm" className="gap-1">
            <Plus className="h-4 w-4" />
            New Case
          </Button>
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">
        {activeCases.length === 0 ? (
          <div className="text-center py-8">
            <FolderKanban className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No active cases</p>
            <Link href="/dashboard/cases/new">
              <Button variant="link" size="sm" className="mt-2">
                Create your first case
              </Button>
            </Link>
          </div>
        ) : (
          activeCases.map((caseItem) => {
            const EntityIcon = entityTypeIcons[caseItem.entityType]
            return (
              <Link
                key={caseItem.id}
                href={`/dashboard/cases/${caseItem.id}`}
                className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors group"
              >
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <EntityIcon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-card-foreground truncate group-hover:text-primary transition-colors">
                      {caseItem.name}
                    </p>
                    <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {caseItem.targetEntityName}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge
                      variant="outline"
                      className={cn('text-xs', priorityColors[caseItem.priority])}
                    >
                      {caseItem.priority}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {investigationTypeLabels[caseItem.investigationType]}
                    </Badge>
                  </div>
                </div>
              </Link>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
