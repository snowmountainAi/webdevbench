# FieldOps Pro - Field Service Management Platform

## Overview
Multi-tenant field service management platform for scheduling, dispatching, and tracking service operations. Built with Express + React (Vite) + PostgreSQL.

## Architecture
- **Frontend**: React with Vite, TanStack Query, Wouter routing, Shadcn UI components, Tailwind CSS
- **Backend**: Express.js with session-based auth (passport-local), PostgreSQL via Drizzle ORM
- **Database**: PostgreSQL (Neon-backed via Replit)

## Key Features
- Role-based access control (Org Admin, Dispatcher, Technician, Client)
- Service ticket lifecycle with state machine (Draft -> Submitted -> Dispatched -> ... -> Closed)
- Multi-tenancy isolation at database level (orgId filtering)
- Parts inventory management with low stock alerts
- Weekly schedule/calendar view for technicians
- Client management with GSTIN validation
- Indian currency formatting (INR with lakhs notation)
- Audit logging for ticket changes

## Structure
```
client/src/
  App.tsx          - Main app with auth routing and sidebar layout
  lib/auth.tsx     - Auth context provider with login/logout
  lib/queryClient.ts - TanStack Query configuration
  pages/
    login.tsx      - Login page with demo credentials
    dashboard.tsx  - Dashboard with stats, recent tickets, alerts
    tickets.tsx    - Ticket list with filters, create dialog
    ticket-detail.tsx - Ticket detail with status transitions
    clients.tsx    - Client management
    parts.tsx      - Parts inventory with table view
    team.tsx       - Team member management
    schedule.tsx   - Weekly calendar schedule view
    settings.tsx   - Organization settings
  components/
    app-sidebar.tsx - Navigation sidebar with role-based menu items

server/
  index.ts         - Express app setup
  db.ts            - PostgreSQL connection pool + Drizzle
  auth.ts          - Passport.js auth, session, role middleware
  routes.ts        - All API routes
  storage.ts       - Database storage layer (IStorage interface)
  seed.ts          - Seed data for demo

shared/
  schema.ts        - Drizzle schema, Zod validators, types, constants
```

## Demo Accounts
- admin / password123 (Org Admin)
- dispatcher1 / password123 (Dispatcher)
- tech1 / password123 (Technician)
- tech2 / password123 (Technician)

## Data Model
- organizations: Multi-tenant orgs with GSTIN, industry type
- users: Users with roles scoped to org
- clients: Client organizations per tenant
- tickets: Service tickets with full lifecycle, priority, assignment
- time_entries: Time tracking per ticket
- parts: Parts inventory catalog
- ticket_parts: Parts consumed on tickets
- audit_logs: Change tracking

## Ticket Status Flow
Draft -> Submitted -> Dispatched -> En Route -> On Site -> Work in Progress -> [Pending Parts <-> Work in Progress] -> Completed -> Invoiced -> Closed
