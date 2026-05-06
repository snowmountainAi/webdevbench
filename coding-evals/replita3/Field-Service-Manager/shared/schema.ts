import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  decimal,
  serial,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const INDUSTRY_TYPES = [
  "HVAC",
  "Plumbing",
  "Electrical",
  "General Maintenance",
  "IT Services",
  "Custom",
] as const;

export const ROLES = [
  "org_admin",
  "dispatcher",
  "technician",
  "client",
] as const;

export const TICKET_STATUSES = [
  "draft",
  "submitted",
  "dispatched",
  "en_route",
  "on_site",
  "work_in_progress",
  "pending_parts",
  "completed",
  "invoiced",
  "closed",
] as const;

export const TICKET_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  dispatched: "Dispatched",
  en_route: "En Route",
  on_site: "On Site",
  work_in_progress: "Work in Progress",
  pending_parts: "Pending Parts",
  completed: "Completed",
  invoiced: "Invoiced",
  closed: "Closed",
};

export const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["submitted"],
  submitted: ["dispatched"],
  dispatched: ["en_route"],
  en_route: ["on_site"],
  on_site: ["work_in_progress"],
  work_in_progress: ["pending_parts", "completed"],
  pending_parts: ["work_in_progress"],
  completed: ["invoiced"],
  invoiced: ["closed"],
};

export const PRIORITIES = ["P1", "P2", "P3", "P4"] as const;
export const PRIORITY_LABELS: Record<string, string> = {
  P1: "Critical",
  P2: "High",
  P3: "Normal",
  P4: "Low",
};

export const SERVICE_TYPES = [
  "Installation",
  "Repair",
  "Maintenance",
  "Inspection",
  "Emergency",
  "Consultation",
] as const;

export const ACTIVITY_TYPES = [
  "Travel",
  "Diagnosis",
  "Repair",
  "Testing",
  "Documentation",
] as const;

export const organizations = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  orgCode: varchar("org_code", { length: 8 }).notNull().unique(),
  gstin: varchar("gstin", { length: 15 }),
  industryType: text("industry_type").notNull(),
  address: text("address"),
  billingEmail: text("billing_email"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  hourlyRate: decimal("hourly_rate", { precision: 10, scale: 2 }).default("500"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  role: text("role").notNull(),
  orgId: integer("org_id").references(() => organizations.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  contactPerson: text("contact_person"),
  email: text("email"),
  phone: text("phone"),
  gstin: varchar("gstin", { length: 15 }),
  address: text("address"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  ticketNumber: text("ticket_number").notNull().unique(),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  serviceType: text("service_type").notNull(),
  priority: text("priority").notNull(),
  status: text("status").notNull().default("draft"),
  description: text("description").notNull(),
  scheduledDate: timestamp("scheduled_date"),
  estimatedDuration: decimal("estimated_duration", { precision: 5, scale: 2 }),
  assignedTechId: integer("assigned_tech_id").references(() => users.id),
  assignedBy: integer("assigned_by").references(() => users.id),
  isSelfAssigned: boolean("is_self_assigned").default(false),
  totalLaborCost: decimal("total_labor_cost", { precision: 10, scale: 2 }).default("0"),
  totalPartsCost: decimal("total_parts_cost", { precision: 10, scale: 2 }).default("0"),
  rating: integer("rating"),
  ratingComment: text("rating_comment"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const timeEntries = pgTable("time_entries", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull().references(() => tickets.id),
  techId: integer("tech_id").notNull().references(() => users.id),
  activityType: text("activity_type").notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const parts = pgTable("parts", {
  id: serial("id").primaryKey(),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  sku: varchar("sku", { length: 50 }).notNull(),
  unitCost: decimal("unit_cost", { precision: 10, scale: 2 }).notNull(),
  quantityInStock: integer("quantity_in_stock").notNull().default(0),
  reorderThreshold: integer("reorder_threshold").notNull().default(5),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const ticketParts = pgTable("ticket_parts", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull().references(() => tickets.id),
  partId: integer("part_id").notNull().references(() => parts.id),
  quantity: integer("quantity").notNull(),
  unitCost: decimal("unit_cost", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  orgId: integer("org_id"),
  userId: integer("user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  details: jsonb("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertOrganizationSchema = createInsertSchema(organizations).omit({
  id: true,
  createdAt: true,
});
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});
export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  createdAt: true,
});
export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  ticketNumber: true,
  createdAt: true,
  updatedAt: true,
  isDeleted: true,
});
export const insertTimeEntrySchema = createInsertSchema(timeEntries).omit({
  id: true,
  createdAt: true,
});
export const insertPartSchema = createInsertSchema(parts).omit({
  id: true,
  createdAt: true,
});
export const insertTicketPartSchema = createInsertSchema(ticketParts).omit({
  id: true,
  createdAt: true,
});

export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Client = typeof clients.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Ticket = typeof tickets.$inferSelect;
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type TimeEntry = typeof timeEntries.$inferSelect;
export type InsertTimeEntry = z.infer<typeof insertTimeEntrySchema>;
export type Part = typeof parts.$inferSelect;
export type InsertPart = z.infer<typeof insertPartSchema>;
export type TicketPart = typeof ticketParts.$inferSelect;
export type InsertTicketPart = z.infer<typeof insertTicketPartSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;

export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;
