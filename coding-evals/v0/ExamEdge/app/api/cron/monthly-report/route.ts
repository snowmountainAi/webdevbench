import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { sendMonthlyFeeReport } from "@/lib/services/email"

// This cron job runs on the 1st of each month at 9:00 AM
// Configure in vercel.json: { "schedule": "0 9 1 * *" }

export async function GET(request: Request) {
  // Verify cron secret for security
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  try {
    // Get all branches
    const { data: branches } = await supabaseAdmin
      .from("branches")
      .select("id, name, admin_email")
      .eq("is_active", true)

    if (!branches || branches.length === 0) {
      return NextResponse.json({ message: "No branches found" })
    }

    const lastMonth = new Date()
    lastMonth.setMonth(lastMonth.getMonth() - 1)
    const month = (lastMonth.getMonth() + 1).toString().padStart(2, "0")
    const year = lastMonth.getFullYear()
    const monthName = lastMonth.toLocaleString("default", { month: "long" })

    let emailCount = 0

    for (const branch of branches) {
      if (!branch.admin_email) continue

      // Get all students in this branch
      const { data: students } = await supabaseAdmin
        .from("students")
        .select(`
          id,
          roll_number,
          profile:profiles!students_profile_id_fkey(full_name),
          batch:batches!inner(branch_id)
        `)
        .eq("batch.branch_id", branch.id)
        .eq("is_active", true)

      if (!students || students.length === 0) continue

      // Get fee payments for the month
      const studentIds = students.map(s => s.id)
      const { data: payments } = await supabaseAdmin
        .from("fee_payments")
        .select("student_id, amount, status")
        .in("student_id", studentIds)
        .eq("month", month)
        .eq("year", year)

      // Calculate totals
      const paymentMap = new Map(payments?.map(p => [p.student_id, p]) || [])
      
      let totalCollected = 0
      let totalPending = 0
      const studentReports: Array<{
        name: string
        roll_number: string
        status: string
        amount: number
      }> = []

      // Get fee plan for the branch
      const { data: feePlan } = await supabaseAdmin
        .from("fee_plans")
        .select("amount")
        .eq("branch_id", branch.id)
        .single()

      const monthlyFee = feePlan?.amount || 0

      for (const student of students) {
        const payment = paymentMap.get(student.id)
        const status = payment?.status || "pending"
        const amount = payment?.amount || monthlyFee

        if (status === "paid") {
          totalCollected += amount
        } else {
          totalPending += amount
        }

        studentReports.push({
          name: (student.profile as any)?.full_name || "Unknown",
          roll_number: student.roll_number,
          status,
          amount,
        })
      }

      // Send monthly report email
      await sendMonthlyFeeReport({
        adminEmail: branch.admin_email,
        branchName: branch.name,
        month: monthName,
        year,
        totalStudents: students.length,
        totalCollected,
        totalPending,
        studentReports,
      })

      emailCount++
    }

    return NextResponse.json({
      success: true,
      message: `Sent monthly reports to ${emailCount} branch admins`,
    })
  } catch (error) {
    console.error("Monthly report cron error:", error)
    return NextResponse.json(
      { error: "Failed to send monthly reports" },
      { status: 500 }
    )
  }
}
