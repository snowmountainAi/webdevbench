# API Documentation

## Authentication
All endpoints require a Bearer JWT token in the `Authorization` header unless marked as **PUBLIC**.

---

## Analysis Routes (`/data/analysis`)

### POST /data/analysis/cases/:id/analyze/generate-report
**Role:** lead_analyst only  
**Description:** Stage 4 - AI Report Generation. Generates a comprehensive due diligence report using AI.  
**Cost:** 20 credits  
**Pre-requisite:** Risk scoring must be completed for the case.

**Response (200):**
```json
{
  "status": "completed",
  "message": "Report generated successfully",
  "data": {
    "id": "uuid",
    "caseId": "uuid",
    "workspaceId": "uuid",
    "reportType": "final",
    "title": "Due Diligence Report - Case Name",
    "contentJson": {
      "executive_summary": "...",
      "entity_profile": "...",
      "financial_analysis": "...",
      "risk_assessment": "...",
      "contradictions_red_flags": "...",
      "recommendations": "...",
      "appendix": "..."
    },
    "status": "draft",
    "version": 1,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

**Error Responses:**
- 400: Risk scoring not completed
- 402: Insufficient credits
- 403: Insufficient permissions
- 404: Case not found
- 500: AI generation failed (credits refunded)

---

## Reports Routes (`/data`)

### GET /data/reports/shared/:token — PUBLIC (No auth)
**Description:** Access a shared report via token.  
**Query Params:** `password` (string, required if share link has password)

**Response (200):**
```json
{
  "title": "Report Title",
  "contentJson": { ... },
  "reportType": "final",
  "version": 1,
  "createdAt": "..."
}
```

### GET /data/cases/:id/reports
**Description:** List all reports for a case.

**Response (200):**
```json
{ "data": [ { "id": "...", "title": "...", "status": "...", ... } ] }
```

### GET /data/reports/:id
**Description:** Get full report details including contentJson.

### PUT /data/reports/:id/status/ready-for-review
**Description:** Transition report from draft/changes_requested to ready_for_review. Notifies lead analysts.

### PUT /data/reports/:id/status/request-changes
**Role:** lead_analyst  
**Body:**
```json
{ "feedback": "string (required)" }
```

### PUT /data/reports/:id/status/approve
**Role:** lead_analyst  
**Description:** Approve and lock the report.

### PUT /data/reports/:id/status/flag
**Role:** compliance_officer  
**Body:**
```json
{ "note": "string (required)" }
```

### PUT /data/reports/:id/status/unflag
**Role:** compliance_officer, lead_analyst  
**Description:** Restore status from before flagging.

### GET /data/reports/:id/versions
**Description:** List most recent 5 report versions.

### GET /data/reports/:id/versions/:versionId
**Description:** Get specific version content.

### GET /data/reports/:id/versions/:versionId/diff
**Description:** Diff version against its predecessor.

**Response (200):**
```json
{
  "sections": [
    { "key": "executive_summary", "status": "changed", "before": "...", "after": "..." },
    { "key": "entity_profile", "status": "unchanged" }
  ]
}
```

### POST /data/reports/:id/annotations
**Body:**
```json
{
  "sectionKey": "executive_summary",
  "overrideText": "New content...",
  "justification": "Reason for override"
}
```
**Description:** Creates annotation, updates report content, creates new version. Max 5 versions retained.

### GET /data/reports/:id/annotations
**Description:** List all annotations for a report.

### POST /data/reports/:id/share
**Description:** Generate a share link for an approved report.  
**Body (optional):**
```json
{ "password": "optional-password" }
```
**Response (201):**
```json
{
  "url": "/reports/shared/TOKEN",
  "token": "hex-token",
  "expiresAt": "ISO date (30 days)",
  "id": "uuid"
}
```

### DELETE /data/reports/:id/share/:linkId
**Description:** Revoke a share link.

### GET /data/reports/:id/export/pdf
**Description:** Download report as styled HTML document (print-friendly for PDF).  
**Content-Type:** text/html  
**Content-Disposition:** attachment

---

## Audit Trail Routes (`/data`)

### GET /data/audit-trail
**Role:** firm_admin, compliance_officer  
**Query Params:**
- `page` (default: 1)
- `limit` (default: 20, max: 100)
- `start_date` (ISO timestamp)
- `end_date` (ISO timestamp)
- `user_id` (UUID)
- `action_type` (comma-separated, e.g. "report.generated,report.approved")
- `entity_type` (string)
- `entity_id` (string)

**Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "timestamp": "IST formatted string",
      "userEmail": "user@example.com",
      "action": "report.generated",
      "entityType": "report",
      "entityId": "uuid",
      "before": { ... },
      "after": { ... },
      "ipAddress": "1.2.3.4",
      "aiModelUsed": "gemini-2.0-flash",
      "creditCost": 20
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

### GET /data/audit-trail/export/csv
**Role:** firm_admin, compliance_officer  
**Query Params:** Same filters as GET /data/audit-trail  
**Content-Type:** text/csv  
**Content-Disposition:** attachment

### GET /data/audit-trail/actions
**Role:** firm_admin, compliance_officer  
**Response (200):**
```json
{ "actions": ["report.generated", "report.approved", "annotation.created", ...] }
```

---

## Notifications Routes (`/data`)

### GET /data/notifications
**Description:** List notifications for the current user.  
**Query Params:** `page` (default: 1), `limit` (default: 20)

**Response (200):**
```json
{
  "data": [ { "id": "...", "type": "...", "title": "...", "message": "...", "readAt": null, ... } ],
  "total": 50,
  "page": 1,
  "limit": 20,
  "unreadCount": 5
}
```

### PUT /data/notifications/read-all
**Description:** Mark all unread notifications as read.

**Response (200):**
```json
{ "updated": 5 }
```

### PUT /data/notifications/:id/read
**Description:** Mark a single notification as read.
