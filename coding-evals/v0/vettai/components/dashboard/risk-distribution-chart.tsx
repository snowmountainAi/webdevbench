'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { Shield } from 'lucide-react'

interface RiskDistributionProps {
  distribution: {
    low: number
    medium: number
    high: number
    critical: number
  }
}

const COLORS = {
  low: 'oklch(0.7 0.17 145)',
  medium: 'oklch(0.75 0.15 85)',
  high: 'oklch(0.7 0.18 45)',
  critical: 'oklch(0.6 0.22 25)',
}

const LABELS = {
  low: 'Low Risk',
  medium: 'Medium Risk',
  high: 'High Risk',
  critical: 'Critical Risk',
}

export function RiskDistributionChart({ distribution }: RiskDistributionProps) {
  const data = Object.entries(distribution)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      name: LABELS[key as keyof typeof LABELS],
      value,
      color: COLORS[key as keyof typeof COLORS],
    }))

  const total = Object.values(distribution).reduce((sum, val) => sum + val, 0)

  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg font-semibold">Risk Distribution</CardTitle>
        <Shield className="h-5 w-5 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <div className="h-[200px] flex items-center justify-center">
            <p className="text-sm text-muted-foreground">No risk assessments yet</p>
          </div>
        ) : (
          <div className="flex items-center gap-6">
            <div className="h-[160px] w-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                    strokeWidth={0}
                  >
                    {data.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'oklch(0.17 0.005 285)',
                      border: '1px solid oklch(0.25 0.01 285)',
                      borderRadius: '8px',
                      color: 'oklch(0.95 0 0)',
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} case${value === 1 ? '' : 's'}`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2">
              {Object.entries(distribution).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: COLORS[key as keyof typeof COLORS] }}
                    />
                    <span className="text-sm text-muted-foreground">
                      {LABELS[key as keyof typeof LABELS]}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-card-foreground">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
