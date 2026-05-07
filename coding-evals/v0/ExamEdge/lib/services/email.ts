// Mock Email Service - generates downloadable reports instead of sending emails

export interface FeeReportData {
  branchName: string
  month: string
  year: number
  totalStudents: number
  totalCollected: number
  totalPending: number
  students: {
    name: string
    batch: string
    amountDue: number
    amountPaid: number
    status: string
  }[]
}

// Generate fee report as CSV
export function generateFeeReportCsv(data: FeeReportData): string {
  const headers = ['Student Name', 'Batch', 'Amount Due', 'Amount Paid', 'Status']
  const rows = data.students.map(s => [
    s.name,
    s.batch,
    s.amountDue.toString(),
    s.amountPaid.toString(),
    s.status,
  ])

  const summary = [
    '',
    `Branch: ${data.branchName}`,
    `Report Period: ${data.month} ${data.year}`,
    `Total Students: ${data.totalStudents}`,
    `Total Collected: ₹${data.totalCollected}`,
    `Total Pending: ₹${data.totalPending}`,
    '',
  ]

  const csvContent = [
    ...summary,
    headers.join(','),
    ...rows.map(r => r.join(',')),
  ].join('\n')

  return csvContent
}

// Mock send email - just logs and returns success
export async function sendFeeReportEmail(
  email: string,
  data: FeeReportData
): Promise<{ success: boolean; reportCsv: string }> {
  const reportCsv = generateFeeReportCsv(data)
  
  console.log('[v0] Mock email would be sent to:', email)
  console.log('[v0] Report summary:', {
    branch: data.branchName,
    period: `${data.month} ${data.year}`,
    totalCollected: data.totalCollected,
    totalPending: data.totalPending,
  })

  return { success: true, reportCsv }
}
