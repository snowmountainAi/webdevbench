import { FolderKanban, FileText, BarChart3, CreditCard } from 'lucide-react'
import { StatCard } from '@/components/dashboard/stat-card'
import { RecentCases } from '@/components/dashboard/recent-cases'
import { UpcomingDeadlines } from '@/components/dashboard/upcoming-deadlines'
import { CreditConsumptionChart } from '@/components/dashboard/credit-consumption-chart'
import { RiskDistributionChart } from '@/components/dashboard/risk-distribution-chart'
import { mockCases, mockDashboardStats, mockUser } from '@/lib/mock-data'

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">
          Welcome back, {mockUser.name.split(' ')[0]}
        </h1>
        <p className="text-muted-foreground">
          Here&apos;s an overview of your due diligence activities
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Cases"
          value={mockDashboardStats.activeCases}
          subtitle="Investigations in progress"
          icon={<FolderKanban className="h-5 w-5" />}
        />
        <StatCard
          title="Documents"
          value={mockDashboardStats.totalDocuments}
          subtitle="Across all cases"
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          title="Analyses Run"
          value={mockDashboardStats.analysesRun}
          subtitle="This month"
          icon={<BarChart3 className="h-5 w-5" />}
          trend={{ value: 12, label: 'vs last month', positive: true }}
        />
        <StatCard
          title="Credits"
          value={mockDashboardStats.creditsRemaining}
          subtitle="Remaining balance"
          icon={<CreditCard className="h-5 w-5" />}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Recent Cases */}
        <div className="lg:col-span-2">
          <RecentCases cases={mockCases} />
        </div>

        {/* Right Column - Deadlines */}
        <div>
          <UpcomingDeadlines deadlines={mockDashboardStats.upcomingDeadlines} />
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CreditConsumptionChart data={mockDashboardStats.creditConsumption} />
        <RiskDistributionChart distribution={mockDashboardStats.riskDistribution} />
      </div>
    </div>
  )
}
