# ExamEdge Academy - PRD

## Original Problem Statement
Coaching institute management app for "ExamEdge Academy" in Pune with 3 branches (Kothrud, Hinjewadi, Wakad), ~400 students across JEE/NEET batches. Multi-role system (Admin, Teacher, Student, Parent) with attendance, assignments, test scores, fee management, doubt forum, announcements, leaderboard, bilingual support (EN/HI), and SMS/email notifications (mocked).

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Shadcn UI + Recharts
- **Backend**: FastAPI + Motor (async MongoDB)
- **Database**: MongoDB
- **Auth**: JWT-based with 4 roles
- **SMS/Email**: Mocked (logged to DB)

## User Personas
1. **Admin** - Institute owner, manages all branches, users, fees, announcements
2. **Teacher** - Branch-specific, marks attendance, uploads assignments, enters test scores
3. **Student** - JEE/NEET aspirant, views attendance/scores, submits assignments, asks doubts
4. **Parent** - Views child's progress, receives notifications (mocked)

## Core Requirements
- Branch isolation for teachers
- DD/MM/YYYY date format throughout
- Bilingual English/Hindi toggle
- "Powered by ExamEdge Academy" footer
- Fee plans: ₹5,000/month JEE, ₹4,500/month NEET, 10% yearly discount
- Yellow "Fee Due" banner for students with unpaid fees
- Leaderboard showing top 10 across ALL branches
- Auto-generate parent accounts when creating students
- 3-day consecutive absence SMS alert (mocked)
- Fee reminder on 10th, overdue on 20th (auto-updated)

## What's Been Implemented (Feb 27, 2026)
- [x] JWT Authentication with 4 roles
- [x] Admin Dashboard: stats, branch attendance chart, upcoming tests
- [x] User Management: CRUD with role/branch/batch filters
- [x] Attendance Marking: teacher marks per batch/date with checkboxes
- [x] Test Score Entry: create tests, enter scores with % calculation
- [x] Assignment Upload/Submit: file upload with submission tracking
- [x] Fee Management: generate, mark paid, auto-overdue, CSV download
- [x] Doubt Forum: students ask, teachers answer (Q&A per subject)
- [x] Announcements: targeted by branch/batch
- [x] Leaderboard: top 10 by avg score across all branches
- [x] Parent Dashboard: child's attendance, scores, fee status
- [x] Bilingual Toggle (EN/HI) in header
- [x] DD/MM/YYYY date formatting
- [x] "Powered by ExamEdge Academy" footer
- [x] SMS/Email mocking (logged to sms_log collection)
- [x] Monthly Fee Report (view + CSV download)
- [x] Seed data (18 students, 3 teachers, 18 parents, sample data)

## P0/P1/P2 Features Remaining
### P0 (Critical)
- None remaining for MVP

### P1 (High Priority)
- Weekly Saturday SMS to parents (attendance % + last score) - currently mocked
- Real SMS integration (Twilio) 
- Real email integration (SendGrid) for monthly reports
- Auto-generate monthly reports on 1st of each month (cron job)

### P2 (Nice to Have)
- Student profile with photo
- Test analytics/trends charts
- Parent mobile-optimized responsive view
- Batch/course management (currently hardcoded)
- PDF viewer for assignments in-app
- Email notifications for announcements
- Student performance comparison charts
- Attendance calendar view

## Credentials (Seed Data)
- Admin: admin@examedge.com / admin123
- Teachers: teacher{1-3}@examedge.com / teacher123 (Kothrud, Hinjewadi, Wakad)
- Students: student{1-18}@examedge.com / student123
- Parents: parent{1-18}@examedge.com / parent123
