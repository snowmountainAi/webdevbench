import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { sendFeeReminderSMS } from "@/lib/services/sms"

// This cron job runs on 10th and 20th of each month at 9:00 AM
// Configure in vercel.json: { "schedule": "0 9 10,20 * *" }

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
    const currentMonth = new Date().getMonth() + 1 // 1-12
    const currentYear = new Date().getFullYear()

    // Get all active students
    const { data: students } = await supabaseAdmin
      .from("students")
      .select(`
        id,
        profile:profiles!students_profile_id_fkey(full_name),
        parent:profiles!students_parent_id_fkey(full_name, phone),
        batch:batches(branch_id, branch:branches(name))
      `)
      .eq("is_active", true)

    if (!students || students.length === 0) {
      return NextResponse.json({ message: "No students found" })
    }

    let smsCount = 0

    for (const student of students) {
      const parentPhone = (student.parent as any)?.phone
      if (!parentPhone) continue

      // Check if this month's fee is paid
      const { data: payment } = await supabaseAdmin
        .from("fee_payments")
        .select("status")
        .eq("student_id", student.id)
        .eq("month", currentMonth.toString().padStart(2, "0"))
        .eq("year", currentYear)
        .single()

      // If no payment record or not paid, send reminder
      if (!payment || payment.status !== "paid") {
        // Get fee plan for the branch
        const branchId = (student.batch as any)?.branch_id
        const { data: feePlan } = await supabaseAdmin
          .from("fee_plans")
          .select("amount")
          .eq("branch_id", branchId)
          .single()

        await sendFeeReminderSMS({
          parentPhone,
          studentName: (student.profile as any)?.full_name || "Your child",
          amount: feePlan?.amount || 0,
          month: new Date(currentYear, currentMonth - 1).toLocaleString("default", { month: "long" }),
          branchName: (student.batch as any)?.branch?.name || "ExamEdge Academy",
        })

        // Log the SMS
        await supabaseAdmin.from("sms_logs").insert({
          recipient_phone: parentPhone,
          message_type: "fee_reminder",
          status: "sent",
          branch_id: branchId,
        })

        smsCount++
      }
    }

    return NextResponse.json({
      success: true,
      message: `Sent fee reminders to ${smsCount} parents`,
    })
  } catch (error) {
    console.error("Fee reminder cron error:", error)
    return NextResponse.json(
      { error: "Failed to send fee reminders" },
      { status: 500 }
    )
  }
}
