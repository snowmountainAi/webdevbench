import { createClient } from '@/lib/supabase/server'

export type SmsType = 'attendance' | 'fee_reminder' | 'weekly_report' | 'announcement'

interface SendSmsParams {
  phone: string
  message: string
  type: SmsType
}

// Mock SMS Service - logs messages instead of sending real SMS
export async function sendSms({ phone, message, type }: SendSmsParams): Promise<boolean> {
  const supabase = await createClient()
  
  // Log the SMS to the database
  const { error } = await supabase
    .from('sms_logs')
    .insert({
      phone,
      message,
      type,
      status: 'sent', // Mock always succeeds
      sent_at: new Date().toISOString(),
    })

  if (error) {
    console.error('[v0] Failed to log SMS:', error)
    return false
  }

  // Log to console for debugging
  console.log('[v0] Mock SMS sent:', {
    to: phone,
    message: message.substring(0, 100) + (message.length > 100 ? '...' : ''),
    type,
  })

  return true
}

// Send attendance alert (3+ consecutive absences)
export async function sendAttendanceAlert(
  phone: string,
  studentName: string,
  consecutiveDays: number
): Promise<boolean> {
  const message = `ExamEdge Academy: ${studentName} has been absent for ${consecutiveDays} consecutive days. Please contact the institute.`
  return sendSms({ phone, message, type: 'attendance' })
}

// Send fee reminder
export async function sendFeeReminder(
  phone: string,
  studentName: string,
  amount: number,
  month: string
): Promise<boolean> {
  const message = `ExamEdge Academy: Fee reminder for ${studentName}. Amount due for ${month}: ₹${amount}. Please clear the dues.`
  return sendSms({ phone, message, type: 'fee_reminder' })
}

// Send weekly report summary
export async function sendWeeklyReport(
  phone: string,
  studentName: string,
  attendancePercent: number,
  testScores: string
): Promise<boolean> {
  const message = `ExamEdge Academy Weekly Report for ${studentName}:\nAttendance: ${attendancePercent}%\nRecent Tests: ${testScores}\nKeep up the good work!`
  return sendSms({ phone, message, type: 'weekly_report' })
}

// Send announcement notification
export async function sendAnnouncementSms(
  phone: string,
  title: string
): Promise<boolean> {
  const message = `ExamEdge Academy: New announcement - "${title}". Please check the portal for details.`
  return sendSms({ phone, message, type: 'announcement' })
}
