'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Branch } from '@/lib/types/database'
import { formatCurrency } from '@/lib/utils/currency'
import { getMonthName, getCurrentMonthYear } from '@/lib/utils/date'
import { generateFeeReportCsv, FeeReportData } from '@/lib/services/email'
import { BarChart3, Download, Loader2, FileSpreadsheet, IndianRupee, Users, Calendar } from 'lucide-react'
import { toast } from 'sonner'

export default function ReportsPage() {
  const { profile } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [branches, setBranches] = useState<Branch[]>([])
  const [selectedBranch, setSelectedBranch] = useState<string>('')
  const [selectedMonth, setSelectedMonth] = useState<number>(getCurrentMonthYear().month)
  const [selectedYear, setSelectedYear] = useState<number>(getCurrentMonthYear().year)
  const [loading, setLoading] = useState(false)
  const [reportData, setReportData] = useState<FeeReportData | null>(null)

  useEffect(() => {
    async function fetchBranches() {
      const { data } = await supabase.from('branches').select('*').order('name')
      setBranches(data || [])
      if (data && data.length > 0) {
        setSelectedBranch(data[0].id)
      }
    }
    fetchBranches()
  }, [supabase])

  const generateReport = async () => {
    if (!selectedBranch) return

    setLoading(true)
    setReportData(null)

    try {
      // Get branch name
      const branch = branches.find(b => b.id === selectedBranch)
      
      // Fetch fee payments for the selected branch, month, and year
      const { data: payments } = await supabase
        .from('fee_payments')
        .select(`
          amount_due, amount_paid, status,
          students(
            profiles!students_profile_id_fkey(full_name),
            batches(name, branch_id)
          )
        `)
        .eq('month', selectedMonth)
        .eq('year', selectedYear)

      // Filter by branch
      const branchPayments = (payments || []).filter(
        (p: { students: { batches: { branch_id: string } | null } | null }) => 
          p.students?.batches?.branch_id === selectedBranch
      )

      const students = branchPayments.map((p: {
        amount_due: number
        amount_paid: number
        status: string
        students: {
          profiles: { full_name: string }
          batches: { name: string }
        } | null
      }) => ({
        name: p.students?.profiles?.full_name || 'Unknown',
        batch: p.students?.batches?.name || 'Unknown',
        amountDue: p.amount_due,
        amountPaid: p.amount_paid,
        status: p.status,
      }))

      const totalCollected = students.reduce((sum: number, s: { amountPaid: number }) => sum + s.amountPaid, 0)
      const totalPending = students.reduce((sum: number, s: { amountDue: number; amountPaid: number }) => sum + (s.amountDue - s.amountPaid), 0)

      const data: FeeReportData = {
        branchName: branch?.name || 'Unknown Branch',
        month: getMonthName(selectedMonth),
        year: selectedYear,
        totalStudents: students.length,
        totalCollected,
        totalPending,
        students,
      }

      setReportData(data)
    } catch (error) {
      console.error('[v0] Error generating report:', error)
      toast.error('Failed to generate report')
    }

    setLoading(false)
  }

  const downloadReport = () => {
    if (!reportData) return

    const csv = generateFeeReportCsv(reportData)
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fee-report-${reportData.branchName}-${reportData.month}-${reportData.year}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('Report downloaded')
  }

  const months = Array.from({ length: 12 }, (_, i) => ({
    value: i + 1,
    label: getMonthName(i + 1, profile?.preferred_language || 'en'),
  }))

  const years = Array.from({ length: 3 }, (_, i) => getCurrentMonthYear().year - 1 + i)

  return (
    <>
      <DashboardHeader title={t('nav.reports')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">{t('reports.title')}</h2>
              <p className="text-sm text-muted-foreground">
                Generate and download reports
              </p>
            </div>
          </div>

          {/* Report Generator */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5" />
                {t('reports.feeReport')}
              </CardTitle>
              <CardDescription>
                Generate monthly fee collection report for a branch
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Branch</label>
                  <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Month</label>
                  <Select
                    value={selectedMonth.toString()}
                    onValueChange={(v) => setSelectedMonth(parseInt(v))}
                  >
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {months.map((month) => (
                        <SelectItem key={month.value} value={month.value.toString()}>
                          {month.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Year</label>
                  <Select
                    value={selectedYear.toString()}
                    onValueChange={(v) => setSelectedYear(parseInt(v))}
                  >
                    <SelectTrigger className="w-[100px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map((year) => (
                        <SelectItem key={year} value={year.toString()}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button onClick={generateReport} disabled={loading || !selectedBranch}>
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <BarChart3 className="h-4 w-4 mr-2" />
                        {t('reports.generateReport')}
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Report Results */}
              {reportData && (
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">
                      {reportData.branchName} - {reportData.month} {reportData.year}
                    </h3>
                    <Button variant="outline" onClick={downloadReport}>
                      <Download className="h-4 w-4 mr-2" />
                      {t('reports.downloadReport')}
                    </Button>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <Users className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Total Students</p>
                          <p className="text-xl font-bold">{reportData.totalStudents}</p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-success/10">
                          <IndianRupee className="h-5 w-5 text-success" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Collected</p>
                          <p className="text-xl font-bold text-success">
                            {formatCurrency(reportData.totalCollected)}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-warning/10">
                          <Calendar className="h-5 w-5 text-warning" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Pending</p>
                          <p className="text-xl font-bold text-warning">
                            {formatCurrency(reportData.totalPending)}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Student Details */}
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left p-3">Student</th>
                          <th className="text-left p-3">Batch</th>
                          <th className="text-right p-3">Due</th>
                          <th className="text-right p-3">Paid</th>
                          <th className="text-left p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportData.students.map((student, i) => (
                          <tr key={i} className="border-t">
                            <td className="p-3">{student.name}</td>
                            <td className="p-3">{student.batch}</td>
                            <td className="p-3 text-right">{formatCurrency(student.amountDue)}</td>
                            <td className="p-3 text-right">{formatCurrency(student.amountPaid)}</td>
                            <td className="p-3 capitalize">{student.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
