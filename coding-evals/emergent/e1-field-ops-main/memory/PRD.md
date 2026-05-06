# FieldOps Pro - Product Requirements Document

## Original Problem Statement
Build a multi-tenant field service management platform called "FieldOps Pro" with organization isolation, RBAC (Super Admin, Org Admin, Dispatcher, Technician, Client), 10-state ticket lifecycle, time tracking, field notes with photos, customer signature capture, SLA configuration, parts inventory, client portal, scheduling calendar, invoicing with PDF generation, and full Indian compliance (₹ formatting, GSTIN validation, HSN codes, DD/MM/YYYY dates).

## User Personas
1. **Super Admin**: Platform administrator managing all organizations
2. **Org Admin**: Organization owner managing users, clients, settings, billing
3. **Dispatcher**: Creates tickets, assigns technicians, manages schedules
4. **Technician**: Field staff viewing assigned tickets, logging time, adding notes
5. **Client**: External customer submitting requests and tracking status via portal

## Core Requirements (Static)
- Multi-tenant isolation at database level (tenant_id in all queries)
- GSTIN validation (15-char Indian GST format)
- SLA rules per priority level (P1-P4)
- Ticket state machine with 10 states
- Customer signature required for completion
- Self-assigned ticket approval workflow
- Indian currency formatting (₹ lakhs system)
- PDF invoices with GST breakdown (CGST + SGST @9% each)

## What's Been Implemented (v1.0 - 27/02/2026)

### Backend (FastAPI + MongoDB)
- ✅ JWT authentication with separate pools (internal/client)
- ✅ Organization CRUD with GSTIN validation
- ✅ User management with RBAC middleware
- ✅ Client management with portal access
- ✅ Ticket lifecycle with state machine validation
- ✅ Time tracking & field notes with photo uploads
- ✅ Parts inventory with reorder alerts
- ✅ Invoice generation with PDF export
- ✅ SLA configuration and monitoring
- ✅ Audit logging for all changes
- ✅ Scheduled jobs (SLA check, P1 escalation, inventory alerts)
- ✅ File upload system for photos/signatures

### Frontend (React + Shadcn UI)
- ✅ Login page with industrial design
- ✅ Super Admin setup flow
- ✅ Dashboard with stats and charts
- ✅ Organizations management (Super Admin)
- ✅ Users management with role assignment
- ✅ Clients management
- ✅ Tickets list with filters
- ✅ Ticket detail with status updates, time logging
- ✅ Parts inventory with low stock alerts
- ✅ Weekly schedule calendar view
- ✅ Invoices with PDF download
- ✅ SLA configuration
- ✅ Audit logs viewer
- ✅ Reports & analytics
- ✅ Client Portal (separate auth, request submission, timeline, ratings)
- ✅ Technician mobile-optimized view with timer

## Prioritized Backlog

### P0 - Critical (Completed)
- [x] Authentication & authorization
- [x] Organization multi-tenancy
- [x] Ticket lifecycle
- [x] Basic invoicing

### P1 - High Priority (Future)
- [ ] Real email integration (SendGrid/Resend)
- [ ] Push notifications for technicians
- [ ] GPS tracking for en-route status
- [ ] HSN code management per service type

### P2 - Medium Priority (Future)
- [ ] Recurring maintenance schedules
- [ ] Customer contract management
- [ ] Warranty tracking
- [ ] Mobile app (React Native)

### P3 - Low Priority (Future)
- [ ] Advanced reporting with exports
- [ ] Integration with accounting software
- [ ] WhatsApp notifications
- [ ] Customer satisfaction surveys

## Next Tasks
1. Set up real email service for SLA breach alerts
2. Add GPS tracking for technician location
3. Implement HSN code configuration per org
4. Add monthly invoice summary emails
5. Build mobile-responsive optimizations
