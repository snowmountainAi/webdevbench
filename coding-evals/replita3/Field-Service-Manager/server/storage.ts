import {
  type User, type InsertUser,
  type Organization, type InsertOrganization,
  type Client, type InsertClient,
  type Ticket, type InsertTicket,
  type TimeEntry, type InsertTimeEntry,
  type Part, type InsertPart,
  type TicketPart, type InsertTicketPart,
  type AuditLog,
  users, organizations, clients, tickets, timeEntries, parts, ticketParts, auditLogs,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, count, sql, ne } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getUsersByOrg(orgId: number): Promise<User[]>;
  getTechniciansByOrg(orgId: number): Promise<User[]>;

  getOrganization(id: number): Promise<Organization | undefined>;
  getOrganizationByCode(code: string): Promise<Organization | undefined>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  getAllOrganizations(): Promise<Organization[]>;
  updateOrganization(id: number, data: Partial<InsertOrganization>): Promise<Organization | undefined>;

  getClient(id: number): Promise<Client | undefined>;
  getClientsByOrg(orgId: number): Promise<Client[]>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, data: Partial<InsertClient>): Promise<Client | undefined>;

  getTicket(id: number): Promise<Ticket | undefined>;
  getTicketsByOrg(orgId: number): Promise<Ticket[]>;
  getTicketsByTech(techId: number): Promise<Ticket[]>;
  getTicketsByClient(clientId: number): Promise<Ticket[]>;
  createTicket(ticket: InsertTicket): Promise<Ticket>;
  updateTicket(id: number, data: Partial<InsertTicket>): Promise<Ticket | undefined>;
  getNextTicketSeq(orgCode: string): Promise<string>;
  getTicketStats(orgId: number): Promise<any>;

  getTimeEntriesByTicket(ticketId: number): Promise<TimeEntry[]>;
  createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry>;
  updateTimeEntry(id: number, data: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined>;

  getPartsByOrg(orgId: number): Promise<Part[]>;
  getPart(id: number): Promise<Part | undefined>;
  createPart(part: InsertPart): Promise<Part>;
  updatePart(id: number, data: Partial<InsertPart>): Promise<Part | undefined>;

  getTicketParts(ticketId: number): Promise<TicketPart[]>;
  addTicketPart(tp: InsertTicketPart): Promise<TicketPart>;

  createAuditLog(log: Omit<AuditLog, "id" | "createdAt">): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async getUsersByOrg(orgId: number): Promise<User[]> {
    return db.select().from(users).where(and(eq(users.orgId, orgId), eq(users.isActive, true)));
  }

  async getTechniciansByOrg(orgId: number): Promise<User[]> {
    return db.select().from(users).where(
      and(eq(users.orgId, orgId), eq(users.role, "technician"), eq(users.isActive, true))
    );
  }

  async getOrganization(id: number): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org;
  }

  async getOrganizationByCode(code: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.orgCode, code));
    return org;
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [created] = await db.insert(organizations).values(org).returning();
    return created;
  }

  async getAllOrganizations(): Promise<Organization[]> {
    return db.select().from(organizations).where(eq(organizations.isActive, true));
  }

  async updateOrganization(id: number, data: Partial<InsertOrganization>): Promise<Organization | undefined> {
    const [updated] = await db.update(organizations).set(data).where(eq(organizations.id, id)).returning();
    return updated;
  }

  async getClient(id: number): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client;
  }

  async getClientsByOrg(orgId: number): Promise<Client[]> {
    return db.select().from(clients).where(and(eq(clients.orgId, orgId), eq(clients.isActive, true)));
  }

  async createClient(client: InsertClient): Promise<Client> {
    const [created] = await db.insert(clients).values(client).returning();
    return created;
  }

  async updateClient(id: number, data: Partial<InsertClient>): Promise<Client | undefined> {
    const [updated] = await db.update(clients).set(data).where(eq(clients.id, id)).returning();
    return updated;
  }

  async getTicket(id: number): Promise<Ticket | undefined> {
    const [ticket] = await db.select().from(tickets).where(and(eq(tickets.id, id), eq(tickets.isDeleted, false)));
    return ticket;
  }

  async getTicketsByOrg(orgId: number): Promise<Ticket[]> {
    return db.select().from(tickets)
      .where(and(eq(tickets.orgId, orgId), eq(tickets.isDeleted, false)))
      .orderBy(desc(tickets.createdAt));
  }

  async getTicketsByTech(techId: number): Promise<Ticket[]> {
    return db.select().from(tickets)
      .where(and(eq(tickets.assignedTechId, techId), eq(tickets.isDeleted, false)))
      .orderBy(desc(tickets.createdAt));
  }

  async getTicketsByClient(clientId: number): Promise<Ticket[]> {
    return db.select().from(tickets)
      .where(and(eq(tickets.clientId, clientId), eq(tickets.isDeleted, false)))
      .orderBy(desc(tickets.createdAt));
  }

  async createTicket(ticket: InsertTicket): Promise<Ticket> {
    const [created] = await db.insert(tickets).values(ticket).returning();
    return created;
  }

  async updateTicket(id: number, data: Partial<InsertTicket>): Promise<Ticket | undefined> {
    const [updated] = await db.update(tickets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(tickets.id, id))
      .returning();
    return updated;
  }

  async getNextTicketSeq(orgCode: string): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prefix = `${orgCode}-${yearMonth}-`;
    const result = await db.select({ cnt: count() }).from(tickets)
      .where(sql`${tickets.ticketNumber} LIKE ${prefix + "%"}`);
    const seq = (result[0]?.cnt || 0) + 1;
    return `${prefix}${String(seq).padStart(4, "0")}`;
  }

  async getTicketStats(orgId: number): Promise<any> {
    const allTickets = await db.select().from(tickets)
      .where(and(eq(tickets.orgId, orgId), eq(tickets.isDeleted, false)));

    const open = allTickets.filter(t => !["completed", "invoiced", "closed"].includes(t.status)).length;
    const completed = allTickets.filter(t => t.status === "completed").length;
    const critical = allTickets.filter(t => t.priority === "P1" && !["completed", "invoiced", "closed"].includes(t.status)).length;
    const total = allTickets.length;

    return { open, completed, critical, total };
  }

  async getTimeEntriesByTicket(ticketId: number): Promise<TimeEntry[]> {
    return db.select().from(timeEntries)
      .where(eq(timeEntries.ticketId, ticketId))
      .orderBy(asc(timeEntries.startTime));
  }

  async createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry> {
    const [created] = await db.insert(timeEntries).values(entry).returning();
    return created;
  }

  async updateTimeEntry(id: number, data: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined> {
    const [updated] = await db.update(timeEntries).set(data).where(eq(timeEntries.id, id)).returning();
    return updated;
  }

  async getPartsByOrg(orgId: number): Promise<Part[]> {
    return db.select().from(parts).where(and(eq(parts.orgId, orgId), eq(parts.isActive, true)));
  }

  async getPart(id: number): Promise<Part | undefined> {
    const [part] = await db.select().from(parts).where(eq(parts.id, id));
    return part;
  }

  async createPart(part: InsertPart): Promise<Part> {
    const [created] = await db.insert(parts).values(part).returning();
    return created;
  }

  async updatePart(id: number, data: Partial<InsertPart>): Promise<Part | undefined> {
    const [updated] = await db.update(parts).set(data).where(eq(parts.id, id)).returning();
    return updated;
  }

  async getTicketParts(ticketId: number): Promise<TicketPart[]> {
    return db.select().from(ticketParts).where(eq(ticketParts.ticketId, ticketId));
  }

  async addTicketPart(tp: InsertTicketPart): Promise<TicketPart> {
    const [created] = await db.insert(ticketParts).values(tp).returning();
    return created;
  }

  async createAuditLog(log: Omit<AuditLog, "id" | "createdAt">): Promise<void> {
    await db.insert(auditLogs).values(log);
  }
}

export const storage = new DatabaseStorage();
