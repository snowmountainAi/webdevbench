
# FieldOps Pro — Full Implementation Plan

## Overview
A multi-tenant field service management platform with strict RBAC, full ticket lifecycle, SLA tracking, parts inventory, client portal, invoicing with Indian compliance, and scheduling — built on Lovable Cloud (Supabase).

---

## Phase 1: Foundation — Database, Auth & Multi-Tenancy

### Database Schema
- **Organizations table** with tenant_id isolation: name, org_code (unique 3-8 uppercase alphanumeric), GSTIN (validated 15-char format), industry type, address, billing email, logo, timezone
- **User Roles system** using separate `user_roles` table with enum (super_admin, org_admin, dispatcher, technician, client) — never stored on profiles
- **Profiles table** linked to auth.users with org_id foreign key
- **RLS policies** on every table enforcing tenant_id isolation — users from Org A never see Org B data
- **Soft-delete** pattern (deleted_at column) on all tables containing financial/operational data
- **Audit log table**: who, when, what action, entity type, entity ID, metadata (IP address tracked where possible)

### Authentication
- Internal users (Org Admin, Dispatcher, Technician) use standard Supabase auth
- Client users use the same auth system but with a "client" role, accessing only the client portal
- Role-based route protection on the frontend
- Super Admin god-mode access across all orgs

---

## Phase 2: Core UI Layout & Navigation

### App Shell
- Responsive sidebar navigation that collapses to bottom nav on mobile
- Role-aware menu: each role sees only their permitted sections
- Organization switcher for Super Admin
- Org logo and branding in header
- "You are offline" indicator banner for connectivity loss detection

### Pages Structure
- `/dashboard` — Role-specific dashboard
- `/tickets` — Ticket list and management
- `/tickets/:id` — Ticket detail view
- `/schedule` — Calendar/scheduling view
- `/clients` — Client management
- `/inventory` — Parts catalog
- `/invoices` — Invoice management
- `/settings` — Org settings
- `/admin` — Super Admin panel
- `/client-portal` — Separate client-facing portal

---

## Phase 3: Organization Management

### Org Settings Page (Org Admin only)
- Edit org details with GSTIN validation (regex: `\d{2}[A-Z]{5}\d{4}[A-Z]{1}\d{1}Z[A-Z\d]{1}`)
- Logo upload to Supabase storage
- Industry type dropdown (HVAC, Plumbing, Electrical, General Maintenance, IT Services, Custom)
- Timezone selection (IST default, UTC+5:30, UTC+0)
- Hourly rate configuration per service type
- HSN code configuration per service type

### User Management (Org Admin only)
- Invite users to org with role assignment
- View/edit/deactivate users within the org
- Support dual roles (Dispatcher + Technician) with appropriate tracking

### Super Admin Panel
- List all organizations
- Create/edit/deactivate orgs
- View cross-org analytics

---

## Phase 4: Service Ticket System

### Ticket Creation & Management
- Auto-generated ticket ID: `{ORG_CODE}-{YYYYMM}-{SEQ4}`
- Required fields: client, service type, priority (P1-P4), description, scheduled date/time, estimated duration, assigned technician
- State machine with strict transitions: Draft → Submitted → Dispatched → En Route → On Site → Work in Progress → Pending Parts → Completed → Invoiced → Closed
- Cannot skip states (enforced in backend)
- All state transitions logged in audit trail with "self-assigned" flag when applicable

### Anti-Fraud: Self-Assignment Rule
- When a user with both Dispatcher and Technician roles self-assigns a ticket, it's flagged as "self-assigned" in the audit log
- Self-assigned tickets require Org Admin approval to move to "Completed" — an approval step is added to the workflow

### Ticket Detail View
- Full ticket info with status timeline
- State transition buttons (only valid next states shown)
- Time tracking entries
- Field notes with photos
- Parts consumed
- Customer signature (required before "Completed")
- Cost summary (labor + parts)

### Ticket List
- Paginated (25/page), sortable, filterable
- Filter by: status, priority, technician, date range, client
- SLA breach indicator (red border on breached tickets)
- Dates displayed in DD/MM/YYYY format

---

## Phase 5: Time Tracking & Field Notes

### Time Logging (Technician)
- Start/end time entries with activity type: Travel, Diagnosis, Repair, Testing, Documentation
- Auto-calculation: total travel time, total on-site time, billable hours (on-site only)
- Notes field per time entry

### Field Notes
- Text + photo uploads (max 5 photos per note, 10MB each via Supabase Storage)
- Chronological note history on ticket

