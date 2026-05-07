'use client'

import { use } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ArrowLeft,
  Building2,
  User,
  Users,
  Calendar,
  Clock,
  AlertTriangle,
} from 'lucide-react'
import { mockCases, mockDocuments, mockRiskScore, mockContradictions, mockAnalysisProgress } from '@/lib/mock-data'
import { DocumentsTab } from '@/components/case/documents-tab'
import { AnalysisTab } from '@/components/case/analysis-tab'
import { RiskTab } from '@/components/case/risk-tab'
import { OverviewTab } from '@/components/case/overview-tab'
import type { CaseStatus, CasePriority } from '@/lib/types'
import { cn } from '@/lib/utils'

const entityTypeIcons = {
  company: Building2,
  individual: User,
  partnership_firm: Users,
}

const investigationTypeLabels = {
  pre_investment: 'Pre-Investment',
  vendor_onboarding: 'Vendor Onboarding',
  partner_due_diligence: 'Partner Due Diligence',
  regulatory_compliance: 'Regulatory Compliance',
}

const statusColors: Record<CaseStatus, string> = {
  active: 'bg-[oklch(0.7_0.17_145)]/20 text-[oklch(0.7_0.17_145)] border-[oklch(0.7_0.17_145)]/30',
  completed: 'bg-primary/20 text-primary border-primary/30',
  archived: 'bg-muted text-muted-foreground border-border',
}

const priorityColors: Record<CasePriority, string> = {
  critical: 'bg-destructive/20 text-destructive border-destructive/30',
  standard: 'bg-secondary text-muted-foreground border-border',
}

export default function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const caseItem = mockCases.find((c) => c.id === id)

  if (!caseItem) {
    notFound()
  }

  const EntityIcon = entityTypeIcons[caseItem.entityType]
  const documents = mockDocuments.filter((d) => d.caseId === id)
  const analysisProgress = mockAnalysisProgress[id]
  const riskScore = id === 'case_1' ? mockRiskScore : null
  const contradictions = id === 'case_1' ? mockContradictions : []

  const daysRemaining = Math.ceil(
    (caseItem.deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/cases">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <EntityIcon className="h-5 w-5" />
              </div>
              <h1 className="text-2xl font-bold text-foreground truncate">
                {caseItem.name}
              </h1>
              <Badge
                variant="outline"
                className={cn('shrink-0', statusColors[caseItem.status])}
              >
                {caseItem.status}
              </Badge>
              <Badge
                variant="outline"
                className={cn('shrink-0', priorityColors[caseItem.priority])}
              >
                {caseItem.priority === 'critical' && (
                  <AlertTriangle className="h-3 w-3 mr-1" />
                )}
                {caseItem.priority}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-1">{caseItem.targetEntityName}</p>
          </div>
        </div>

        {/* Meta info */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="text-xs">
              {investigationTypeLabels[caseItem.investigationType]}
            </Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            <span>
              Deadline: {caseItem.deadline.toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span
              className={cn(
                'font-medium',
                daysRemaining <= 7 && 'text-destructive',
                daysRemaining > 7 && daysRemaining <= 14 && 'text-[oklch(0.75_0.15_85)]'
              )}
            >
              ({daysRemaining > 0 ? `${daysRemaining} days left` : 'Overdue'})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            <span>
              Created: {caseItem.createdAt.toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        </div>
      </div>

      {/* High Risk Warning Banner */}
      {riskScore?.hasHighRiskFlag && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-destructive">
              HIGH RISK DETECTED — Senior review recommended before proceeding
            </p>
            <p className="text-sm text-destructive/80 mt-1">
              One or more risk dimensions scored 8 or above. Please review the risk assessment carefully.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-secondary">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">
            Documents ({documents.length})
          </TabsTrigger>
          <TabsTrigger value="analysis">AI Analysis</TabsTrigger>
          <TabsTrigger value="risk">Risk Assessment</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab
            caseItem={caseItem}
            documents={documents}
            riskScore={riskScore}
            contradictions={contradictions}
          />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentsTab documents={documents} caseId={id} />
        </TabsContent>

        <TabsContent value="analysis">
          <AnalysisTab caseId={id} analysisProgress={analysisProgress} />
        </TabsContent>

        <TabsContent value="risk">
          <RiskTab riskScore={riskScore} contradictions={contradictions} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
