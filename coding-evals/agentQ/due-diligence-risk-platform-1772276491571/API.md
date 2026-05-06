# API Documentation — Credit Risk Analysis Platform

## Base URL

All endpoints are relative to the backend server URL.

---

## Authentication

### POST `/auth/extend-token`
Exchange a QwikBuild platform JWT for an app-specific JWT.

**Headers:** `Authorization: Bearer <qwikbuild_jwt>`

**Responses:**

| Status | Condition | Body |
|--------|-----------|------|
| 200 | New user (not in DB) | `{ isNewUser: true, email, name, redirectTo: "/onboarding" }` |
| 200 | Pending user | `{ isNewUser: false, status: "pending", message, redirectTo: "/waiting-room" }` |
| 200 | Active user with workspace | `{ token, user: { id, email, name, avatarUrl, role }, workspace: { id, name, role }, isNewUser: false, redirectTo: "/dashboard" }` |
| 200 | Active user, no workspace | `{ isNewUser: false, status: "active", message, redirectTo: "/onboarding", user: { id, role } }` |
| 403 | Suspended/rejected | `{ error: "Account suspended" }` |
| 401 | Missing/invalid token | `{ error: "Missing token" }` |

---

## Public Routes (No JWT Required)

### GET `/data/public/health`
Health check endpoint.

**Response:** `{ status: "ok" }`

---

## Onboarding Routes (Public — No JWT Required)

Base path: `/data/public/onboarding`

### POST `/data/public/onboarding/create-workspace`
Create a new workspace and become its firm_admin.

**Request Body:**
```json
{
  "email": "user@example.com",
  "name": "John Doe",
  "avatar_url": "https://...",
  "firm_name": "Acme Corp",
  "sebi_registration_number": "INZ123456789",
  "primary_contact_name": "John Doe",
  "primary_contact_email": "john@acme.com",
  "primary_contact_phone": "+91...",
  "compliance_officer_email": "compliance@acme.com"
}
```

**Required fields:** `email`, `firm_name`, `primary_contact_name`, `primary_contact_email`

**Response (200):**
```json
{
  "user": { "id": "uuid", "email": "...", "name": "...", "avatarUrl": "...", "status": "active" },
  "workspace": { "id": "uuid", "name": "Acme Corp", "role": "firm_admin" },
  "token": "eyJ..."
}
```

### POST `/data/public/onboarding/join-workspace`
Request to join an existing workspace.

**Request Body:**
```json
{
  "email": "user@example.com",
  "name": "Jane Doe",
  "avatar_url": "https://...",
  "workspace_id": "uuid",
  "desired_role": "junior_analyst"
}
```

**Required fields:** `email`, `workspace_id`

**Response (200):**
```json
{
  "success": true,
  "redirectTo": "/waiting-room",
  "user": { "id": "uuid", "email": "...", "name": "...", "status": "pending" }
}
```

### GET `/data/public/onboarding/workspaces`
List all available workspaces.

**Response (200):**
```json
{
  "workspaces": [
    { "id": "uuid", "name": "Acme Corp", "sebiRegistrationNumber": "INZ123456789" }
  ]
}
```

---

## Auth Routes (Protected — JWT Required)

Base path: `/data/auth`

### GET `/data/auth/me`
Get current user info with workspace memberships.

**Headers:** `Authorization: Bearer <app_jwt>`

**Response (200):**
```json
{
  "user": { "id": "uuid", "email": "...", "name": "...", "avatarUrl": "...", "status": "active", "role": "firm_admin" },
  "currentWorkspaceId": "uuid",
  "workspaces": [
    { "membershipId": "uuid", "workspaceId": "uuid", "workspaceName": "Acme", "role": "firm_admin", "status": "active", "joinedAt": "..." }
  ]
}
```

### POST `/data/auth/switch-workspace`
Switch to a different workspace context and get a new JWT.

**Headers:** `Authorization: Bearer <app_jwt>`

**Request Body:** `{ "workspace_id": "uuid" }`

