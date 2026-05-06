# Coaching Academy Backend API Documentation

## Base URL
All API endpoints are served from the backend server. Protected routes require a valid extended JWT in the `Authorization: Bearer <token>` header.

---

## Authentication

### POST `/auth/extend-token`
Exchange a QwikBuild platform JWT for an app-specific extended JWT.

**Auth:** QwikBuild JWT in `Authorization: Bearer <token>` header (NOT extended JWT)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `role` | string (optional) | Requested role for signup (ignored for existing users) |

**Response (Active User - 200):**
```json
{
  "token": "eyJ...",
  "user": { "id": "uuid", "role": "admin" },
  "isNewUser": false
}
```

**Response (Pending User - 200):**
```json
{
  "isNewUser": true,
  "status": "pending",
  "message": "Your account is pending admin approval",
  "redirectTo": "/waiting-room"
}
```

**Response (Suspended/Rejected - 403):**
```json
{ "error": "Account suspended" }
```

---

## Public Routes (No Auth Required)

### GET `/data/public/health`
Health check endpoint.

**Response (200):**
```json
{ "status": "ok" }
```

---

## User Management (Admin/Superadmin Only)

### GET `/api/users`
List all users with pagination, search, and filters.

**Auth:** Required (admin or superadmin)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `role` | string | Filter by role (teacher, student, parent, admin) |
| `branch_id` | uuid | Filter by branch |
| `status` | string | Filter by status (active, pending, suspended, rejected) |
| `search` | string | Search in fullName and email |
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20, max: 100) |

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "fullName": "John Doe",
      "phone": "1234567890",
      "role": "student",
      "status": "active",
      "branchId": "uuid",
      "avatarUrl": null,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 50,
  "page": 1,
  "limit": 20
}
```

### POST `/api/users`
Admin creates a new user (teacher/student/parent).

**Auth:** Required (admin or superadmin)

**Request Body:**
```json
{
  "email": "user@example.com",
  "fullName": "John Doe",
  "phone": "1234567890",
  "role": "student",
  "branchId": "uuid",
  "studentId": "uuid"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | User email (unique) |
| `fullName` | string | No | Full name |
| `phone` | string | No | Phone number |
| `role` | string | Yes | Must be "teacher", "student", or "parent" |
| `branchId` | uuid | No | Branch assignment |
| `studentId` | uuid | No | If role=parent, links parent to student |

**Response (201):** Created user object

### GET `/api/users/:id`
Get single user details with branch info.

**Auth:** Required (admin or superadmin)

**Response (200):** User object with branch relation
**Response (404):** `{ "error": "User not found" }`

### PUT `/api/users/:id`
Update user details. Cannot modify superadmin users. Cannot change role.

**Auth:** Required (admin or superadmin)

**Request Body:**
```json
{
  "fullName": "Jane Doe",
  "phone": "9876543210",
  "branchId": "uuid",
  "status": "active"
}
```

**Response (200):** Updated user object

### DELETE `/api/users/:id`
Soft delete - sets user status to "suspended". Cannot delete superadmin.

**Auth:** Required (admin or superadmin)

**Response (200):** `{ "success": true }`

### PUT `/api/users/:id/status`
Change user status (approve/reject/suspend).

**Auth:** Required (admin or superadmin)

**Request Body:**
```json
{ "status": "active" }
```

| Status | Description |
|--------|-------------|
| `active` | Approve user (grants access) |
| `suspended` | Suspend user (revokes access) |
| `rejected` | Reject user (denies access) |

**Response (200):** Updated user object

---

## Profile (Any Authenticated User)

### GET `/api/profile`
Get current user's profile with branch info.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "fullName": "John Doe",
  "phone": "1234567890",
  "role": "student",
  "status": "active",
  "branchId": "uuid",
  "avatarUrl": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z",
  "branch": { "id": "uuid", "name": "Main Branch", "city": "Bangalore" }
}
```

### PUT `/api/profile`
Update own profile. Only fullName, phone, and avatarUrl can be changed.

**Auth:** Required (any authenticated user)

**Request Body:**
```json
{
  "fullName": "Updated Name",
  "phone": "9876543210",
  "avatarUrl": "https://..."
}
```

**Response (200):** Updated user object

---

## Branches (Any Authenticated User)

### GET `/api/branches`
List all branches. Optionally filter by active status.

**Auth:** Required (any authenticated user)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `active` | string | If "true", only returns active branches |

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Main Branch",
      "address": "123 Street",
      "city": "Bangalore",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

### GET `/api/branches/:id`
Get single branch details.

**Auth:** Required (any authenticated user)

**Response (200):** Branch object
**Response (404):** `{ "error": "Branch not found" }`

---

## File Upload/Download

### POST `/files/presigned-url/upload`
Get a presigned URL for uploading a file.

**Auth:** Required

**Request Body:**
```json
{ "fileName": "document.pdf", "contentType": "application/pdf" }
```

**Response (200):**
```json
{ "url": "https://presigned-upload-url...", "key": "file-key" }
```

### GET `/files/presigned-url/download?key=<file-key>`
Get a presigned URL for downloading a file.

**Auth:** Required

**Response (200):**
```json
{ "url": "https://presigned-download-url..." }
```

---

## Attendance Tracking

### POST `/api/attendance/mark`
Teacher marks attendance for a class. Upserts records and locks them.

**Auth:** Required (teacher or admin)

**Request Body:**
```json
{
  "class_schedule_id": "uuid",
  "date": "2024-06-15",
  "records": [
    { "student_id": "uuid", "status": "present" },
    { "student_id": "uuid", "status": "absent" },
    { "student_id": "uuid", "status": "late" }
  ]
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `class_schedule_id` | uuid | Yes | The class schedule to mark attendance for |
| `date` | string | Yes | Date in YYYY-MM-DD format (must be today) |
| `records` | array | Yes | Array of student attendance records |
| `records[].student_id` | uuid | Yes | Student ID |
| `records[].status` | string | Yes | One of: `present`, `absent`, `late` |

**Validation:**
- Class schedule must exist and be active
- Teachers can only mark attendance for their own classes
- Date must be today
- If attendance is already locked for this class+date, returns 400
- After marking, all records are automatically locked
- If a student is absent for 3 consecutive classes, a notification is sent to their parent

**Response (200):**
```json
{ "success": true, "marked": 3 }
```

**Error Responses:**
- `400`: Missing fields, invalid date, or attendance already locked
- `403`: Teacher not assigned to this class
- `404`: Class schedule not found or inactive

---

### PUT `/api/attendance/:id`
Admin-only edit of a locked attendance record.

**Auth:** Required (admin only; superadmin always allowed)

**Request Body:**
```json
{ "status": "present" }
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `status` | string | Yes | One of: `present`, `absent`, `late` |

**Response (200):**
```json
{
  "id": "uuid",
  "classScheduleId": "uuid",
  "studentId": "uuid",
  "teacherId": "uuid",
  "date": "2024-06-15",
  "status": "present",
  "markedAt": "2024-06-15T10:00:00.000Z",
  "isLocked": true,
  "createdAt": "2024-06-15T10:00:00.000Z"
}
```

**Error Responses:**
- `400`: Invalid status
- `403`: Record not in admin's branch
- `404`: Attendance record not found

---

### GET `/api/attendance`
List attendance records with filters and role-based access.

**Auth:** Required (any authenticated user)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `class_schedule_id` | uuid | Filter by class schedule |
| `student_id` | uuid | Filter by student |
| `date_from` | string | Start date filter (YYYY-MM-DD) |
| `date_to` | string | End date filter (YYYY-MM-DD) |
| `branch_id` | uuid | Filter by branch (admin/superadmin) |
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20) |

**Role-based filtering:**
- **admin/superadmin**: Can see all records; admin filtered by branch if assigned
- **teacher**: Only sees records they marked
- **student**: Only sees their own records
- **parent**: Only sees records for their linked children

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "classScheduleId": "uuid",
      "studentId": "uuid",
      "teacherId": "uuid",
      "date": "2024-06-15",
      "status": "present",
      "markedAt": "2024-06-15T10:00:00.000Z",
      "isLocked": true,
      "studentName": "John Doe",
      "subjectName": "Physics",
      "dayOfWeek": "monday",
      "startTime": "09:00",
      "endTime": "10:00"
    }
  ],
  "total": 50,
  "page": 1,
  "limit": 20
}
```

---

### GET `/api/attendance/by-date`
Get attendance for a specific date grouped by class.

**Auth:** Required (teacher or admin)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `date` | string | **Required.** Date in YYYY-MM-DD format |
| `branch_id` | uuid | Optional branch filter |

**Role-based filtering:**
- **teacher**: Only sees their classes
- **admin**: Filtered by branch if assigned

**Response (200):**
```json
{
  "date": "2024-06-15",
  "classes": [
    {
      "classScheduleId": "uuid",
      "subjectName": "Physics",
      "dayOfWeek": "monday",
      "startTime": "09:00",
      "endTime": "10:00",
      "records": [
        { "studentId": "uuid", "studentName": "John Doe", "status": "present" },
        { "studentId": "uuid", "studentName": "Jane Doe", "status": "absent" }
      ]
    }
  ]
}
```

**Error Responses:**
- `400`: Missing `date` parameter

---

### GET `/api/attendance/student/:studentId`
Get attendance history for a specific student.

**Auth:** Required (any authenticated user with appropriate access)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `date_from` | string | Start date filter (YYYY-MM-DD) |
| `date_to` | string | End date filter (YYYY-MM-DD) |

**Access control:**
- **admin/superadmin**: Can view any student
- **teacher**: Must teach the student (via batches)
- **student**: Can only view own attendance (`studentId` must match JWT userId)
- **parent**: Must be linked to the student via parent_student table

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "date": "2024-06-15",
      "status": "present",
      "classScheduleId": "uuid",
      "isLocked": true,
      "subjectName": "Physics",
      "dayOfWeek": "monday",
      "startTime": "09:00",
      "endTime": "10:00"
    }
  ]
}
```

**Error Responses:**
- `403`: Insufficient access to view this student's attendance

---

### GET `/api/attendance/summary`
Get aggregated attendance statistics.

**Auth:** Required (any authenticated user)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `branch_id` | uuid | Filter by branch |
| `date_from` | string | Start date filter (YYYY-MM-DD) |
| `date_to` | string | End date filter (YYYY-MM-DD) |
| `student_id` | uuid | Filter by student |
| `batch_id` | uuid | Filter by batch |

**Role-based access:**
- **student**: Forced to own student_id
- **parent**: Filtered to linked children
- **teacher**: Filtered to own classes (unless viewing a specific student they teach)
- **admin/superadmin**: Full access with optional branch filter

**Response (200):**
```json
{
  "totalClasses": 45,
  "presentCount": 38,
  "absentCount": 5,
  "lateCount": 2,
  "attendancePercentage": 89
}
```

---

### GET `/api/attendance/pending`
Get today's classes where attendance hasn't been marked yet.

**Auth:** Required (teacher or admin)

**Role-based filtering:**
- **teacher**: Only their own classes scheduled for today
- **admin**: All classes for today (filtered by branch if assigned)

**Response (200):**
```json
{
  "data": [
    {
      "classScheduleId": "uuid",
      "batchName": "JEE Physics Batch A",
      "subjectName": "Physics",
      "teacherName": "Dr. Smith",
      "dayOfWeek": "monday",
      "startTime": "09:00",
      "endTime": "10:00"
    }
  ]
}
```

---

### GET `/api/attendance/student/:studentId/streak`
Get the current consecutive absence streak for a student.

**Auth:** Required (any authenticated user with appropriate access)

**Access control:** Same as `GET /api/attendance/student/:studentId`

**Response (200):**
```json
{
  "studentId": "uuid",
  "currentAbsenceStreak": 3
}
```

**Error Responses:**
- `403`: Insufficient access to view this student's data

---

### GET `/api/attendance/report`
Admin consolidated attendance report with per-student statistics.

**Auth:** Required (admin only; superadmin always allowed)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `branch_id` | uuid | Filter by branch |
| `batch_id` | uuid | Filter by batch |
| `date_from` | string | Start date filter (YYYY-MM-DD) |
| `date_to` | string | End date filter (YYYY-MM-DD) |

**Response (200):**
```json
{
  "data": [
    {
      "studentId": "uuid",
      "studentName": "John Doe",
      "totalClasses": 45,
      "present": 38,
      "absent": 5,
      "late": 2,
      "percentage": 89
    }
  ]
}
```

---

## Performance Analytics

Base path: `/api/performance`

### GET `/api/performance/student/:studentId`
**Description:** Get student performance across all subjects (finalized tests only).

**Auth:** Required (role-based access control)

**Access Control:**
- `student`: own data only (studentId = userId)
- `parent`: linked children only (via parentStudent)
- `teacher`: students in their batches only
- `admin`/`superadmin`: students in their branch

**Response (200):**
```json
{
  "data": [
    {
      "subject_id": "uuid",
      "subject_name": "Mathematics",
      "tests": [
        {
          "test_id": "uuid",
          "test_name": "Unit Test 1",
          "date": "2025-01-15",
          "marks_obtained": 85,
          "max_marks": 100,
          "percentage": 85.0
        }
      ],
      "average_percentage": 82.5
    }
  ]
}
```

**Error Responses:**
- `403`: Access denied

---

### GET `/api/performance/student/:studentId/trends`
**Description:** Score trends over time per subject (for charting). Returns time-series data points sorted by date ASC.

**Auth:** Required (same access control as GET `/api/performance/student/:studentId`)

**Response (200):**
```json
{
  "data": [
    {
      "subject_id": "uuid",
      "subject_name": "Mathematics",
      "data_points": [
        {
          "date": "2025-01-10",
          "percentage": 78.0,
          "test_name": "Unit Test 1"
        },
        {
          "date": "2025-02-14",
          "percentage": 85.0,
          "test_name": "Mid Term"
        }
      ]
    }
  ]
}
```

**Error Responses:**
- `403`: Access denied

---

### GET `/api/performance/batch/:batchId/average`
**Description:** Batch average performance per subject for finalized tests.

**Auth:** Required (role-based access control)

**Access Control:**
- `teacher`: must own the batch (batches.teacherId = userId)
- `admin`/`superadmin`: batch must be in their branch
- `student`: must be enrolled in the batch
- `parent`: must have a child enrolled in the batch

**Response (200):**
```json
{
  "data": [
    {
      "subject_id": "uuid",
      "subject_name": "Mathematics",
      "average_percentage": 72.3,
      "test_count": 5
    }
  ]
}
```

**Error Responses:**
- `403`: Access denied
- `404`: Batch not found

---

### GET `/api/performance/student/:studentId/comparison`
**Description:** Student average vs batch average per subject. No individual student identities exposed in batch_avg.

**Auth:** Required (same access control as GET `/api/performance/student/:studentId`)

**Response (200):**
```json
{
  "data": [
    {
      "subject_id": "uuid",
      "subject_name": "Mathematics",
      "student_avg": 85.0,
      "batch_avg": 72.3
    }
  ]
}
```

**Error Responses:**
- `403`: Access denied

---

### GET `/api/performance/summary`
**Description:** Admin consolidated performance summary with branch breakdown.

**Auth:** Required (`admin` or `superadmin` only)

**Response (200):**
```json
{
  "data": {
    "total_tests": 45,
    "total_finalized": 38,
    "average_score_percentage": 68.5,
    "low_performers_count": 12,
    "by_branch": [
      {
        "branch_id": "uuid",
        "branch_name": "Main Branch",
        "avg_percentage": 71.2,
        "test_count": 20
      }
    ]
  }
}
```

**Notes:**
- `low_performers_count`: Students with overall average below 40% across all finalized tests
- For `admin`: Only shows data for their branch
- For `superadmin`: Shows data across all branches

**Error Responses:**
- `403`: Forbidden (insufficient role)

---

## Study Materials

Base path: `/api/materials`

### POST `/api/materials`
**Description:** Create a new study material entry (teacher uploads metadata after file upload).

**Auth:** Required (`teacher` only)

**Request Body:**
```json
{
  "batch_id": "uuid",
  "title": "Chapter 5 - Thermodynamics Notes",
  "description": "Comprehensive notes covering all topics in Chapter 5",
  "file_key": "abc123-document.pdf",
  "file_name": "thermodynamics-notes.pdf",
  "file_type": "application/pdf",
  "file_size": 204800,
  "topic": "Thermodynamics"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `batch_id` | uuid | Yes | Batch to associate the material with |
| `title` | string | Yes | Material title |
| `description` | string | No | Material description |
| `file_key` | string | Yes | S3 file key (from presigned upload) |
| `file_name` | string | Yes | Original file name |
| `file_type` | string | Yes | MIME type of the file |
| `file_size` | number | No | File size in bytes |
| `topic` | string | Yes | Topic/chapter name |

**Validation:**
- Teacher must own the batch (batch.teacherId = JWT userId)
- Subject is automatically derived from the batch

**Response (201):**
```json
{
  "id": "uuid",
  "batchId": "uuid",
  "subjectId": "uuid",
  "teacherId": "uuid",
  "title": "Chapter 5 - Thermodynamics Notes",
  "description": "Comprehensive notes covering all topics in Chapter 5",
  "fileKey": "abc123-document.pdf",
  "fileName": "thermodynamics-notes.pdf",
  "fileType": "application/pdf",
  "fileSize": 204800,
  "topic": "Thermodynamics",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Responses:**
- `400`: Missing required fields
- `403`: Teacher does not own the batch
- `404`: Batch not found

---

### GET `/api/materials`
**Description:** List study materials with filters and role-based access control.

**Auth:** Required (any authenticated role)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `batch_id` | uuid | Filter by batch |
| `subject_id` | uuid | Filter by subject |
| `topic` | string | Filter by exact topic |
| `search` | string | Search in title (case-insensitive) |
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20, max: 100) |

**Role-based filtering:**
- **teacher**: Only sees materials they uploaded
- **student**: Only sees materials in batches they are enrolled in
- **parent**: Only sees materials in batches their linked children are enrolled in
- **admin**: Only sees materials in batches within their branch
- **superadmin**: Sees all materials

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "batchId": "uuid",
      "batchName": "JEE Physics Batch A",
      "subjectId": "uuid",
      "subjectName": "Physics",
      "teacherId": "uuid",
      "teacherName": "Dr. Smith",
      "title": "Chapter 5 - Thermodynamics Notes",
      "description": "Comprehensive notes",
      "fileKey": "abc123-document.pdf",
      "fileName": "thermodynamics-notes.pdf",
      "fileType": "application/pdf",
      "fileSize": 204800,
      "topic": "Thermodynamics",
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 15,
  "page": 1,
  "limit": 20
}
```

---

### GET `/api/materials/topics`
**Description:** Get distinct topic names from accessible study materials.

**Auth:** Required (any authenticated role)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `subject_id` | uuid | Optional filter by subject |

**Role-based filtering:** Same as `GET /api/materials`

**Response (200):**
```json
{
  "data": ["Thermodynamics", "Kinematics", "Optics"]
}
```

---

### GET `/api/materials/:id`
**Description:** Get a single study material's details.

**Auth:** Required (any authenticated role)

**Access Control:**
- **teacher**: Must be the material's teacher
- **student**: Must be enrolled in the material's batch
- **parent**: Must have a child enrolled in the material's batch
- **admin**: Material's batch must be in their branch
- **superadmin**: Always allowed

**Response (200):**
```json
{
  "id": "uuid",
  "batchId": "uuid",
  "batchName": "JEE Physics Batch A",
  "subjectId": "uuid",
  "subjectName": "Physics",
  "teacherId": "uuid",
  "teacherName": "Dr. Smith",
  "title": "Chapter 5 - Thermodynamics Notes",
  "description": "Comprehensive notes",
  "fileKey": "abc123-document.pdf",
  "fileName": "thermodynamics-notes.pdf",
  "fileType": "application/pdf",
  "fileSize": 204800,
  "topic": "Thermodynamics",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Responses:**
- `403`: Access denied
- `404`: Material not found

---

### GET `/api/materials/:id/download`
**Description:** Generate a presigned download URL for the material's file.

**Auth:** Required (any authenticated role)

**Access Control:** Same as `GET /api/materials/:id`

**Response (200):**
```json
{
  "url": "https://presigned-download-url..."
}
```

**Error Responses:**
- `403`: Access denied
- `404`: Material not found

---

### DELETE `/api/materials/:id`
**Description:** Delete a study material.

**Auth:** Required (`teacher`, `admin`, or `superadmin`)

**Access Control:**
- **teacher**: Can only delete their own materials
- **admin**: Can delete materials in batches within their branch
- **superadmin**: Can delete any material

**Response (200):**
```json
{ "success": true }
```

**Error Responses:**
- `403`: Access denied / not your material / not in your branch
- `404`: Material not found

---

## Messages

Base path: `/api/messages`

### POST `/api/messages`
**Description:** Send a message to another user. Parents can only message teachers of their children. Teachers can only message parents of students in their batches. Admins/superadmins can message anyone.

**Auth:** Required (`parent`, `teacher`, `admin`, `superadmin`)

**Request Body:**
```json
{
  "receiverId": "uuid",
  "content": "Hello, I wanted to discuss my child's progress."
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `receiverId` | uuid | Yes | ID of the message recipient |
| `content` | string | Yes | Message content (non-empty) |

**Validation:**
- Cannot message yourself
- **Parent**: Receiver must be a teacher who teaches one of the sender's linked children
- **Teacher**: Receiver must be a parent of a student enrolled in one of the sender's batches
- **Admin/Superadmin**: Can message any user

**Response (201):**
```json
{
  "id": "uuid",
  "senderId": "uuid",
  "receiverId": "uuid",
  "content": "Hello, I wanted to discuss my child's progress.",
  "isRead": false,
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Responses:**
- `400`: Missing receiverId or content, or messaging self
- `403`: Sender not allowed to message this receiver (no parent-teacher relationship)
- `404`: Receiver not found

---

### GET `/api/messages/conversations`
**Description:** List all conversations for the current user, showing the most recent message and unread count per conversation partner.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{
  "data": [
    {
      "other_user_id": "uuid",
      "other_user_name": "Dr. Smith",
      "other_user_role": "teacher",
      "last_message": "Thank you for the update.",
      "last_message_at": "2024-01-15T14:30:00.000Z",
      "unread_count": 2
    }
  ]
}
```

---

### GET `/api/messages/conversation/:userId`
**Description:** Get message history with a specific user. Automatically marks all unread messages from that user as read.

**Auth:** Required (any authenticated user)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 50) |

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "senderId": "uuid",
      "receiverId": "uuid",
      "content": "Hello!",
      "isRead": true,
      "createdAt": "2024-01-15T14:30:00.000Z",
      "senderName": "John Doe",
      "senderRole": "parent"
    }
  ],
  "total": 25,
  "page": 1,
  "limit": 50
}
```

---

### PUT `/api/messages/:id/read`
**Description:** Mark a single message as read. Only the receiver of the message can mark it as read.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{
  "id": "uuid",
  "senderId": "uuid",
  "receiverId": "uuid",
  "content": "Hello!",
  "isRead": true,
  "createdAt": "2024-01-15T14:30:00.000Z"
}
```

