'use client'

import { use } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  ArrowLeft,
  Download,
  Printer,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Info,
  FileText,
  Shield,
  TrendingUp,
  AlertCircle,
  MessageSquare,
  History,
} from 'lucide-react'
import { mockReport, mockCases, mockRiskScore } from '@/lib/mock-data'
import { RiskBadge } from '@/components/dashboard/risk-badge'
import type { ReportStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

const statusConfig: Record<
  ReportStatus,
  { icon: React.ElementType; label: string; color: string }
> = {
  draft: {
    icon: Clock,
    label: 'Draft',
    color: 'bg-muted text-muted-foreground border-border',
  },
  pending_review: {
    icon: AlertTriangle,
    label: 'Pending Review',
    color: 'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
  },
  approved: {
    icon: CheckCircle,
    label: 'Approved',
    color: 'bg-[oklch(0.7_0.17_145)]/20 text-[oklch(0.7_0.17_145)] border-[oklch(0.7_0.17_145)]/30',
  },
  rejected: {
    icon: XCircle,
    label: 'Rejected',
    color: 'bg-destructive/20 text-destructive border-destructive/30',
  },
}

const recommendationConfig = {
  proceed: {
    label: 'Proceed',
    color: 'bg-[oklch(0.7_0.17_145)]/20 text-[oklch(0.7_0.17_145)] border-[oklch(0.7_0.17_145)]/30',
    icon: CheckCircle,
  },
  proceed_with_conditions: {
    label: 'Proceed with Conditions',
    color: 'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
    icon: AlertTriangle,
  },
  do_not_proceed: {
    label: 'Do Not Proceed',
    color: 'bg-destructive/20 text-destructive border-destructive/30',
    icon: XCircle,
  },
}

function ReportSection({
  title,
  icon: Icon,
  content,
  confidence,
}: {
  title: string
  icon: React.ElementType
  content: string
  confidence?: 'high' | 'medium' | 'low'
}) {
  const confidenceColors = {
    high: 'bg-[oklch(0.7_0.17_145)]/20 text-[oklch(0.7_0.17_145)] border-[oklch(0.7_0.17_145)]/30',
    medium: 'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
    low: 'bg-destructive/20 text-destructive border-destructive/30',
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Icon className="h-4 w-4" />
            {title}
          </CardTitle>
          {confidence && (
            <Badge variant="outline" className={cn('text-xs', confidenceColors[confidence])}>
              {confidence} confidence
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-card-foreground whitespace-pre-wrap leading-relaxed">
          {content}
        </p>
      </CardContent>
    </Card>
  )
}

export default function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)

  // For demo, always use mockReport
  const report = mockReport
  const caseItem = mockCases.find((c) => c.id === report.caseId)

  if (!report || !caseItem) {
    notFound()
  }

  const config = statusConfig[report.status]
  const StatusIcon = config.icon
  const recConfig = recommendationConfig[report.recommendation]
  const RecIcon = recConfig.icon

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/reports">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-foreground">
                Due Diligence Report
              </h1>
              <Badge variant="outline" className="text-xs">
                v{report.version}
              </Badge>
              <Badge variant="outline" className={cn('text-xs gap-1', config.color)}>
                <StatusIcon className="h-3 w-3" />
                {config.label}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-1">{caseItem.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm">
              <History className="h-4 w-4 mr-2" />
              Version History
            </Button>
            <Button variant="outline" size="sm">
              <Printer className="h-4 w-4 mr-2" />
              Print
            </Button>
            <Button size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export PDF
            </Button>
          </div>
        </div>
      </div>

      {/* AI Generated Banner */}
      <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-primary">
            AI-Generated Report — Independently Verify Before Acting
          </p>
          <p className="text-muted-foreground mt-1">
            This report was generated by VettAI&apos;s analysis pipeline. All findings and recommendations 
            should be independently verified by qualified professionals before making investment decisions.
          </p>
        </div>
      </div>

      {/* Recommendation Banner */}
      <Card className={cn('border-2', recConfig.color.replace('bg-', 'border-').replace('/20', '/40'))}>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className={cn('rounded-full p-3', recConfig.color)}>
              <RecIcon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">AI Recommendation</p>
              <p className="text-2xl font-bold text-card-foreground">{recConfig.label}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Risk Score Summary */}
      {mockRiskScore && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Risk Assessment Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <RiskBadge score={mockRiskScore.compositeScore} size="lg" />
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <div className="text-xl font-bold text-card-foreground">
                    {mockRiskScore.financialRisk}/10
                  </div>
                  <p className="text-xs text-muted-foreground">Financial</p>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-card-foreground">
                    {mockRiskScore.regulatoryRisk}/10
                  </div>
                  <p className="text-xs text-muted-foreground">Regulatory</p>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-card-foreground">
                    {mockRiskScore.reputationRisk}/10
                  </div>
                  <p className="text-xs text-muted-foreground">Reputation</p>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-card-foreground">
                    {mockRiskScore.operationalRisk}/10
                  </div>
                  <p className="text-xs text-muted-foreground">Operational</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Separator />

      {/* Report Content */}
      <div className="space-y-6">
        <ReportSection
          title="Executive Summary"
          icon={FileText}
          content={report.executiveSummary}
          confidence="high"
        />

        <ReportSection
          title="Entity Profile"
          icon={FileText}
          content={report.entityProfile}
          confidence="high"
        />

        <ReportSection
          title="Financial Analysis"
          icon={TrendingUp}
          content={report.financialAnalysis}
          confidence="high"
        />

        <ReportSection
          title="Risk Assessment"
          icon={Shield}
          content={report.riskAssessment}
          confidence="high"
        />

        <ReportSection
          title="Contradictions & Red Flags"
          icon={AlertCircle}
          content={report.contradictionsAndRedFlags}
          confidence="medium"
        />

        {/* Appendix */}
        <Card className="bg-secondary/30 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Appendix</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground italic">
              {report.appendix}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      {report.status === 'draft' && (
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-card-foreground">Ready for Review</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Submit this report for approval by a Lead Analyst
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Add Annotation
                </Button>
                <Button>Submit for Approval</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {report.status === 'approved' && report.approvedBy && (
        <Card className="bg-[oklch(0.7_0.17_145)]/5 border-[oklch(0.7_0.17_145)]/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-[oklch(0.7_0.17_145)]" />
              <div>
                <p className="font-medium text-[oklch(0.7_0.17_145)]">Report Approved</p>
                <p className="text-sm text-muted-foreground">
                  Approved on{' '}
                  {report.approvedAt?.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground py-6 border-t border-border">
        <p>
          Report generated by VettAI on{' '}
          {report.createdAt.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
        <p className="mt-1">Page 1 of 1 | Version {report.version}</p>
      </div>
    </div>
  )
}
