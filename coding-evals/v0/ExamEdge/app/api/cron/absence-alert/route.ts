import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { sendAbsenceAlertSMS } from "@/lib/services/sms"

// This cron job runs daily at 6:00 PM to check for 3+ day absences
// Configure in vercel.json: { "schedule": "0 18 * * *" }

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
    // Get all active students
    const { data: students } = await supabaseAdmin
      .from("students")
      .select(`
        id,
        profile:profiles!students_profile_id_fkey(full_name),
        parent:profiles!students_parent_id_fkey(full_name, phone),
        batch:batches(branch_id)
      `)
      .eq("is_active", true)

    if (!students || students.length === 0) {
      return NextResponse.json({ message: "No students found" })
    }

    const now = new Date()
    let smsCount = 0

    for (const student of students) {
      const parentPhone = (student.parent as any)?.phone
      if (!parentPhone) continue

      // Get last 5 attendance records
      const { data: attendance } = await supabaseAdmin
        .from("attendance")
        .select("date, status")
        .eq("student_id", student.id)
        .order("date", { ascending: false })
        .limit(5)

      if (!attendance || attendance.length < 3) continue

      // Check if last 3 days are consecutive absences
      const recentRecords = attendance.slice(0, 3)
      const consecutiveAbsences = recentRecords.every(a => a.status === "absent")

      if (consecutiveAbsences) {
        // Check if we already sent an alert in the last 7 days
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        const { data: recentAlerts } = await supabaseAdmin
          .from("sms_logs")
          .select("id")
          .eq("recipient_phone", parentPhone)
          .eq("message_type", "absence_alert")
          .gte("sent_at", sevenDaysAgo.toISOString())
          .limit(1)

        // Only send if no recent alert
        if (!recentAlerts || recentAlerts.length === 0) {
          await sendAbsenceAlertSMS({
            parentPhone,
            studentName: (student.profile as any)?.full_name || "Your child",
            consecutiveDays: 3,
          })

          // Log the SMS
          await supabaseAdmin.from("sms_logs").insert({
            recipient_phone: parentPhone,
            message_type: "absence_alert",
            status: "sent",
            branch_id: (student.batch as any)?.branch_id,
          })

          smsCount++
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Sent absence alerts to ${smsCount} parents`,
    })
  } catch (error) {
    console.error("Absence alert cron error:", error)
    return NextResponse.json(
      { error: "Failed to send absence alerts" },
      { status: 500 }
    )
  }
}
