'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  TrendingUp,
  Shield,
  AlertTriangle,
  FileText,
  ChevronRight,
  Info,
  BarChart3,
  Clock,
} from 'lucide-react'
import { RiskBadge, getRiskLevel, getRiskColor } from '@/components/dashboard/risk-badge'
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Cell } from 'recharts'
import type { RiskScore, Contradiction, ConfidenceLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

interface RiskTabProps {
  riskScore: RiskScore | null
  contradictions: Contradiction[]
}

const confidenceColors: Record<ConfidenceLevel, string> = {
  high: 'bg-[oklch(0.7_0.17_145)]/20 text-[oklch(0.7_0.17_145)] border-[oklch(0.7_0.17_145)]/30',
  medium: 'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
  low: 'bg-destructive/20 text-destructive border-destructive/30',
}

function RiskDimensionCard({
  dimension,
  score,
  reasoning,
  evidence,
  confidence,
}: {
  dimension: string
  score: number
  reasoning: string
  evidence: string[]
  confidence: ConfidenceLevel
}) {
  const level = getRiskLevel(score)

  return (
    <Card className="bg-card border-border">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'h-12 w-12 rounded-lg flex items-center justify-center font-bold text-lg',
                getRiskColor(level)
              )}
            >
              {score}
            </div>
            <div>
              <h3 className="font-medium text-card-foreground">{dimension} Risk</h3>
              <Badge variant="outline" className={cn('text-xs mt-1', confidenceColors[confidence])}>
                {confidence} confidence
              </Badge>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
              Reasoning
            </p>
            <p className="text-sm text-card-foreground">{reasoning}</p>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Supporting Evidence
            </p>
            <div className="space-y-1">
              {evidence.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 text-sm text-muted-foreground"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ContradictionCard({ contradiction }: { contradiction: Contradiction }) {
  const severityColors = {
    critical: 'bg-destructive/20 text-destructive border-destructive/30',
    moderate: 'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
    minor: 'bg-muted text-muted-foreground border-border',
  }

  return (
    <Card className="bg-card border-border">
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className={cn(
              'h-5 w-5 shrink-0 mt-0.5',
              contradiction.severity === 'critical' && 'text-destructive',
              contradiction.severity === 'moderate' && 'text-[oklch(0.75_0.15_85)]',
              contradiction.severity === 'minor' && 'text-muted-foreground'
            )}
          />
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className={cn('text-xs', severityColors[contradiction.severity])}>
                {contradiction.severity}
              </Badge>
            </div>
            <p className="text-sm text-card-foreground">{contradiction.description}</p>

            <div className="mt-4 space-y-2">
              {contradiction.documents.map((doc, index) => (
                <div
                  key={index}
                  className="p-3 rounded-lg bg-secondary/50 border border-border"
                >
                  <p className="text-xs text-muted-foreground mb-1">
                    {doc.pageReference ? `Page ${doc.pageReference}` : 'Document excerpt'}
                  </p>
                  <p className="text-sm text-card-foreground italic">&ldquo;{doc.excerpt}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function RiskTab({ riskScore, contradictions }: RiskTabProps) {
  if (!riskScore) {
    return (
      <Card className="bg-card border-border">
        <CardContent className="py-16 text-center">
          <Shield className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-xl font-medium text-card-foreground mb-2">
            No Risk Assessment Yet
          </h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Run the Risk Scoring analysis in the AI Analysis tab to generate a comprehensive risk assessment.
          </p>
          <Button>
            <BarChart3 className="h-4 w-4 mr-2" />
            Go to Analysis
          </Button>
        </CardContent>
      </Card>
    )
  }

  const radarData = [
    { dimension: 'Financial', value: riskScore.financialRisk },
    { dimension: 'Regulatory', value: riskScore.regulatoryRisk },
    { dimension: 'Reputation', value: riskScore.reputationRisk },
    { dimension: 'Operational', value: riskScore.operationalRisk },
  ]

  const barData = radarData.map((item) => ({
    ...item,
    fill: getRiskLevel(item.value) === 'low' ? 'oklch(0.7 0.17 145)' :
          getRiskLevel(item.value) === 'medium' ? 'oklch(0.75 0.15 85)' :
          getRiskLevel(item.value) === 'high' ? 'oklch(0.7 0.18 45)' : 'oklch(0.6 0.22 25)'
  }))

  return (
    <div className="space-y-6">
      {/* High Risk Warning */}
      {riskScore.hasHighRiskFlag && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 text-destructive shrink-0" />
          <div>
            <p className="font-semibold text-destructive text-lg">
              HIGH RISK DETECTED
            </p>
            <p className="text-sm text-destructive/80 mt-1">
              One or more risk dimensions scored 8 or above. Senior review is strongly recommended before proceeding with any financial commitment.
            </p>
          </div>
        </div>
      )}

      {/* Composite Score */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Composite Risk Score
          </CardTitle>
          <CardDescription>
            Weighted average across all risk dimensions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col lg:flex-row items-center gap-8">
            <div className="text-center">
              <RiskBadge score={riskScore.compositeScore} size="lg" />
              <p className="text-xs text-muted-foreground mt-3 flex items-center justify-center gap-1">
                <Clock className="h-3 w-3" />
                Generated {riskScore.generatedAt.toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>

            <div className="flex-1 h-[250px] w-full max-w-md">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="oklch(0.25 0.01 285)" />
                  <PolarAngleAxis
                    dataKey="dimension"
                    tick={{ fill: 'oklch(0.6 0 0)', fontSize: 12 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 10]}
                    tick={{ fill: 'oklch(0.6 0 0)', fontSize: 10 }}
                  />
                  <Radar
                    name="Risk"
                    dataKey="value"
                    stroke="oklch(0.65 0.18 265)"
                    fill="oklch(0.65 0.18 265)"
                    fillOpacity={0.3}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="h-[200px] w-full max-w-xs">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} layout="vertical">
                  <XAxis type="number" domain={[0, 10]} hide />
                  <YAxis
                    type="category"
                    dataKey="dimension"
                    tick={{ fill: 'oklch(0.6 0 0)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={80}
                  />
                  <Bar dataKey="value" radius={4}>
                    {barData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Disclaimer */}
      <div className="bg-secondary/50 border border-border rounded-lg p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-card-foreground">AI-Generated Assessment:</span>{' '}
          This risk analysis was generated by AI based on the documents provided. All scores include confidence levels and supporting evidence. 
          Independently verify all findings before making financial decisions.
        </div>
      </div>

      {/* Detailed Analysis */}
      <Tabs defaultValue="dimensions" className="space-y-6">
        <TabsList className="bg-secondary">
          <TabsTrigger value="dimensions">Risk Dimensions</TabsTrigger>
          <TabsTrigger value="contradictions">
            Contradictions ({contradictions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dimensions" className="space-y-4">
          <RiskDimensionCard
            dimension="Financial"
            score={riskScore.financialRisk}
            reasoning={riskScore.reasoning.financial.reasoning}
            evidence={riskScore.reasoning.financial.evidence}
            confidence={riskScore.reasoning.financial.confidence}
          />
          <RiskDimensionCard
            dimension="Regulatory"
            score={riskScore.regulatoryRisk}
            reasoning={riskScore.reasoning.regulatory.reasoning}
            evidence={riskScore.reasoning.regulatory.evidence}
            confidence={riskScore.reasoning.regulatory.confidence}
          />
          <RiskDimensionCard
            dimension="Reputation"
            score={riskScore.reputationRisk}
            reasoning={riskScore.reasoning.reputation.reasoning}
            evidence={riskScore.reasoning.reputation.evidence}
            confidence={riskScore.reasoning.reputation.confidence}
          />
          <RiskDimensionCard
            dimension="Operational"
            score={riskScore.operationalRisk}
            reasoning={riskScore.reasoning.operational.reasoning}
            evidence={riskScore.reasoning.operational.evidence}
            confidence={riskScore.reasoning.operational.confidence}
          />
        </TabsContent>

        <TabsContent value="contradictions" className="space-y-4">
          {contradictions.length === 0 ? (
            <Card className="bg-card border-border">
              <CardContent className="py-12 text-center">
                <Shield className="h-12 w-12 text-[oklch(0.7_0.17_145)] mx-auto mb-4" />
                <h3 className="text-lg font-medium text-card-foreground mb-2">
                  No Contradictions Found
                </h3>
                <p className="text-muted-foreground">
                  The AI analysis did not detect any conflicting information across documents.
                </p>
              </CardContent>
            </Card>
          ) : (
            contradictions.map((contradiction) => (
              <ContradictionCard key={contradiction.id} contradiction={contradiction} />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
