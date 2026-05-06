# Coaching Institute Management API Documentation

## Base URL
All endpoints are relative to the backend server URL.

## Authentication
- **Public routes**: Prefixed with `/data/public/` or `/auth/extend-token` — no auth required
- **Protected routes**: Require `Authorization: Bearer <app_jwt_token>` header
- **Admin routes**: Require superadmin role (`app_role === 'superadmin'`)

---

## Auth Endpoints

### POST /auth/extend-token
Exchange a QwikBuild platform JWT for an app-specific JWT.

**Headers:**
- `Authorization: Bearer <qwikbuild_jwt_token>`

**Logic:**
- If QB JWT role is `admin` and user doesn't exist → auto-create as superadmin (active)
- If user exists and active → issue app JWT
- If user exists and pending → return `{ status: "pending", redirectTo: "/waiting-room" }`
- If user exists and inactive/suspended → return 403
- If user doesn't exist and QB role is not admin → return 404

**Success Response (200):**
```json
{
  "token": "eyJ...",
  "user": { "id": "1", "role": "superadmin" },
  "isNewUser": false,
  "redirectTo": "/dashboard"
}
```

**Pending Response (200):**
```json
{
  "isNewUser": false,
  "status": "pending",
  "message": "Account pending approval",
  "redirectTo": "/waiting-room"
}
```

**Error Responses:**
- 401: `{ "error": "Missing token" }` or `{ "error": "Invalid token: missing email" }`
- 403: `{ "error": "Account deactivated" }` or `{ "error": "Account suspended" }`
- 404: `{ "error": "No account found. Contact your administrator." }`

---

## Profile Endpoints (Protected)

### GET /profile/me
Get current user's full profile with role-specific data.

