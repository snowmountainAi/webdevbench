'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FileText, AlertCircle, TrendingUp, Calendar } from 'lucide-react'
import { RiskBadge, getRiskLevel } from '@/components/dashboard/risk-badge'
import type { Case, Document, RiskScore, Contradiction } from '@/lib/types'
import { cn } from '@/lib/utils'

interface OverviewTabProps {
  caseItem: Case
  documents: Document[]
  riskScore: RiskScore | null
  contradictions: Contradiction[]
}

export function OverviewTab({ caseItem, documents, riskScore, contradictions }: OverviewTabProps) {
  const extractedDocs = documents.filter((d) => d.status === 'extracted')
  const processingDocs = documents.filter((d) => d.status === 'processing')
  const unreliableDocs = documents.filter((d) => d.status === 'ocr_unreliable')

  const criticalContradictions = contradictions.filter((c) => c.severity === 'critical')
  const moderateContradictions = contradictions.filter((c) => c.severity === 'moderate')

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content */}
      <div className="lg:col-span-2 space-y-6">
        {/* Notes */}
        {caseItem.notes && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Case Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {caseItem.notes}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Risk Summary */}
        {riskScore && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Risk Assessment Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6 mb-6">
                <RiskBadge score={riskScore.compositeScore} size="lg" />
                <div className="text-sm text-muted-foreground">
                  Composite score based on weighted analysis of financial, regulatory, reputation, and operational risks.
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Financial', value: riskScore.financialRisk },
                  { label: 'Regulatory', value: riskScore.regulatoryRisk },
                  { label: 'Reputation', value: riskScore.reputationRisk },
                  { label: 'Operational', value: riskScore.operationalRisk },
                ].map((item) => {
                  const level = getRiskLevel(item.value)
                  return (
                    <div key={item.label} className="text-center">
                      <div
                        className={cn(
                          'text-2xl font-bold',
                          level === 'low' && 'text-[oklch(0.7_0.17_145)]',
                          level === 'medium' && 'text-[oklch(0.75_0.15_85)]',
                          level === 'high' && 'text-[oklch(0.7_0.18_45)]',
                          level === 'critical' && 'text-destructive'
                        )}
                      >
                        {item.value}/10
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Contradictions Preview */}
        {contradictions.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Contradictions Found
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {contradictions.slice(0, 3).map((contradiction) => (
                <div
                  key={contradiction.id}
                  className="p-3 rounded-lg bg-secondary/50 border border-border"
                >
                  <div className="flex items-start gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        'shrink-0 text-xs',
                        contradiction.severity === 'critical' &&
                          'bg-destructive/20 text-destructive border-destructive/30',
                        contradiction.severity === 'moderate' &&
                          'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
                        contradiction.severity === 'minor' &&
                          'bg-muted text-muted-foreground border-border'
                      )}
                    >
                      {contradiction.severity}
                    </Badge>
                    <p className="text-sm text-card-foreground">
                      {contradiction.description}
                    </p>
                  </div>
                </div>
              ))}
              {contradictions.length > 3 && (
                <p className="text-xs text-muted-foreground text-center pt-2">
                  +{contradictions.length - 3} more contradictions
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        {/* Document Summary */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Documents
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total</span>
              <span className="font-medium">{documents.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Extracted</span>
              <span className="font-medium text-[oklch(0.7_0.17_145)]">
                {extractedDocs.length}
              </span>
            </div>
            {processingDocs.length > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Processing</span>
                <span className="font-medium text-primary">{processingDocs.length}</span>
              </div>
            )}
            {unreliableDocs.length > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Needs Review</span>
                <span className="font-medium text-[oklch(0.75_0.15_85)]">
                  {unreliableDocs.length}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Quick Stats</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Critical Issues
              </span>
              <span
                className={cn(
                  'font-medium',
                  criticalContradictions.length > 0 && 'text-destructive'
                )}
              >
                {criticalContradictions.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Moderate Issues</span>
              <span
                className={cn(
                  'font-medium',
                  moderateContradictions.length > 0 && 'text-[oklch(0.75_0.15_85)]'
                )}
              >
                {moderateContradictions.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Last Updated
              </span>
              <span className="font-medium text-sm">
                {caseItem.updatedAt.toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
