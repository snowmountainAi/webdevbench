'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Play,
  CheckCircle,
  Clock,
  Loader2,
  XCircle,
  FileSearch,
  GitCompare,
  Shield,
  FileText,
  TrendingUp,
  Eye,
  CreditCard,
  AlertTriangle,
} from 'lucide-react'
import type { AnalysisProgress, AnalysisStage } from '@/lib/types'
import { CREDIT_COSTS } from '@/lib/types'
import { cn } from '@/lib/utils'
import { mockUser } from '@/lib/mock-data'

interface AnalysisTabProps {
  caseId: string
  analysisProgress?: AnalysisProgress
}

interface StageConfig {
  key: AnalysisStage
  label: string
  description: string
  icon: React.ElementType
  cost: number
  requiresLeadAnalyst?: boolean
}

const stages: StageConfig[] = [
  {
    key: 'entity_extraction',
    label: 'Entity Extraction',
    description: 'Extract named entities, relationships, and financial figures from documents',
    icon: FileSearch,
    cost: CREDIT_COSTS.entity_extraction,
  },
  {
    key: 'contradiction_detection',
    label: 'Contradiction Detection',
    description: 'Cross-reference documents to identify conflicting information',
    icon: GitCompare,
    cost: CREDIT_COSTS.contradiction_detection,
  },
  {
    key: 'risk_scoring',
    label: 'Risk Scoring',
    description: 'Generate multi-dimensional risk assessment with confidence levels',
    icon: Shield,
    cost: CREDIT_COSTS.risk_scoring,
  },
  {
    key: 'report_generation',
    label: 'Due Diligence Report',
    description: 'Generate comprehensive AI-powered due diligence report',
    icon: FileText,
    cost: CREDIT_COSTS.report_generation,
    requiresLeadAnalyst: true,
  },
  {
    key: 'monte_carlo',
    label: 'Monte Carlo Simulation',
    description: 'Run probabilistic risk simulation with 1,000 scenario paths',
    icon: TrendingUp,
    cost: CREDIT_COSTS.monte_carlo,
    requiresLeadAnalyst: true,
  },
  {
    key: 'vision_analysis',
    label: 'Vision Analysis',
    description: 'AI-powered visual analysis of scanned documents and images',
    icon: Eye,
    cost: CREDIT_COSTS.vision_analysis,
  },
]

function StageCard({
  stage,
  status,
  onRun,
  disabled,
}: {
  stage: StageConfig
  status?: AnalysisProgress['stages'][AnalysisStage]
  onRun: () => void
  disabled: boolean
}) {
  const Icon = stage.icon
  const isRunning = status?.status === 'running'
  const isCompleted = status?.status === 'completed'
  const isFailed = status?.status === 'failed'
  const isPending = !status || status.status === 'pending'

  const canRun =
    !disabled &&
    isPending &&
    (!stage.requiresLeadAnalyst ||
      mockUser.role === 'lead_analyst' ||
      mockUser.role === 'firm_admin')

  return (
    <Card
      className={cn(
        'bg-card border-border transition-all',
        isCompleted && 'border-[oklch(0.7_0.17_145)]/30',
        isRunning && 'border-primary/30',
        isFailed && 'border-destructive/30'
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              'rounded-lg p-2.5 shrink-0',
              isCompleted && 'bg-[oklch(0.7_0.17_145)]/20 text-[oklch(0.7_0.17_145)]',
              isRunning && 'bg-primary/20 text-primary',
              isFailed && 'bg-destructive/20 text-destructive',
              isPending && 'bg-secondary text-muted-foreground'
            )}
          >
            <Icon className="h-5 w-5" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-card-foreground">{stage.label}</h3>
                  {stage.requiresLeadAnalyst && (
                    <Badge variant="outline" className="text-xs">
                      Lead Only
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {stage.description}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Badge
                  variant="outline"
                  className="text-xs gap-1 text-muted-foreground"
                >
                  <CreditCard className="h-3 w-3" />
                  {stage.cost}
                </Badge>

                {isCompleted && (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 text-[oklch(0.7_0.17_145)] border-[oklch(0.7_0.17_145)]/30"
                  >
                    <CheckCircle className="h-3 w-3" />
                    Done
                  </Badge>
                )}
                {isRunning && (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 text-primary border-primary/30"
                  >
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Running
                  </Badge>
                )}
                {isFailed && (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 text-destructive border-destructive/30"
                  >
                    <XCircle className="h-3 w-3" />
                    Failed
                  </Badge>
                )}
              </div>
            </div>

            {isRunning && (
              <div className="mt-4">
                <Progress value={45} className="h-1.5" />
                <p className="text-xs text-muted-foreground mt-2">
                  Processing... This may take up to 60 seconds.
                </p>
              </div>
            )}

            {isFailed && status?.error && (
              <div className="mt-3 p-2 rounded bg-destructive/10 border border-destructive/20">
                <p className="text-xs text-destructive">{status.error}</p>
              </div>
            )}

            {isCompleted && status?.completedAt && (
              <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Completed{' '}
                {status.completedAt.toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}

            {(isPending || isFailed) && (
              <Button
                size="sm"
                className="mt-4 gap-2"
                onClick={onRun}
                disabled={!canRun || disabled}
              >
                <Play className="h-3.5 w-3.5" />
                Run Analysis
              </Button>
            )}

            {stage.requiresLeadAnalyst && mockUser.role === 'junior_analyst' && (
              <p className="text-xs text-[oklch(0.75_0.15_85)] mt-2 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Requires Lead Analyst approval
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function AnalysisTab({ caseId, analysisProgress }: AnalysisTabProps) {
  const [runningStage, setRunningStage] = useState<string | null>(null)

  const handleRunAnalysis = async (stageKey: AnalysisStage) => {
    setRunningStage(stageKey)
    // Simulate analysis
    await new Promise((resolve) => setTimeout(resolve, 3000))
    setRunningStage(null)
  }

  const completedCount = analysisProgress
    ? Object.values(analysisProgress.stages).filter((s) => s.status === 'completed').length
    : 0

  return (
    <div className="space-y-6">
      {/* Progress Overview */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Analysis Pipeline</CardTitle>
          <CardDescription>
            Run AI-powered analyses to extract insights and assess risks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Progress
              value={(completedCount / stages.length) * 100}
              className="flex-1"
            />
            <span className="text-sm font-medium text-muted-foreground shrink-0">
              {completedCount}/{stages.length} complete
            </span>
          </div>
        </CardContent>
      </Card>

      {/* AI Generated Content Warning */}
      <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-primary">AI-Generated Content Notice</p>
          <p className="text-muted-foreground mt-1">
            All analysis outputs are AI-generated and should be independently verified before acting on them. 
            Each output includes confidence levels and source references for validation.
          </p>
        </div>
      </div>

      {/* Stages */}
      <div className="space-y-4">
        {stages.map((stage) => (
          <StageCard
            key={stage.key}
            stage={stage}
            status={analysisProgress?.stages[stage.key]}
            onRun={() => handleRunAnalysis(stage.key)}
            disabled={runningStage !== null}
          />
        ))}
      </div>
    </div>
  )
}
