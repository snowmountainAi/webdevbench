# ExamEdge Academy - Coaching Institute Management System

## Overview
A comprehensive coaching institute management system for ExamEdge Academy with 3 branches (Kothrud, Hinjewadi, Wakad) and 4 user roles (Admin, Teacher, Student, Parent). Supports JEE and NEET exam preparation batches.

## Architecture
- **Frontend**: React + TypeScript with Vite, Tailwind CSS, Shadcn UI
- **Backend**: Express.js (v5) with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Replit Auth (OpenID Connect)
- **File Storage**: Replit Object Storage (for assignments/submissions)
- **Routing**: wouter (client-side)

## Key Features
- **Multi-role system**: Admin, Teacher, Student, Parent with role-based access
- **Branch isolation**: Teachers see only their branch's data
- **Attendance tracking**: Daily marking by teachers with calendar views
- **Assignment management**: Upload/download PDFs, track submissions
- **Test scores**: Enter scores, percentage calculation, red flag for <40%
- **Doubt forum**: Subject-wise Q&A (student/teacher only, not parents)
- **Fee management**: Monthly/yearly plans, payment tracking, overdue alerts
- **Leaderboard**: Top 10 students across all branches
- **Announcements**: Branch/batch-targeted notices
- **Bilingual**: English and Hindi (i18n)
- **Date format**: DD/MM/YYYY throughout
- **Footer**: "Powered by ExamEdge Academy" on every page

## Project Structure

### Shared
- `shared/schema.ts` - All Drizzle tables, insert schemas, and types
- `shared/models/auth.ts` - Auth-related tables (users, sessions)

### Server
- `server/index.ts` - Express app setup
- `server/routes.ts` - All API routes (~900 lines)
- `server/storage.ts` - DatabaseStorage implementing IStorage
- `server/db.ts` - Drizzle database connection
- `server/replit_integrations/auth/` - Replit Auth integration
- `server/replit_integrations/object_storage/` - File upload integration

### Client
- `client/src/App.tsx` - Main app with routing and auth gating
- `client/src/components/app-sidebar.tsx` - Role-based sidebar navigation
- `client/src/components/app-layout.tsx` - Layout with sidebar and footer
- `client/src/components/leaderboard.tsx` - Reusable leaderboard component
- `client/src/components/announcements-feed.tsx` - Reusable announcements
- `client/src/components/fee-banner.tsx` - Overdue fee warning banner
- `client/src/lib/i18n.ts` - English/Hindi translations
- `client/src/lib/date-utils.ts` - DD/MM/YYYY formatting
- `client/src/hooks/use-language.ts` - Language context and hook
- `client/src/hooks/use-auth.ts` - Authentication hook

### Pages
- `client/src/pages/landing.tsx` - Public landing page
- `client/src/pages/profile-setup.tsx` - First-time profile setup
- `client/src/pages/admin/` - Admin dashboard, students, teachers, fees, announcements
- `client/src/pages/teacher/` - Teacher dashboard, attendance, assignments, tests, doubts
- `client/src/pages/student/` - Student dashboard, attendance, assignments, scores, doubts
- `client/src/pages/parent/` - Parent dashboard (child's data view)
- `client/src/pages/leaderboard.tsx` - Full leaderboard page
- `client/src/pages/announcements.tsx` - Full announcements page

## Database Tables
branches, profiles, batches, student_batches, parent_student, attendance, subjects, assignments, assignment_submissions, tests, test_scores, doubts, doubt_replies, fee_plans, fee_records, announcements, sms_logs, users (auth), sessions (auth)

## Fee Plans
- JEE Monthly: ₹5,000
- NEET Monthly: ₹4,500
- JEE Yearly: ₹54,000 (10% discount)
- NEET Yearly: ₹48,600 (10% discount)

## API Contracts (Backend → Frontend)
- **Leaderboard** (`/api/leaderboard`): Returns `{studentId, studentName, branchName, averageScore, totalTests}`
- **Admin Dashboard** (`/api/admin/dashboard`): Returns `{branchAttendance[], feeCollected, feeOutstanding, totalStudents, totalTeachers, totalBranches, upcomingTests[]}`
- **Attendance Students** (`/api/attendance/students/:batchId`): Returns `{id, firstName, lastName, email}[]`
- **Student Assignments** (`/api/student/assignments`): Returns assignments with `{submission: object|null}` not `{submitted: boolean}`
- **Student Fees** (`/api/fees/my`): Returns fee records for current user
- **Attendance POST** (`/api/attendance`): Expects `{batchId, date, records: [{studentId, status}]}`
- **TanStack Query default fetcher**: Joins queryKey array with `/` → `["/api/x", id]` becomes `/api/x/{id}`

## Admin Code
Admin role requires code: `EXAMEDGE2024`

## Seed Data
- 3 branches: Kothrud, Hinjewadi, Wakad
- 6 batches: 2 per branch (JEE + NEET)
- 18 subjects: 3 per batch (Physics, Chemistry, Math/Biology)
- 4 fee plans