### Customer Signature Capture
- Canvas-based signature drawing component
- Alternative: image upload
- Ticket cannot transition to "Completed" without a signature attached
- Signature stored in Supabase Storage

### Offline Resilience
- Detect offline status and show prominent "You are offline" banner
- Field notes and time entries saved to localStorage when offline
- Auto-sync when connectivity returns
- Prevent data loss on unsaved work

---

## Phase 6: SLA Configuration & Tracking

### SLA Rules (Org Admin configurable)
- Per-priority response and resolution time targets
- Defaults: P1 (2h/4h), P2 (4h/8h), P3 (24h/48h), P4 (48h/1 week)
- SLA clock pauses during "Pending Parts" status, resumes when parts arrive

### SLA Monitoring
- Visual indicators on tickets approaching or breaching SLA
- Red border on breached tickets in list view
- SLA status badge on ticket detail
- In-app notifications for SLA breaches (email deferred to later phase)

### Background SLA Check (Edge Function)
- Scheduled edge function every 15 minutes to check active tickets against SLA rules
- Flags breached tickets in the database
- P1 escalation check: unassigned P1 tickets > 2 hours flagged every 30 minutes

---

## Phase 7: Parts Inventory

### Parts Catalog (per org)
- Part name, SKU, unit cost (₹ with lakhs formatting), quantity in stock, reorder threshold
- CRUD operations for Org Admin and Dispatcher
- Search and filter parts list

### Parts on Tickets
- Technician can request parts from a ticket → creates a parts request visible to Dispatcher
- Dispatcher approves and assigns parts
- When parts consumed on ticket, deduct from inventory automatically
- Parts cost added to ticket total

### Reorder Alerts
- Daily check (edge function at 8 AM IST) for parts below reorder threshold
- In-app alert to Org Admin (email deferred)

---

## Phase 8: Scheduling & Calendar

### Dispatcher Calendar View
- Weekly calendar showing all technicians' schedules with ticket blocks
- Color-coded by priority and status
- Drag-to-assign capability (or assign from ticket)

### Conflict Detection
- Warning when assigning overlapping tickets to same technician
- Hard block if both overlapping tickets are P1 priority

### Technician Daily View
- Personal daily timeline showing assigned tickets
- Quick access to ticket details from schedule

---

## Phase 9: Client Portal

### Separate Portal at `/client-portal`
- Client login (same auth, role-restricted views)
- Submit service requests: simplified form with service type, description, preferred date, urgency, photo uploads
- View own requests with timeline (each state transition with timestamp)
- Rate completed service: 1-5 stars + optional comment
- Ratings visible to Org Admin and Dispatcher only, **hidden from technicians**

---

## Phase 10: Invoicing & Indian Compliance

### Invoice Generation
- Dispatcher generates invoice from completed ticket
- Auto-calculated: labor hours × hourly rate + parts consumed
- Invoice number: `{ORG_CODE}-INV-{YYYY}-{SEQ}`
- HSN codes per service type (configurable)
- GST @18% auto-calculated
- All amounts in ₹ with lakhs/crores formatting (₹12,45,000)

### Invoice PDF Export
- PDF with org logo, client details, line items, GST breakdown
- Total in ₹ with lakhs formatting
- GSTIN displayed for both org and client

### Client GSTIN Validation
- GSTIN validation on client records (same 15-char format as org)

### Monthly Summary (Edge Function)
- 1st of month at 9 AM IST: generate monthly invoice summary
- In-app report for Org Admin (email deferred)

### Weekly Satisfaction Report (Edge Function)
- Monday 10 AM IST: average rating + low-rated tickets report
- In-app notification for Org Admin

---

## Phase 11: Dashboards & Reporting

### Org Admin Dashboard
- Active tickets by status (chart)
- SLA compliance rate
- Average resolution time by priority
- Revenue this month
- Technician utilization
- Client satisfaction score

### Dispatcher Dashboard
- Today's schedule overview
- Unassigned tickets
- SLA at-risk tickets
- Technician availability

### Technician Dashboard
- Today's assigned tickets
- Current active ticket
- Weekly hours summary

---

## Key Technical Patterns
- All dates displayed in DD/MM/YYYY format throughout
- All currency in ₹ with Indian numbering (lakhs/crores)
- Pagination on all list views (25/page default) with sort and filter
- Soft-delete on all tables (never hard-delete financial data)
- Comprehensive audit logging on every state change, assignment, and invoice action
- Mobile-first responsive design for technician field use
