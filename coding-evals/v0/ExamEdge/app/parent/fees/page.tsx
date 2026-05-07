"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { formatCurrency } from "@/lib/utils/currency"
import { CreditCard, CheckCircle2, Clock, AlertTriangle, IndianRupee, User } from "lucide-react"

interface Child {
  id: string
  name: string
  roll_number: string
}

interface FeePayment {
  id: string
  amount: number
  month: string
  year: number
  status: "paid" | "pending" | "overdue"
  paid_at: string | null
}

export default function ParentFeesPage() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [children, setChildren] = useState<Child[]>([])
  const [selectedChild, setSelectedChild] = useState<string>("")
  const [payments, setPayments] = useState<FeePayment[]>([])
  const [stats, setStats] = useState({
    totalPaid: 0,
    pendingAmount: 0,
    monthlyFee: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchChildren()
    }
  }, [profile])

  useEffect(() => {
    if (selectedChild) {
      fetchFees()
    }
  }, [selectedChild])

  async function fetchChildren() {
    const supabase = createClient()
    
    try {
      const { data } = await supabase
        .from("students")
        .select("id, roll_number, profile:profiles(full_name)")
        .eq("parent_id", profile!.id)
        .eq("is_active", true)

      const childList = (data || []).map(c => ({
        id: c.id,
        name: (c.profile as any)?.full_name || "Unknown",
        roll_number: c.roll_number,
      }))

      setChildren(childList)
      if (childList.length > 0) {
        setSelectedChild(childList[0].id)
      }
    } catch (error) {
      console.error("Error fetching children:", error)
    } finally {
      setLoading(false)
    }
  }

  async function fetchFees() {
    const supabase = createClient()
    setLoading(true)
    
    try {
      // Get fee plan
      const { data: feePlan } = await supabase
        .from("fee_plans")
        .select("amount")
        .eq("branch_id", profile!.branch_id)
        .single()

      // Get fee payments
      const { data: paymentData } = await supabase
        .from("fee_payments")
        .select("*")
        .eq("student_id", selectedChild)
        .order("year", { ascending: false })
        .order("month", { ascending: false })

      const paymentList = paymentData || []
      setPayments(paymentList)

      const totalPaid = paymentList
        .filter(p => p.status === "paid")
        .reduce((acc, p) => acc + p.amount, 0)

      const pendingAmount = paymentList
        .filter(p => p.status !== "paid")
        .reduce((acc, p) => acc + p.amount, 0)

      setStats({
        totalPaid,
        pendingAmount,
        monthlyFee: feePlan?.amount || 0,
      })
    } catch (error) {
      console.error("Error fetching fees:", error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return (
          <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Paid
          </Badge>
        )
      case "pending":
        return (
          <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100">
            <Clock className="h-3 w-3 mr-1" />
            Pending
          </Badge>
        )
      case "overdue":
        return (
          <Badge variant="destructive">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Overdue
          </Badge>
        )
      default:
        return null
    }
  }

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("feeStatus")}</h1>
        <p className="text-muted-foreground mt-1">
          View fee payment history and pending dues
        </p>
      </div>

      {/* Child Selector */}
      {children.length > 1 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <User className="h-5 w-5 text-muted-foreground" />
              <Select value={selectedChild} onValueChange={setSelectedChild}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.name} (Roll: {child.roll_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Fee Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <IndianRupee className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Monthly Fee</p>
                <p className="text-2xl font-bold">{formatCurrency(stats.monthlyFee)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Paid</p>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(stats.totalPaid)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={stats.pendingAmount > 0 ? "border-red-200 bg-red-50" : ""}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                stats.pendingAmount > 0 ? "bg-red-100" : "bg-gray-100"
              }`}>
                <AlertTriangle className={`h-5 w-5 ${
                  stats.pendingAmount > 0 ? "text-red-600" : "text-gray-600"
                }`} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Amount</p>
                <p className={`text-2xl font-bold ${
                  stats.pendingAmount > 0 ? "text-red-600" : "text-foreground"
                }`}>
                  {formatCurrency(stats.pendingAmount)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Payment History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : payments.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No payment records found
            </p>
          ) : (
            <div className="space-y-3">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className={`flex items-center justify-between p-4 rounded-lg border ${
                    payment.status === "overdue" ? "bg-red-50 border-red-200" : ""
                  }`}
                >
                  <div>
                    <p className="font-medium">
                      {monthNames[parseInt(payment.month) - 1]} {payment.year}
                    </p>
                    {payment.paid_at && (
                      <p className="text-sm text-muted-foreground">
                        Paid on {formatDateDDMMYYYY(payment.paid_at)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="font-bold">{formatCurrency(payment.amount)}</p>
                    {getStatusBadge(payment.status)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
