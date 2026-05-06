import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { sendWeeklyProgressSMS } from "@/lib/services/sms"

// This cron job runs every Saturday at 10:00 AM
// Configure in vercel.json: { "schedule": "0 10 * * 6" }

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
    // Get all active students with their parents
    const { data: students } = await supabaseAdmin
      .from("students")
      .select(`
        id,
        roll_number,
        parent_id,
        profile:profiles!students_profile_id_fkey(full_name, phone),
        parent:profiles!students_parent_id_fkey(full_name, phone),
        batch:batches(name, branch_id)
      `)
      .eq("is_active", true)

    if (!students || students.length === 0) {
      return NextResponse.json({ message: "No students found" })
    }

    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    let smsCount = 0

    for (const student of students) {
      const parentPhone = (student.parent as any)?.phone
      if (!parentPhone) continue

      // Get attendance for the week
      const { data: attendance } = await supabaseAdmin
        .from("attendance")
        .select("status")
        .eq("student_id", student.id)
        .gte("date", oneWeekAgo.toISOString().split("T")[0])
        .lte("date", now.toISOString().split("T")[0])

      const totalDays = attendance?.length || 0
      const presentDays = attendance?.filter(a => a.status === "present" || a.status === "late").length || 0
      const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0

      // Get test scores for the week
      const { data: scores } = await supabaseAdmin
        .from("test_scores")
        .select("score, test:tests(max_score)")
        .eq("student_id", student.id)
        .gte("created_at", oneWeekAgo.toISOString())

      let avgScore = 0
      if (scores && scores.length > 0) {
        const totalPercentage = scores.reduce((acc, s) => {
          const test = s.test as any
          return acc + (s.score / test.max_score) * 100
        }, 0)
        avgScore = Math.round(totalPercentage / scores.length)
      }

      // Send weekly progress SMS
      await sendWeeklyProgressSMS({
        parentPhone,
        studentName: (student.profile as any)?.full_name || "Your child",
        attendancePercentage,
        testsGiven: scores?.length || 0,
        avgScore,
      })

      // Log the SMS
      await supabaseAdmin.from("sms_logs").insert({
        recipient_phone: parentPhone,
        message_type: "weekly_update",
        status: "sent",
        branch_id: (student.batch as any)?.branch_id,
      })

      smsCount++
    }

    return NextResponse.json({
      success: true,
      message: `Sent weekly updates to ${smsCount} parents`,
    })
  } catch (error) {
    console.error("Weekly update cron error:", error)
    return NextResponse.json(
      { error: "Failed to send weekly updates" },
      { status: 500 }
    )
  }
}
