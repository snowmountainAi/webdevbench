export type Role = 'admin' | 'teacher' | 'student' | 'parent'

export interface Branch {
  id: string
  name: string
  city: string
  address: string | null
  created_at: string
}

export interface Profile {
  id: string
  email: string | null
  phone: string | null
  full_name: string
  role: Role
  branch_id: string | null
  preferred_language: 'en' | 'hi'
  created_at: string
  updated_at: string
}

export interface Batch {
  id: string
  branch_id: string
  name: string
  exam_type: 'JEE' | 'NEET'
  year: number
  created_at: string
}

export interface Student {
  id: string
  profile_id: string
  batch_id: string
  parent_profile_id: string | null
  enrollment_date: string
  is_active: boolean
  created_at: string
  // Joined fields
  profile?: Profile
  batch?: Batch
  parent?: Profile
}

export interface Teacher {
  id: string
  profile_id: string
  branch_id: string
  subject: string
  created_at: string
  // Joined fields
  profile?: Profile
  branch?: Branch
}

export interface Attendance {
  id: string
  student_id: string
  batch_id: string
  date: string
  status: 'present' | 'absent' | 'late'
  marked_by: string
  created_at: string
  // Joined fields
  student?: Student
}

export interface Assignment {
  id: string
  batch_id: string
  teacher_id: string
  title: string
  description: string | null
  file_url: string | null
  due_date: string
  created_at: string
  // Joined fields
  teacher?: Teacher
  batch?: Batch
}

export interface Submission {
  id: string
  assignment_id: string
  student_id: string
  file_url: string | null
  submitted_at: string
  grade: string | null
  feedback: string | null
  // Joined fields
  assignment?: Assignment
  student?: Student
}

export interface Test {
  id: string
  batch_id: string
  teacher_id: string
  title: string
  subject: string
  max_score: number
  test_date: string
  created_at: string
  // Joined fields
  teacher?: Teacher
  batch?: Batch
}

export interface TestScore {
  id: string
  test_id: string
  student_id: string
  score: number
  created_at: string
  // Joined fields
  test?: Test
  student?: Student
}

export interface Doubt {
  id: string
  student_id: string
  batch_id: string
  subject: string
  question: string
  answer: string | null
  answered_by: string | null
  status: 'open' | 'answered'
  created_at: string
  answered_at: string | null
  // Joined fields
  student?: Student
  answerer?: Profile
}

export interface FeePlan {
  id: string
  branch_id: string
  exam_type: 'JEE' | 'NEET'
  year: number
  monthly_fee: number
  created_at: string
}

export interface FeePayment {
  id: string
  student_id: string
  fee_plan_id: string
  month: number
  year: number
  amount_due: number
  amount_paid: number
  status: 'pending' | 'partial' | 'paid' | 'overdue'
  paid_at: string | null
  created_at: string
  // Joined fields
  student?: Student
  fee_plan?: FeePlan
}

export interface Announcement {
  id: string
  branch_id: string | null
  batch_id: string | null
  title: string
  content: string
  target_roles: Role[]
  created_by: string
  created_at: string
  // Joined fields
  creator?: Profile
  branch?: Branch
  batch?: Batch
}

export interface SmsLog {
  id: string
  phone: string
  message: string
  type: 'attendance' | 'fee_reminder' | 'weekly_report' | 'announcement'
  status: 'pending' | 'sent' | 'failed'
  sent_at: string | null
  created_at: string
}

// Extended types for dashboard stats
export interface DashboardStats {
  totalStudents: number
  totalTeachers: number
  totalBatches: number
  attendanceRate: number
  pendingFees: number
  openDoubts: number
}

export interface LeaderboardEntry {
  studentId: string
  studentName: string
  branchName: string
  batchName: string
  averageScore: number
  rank: number
}
