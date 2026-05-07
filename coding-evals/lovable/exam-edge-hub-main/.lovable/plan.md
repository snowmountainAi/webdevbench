

# ExamEdge Academy — Institute Management App

A mobile-first web app for managing students, teachers, parents, and administration across 3 branches (Kothrud, Hinjewadi, Wakad) with ~400 students in JEE and NEET batches.

**Backend:** Lovable Cloud (Supabase) for database, authentication, file storage, and edge functions.

---

## 1. Authentication & Role-Based Access

- **Email + password login** for all users (Admin, Teacher, Student, Parent)
- Admin creates all accounts and assigns roles, branches, and batches
- Role-based dashboards — each role sees a different home screen after login
- Branch-level data isolation for teachers (a Kothrud teacher only sees Kothrud data)
- Parents linked to their child's account, see everything the student sees **except** the Q&A forum

---

## 2. Admin Dashboard & Management

- **Branch-wise overview cards**: attendance averages, fee collection stats, student counts
- **Upcoming test schedule** at a glance
- **Student management**: add/remove students, assign to branch + batch (JEE/NEET), link parent account
- **Teacher management**: add/remove teachers, assign to branch + batches + subjects
- **Announcement system**: post notices to a specific branch, all branches, or a specific batch
- **Cross-branch leaderboard**: top 10 students by average test score (visible to all roles)
- All dates in **DD/MM/YYYY** format throughout the app

---

## 3. Attendance System

- **Teacher marks attendance** daily for their batch — simple present/absent toggle per student
- Calendar view showing attendance history
- **Student view**: see their own attendance percentage and daily history
- **Parent view**: same attendance data as student
- **Auto-alert trigger**: if a student is absent 3 consecutive days, an in-app notification is generated for the parent (SMS-ready for later wiring)

---

## 4. Assignments & Submissions

- **Teachers upload assignments** (PDF/images) tagged to batch + subject with a due date
- **Students download** assignments and **upload submissions** (PDF)
- **Teacher view**: see which students have submitted vs. pending, download submissions
- **Parent view**: can see assignments posted and whether their child has submitted

---

## 5. Test Scores

- **Teachers enter scores** after each test — test belongs to a batch + subject, student gets score out of total marks
- Percentage auto-calculated and displayed
- **Below 40% flagged in red** on both student and parent views
- Scores feed into the **cross-branch leaderboard** (top 10 by average score, name + score only — no clickable profile for other-branch students)

---

## 6. Q&A / Doubt Forum (Student + Teacher only)

- Per-subject doubt threads — students post questions, teachers reply
- Organized by subject within each batch
- **Students and teachers only** — parents cannot see or access this section

---

## 7. Fee Management

- **Fee plans**: Monthly ₹5,000 (JEE), ₹4,500 (NEET), or full-year with 10% discount
- **Admin marks payments manually** per student per month
- **Fee status tracking**: Paid / Pending / Overdue
- If unpaid by the 10th → in-app reminder notification to parent (SMS-ready)
- If unpaid by the 20th → student account shows **"Fee Due" yellow banner** on login (content remains accessible)
- **Downloadable monthly fee report** (CSV) on admin dashboard: all students, paid/unpaid status, total collected, branch-wise breakdown

---

## 8. Notifications System

- In-app notification center for all roles (bell icon)
- Notification triggers:
  - 3-day consecutive absence → parent notified
  - Fee reminder on 10th if unpaid → parent notified
  - New announcement → relevant students/parents notified
  - New assignment posted → students notified
- All notification triggers designed to be **easily wired to SMS** (MSG91 or similar) in a future phase

---

## 9. Weekly Parent Summary

- Every Saturday, parents see a **weekly summary card** on their dashboard: attendance percentage for the week + last test score
- This same data will be sent via SMS once an SMS provider is connected

---

## 10. Language Toggle (English / Hindi)

- Simple toggle in the top navigation bar
- All UI labels, buttons, navigation, and system messages available in both English and Hindi
- User's language preference saved to their profile
- User-generated content (assignments, announcements, Q&A posts) displayed as-is in whatever language the author typed

---

## 11. Branding & Footer

- **"Powered by ExamEdge Academy"** footer on every page
- Clean, simple design — no fancy animations, just functional and clear
- Mobile-first responsive layout with a comfortable desktop experience for admin and teachers