**Error Responses:**
- `403`: Only the receiver can mark a message as read
- `404`: Message not found

---

### GET `/api/messages/unread-count`
**Description:** Get total count of unread messages for the current user.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{ "unreadCount": 5 }
```

---

## Notifications

Base path: `/api/notifications`

### GET `/api/notifications`
**Description:** List notifications for the current user with optional filters.

**Auth:** Required (any authenticated user)

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20) |
| `type` | string | Filter by type: `attendance`, `fee`, `score`, `general` |
| `is_read` | string | Filter by read status: `"true"` or `"false"` |

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "userId": "uuid",
      "type": "attendance",
      "title": "Attendance Alert",
      "message": "Your child John has been absent for 3 consecutive classes",
      "isRead": false,
      "referenceId": "uuid",
      "referenceType": "student",
      "createdAt": "2024-01-15T10:00:00.000Z"
    }
  ],
  "total": 12,
  "page": 1,
  "limit": 20
}
```

---

### PUT `/api/notifications/read-all`
**Description:** Mark all unread notifications as read for the current user.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{ "success": true, "updatedCount": 5 }
```

---

### PUT `/api/notifications/:id/read`
**Description:** Mark a single notification as read. Only the notification owner can mark it.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{
  "id": "uuid",
  "userId": "uuid",
  "type": "attendance",
  "title": "Attendance Alert",
  "message": "Your child John has been absent for 3 consecutive classes",
  "isRead": true,
  "referenceId": "uuid",
  "referenceType": "student",
  "createdAt": "2024-01-15T10:00:00.000Z"
}
```