**Response (200):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "name": "John Doe",
  "phone": "1234567890",
  "appRole": "student",
  "status": "active",
  "isActive": true,
  "branchId": 1,
  "preferredLanguage": "en",
  "branchName": "Main Branch",
  "batches": [{ "batchId": 1, "batchName": "Math A", "joinedAt": "..." }],
  "linkedParents": [{ "parentId": 2, "parentName": "Jane", "parentEmail": "jane@example.com" }]
}
```

### PUT /profile/me
Update own profile (restricted fields only).

**Body:**
```json
{
  "name": "Updated Name",
  "phone": "9876543210",
  "preferred_language": "hi"
}
```

**Response (200):** Updated user object

### PUT /profile/me/language
Update preferred language.

**Body:** `{ "language": "en" }` or `{ "language": "hi" }`

---

## Admin Endpoints (Superadmin Only)

All `/admin/*` endpoints require superadmin role.

### User Management

#### GET /admin/users
List users with pagination, search, and filters.

**Query Params:**
- `page` (default: 1)
- `limit` (default: 20, max: 100)
- `search` — searches name and email (ILIKE)
- `role` — filter by app_role (teacher, student, parent, superadmin)
- `status` — filter by status (active, pending, inactive, suspended)
- `branch_id` — filter by branch
- `is_active` — filter by active status (true/false)

**Response (200):**
```json
{
  "data": [{ "id": 1, "email": "...", "name": "...", "appRole": "student", "branchName": "..." }],
  "total": 50,
  "page": 1,
  "limit": 20
}
```

#### POST /admin/users
Create a new user.

**Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "1234567890",
  "app_role": "student",
  "branch_id": 1,
  "preferred_language": "en"
}
```

**Validation:** `app_role` must be one of: teacher, student, parent (NOT superadmin)

**Response (201):** Created user object

#### GET /admin/users/:id
Get user details with batch assignments and parent-student links.

**Response (200):** User object with `batchAssignments` and/or `linkedStudents`/`linkedParents`

#### PUT /admin/users/:id
Update a user.

**Body:**
```json
{
  "name": "Updated Name",
  "phone": "...",
  "branch_id": 2,
  "preferred_language": "hi",
  "is_active": true
}
```

#### PUT /admin/users/:id/deactivate
Deactivate a user (sets is_active=false, status='inactive').

#### POST /admin/users/:id/activate
Activate a user (sets is_active=true, status='active').

#### PUT /admin/users/:id/status
Change user status.

**Body:** `{ "status": "active" }` — valid: active, suspended, rejected, inactive, pending

#### DELETE /admin/users/:id
Soft delete (deactivate) a user.

---

### Batch Management

#### POST /admin/batches
Create a batch.

**Body:**
```json
{
  "name": "Math Grade 10 - Batch A",
  "branch_id": 1,
  "description": "Morning batch for grade 10 math"
}
```

#### GET /admin/batches
List batches with student/teacher counts.

**Query Params:** `branch_id`, `is_active`, `page`, `limit`

**Response (200):**
```json
{
  "data": [{ "id": 1, "name": "...", "branchName": "...", "studentCount": 20, "teacherCount": 2 }],
  "total": 10,
  "page": 1,
  "limit": 20
}
```

#### GET /admin/batches/:id
Get batch details with assigned students and teachers.

**Response (200):**
```json
{
  "id": 1,
  "name": "Math Grade 10",
  "branchName": "Main Branch",
  "students": [{ "id": 1, "name": "Student A", "email": "..." }],
  "teachers": [{ "id": 2, "name": "Teacher B", "email": "...", "subject": "Math" }]
}
```

#### PUT /admin/batches/:id
Update a batch.

**Body:** `{ "name": "...", "description": "...", "is_active": true }`

#### POST /admin/batches/:id/students
Assign a student to a batch.

**Body:** `{ "student_id": 5 }`

#### DELETE /admin/batches/:id/students/:studentId
Remove a student from a batch.

#### POST /admin/batches/:id/teachers
Assign a teacher to a batch.

**Body:** `{ "teacher_id": 3, "subject": "Mathematics" }`

#### DELETE /admin/batches/:id/teachers/:teacherId
Remove a teacher from a batch.

#### DELETE /admin/batches/:id
Soft delete (deactivate) a batch.

---

### Parent-Student Links

#### POST /admin/parent-student
Link a parent to a student.

**Body:** `{ "parent_id": 10, "student_id": 5 }`

**Validation:** parent must have app_role='parent', student must have app_role='student'

#### GET /admin/parent-student
List all parent-student links with names and emails.

**Response (200):**
```json
[
  {
    "id": 1,
    "parentId": 10,
    "studentId": 5,
    "parentName": "Jane Doe",
    "parentEmail": "jane@example.com",
    "studentName": "John Doe",
    "studentEmail": "john@example.com",
    "createdAt": "2024-01-01T00:00:00Z"
  }
]
```

#### DELETE /admin/parent-student/:id
Remove a parent-student link.

---

### Branch Management

#### GET /admin/branches
List all branches.

**Query Params:** `search` — filter by name

#### POST /admin/branches
Create a branch.

**Body:** `{ "name": "Main Branch", "address": "123 Street", "contact_phone": "1234567890" }`

#### GET /admin/branches/:id
Get branch details with user counts by role.

**Response (200):**
```json
{
  "id": 1,
  "name": "Main Branch",
  "address": "123 Street",
  "contactPhone": "1234567890",
  "isActive": true,
  "userCounts": { "teachers": 5, "students": 20, "parents": 15 }
}
```

#### PUT /admin/branches/:id
Update a branch.

**Body:** `{ "name": "...", "address": "...", "contact_phone": "...", "is_active": true }`

#### DELETE /admin/branches/:id
Soft delete (deactivate) a branch.

---

## Public Endpoints

### GET /data/public/health
Health check endpoint.

**Response (200):** `{ "status": "ok" }`

---

## Teacher Assignment Management (Protected — teacher role)

All `/teacher/assignments/*` endpoints require authentication and `teacher` role.

### POST /teacher/assignments
Create a new assignment.

**Body:**
```json
{
  "title": "Chapter 5 Homework",
  "description": "Complete exercises 1-10",
  "batch_id": 1,
  "subject": "Mathematics",
  "file_key": "uploads/abc123.pdf",
  "file_name": "chapter5_homework.pdf",
  "deadline": "2025-03-15T23:59:59Z"
}
```

**Validation:**
- `title` and `deadline` are required (400 if missing)
- `batch_id` and `subject` are required (400 if missing)
- Teacher must be assigned to the batch+subject combination (403 if not)

**Response (201):**
```json
{
  "id": 1,
  "title": "Chapter 5 Homework",
  "description": "Complete exercises 1-10",
  "batchId": 1,
  "subject": "Mathematics",
  "teacherId": 3,
  "fileKey": "uploads/abc123.pdf",
  "fileName": "chapter5_homework.pdf",
  "deadline": "2025-03-15T23:59:59+00:00",
  "isActive": true,
  "createdAt": "2025-02-27T10:00:00+00:00",
  "updatedAt": "2025-02-27T10:00:00+00:00"
}
```

**Error Responses:**
- 400: `{ "error": "title and deadline are required" }`
- 403: `{ "error": "You are not assigned to this batch/subject" }`

---

### GET /teacher/assignments
List teacher's assignments with submission stats.

**Query Params:**
- `batch_id` (optional) — filter by batch
- `subject` (optional) — filter by subject

**Response (200):**
```json
[
  {
    "id": 1,
    "title": "Chapter 5 Homework",
    "subject": "Mathematics",
    "batchId": 1,
    "batchName": "Math Grade 10 - Batch A",
    "deadline": "2025-03-15T23:59:59+00:00",
    "fileName": "chapter5_homework.pdf",
    "isActive": true,
    "createdAt": "2025-02-27T10:00:00+00:00",
    "submissionCount": 15,
    "totalStudents": 20
  }
]
```

Ordered by deadline descending.

---

### GET /teacher/assignments/:id
Get assignment detail with per-student submission tracker.

**Response (200):**
```json
{
  "assignment": {
    "id": 1,
    "title": "Chapter 5 Homework",
    "description": "Complete exercises 1-10",
    "subject": "Mathematics",
    "batchId": 1,
    "batchName": "Math Grade 10 - Batch A",
    "deadline": "2025-03-15T23:59:59+00:00",
    "fileKey": "uploads/abc123.pdf",
    "fileName": "chapter5_homework.pdf",
    "isActive": true,
    "createdAt": "2025-02-27T10:00:00+00:00",
    "updatedAt": "2025-02-27T10:00:00+00:00"
  },
  "students": [
    {
      "studentId": 5,
      "studentName": "John Doe",
      "studentEmail": "john@example.com",
      "submitted": true,
      "submittedAt": "2025-03-10T14:30:00+00:00",
      "submissionFileKey": "uploads/sub_xyz.pdf",
      "submissionFileName": "john_homework.pdf"
    },
    {
      "studentId": 6,
      "studentName": "Jane Smith",
      "studentEmail": "jane@example.com",
      "submitted": false,
      "submittedAt": null,
      "submissionFileKey": null,
      "submissionFileName": null
    }
  ]
}
```

**Error Responses:**
- 404: `{ "error": "Assignment not found" }` (not found or not owned by teacher)

---

### PUT /teacher/assignments/:id
Update an assignment.

**Body (all fields optional):**
```json
{
  "title": "Updated Title",
  "description": "Updated description",
  "deadline": "2025-03-20T23:59:59Z",
  "file_key": "uploads/new_file.pdf",
  "file_name": "new_file.pdf"
}
```

**Response (200):** Updated assignment object

**Error Responses:**
- 404: `{ "error": "Assignment not found" }` (not found or not owned by teacher)

---

### DELETE /teacher/assignments/:id
Delete an assignment (hard delete, cascades to submissions).

**Response (200):**
```json
{ "success": true, "message": "Assignment deleted" }
```

**Error Responses:**
- 404: `{ "error": "Assignment not found" }` (not found or not owned by teacher)

---

## Student Assignment Access (Protected — student role)

All `/student/assignments/*` endpoints require authentication and `student` role.

### GET /student/assignments
List assignments for the student's enrolled batches.

**Query Params:**
- `subject` (optional) — filter by subject
- `status` (optional) — filter by submission status: `"pending"`, `"submitted"`, `"overdue"`

**Response (200):**
```json
[
  {
    "id": 1,
    "title": "Chapter 5 Homework",
    "description": "Complete exercises 1-10",
    "subject": "Mathematics",
    "teacherName": "Mr. Smith",
    "batchName": "Math Grade 10 - Batch A",
    "deadline": "2025-03-15T23:59:59+00:00",
    "fileName": "chapter5_homework.pdf",
    "fileKey": "uploads/abc123.pdf",
    "submissionStatus": "pending",
    "submittedAt": null
  }
]
```

`submissionStatus` values:
- `"submitted"` — student has submitted
- `"overdue"` — deadline passed, no submission
- `"pending"` — deadline not yet passed, no submission

Ordered by deadline ascending (nearest first). Only active assignments shown.

---

### GET /student/assignments/:id
Get single assignment detail with own submission info.

**Response (200):**
```json
{
  "id": 1,
  "title": "Chapter 5 Homework",
  "description": "Complete exercises 1-10",
  "subject": "Mathematics",
  "batchId": 1,
  "batchName": "Math Grade 10 - Batch A",
  "teacherName": "Mr. Smith",
  "deadline": "2025-03-15T23:59:59+00:00",
  "fileKey": "uploads/abc123.pdf",
  "fileName": "chapter5_homework.pdf",
  "isActive": true,
  "createdAt": "2025-02-27T10:00:00+00:00",
  "submission": {
    "submissionId": 12,
    "fileKey": "uploads/sub_xyz.pdf",
    "fileName": "my_homework.pdf",
    "submittedAt": "2025-03-10T14:30:00+00:00"
  }
}
```

`submission` is `null` if student hasn't submitted yet.

**Error Responses:**
- 403: `{ "error": "You don't have access to this assignment" }` (student not in assignment's batch)
- 404: `{ "error": "Assignment not found" }`

---

### POST /student/assignments/:id/submit
Submit an answer to an assignment.

**Body:**
```json
{
  "file_key": "uploads/student_answer.pdf",
  "file_name": "my_homework.pdf"
}
```

**Validation:**
- `file_key` and `file_name` are required (400 if missing)
- Student must be enrolled in the assignment's batch (403 if not)
- Deadline must not have passed (400 if passed)
- Student must not have already submitted (409 if duplicate)

**Response (201):**
```json
{
  "id": 12,
  "assignmentId": 1,
  "studentId": 5,
  "fileKey": "uploads/student_answer.pdf",
  "fileName": "my_homework.pdf",
  "submittedAt": "2025-03-10T14:30:00+00:00"
}
```

**Error Responses:**
- 400: `{ "error": "file_key and file_name are required" }`
- 400: `{ "error": "Submission deadline has passed" }`
- 403: `{ "error": "You don't have access to this assignment" }`
- 404: `{ "error": "Assignment not found" }`
- 409: `{ "error": "You have already submitted this assignment" }`

---

## Parent Assignment View (Protected — parent role)

All `/parent/assignments/*` endpoints require authentication and `parent` role.

### GET /parent/assignments
List assignments for all linked children (read-only view).

**Query Params:**
- `student_id` (optional) — filter for a specific linked child

**Response (200):**
```json
[
  {
    "assignmentId": 1,
    "title": "Chapter 5 Homework",
    "subject": "Mathematics",
    "batchName": "Math Grade 10 - Batch A",
    "deadline": "2025-03-15T23:59:59+00:00",
    "studentId": 5,
    "studentName": "John Doe",
    "submissionStatus": "submitted",
    "submittedAt": "2025-03-10T14:30:00+00:00"
  },
  {
    "assignmentId": 2,
    "title": "Science Lab Report",
    "subject": "Science",
    "batchName": "Science Grade 10",
    "deadline": "2025-03-18T23:59:59+00:00",
    "studentId": 5,
    "studentName": "John Doe",
    "submissionStatus": "pending",
    "submittedAt": null
  }
]
```

`submissionStatus` values: `"submitted"`, `"overdue"`, `"pending"`

Ordered by deadline ascending. Only active assignments shown.

**Error Responses:**
- 403: `{ "error": "You are not linked to this student" }` (when student_id filter used for unlinked student)

---

## Admin Fee Management (Superadmin Only)

All `/admin/*` fee endpoints require superadmin role.

### Fee Plan CRUD

#### GET /admin/fee-plans
List all fee plans.

**Query Params:**
- `is_active` (optional) — `"true"` or `"false"` to filter by active status

**Response (200):**
```json
[
  {
    "id": 1,
    "name": "Monthly Standard",
    "courseType": "Science",
    "planType": "monthly",
    "amount": 5000,
    "discountPercentage": 10,
    "isActive": true,
    "created_at": "15/01/2025",
    "updated_at": "15/01/2025"
  }
]
```

#### POST /admin/fee-plans
Create a new fee plan.

**Body:**
```json
{
  "name": "Monthly Standard",
  "course_type": "Science",
  "plan_type": "monthly",
  "amount": 5000,
  "discount_percentage": 10
}
```

**Validation:**
- `name` and `plan_type` are required
- `plan_type` must be `"monthly"` or `"yearly"`
- `amount` must be a positive integer

**Response (201):** Created fee plan object

#### PUT /admin/fee-plans/:id
Update a fee plan.

**Body (all fields optional):**
```json
{
  "name": "Updated Name",
  "course_type": "Math",
  "plan_type": "yearly",
  "amount": 50000,
  "discount_percentage": 15,
  "is_active": false
}
```

**Response (200):** Updated fee plan object
**Error:** 404 if not found

---

### Student Fee Plan Assignment

#### POST /admin/students/:id/assign-fee-plan
Assign a fee plan to a student. Auto-generates fee records.

**Body:**
```json
{
  "fee_plan_id": 1,
  "start_month": 4,
  "start_year": 2025
}
```

**Logic:**
- **Monthly plans**: Generates 12 student_fees records (one per month starting from start_month/start_year)
- **Yearly plans**: Generates 1 student_fees record
- Amount calculated as: `Math.round(plan.amount * (100 - discount_percentage) / 100)`
- Due date set to 10th of each month
- Skips months where a record already exists (idempotent)

**Response (201):**
```json
{
  "assigned_count": 12,
  "skipped_count": 0,
  "records": [{ "id": 1, "studentId": 5, "month": 4, "year": 2025, "amountDue": 4500, "status": "pending", ... }]
}
```

**Error Responses:**
- 404: Student not found or fee plan not found/inactive

---

### Fee Record Management

#### GET /admin/fees
List all student fees with filters and pagination.

**Query Params:**
- `branch_id` (optional) — filter by branch
- `batch_id` (optional) — filter by batch
- `month` (optional) — filter by month (1-12)
- `year` (optional) — filter by year
- `status` (optional) — `"pending"`, `"paid"`, or `"overdue"`
- `search` (optional) — partial match on student name
- `page` (default: 1)
- `limit` (default: 20)

**Response (200):**
```json
{
  "data": [
    {
      "id": 1,
      "student_name": "John Doe",
      "student_id": 5,
      "branch_name": "Main Branch",
      "batch_name": "Math Grade 10",
      "course_type": "Science",
      "month": 4,
      "year": 2025,
      "amount_due": 4500,
      "amount_paid": 0,
      "status": "pending",
      "due_date": "10/04/2025",
      "paid_date": null
    }
  ],
  "total": 50,
  "page": 1,
  "limit": 20
}
```

#### PUT /admin/fees/:id/mark-paid
Mark a fee record as paid.

**Body:**
```json
{
  "amount_paid": 4500,
  "paid_date": "2025-04-08T00:00:00Z"
}
```
`paid_date` is optional, defaults to current timestamp.

**Response (200):** Updated student_fees record
**Error:** 404 if not found

---

### Fee Reports

#### GET /admin/fees/report/:month/:year
Generate fee report for a specific month/year.

**Response (200):**
```json
{
  "month": 4,
  "year": 2025,
  "summary": {
    "total_collected": 45000,
    "total_pending": 22500,
    "total_overdue": 9000,
    "total_students": 15
  },
  "branch_breakdown": [
    {
      "branch_name": "Main Branch",
      "collected": 30000,
      "pending": 15000,
      "overdue": 4500,
      "student_count": 10
    }
  ],
  "students": [
    {
      "student_name": "John Doe",
      "branch": "Main Branch",
      "batch": "Math Grade 10",
      "amount_due": 4500,
      "amount_paid": 4500,
      "status": "paid"
    }
  ]
}
```

#### GET /admin/fees/report/download/:month/:year
Returns the same data structure as the report endpoint above (frontend handles CSV generation).

---

## Student Fee Endpoints (Protected — student role)

All `/student/fees/*` endpoints require authentication and `student` role.

### GET /student/fees
Get the authenticated student's own fee records.

**Response (200):**
```json
{
  "fee_plan": {
    "name": "Monthly Standard",
    "plan_type": "monthly",
    "amount": 5000
  },
  "fees": [
    {
      "id": 1,
      "month": 6,
      "year": 2025,
      "amount_due": 4500,
      "amount_paid": 4500,
      "status": "paid",
      "due_date": "10/06/2025",
      "paid_date": "08/06/2025"
    }
  ]
}
```

`fee_plan` is `null` if no fees assigned. Fees sorted by year DESC, month DESC.

### GET /student/fees/status
Quick overdue check for the authenticated student.

**Response (200):**
```json
{
  "has_overdue": true,
  "overdue_months": [
    { "month": 4, "year": 2025, "amount_due": 4500 }
  ]
}
```

---

## Parent Fee Endpoints (Protected — parent role)

All `/parent/fees/*` endpoints require authentication and `parent` role.

### GET /parent/fees/:studentId
Get a specific child's fee records.

**Authorization:** Verifies the student is linked to the authenticated parent via `parent_students` table. Returns 403 if not authorized.

**Response (200):** Same format as `GET /student/fees`

---

## Cron Endpoints (No Auth — called by scheduler)

### POST /cron/fee-overdue-check
Daily check for overdue fees and sending reminders.

**Schedule:** Daily at 19:30 UTC (01:00 IST next day)

**Logic:**
1. Finds all pending fees for the current month/year
2. If current day >= 10: sends `fee_reminder` notification to each student's parent(s)
3. If current day >= 20: marks fee as `overdue` and sends `fee_overdue` notification
4. Deduplicates notifications (won't send if one already exists with same type + related_id)

**Response (200):**
```json
{
  "processed": 25,
  "reminders_sent": 10,
  "marked_overdue": 5
}
```

### POST /cron/generate-monthly-fee-report
Generates a fee report for the previous month (runs on 1st of each month).

**Schedule:** 1st of every month at 19:30 UTC

**Logic:**
1. Calculates previous month/year
2. Aggregates all student fees for that period
3. Stores report as JSON in `fee_reports` table (idempotent — updates if exists)

**Response (200):**
```json
{
  "month": 3,
  "year": 2025,
  "status": "generated",
  "summary": {
    "total_collected": 150000,
    "total_pending": 30000,
    "total_overdue": 15000
  }
}
```

---

## Student Doubt Forum (Protected — student role)

All `/student/doubts/*` endpoints require authentication and `student` role.

### POST /student/doubts
Create a new doubt.

**Body:**
```json
{
  "subject": "Mathematics",
  "title": "How to solve quadratic equations?",
  "body": "I'm confused about the discriminant method. Can someone explain step by step?"
}
```

**Validation:**
- `subject`, `title`, and `body` are all required and must be non-empty (400 if missing)
- Student must be enrolled in at least one batch (400 if not)
- Batch is automatically determined from the student's enrollment

**Response (201):**
```json
{
  "id": 1,
  "batchId": 3,
  "subject": "Mathematics",
  "studentId": 5,
  "title": "How to solve quadratic equations?",
  "body": "I'm confused about the discriminant method...",
  "isResolved": false,
  "resolvedBy": null,
  "resolvedAt": null,
  "createdAt": "2025-02-27T10:00:00+00:00",
  "updatedAt": "2025-02-27T10:00:00+00:00"
}
```

**Error Responses:**
- 400: `{ "error": "Student is not enrolled in any batch" }`
- 400: `{ "error": "Subject is required" }` / `{ "error": "Title is required" }` / `{ "error": "Body is required" }`

---

### GET /student/doubts
List doubts for the student's batch with pagination and filters.

**Query Params:**
- `subject` (optional) — filter by subject string
- `resolved` (optional) — `"true"` or `"false"` to filter by resolution status
- `page` (default: 1)
- `limit` (default: 20, max: 100)

**Response (200):**
```json
{
  "data": [
    {
      "id": 1,
      "title": "How to solve quadratic equations?",
      "body": "I'm confused about the discriminant method. Can someone explain step by step? This is a long...",
      "studentName": "John Doe",
      "subject": "Mathematics",
      "replyCount": 3,
      "isResolved": false,
      "createdAt": "2025-02-27T10:00:00+00:00"
    }
  ],
  "total": 15,
  "page": 1,
  "limit": 20
}
```

**Notes:**
- `body` is truncated to 150 characters + "..." if longer
- Sorted by `createdAt` DESC (newest first)
- Returns empty data if student is not enrolled in any batch

---

### GET /student/doubts/:id
Get doubt detail with all replies.

**Response (200):**
```json
{
  "id": 1,
  "title": "How to solve quadratic equations?",
  "body": "I'm confused about the discriminant method. Can someone explain step by step?",
  "studentName": "John Doe",
  "subject": "Mathematics",
  "batchName": "Math Grade 10 - Batch A",
  "isResolved": true,
  "resolvedByName": "Mr. Smith",
  "resolvedAt": "2025-02-28T14:00:00+00:00",
  "createdAt": "2025-02-27T10:00:00+00:00",
  "replies": [
    {
      "id": 1,
      "userName": "Mr. Smith",
      "userRole": "teacher",
      "body": "Great question! The discriminant is b²-4ac...",
      "createdAt": "2025-02-27T11:00:00+00:00"
    },
    {
      "id": 2,
      "userName": "John Doe",
      "userRole": "student",
      "body": "Thank you! That makes sense now.",
      "createdAt": "2025-02-27T12:00:00+00:00"
    }
  ]
}
```

**Notes:**
- `resolvedByName` is `null` if doubt is not resolved
- Replies sorted by `createdAt` ASC (chronological order)

**Error Responses:**
- 403: `{ "error": "You don't have access to this doubt" }` (doubt is in a different batch)
- 404: `{ "error": "Doubt not found" }`

---

### POST /student/doubts/:id/replies
Add a reply to a doubt.

**Body:**
```json
{
  "body": "I have the same question! Can you elaborate on the formula?"
}
```

**Validation:**
- `body` is required and must be non-empty (400 if missing)
- Student must be in the same batch as the doubt (403 if not)

**Response (201):**
```json
{
  "id": 3,
  "doubtId": 1,
  "userId": 5,
  "body": "I have the same question! Can you elaborate on the formula?",
  "createdAt": "2025-02-27T13:00:00+00:00"
}
```

**Error Responses:**
- 400: `{ "error": "Reply body is required" }`
- 403: `{ "error": "You don't have access to this doubt" }`
- 404: `{ "error": "Doubt not found" }`

---

## Teacher Doubt Forum (Protected — teacher role)

All `/teacher/doubts/*` endpoints require authentication and `teacher` role.

### GET /teacher/doubts
List doubts for teacher's assigned batches and subjects.

**Query Params:**
- `batchId` (optional) — filter by specific batch ID
- `resolved` (optional) — `"true"` or `"false"` to filter by resolution status

**Response (200):**
```json
{
  "data": [
    {
      "id": 1,
      "title": "How to solve quadratic equations?",
      "body": "I'm confused about the discriminant method. Can someone explain step by step? This is a long...",
      "studentName": "John Doe",
      "subject": "Mathematics",
      "batchName": "Math Grade 10 - Batch A",
      "replyCount": 3,
      "isResolved": false,
      "createdAt": "2025-02-27T10:00:00+00:00"
    }
  ],
  "total": 8
}
```

**Notes:**
- Only shows doubts where the (batchId, subject) matches the teacher's assignments in `batch_teachers`
- `body` is truncated to 150 characters + "..."
- Sorted: unresolved first (`isResolved` ASC), then by `createdAt` DESC
- Returns empty data if teacher has no batch assignments

---

### GET /teacher/doubts/:id
Get doubt detail with all replies.

**Response (200):**
```json
{
  "id": 1,
  "title": "How to solve quadratic equations?",
  "body": "Full body text here...",
  "studentName": "John Doe",
  "subject": "Mathematics",
  "batchName": "Math Grade 10 - Batch A",
  "isResolved": false,
  "resolvedByName": null,
  "resolvedAt": null,
  "createdAt": "2025-02-27T10:00:00+00:00",
  "replies": [
    {
      "id": 1,
      "userName": "John Doe",
      "userRole": "student",
      "body": "I'm confused about the discriminant...",
      "createdAt": "2025-02-27T10:05:00+00:00"
    }
  ]
}
```

**Error Responses:**
- 403: `{ "error": "You don't have access to this doubt" }` (doubt's batch+subject doesn't match teacher's assignments)
- 404: `{ "error": "Doubt not found" }`

---

### POST /teacher/doubts/:id/replies
Teacher replies to a doubt.

**Body:**
```json
{
  "body": "Great question! The discriminant formula is b²-4ac. Here's how to use it..."
}
```

**Validation:**
- `body` is required and must be non-empty (400 if missing)
- Teacher must be assigned to the doubt's batch+subject combination (403 if not)

**Response (201):**
```json
{
  "id": 4,
  "doubtId": 1,
  "userId": 3,
  "body": "Great question! The discriminant formula is b²-4ac...",
  "createdAt": "2025-02-27T14:00:00+00:00"
}
```

**Error Responses:**
- 400: `{ "error": "Reply body is required" }`
- 403: `{ "error": "You don't have access to this doubt" }`
- 404: `{ "error": "Doubt not found" }`

---

### PUT /teacher/doubts/:id/resolve
Mark a doubt as resolved.

**Response (200):**
```json
{
  "id": 1,
  "batchId": 3,
  "subject": "Mathematics",
  "studentId": 5,
  "title": "How to solve quadratic equations?",
  "body": "I'm confused about the discriminant method...",
  "isResolved": true,
  "resolvedBy": 3,
  "resolvedAt": "2025-02-28T14:00:00+00:00",
  "createdAt": "2025-02-27T10:00:00+00:00",
  "updatedAt": "2025-02-28T14:00:00+00:00"
}
```

**Error Responses:**
- 403: `{ "error": "You don't have access to this doubt" }` (doubt's batch+subject doesn't match teacher's assignments)
- 404: `{ "error": "Doubt not found" }`

---

## Error Response Format
All errors follow: `{ "error": "Error message" }` with appropriate HTTP status code.

| Status | Meaning |
|--------|---------|
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Missing or invalid token |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found - Resource doesn't exist |
| 409 | Conflict - Duplicate resource |
| 500 | Internal Server Error |

---

## Admin Announcements Endpoints

All admin announcement endpoints require superadmin authentication.

### POST /admin/announcements
Create a new announcement and generate notifications for targeted users.

**Request Body:**
```json
{
  "title": "Important Update",
  "body": "This is the announcement content...",
  "target_type": "all",
  "target_id": null
}
```

- `target_type` must be one of: `"all"`, `"branch"`, `"batch"`
- `target_id` is required for `"branch"` and `"batch"` target types, null for `"all"`

**Success Response (201):**
```json
{
  "id": 1,
  "title": "Important Update",
  "body": "This is the announcement content...",
  "targetType": "all",
  "targetId": null,
  "createdBy": 1,
  "isActive": true,
  "createdAt": "2025-01-01T00:00:00.000Z",
  "notificationsGenerated": 25
}
```

**Error Responses:**
- 400: `{ "error": "title must be a non-empty string" }`
- 400: `{ "error": "body must be a non-empty string" }`
- 400: `{ "error": "target_type must be one of 'all', 'branch', 'batch'" }`
- 400: `{ "error": "Branch not found or inactive" }`
- 400: `{ "error": "Batch not found or inactive" }`

---

### GET /admin/announcements
List all active announcements with creator name, target name, and notification count.

**Query Parameters:**
- `target_type` (optional): Filter by target type (`"all"`, `"branch"`, `"batch"`)

**Success Response (200):**
```json
{
  "data": [
    {
      "id": 1,
      "title": "Important Update",
      "body": "This is the announcement content...",
      "targetType": "all",
      "targetId": null,
      "targetName": "All Users",
      "createdBy": "Admin Name",
      "createdAt": "2025-01-01T00:00:00.000Z",
      "notificationCount": 25
    }
  ]
}
```

---

### GET /admin/announcements/reach-estimate
Estimate how many students and parents would be reached by an announcement.

**Query Parameters:**
- `target_type` (required): One of `"all"`, `"branch"`, `"batch"`
- `target_id` (required for `"branch"` and `"batch"`): The branch or batch ID

**Success Response (200):**
```json
{
  "students": 15,
  "parents": 10,
  "total": 25
}
```

**Error Responses:**
- 400: `{ "error": "target_type must be one of 'all', 'branch', 'batch'" }`

---

### DELETE /admin/announcements/:id
Soft delete an announcement (sets isActive to false).

**Success Response (200):**
```json
{
  "success": true,
  "message": "Announcement deleted"
}
```

**Error Responses:**
- 400: `{ "error": "Invalid announcement ID" }`
- 404: `{ "error": "Announcement not found" }`

---

## Cron Endpoints

### POST /cron/weekly-parent-report
Weekly cron job (Saturdays 00:30 UTC / 06:00 IST) that generates progress report notifications for parents about their linked students.

Each report includes:
- Attendance percentage for the past 7 days
- Most recent test score with percentage

**Success Response (200):**
```json
{
  "success": true,
  "reportsGenerated": 12,
  "message": "Weekly parent reports generated"
}
```

---

## Notifications Endpoint Updates

### GET /notifications
List notifications for the authenticated user.

**Query Parameters:**
- `page` (optional, default: 1): Page number
- `limit` (optional, default: 20): Items per page
- `unread_only` (optional): Set to `"true"` to show only unread notifications
- `type` (optional): Filter by notification type. Valid values: `"announcement"`, `"fee_reminder"`, `"fee_overdue"`, `"weekly_report"`, `"absence_alert"`
