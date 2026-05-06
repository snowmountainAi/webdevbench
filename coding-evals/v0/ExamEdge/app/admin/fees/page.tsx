'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { StatsCard } from '@/components/dashboard/stats-card'
import { formatCurrency } from '@/lib/utils/currency'
import { getMonthName } from '@/lib/utils/date'
import { IndianRupee, Search, Loader2, CreditCard, AlertCircle, CheckCircle } from 'lucide-react'
import { toast } from 'sonner'

interface FeePaymentWithDetails {
  id: string
  month: number
  year: number
  amount_due: number
  amount_paid: number
  status: 'pending' | 'partial' | 'paid' | 'overdue'
  paid_at: string | null
  students: {
    profiles: { full_name: string }
    batches: { name: string; branches: { name: string } }
  }
}

export default function FeesPage() {
  const { profile } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [payments, setPayments] = useState<FeePaymentWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [selectedPayment, setSelectedPayment] = useState<FeePaymentWithDetails | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [saving, setSaving] = useState(false)

  // Stats
  const [stats, setStats] = useState({
    totalCollected: 0,
    totalPending: 0,
    totalOverdue: 0,
  })

  const fetchData = async () => {
    const { data, error } = await supabase
      .from('fee_payments')
      .select(`
        id, month, year, amount_due, amount_paid, status, paid_at,
        students(
          profiles!students_profile_id_fkey(full_name),
          batches(name, branches(name))
        )
      `)
      .order('year', { ascending: false })
      .order('month', { ascending: false })

    if (error) {
      console.error('[v0] Error fetching fee payments:', error)
    } else {
      const paymentsData = data as unknown as FeePaymentWithDetails[] || []
      setPayments(paymentsData)

      // Calculate stats
      const collected = paymentsData.reduce((sum, p) => sum + p.amount_paid, 0)
      const pending = paymentsData
        .filter(p => ['pending', 'partial'].includes(p.status))
        .reduce((sum, p) => sum + (p.amount_due - p.amount_paid), 0)
      const overdue = paymentsData
        .filter(p => p.status === 'overdue')
        .reduce((sum, p) => sum + (p.amount_due - p.amount_paid), 0)

      setStats({
        totalCollected: collected,
        totalPending: pending,
        totalOverdue: overdue,
      })
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const openPaymentDialog = (payment: FeePaymentWithDetails) => {
    setSelectedPayment(payment)
    setPaymentAmount('')
    setPaymentDialogOpen(true)
  }

  const recordPayment = async () => {
    if (!selectedPayment || !paymentAmount) return

    setSaving(true)
    const amount = parseFloat(paymentAmount)
    const newAmountPaid = selectedPayment.amount_paid + amount
    let newStatus: 'pending' | 'partial' | 'paid' = 'partial'

    if (newAmountPaid >= selectedPayment.amount_due) {
      newStatus = 'paid'
    } else if (newAmountPaid > 0) {
      newStatus = 'partial'
    }

    const { error } = await supabase
      .from('fee_payments')
      .update({
        amount_paid: newAmountPaid,
        status: newStatus,
        paid_at: newStatus === 'paid' ? new Date().toISOString() : null,
      })
      .eq('id', selectedPayment.id)

    if (error) {
      toast.error('Failed to record payment')
      console.error('[v0] Error recording payment:', error)
    } else {
      toast.success('Payment recorded successfully')
      setPaymentDialogOpen(false)
      fetchData()
    }

    setSaving(false)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-success text-success-foreground">{t('fees.paid')}</Badge>
      case 'partial':
        return <Badge className="bg-warning text-warning-foreground">{t('fees.partial')}</Badge>
      case 'pending':
        return <Badge variant="secondary">{t('fees.pending')}</Badge>
      case 'overdue':
        return <Badge variant="destructive">{t('fees.overdue')}</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const filteredPayments = payments.filter(payment => {
    const matchesSearch = payment.students?.profiles?.full_name
      ?.toLowerCase()
      .includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || payment.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <>
      <DashboardHeader title={t('nav.fees')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatsCard
              title="Total Collected"
              value={formatCurrency(stats.totalCollected)}
              icon={<CheckCircle className="h-5 w-5" />}
            />
            <StatsCard
              title={t('fees.pending')}
              value={formatCurrency(stats.totalPending)}
              icon={<IndianRupee className="h-5 w-5" />}
              className={stats.totalPending > 0 ? 'border-warning' : ''}
            />
            <StatsCard
              title={t('fees.overdue')}
              value={formatCurrency(stats.totalOverdue)}
              icon={<AlertCircle className="h-5 w-5" />}
              className={stats.totalOverdue > 0 ? 'border-destructive' : ''}
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="paid">{t('fees.paid')}</SelectItem>
                <SelectItem value="partial">{t('fees.partial')}</SelectItem>
                <SelectItem value="pending">{t('fees.pending')}</SelectItem>
                <SelectItem value="overdue">{t('fees.overdue')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Payments Table */}
          <Card>
            <CardHeader>
              <CardTitle>{t('fees.paymentHistory')}</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredPayments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No fee records found.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead>Month</TableHead>
                      <TableHead>{t('fees.amountDue')}</TableHead>
                      <TableHead>{t('fees.amountPaid')}</TableHead>
                      <TableHead>{t('common.status')}</TableHead>
                      <TableHead>{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="font-medium">
                          {payment.students?.profiles?.full_name}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {payment.students?.batches?.name}
                            <span className="text-muted-foreground block text-xs">
                              {payment.students?.batches?.branches?.name}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getMonthName(payment.month, profile?.preferred_language || 'en')} {payment.year}
                        </TableCell>
                        <TableCell>{formatCurrency(payment.amount_due)}</TableCell>
                        <TableCell>{formatCurrency(payment.amount_paid)}</TableCell>
                        <TableCell>{getStatusBadge(payment.status)}</TableCell>
                        <TableCell>
                          {payment.status !== 'paid' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openPaymentDialog(payment)}
                            >
                              <CreditCard className="h-4 w-4 mr-1" />
                              {t('fees.recordPayment')}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Payment Dialog */}
          <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('fees.recordPayment')}</DialogTitle>
              </DialogHeader>
              {selectedPayment && (
                <div className="space-y-4">
                  <div className="p-4 bg-muted rounded-lg space-y-2">
                    <p className="font-medium">{selectedPayment.students?.profiles?.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {getMonthName(selectedPayment.month)} {selectedPayment.year}
                    </p>
                    <div className="flex justify-between text-sm">
                      <span>{t('fees.amountDue')}:</span>
                      <span>{formatCurrency(selectedPayment.amount_due)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>{t('fees.amountPaid')}:</span>
                      <span>{formatCurrency(selectedPayment.amount_paid)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-medium border-t pt-2">
                      <span>Balance:</span>
                      <span>{formatCurrency(selectedPayment.amount_due - selectedPayment.amount_paid)}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Payment Amount</label>
                    <Input
                      type="number"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="Enter amount"
                      max={selectedPayment.amount_due - selectedPayment.amount_paid}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setPaymentDialogOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button onClick={recordPayment} disabled={saving || !paymentAmount}>
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        'Record Payment'
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </>
  )
}
