'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { CreditCard } from 'lucide-react'

interface CreditData {
  date: string
  credits: number
}

interface CreditConsumptionChartProps {
  data: CreditData[]
}

export function CreditConsumptionChart({ data }: CreditConsumptionChartProps) {
  const formattedData = data.map((item) => ({
    ...item,
    date: new Date(item.date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    }),
  }))

  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg font-semibold">Credit Consumption</CardTitle>
        <CreditCard className="h-5 w-5 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formattedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="creditGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="oklch(0.65 0.18 265)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="oklch(0.65 0.18 265)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'oklch(0.6 0 0)', fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'oklch(0.6 0 0)', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'oklch(0.17 0.005 285)',
                  border: '1px solid oklch(0.25 0.01 285)',
                  borderRadius: '8px',
                  color: 'oklch(0.95 0 0)',
                }}
                labelStyle={{ color: 'oklch(0.6 0 0)' }}
                formatter={(value: number) => [`${value} credits`, 'Used']}
              />
              <Area
                type="monotone"
                dataKey="credits"
                stroke="oklch(0.65 0.18 265)"
                strokeWidth={2}
                fill="url(#creditGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-muted-foreground">Total this period</span>
          <span className="font-semibold text-card-foreground">
            {data.reduce((sum, item) => sum + item.credits, 0)} credits
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
