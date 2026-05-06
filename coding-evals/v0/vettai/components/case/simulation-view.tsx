'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import {
  Play,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Info,
  RefreshCw,
  Download,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { cn } from '@/lib/utils'

interface SimulationViewProps {
  caseId: string
}

// Mock simulation results
const mockDistribution = Array.from({ length: 50 }, (_, i) => ({
  score: (i * 0.2).toFixed(1),
  frequency: Math.floor(Math.random() * 100 + (i > 15 && i < 35 ? 50 : 0)),
}))

const mockSensitivity = [
  { variable: 'Revenue Growth', impact: 2.4 },
  { variable: 'Debt-to-Equity', impact: 1.8 },
  { variable: 'Customer Concentration', impact: 1.5 },
  { variable: 'Market Conditions', impact: 1.2 },
  { variable: 'Operating Margin', impact: 0.9 },
]

export function SimulationView({ caseId }: SimulationViewProps) {
  const [isRunning, setIsRunning] = useState(false)
  const [hasResults, setHasResults] = useState(false)
  const [assumptions, setAssumptions] = useState({
    revenueGrowth: 15,
    debtToEquity: 0.4,
    operatingMargin: 22,
    customerConcentration: 35,
  })

  const handleRunSimulation = async () => {
    setIsRunning(true)
    await new Promise((resolve) => setTimeout(resolve, 3000))
    setIsRunning(false)
    setHasResults(true)
  }

  if (!hasResults) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Monte Carlo Risk Simulation
            </CardTitle>
            <CardDescription>
              Run probabilistic analysis with 1,000 scenario paths to understand risk distribution
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 flex items-start gap-3 mb-6">
              <AlertTriangle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-primary">AI-Simulated Results</p>
                <p className="text-muted-foreground mt-1">
                  All simulation outputs are based on extracted data and modeled correlations. 
                  They represent scenario analysis, not real-world predictions.
                </p>
              </div>
            </div>

            {/* Input Assumptions */}
            <div className="space-y-6">
              <h3 className="font-medium text-card-foreground">Input Assumptions</h3>
              <p className="text-sm text-muted-foreground -mt-4">
                These values were extracted from uploaded documents. Adjust if needed.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Revenue Growth (%)</Label>
                    <span className="text-sm font-medium">{assumptions.revenueGrowth}%</span>
                  </div>
                  <Slider
                    value={[assumptions.revenueGrowth]}
                    onValueChange={([value]) =>
                      setAssumptions((prev) => ({ ...prev, revenueGrowth: value }))
                    }
                    min={-20}
                    max={50}
                    step={1}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Debt-to-Equity Ratio</Label>
                    <span className="text-sm font-medium">{assumptions.debtToEquity}</span>
                  </div>
                  <Slider
                    value={[assumptions.debtToEquity * 100]}
                    onValueChange={([value]) =>
                      setAssumptions((prev) => ({ ...prev, debtToEquity: value / 100 }))
                    }
                    min={0}
                    max={200}
                    step={5}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Operating Margin (%)</Label>
                    <span className="text-sm font-medium">{assumptions.operatingMargin}%</span>
                  </div>
                  <Slider
                    value={[assumptions.operatingMargin]}
                    onValueChange={([value]) =>
                      setAssumptions((prev) => ({ ...prev, operatingMargin: value }))
                    }
                    min={-10}
                    max={40}
                    step={1}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Customer Concentration (%)</Label>
                    <span className="text-sm font-medium">{assumptions.customerConcentration}%</span>
                  </div>
                  <Slider
                    value={[assumptions.customerConcentration]}
                    onValueChange={([value]) =>
                      setAssumptions((prev) => ({ ...prev, customerConcentration: value }))
                    }
                    min={0}
                    max={100}
                    step={5}
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    15 credits
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Lead Analyst Only
                  </Badge>
                </div>
                <Button onClick={handleRunSimulation} disabled={isRunning} className="gap-2">
                  {isRunning ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Running 1,000 scenarios...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Run Simulation
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Results Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Simulation Results</h2>
          <p className="text-muted-foreground">1,000 scenario paths analyzed</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setHasResults(false)}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Rerun
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Warning Banner */}
      <div className="bg-[oklch(0.75_0.15_85)]/10 border border-[oklch(0.75_0.15_85)]/30 rounded-lg p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-[oklch(0.75_0.15_85)] shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-[oklch(0.75_0.15_85)]">
            AI-Simulated — Based on Extracted Data, Not Real-World Modeling
          </p>
          <p className="text-muted-foreground mt-1">
            These results represent scenario analysis based on available data. Do not treat as predictions.
          </p>
        </div>
      </div>

      {/* Confidence Interval */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Confidence Interval</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center gap-8 py-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-[oklch(0.7_0.17_145)]">2.8</div>
              <p className="text-xs text-muted-foreground mt-1">Best Case (5th %ile)</p>
            </div>
            <div className="text-center border-x border-border px-8">
              <div className="text-4xl font-bold text-card-foreground">3.9</div>
              <p className="text-xs text-muted-foreground mt-1">Median Score</p>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-[oklch(0.7_0.18_45)]">6.2</div>
              <p className="text-xs text-muted-foreground mt-1">Worst Case (95th %ile)</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground text-center mt-4">
            With 90% confidence, the composite risk score falls between <strong>2.8</strong> and <strong>6.2</strong>
          </p>
        </CardContent>
      </Card>

      {/* Distribution Chart */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Risk Score Distribution
          </CardTitle>
          <CardDescription>
            Probability density across 1,000 simulated scenarios
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={mockDistribution}>
                <defs>
                  <linearGradient id="distributionGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="oklch(0.65 0.18 265)" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="oklch(0.65 0.18 265)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="score"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'oklch(0.6 0 0)', fontSize: 11 }}
                  interval={4}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'oklch(0.6 0 0)', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'oklch(0.17 0.005 285)',
                    border: '1px solid oklch(0.25 0.01 285)',
                    borderRadius: '8px',
                    color: 'oklch(0.95 0 0)',
                  }}
                  formatter={(value: number) => [`${value} scenarios`, 'Frequency']}
                />
                <ReferenceLine x="3.9" stroke="oklch(0.65 0.18 265)" strokeDasharray="3 3" />
                <Area
                  type="monotone"
                  dataKey="frequency"
                  stroke="oklch(0.65 0.18 265)"
                  fill="url(#distributionGradient)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Sensitivity Analysis */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Sensitivity Analysis</CardTitle>
          <CardDescription>
            Impact of each variable when stressed (largest impact shown first)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mockSensitivity} layout="vertical">
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'oklch(0.6 0 0)', fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="variable"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'oklch(0.6 0 0)', fontSize: 12 }}
                  width={140}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'oklch(0.17 0.005 285)',
                    border: '1px solid oklch(0.25 0.01 285)',
                    borderRadius: '8px',
                    color: 'oklch(0.95 0 0)',
                  }}
                  formatter={(value: number) => [`+${value.toFixed(1)} points`, 'Impact']}
                />
                <Bar dataKey="impact" fill="oklch(0.7 0.18 45)" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            <strong>Revenue Growth</strong> has the largest impact on risk score when stressed.
            A 20% decrease would increase the composite risk by approximately 2.4 points.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
