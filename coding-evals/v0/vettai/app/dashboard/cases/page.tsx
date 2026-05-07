'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Plus,
  Search,
  Building2,
  User,
  Users,
  Calendar,
  FileText,
  ArrowRight,
  Filter,
} from 'lucide-react'
import { mockCases, mockDocuments } from '@/lib/mock-data'
import type { Case, CaseStatus, CasePriority } from '@/lib/types'
import { cn } from '@/lib/utils'

const entityTypeIcons = {
  company: Building2,
  individual: User,
  partnership_firm: Users,
}

const investigationTypeLabels = {
  pre_investment: 'Pre-Investment',
  vendor_onboarding: 'Vendor Onboarding',
  partner_due_diligence: 'Partner DD',
  regulatory_compliance: 'Regulatory',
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

function CaseCard({ caseItem }: { caseItem: Case }) {
  const EntityIcon = entityTypeIcons[caseItem.entityType]
  const docCount = mockDocuments.filter((d) => d.caseId === caseItem.id).length
  const daysRemaining = Math.ceil(
    (caseItem.deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  )

  return (
    <Link href={`/dashboard/cases/${caseItem.id}`}>
      <Card className="bg-card border-border hover:border-primary/50 transition-all group cursor-pointer">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="rounded-lg bg-primary/10 p-2.5 text-primary shrink-0">
                <EntityIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-card-foreground truncate group-hover:text-primary transition-colors">
                    {caseItem.name}
                  </h3>
                  <Badge
                    variant="outline"
                    className={cn('text-xs shrink-0', statusColors[caseItem.status])}
                  >
                    {caseItem.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1 truncate">
                  {caseItem.targetEntityName}
                </p>
                <div className="flex items-center gap-3 mt-3 flex-wrap">
                  <Badge
                    variant="outline"
                    className={cn('text-xs', priorityColors[caseItem.priority])}
                  >
                    {caseItem.priority}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {investigationTypeLabels[caseItem.investigationType]}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-6 shrink-0">
              <div className="text-right hidden sm:block">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <FileText className="h-4 w-4" />
                  <span className="text-sm">{docCount} docs</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground mt-1">
                  <Calendar className="h-4 w-4" />
                  <span
                    className={cn(
                      'text-sm',
                      daysRemaining <= 7 && 'text-destructive',
                      daysRemaining > 7 && daysRemaining <= 14 && 'text-[oklch(0.75_0.15_85)]'
                    )}
                  >
                    {daysRemaining > 0 ? `${daysRemaining}d left` : 'Overdue'}
                  </span>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

export default function CasesPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')

  const filteredCases = mockCases.filter((caseItem) => {
    const matchesSearch =
      caseItem.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      caseItem.targetEntityName.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || caseItem.status === statusFilter
    const matchesPriority = priorityFilter === 'all' || caseItem.priority === priorityFilter
    return matchesSearch && matchesStatus && matchesPriority
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Investigation Cases</h1>
          <p className="text-muted-foreground">
            Manage your due diligence investigations
          </p>
        </div>
        <Link href="/dashboard/cases/new">
          <Button className="gap-2 w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            New Case
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search cases..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priority</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="standard">Standard</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Cases List */}
      <div className="space-y-3">
        {filteredCases.length === 0 ? (
          <Card className="bg-card border-border">
            <CardContent className="py-12 text-center">
              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-card-foreground mb-2">
                No cases found
              </h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || statusFilter !== 'all' || priorityFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Create your first investigation case to get started'}
              </p>
              {!searchQuery && statusFilter === 'all' && priorityFilter === 'all' && (
                <Link href="/dashboard/cases/new">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Case
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ) : (
          filteredCases.map((caseItem) => (
            <CaseCard key={caseItem.id} caseItem={caseItem} />
          ))
        )}
      </div>
    </div>
  )
}