**Error Responses:**
- `403`: Not your notification
- `404`: Notification not found

---

### GET `/api/notifications/unread-count`
**Description:** Get count of unread notifications for the current user.

**Auth:** Required (any authenticated user)

**Response (200):**
```json
{ "unreadCount": 3 }
```

---

### POST `/api/notifications`
**Description:** Create a notification for a specific user (admin only).

**Auth:** Required (`admin` or `superadmin`)

**Request Body:**
```json
{
  "userId": "uuid",
  "type": "general",
  "title": "Important Update",
  "message": "Schedule has been updated for next week.",
  "referenceId": "uuid",
  "referenceType": "schedule"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `userId` | uuid | Yes | Target user to receive the notification |
| `type` | string | Yes | One of: `attendance`, `fee`, `score`, `general` |
| `title` | string | Yes | Notification title |
| `message` | string | Yes | Notification message body |
| `referenceId` | uuid | No | Optional reference to related entity |
| `referenceType` | string | No | Optional type of referenced entity |

**Response (201):**
```json
{
  "id": "uuid",
  "userId": "uuid",
  "type": "general",
  "title": "Important Update",
  "message": "Schedule has been updated for next week.",
  "isRead": false,
  "referenceId": "uuid",
  "referenceType": "schedule",
  "createdAt": "2024-01-15T10:00:00.000Z"
}
```

**Error Responses:**
- `400`: Missing required fields or invalid type
- `404`: Target user not found

---

## Dashboard

### GET `/api/dashboard/admin`
Get admin/superadmin dashboard with aggregated data.

**Auth:** Extended JWT (role: `admin` or `superadmin`)

**Response (200):**
```json
{
  "attendance_summary": {
    "today_present": 45,
    "today_absent": 5,
    "today_total": 50,
    "percentage": 90
  },
  "fee_summary": {
    "total_billed": 50000,
    "total_collected": 35000,
    "total_pending": 10000,
    "total_overdue": 5000
  },
  "student_count": 120,
  "teacher_count": 15,
  "active_batches": 10,
  "pending_approvals": 3,
  "recent_activity": [
    {
      "id": "uuid",
      "fullName": "John Doe",
      "role": "student",
      "createdAt": "2024-01-15T10:00:00.000Z"
    }
  ]
}
```

**Error Responses:**
- `403`: Forbidden (not admin/superadmin role)

**Notes:**
- Admin users see data filtered to their branch only
- Superadmin users see data across all branches
- Fee summary is for the current month/year
- Attendance summary is for today only

---

### GET `/api/dashboard/teacher`
Get teacher dashboard with today's schedule, pending tasks, and batch info.

**Auth:** Extended JWT (role: `teacher`)

**Response (200):**
```json
{
  "today_classes": [
    {
      "scheduleId": "uuid",
      "batchName": "JEE Batch A",
      "subjectName": "Physics",
      "roomName": "Room 101",
      "startTime": "09:00:00",
      "endTime": "10:00:00"
    }
  ],
  "pending_tasks": {
    "unmarked_attendance": 2,
    "draft_tests": 1
  },
  "recent_test_results": [
    {
      "testId": "uuid",
      "testName": "Physics Unit Test 1",
      "subjectName": "Physics",
      "averageScore": 72.5,
      "maxMarks": 100,
      "testDate": "2024-01-10"
    }
  ],
  "my_batches_summary": [
    {
      "batchId": "uuid",
      "batchName": "JEE Batch A",
      "subjectName": "Physics",
      "studentCount": 30
    }
  ]
}
```

**Error Responses:**
- `403`: Forbidden (not teacher role)

---

### GET `/api/dashboard/student`
Get student dashboard with today's classes, scores, attendance, and upcoming tests.

**Auth:** Extended JWT (role: `student`)

**Response (200):**
```json
{
  "today_classes": [
    {
      "scheduleId": "uuid",
      "batchName": "JEE Batch A",
      "subjectName": "Physics",
      "teacherName": "Dr. Smith",
      "roomName": "Room 101",
      "startTime": "09:00:00",
      "endTime": "10:00:00"
    }
  ],
  "recent_scores": [
    {
      "testId": "uuid",
      "testName": "Physics Unit Test 1",
      "subjectName": "Physics",
      "marksObtained": 85,
      "maxMarks": 100,
      "percentage": 85
    }
  ],
  "attendance_summary": {
    "total_classes": 20,
    "present": 18,
    "absent": 2,
    "percentage": 90
  },
  "upcoming_tests": [
    {
      "testId": "uuid",
      "testName": "Chemistry Mid-term",
      "subjectName": "Chemistry",
      "testDate": "2024-01-20",
      "maxMarks": 100
    }
  ]
}
```

**Error Responses:**
- `403`: Forbidden (not student role)

**Notes:**
- Attendance summary is for the current month
- Upcoming tests are within the next 7 days
- Only finalized test scores are shown

---

### GET `/api/dashboard/parent`
Get parent dashboard with child info, attendance, fees, and scores.

**Auth:** Extended JWT (role: `parent`)

**Response (200 - with linked child):**
```json
{
  "child_info": {
    "childId": "uuid",
    "childName": "Jane Doe",
    "branchName": "Main Branch",
    "batches": ["JEE Batch A", "JEE Batch B"]
  },
  "recent_attendance": [
    {
      "date": "2024-01-15",
      "status": "present",
      "subjectName": "Physics"
    }
  ],
  "fee_status": {
    "outstanding_amount": 5000,
    "next_due_date": "2024-02-01",
    "overdue_count": 1
  },
  "recent_scores": [
    {
      "testName": "Physics Unit Test 1",
      "subjectName": "Physics",
      "marksObtained": 85,
      "maxMarks": 100,
      "percentage": 85
    }
  ],
  "unread_messages": {
    "count": 3
  }
}
```

**Response (200 - no linked children):**
```json
{
  "message": "No children linked to your account",
  "children": [],
  "data": null
}
```

**Error Responses:**
- `403`: Forbidden (not parent role)

**Notes:**
- Shows data for the first linked child
- Recent attendance shows last 7 records
- Only finalized test scores are shown
- Unread messages count is for the parent user, not the child
