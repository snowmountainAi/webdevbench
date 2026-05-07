'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  FileText,
  Search,
  Filter,
  Download,
  Eye,
  CheckCircle,
  Clock,
  XCircle,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react'
import { mockReport, mockCases } from '@/lib/mock-data'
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
  },
  proceed_with_conditions: {
    label: 'Proceed with Conditions',
    color: 'bg-[oklch(0.75_0.15_85)]/20 text-[oklch(0.75_0.15_85)] border-[oklch(0.75_0.15_85)]/30',
  },
  do_not_proceed: {
    label: 'Do Not Proceed',
    color: 'bg-destructive/20 text-destructive border-destructive/30',
  },
}

// Generate mock reports from cases
const mockReports = [
  mockReport,
  {
    ...mockReport,
    id: 'rpt_2',
    caseId: 'case_1',
    version: 1,
    status: 'draft' as ReportStatus,
    recommendation: 'proceed_with_conditions' as const,
    createdAt: new Date('2026-02-20T10:00:00'),
    approvedBy: undefined,
    approvedAt: undefined,
  },
]

export default function ReportsPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const getCaseName = (caseId: string) => {
    const caseItem = mockCases.find((c) => c.id === caseId)
    return caseItem?.name || 'Unknown Case'
  }

  const filteredReports = mockReports.filter((report) => {
    const caseName = getCaseName(report.caseId)
    const matchesSearch = caseName.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || report.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Due Diligence Reports</h1>
          <p className="text-muted-foreground">
            View and manage AI-generated due diligence reports
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search reports..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="pending_review">Pending Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Reports List */}
      <div className="space-y-4">
        {filteredReports.length === 0 ? (
          <Card className="bg-card border-border">
            <CardContent className="py-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-card-foreground mb-2">
                No reports found
              </h3>
              <p className="text-muted-foreground">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Generate reports from the AI Analysis tab in your cases'}
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredReports.map((report) => {
            const caseName = getCaseName(report.caseId)
            const config = statusConfig[report.status]
            const StatusIcon = config.icon
            const recConfig = recommendationConfig[report.recommendation]

            return (
              <Link key={report.id} href={`/dashboard/reports/${report.id}`}>
                <Card className="bg-card border-border hover:border-primary/50 transition-all cursor-pointer group">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="rounded-lg bg-primary/10 p-2.5 text-primary shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-card-foreground truncate group-hover:text-primary transition-colors">
                              {caseName}
                            </h3>
                            <Badge variant="outline" className="text-xs">
                              v{report.version}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            Generated{' '}
                            {report.createdAt.toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                          <div className="flex items-center gap-2 mt-3 flex-wrap">
                            <Badge variant="outline" className={cn('text-xs gap-1', config.color)}>
                              <StatusIcon className="h-3 w-3" />
                              {config.label}
                            </Badge>
                            <Badge variant="outline" className={cn('text-xs', recConfig.color)}>
                              {recConfig.label}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Download className="h-4 w-4" />
                        </Button>
                        <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })
        )}
      </div>
    </div>
  )
}