**Response (200):**
```json
{
  "token": "eyJ...",
  "user": { "id": "uuid", "email": "...", "name": "...", "avatarUrl": "...", "status": "active" },
  "workspace": { "id": "uuid", "name": "Acme Corp", "role": "firm_admin" }
}
```

---

## Workspace Routes (Protected — JWT Required)

Base path: `/data/workspace`

### GET `/data/workspace/members`
List all members in the current workspace.

**Response (200):**
```json
{
  "members": [
    { "id": "uuid", "userId": "uuid", "email": "...", "name": "...", "avatarUrl": "...", "role": "firm_admin", "status": "active", "joinedAt": "..." }
  ]
}
```

### GET `/data/workspace/pending-members`
List pending members (firm_admin only).

**Response (200):** Same shape as `/members`, filtered to `status: "pending"`.

### POST `/data/workspace/members/:id/approve`
Approve a pending membership (firm_admin only).

**Request Body (optional):** `{ "role": "junior_analyst" }` — override role on approval.

**Response (200):**
```json
{
  "member": { "id": "uuid", "userId": "uuid", "email": "...", "name": "...", "role": "junior_analyst", "status": "active", "joinedAt": "..." }
}
```

### PUT `/data/workspace/members/:id/role`
Change a member's role (firm_admin only).

**Request Body:** `{ "role": "lead_analyst" }`

**Valid roles:** `firm_admin`, `lead_analyst`, `junior_analyst`, `compliance_officer`, `viewer`

### PUT `/data/workspace/members/:id/status`
Change a member's status (firm_admin only).

**Request Body:** `{ "status": "suspended" }`

**Valid statuses:** `active`, `suspended`, `removed`

### GET `/data/workspace/settings`
Get workspace settings.

**Response (200):**
```json
{
  "workspace": { "id": "uuid", "name": "...", "sebiRegistrationNumber": "...", "primaryContactName": "...", "primaryContactEmail": "...", "primaryContactPhone": "...", "complianceOfficerEmail": "...", "logoUrl": "...", "riskWeights": {}, "subscriptionTier": "free_trial", "createdAt": "...", "updatedAt": "..." }
}
```

### PUT `/data/workspace/settings`
Update workspace settings (firm_admin only).

**Request Body:**
```json
{
  "firm_name": "New Name",
  "primary_contact_name": "...",
  "primary_contact_email": "...",
  "primary_contact_phone": "...",
  "compliance_officer_email": "...",
  "logo_url": "..."
}
```

### PUT `/data/workspace/settings/risk-weights`
Update risk weights (firm_admin only). Weights must sum to 100.

**Request Body:**
```json
{
  "weights": { "financial": 30, "legal": 20, "operational": 20, "market": 15, "regulatory": 15 }
}
```

---

## Dashboard Routes (Protected — JWT Required)

Base path: `/data/dashboard`

### GET `/data/dashboard/stats`
Get workspace dashboard statistics.

**Response (200):**
```json
{
  "stats": {
    "totalMembers": 5,
    "pendingMembers": 2,
    "creditsRemaining": 100,
    "totalCases": 0,
    "recentActivity": [
      { "id": "uuid", "action": "workspace_created", "entityType": "workspace", "entityId": "uuid", "userId": "uuid", "createdAt": "..." }
    ]
  }
}
```

---

## File Upload Routes (Protected — JWT Required)

### POST `/files/presigned-url/upload`
Get a presigned URL for uploading a file.

**Request Body:** `{ "fileName": "report.pdf", "contentType": "application/pdf" }`

**Response (200):** `{ "url": "https://...", "key": "files/..." }`

### GET `/files/presigned-url/download?key=files/...`
Get a presigned URL for downloading a file.

**Response (200):** `{ "url": "https://..." }`

---

## Error Responses

All error responses follow this format:
```json
{ "error": "Error message" }
```

| Status | Meaning |
|--------|---------|
| 400 | Bad request / validation error |
| 401 | Unauthorized / missing or invalid token |
| 403 | Forbidden / insufficient permissions |
| 404 | Not found |
| 500 | Internal server error |
