import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, requireAuth, requireRole, requireOrgAccess } from "./auth";
import { seedDatabase } from "./seed";
import passport from "passport";
import bcrypt from "bcryptjs";
import { VALID_TRANSITIONS } from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupAuth(app);
  await seedDatabase();

  app.post("/api/auth/login", (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: info?.message || "Invalid credentials" });
      req.logIn(user, (err) => {
        if (err) return next(err);
        const { password, ...safeUser } = user;
        return res.json(safeUser);
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) return res.status(500).json({ message: "Logout failed" });
      res.json({ message: "Logged out" });
    });
  });

  app.get("/api/auth/me", (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const { password, ...safeUser } = req.user!;
    res.json(safeUser);
  });

  app.get("/api/organization", requireAuth, requireOrgAccess, async (req, res) => {
    const org = await storage.getOrganization(req.user!.orgId!);
    if (!org) return res.status(404).json({ message: "Organization not found" });
    res.json(org);
  });

  app.patch("/api/organization", requireAuth, requireRole("org_admin"), async (req, res) => {
    const { name, gstin, industryType, address, billingEmail, timezone, hourlyRate } = req.body;
    const updated = await storage.updateOrganization(req.user!.orgId!, {
      name, gstin, industryType, address, billingEmail, timezone, hourlyRate,
    });
    if (!updated) return res.status(404).json({ message: "Organization not found" });
    res.json(updated);
  });

  app.get("/api/users", requireAuth, requireOrgAccess, async (req, res) => {
    const users = await storage.getUsersByOrg(req.user!.orgId!);
    const safeUsers = users.map(({ password, ...u }) => u);
    res.json(safeUsers);
  });

  app.post("/api/users", requireAuth, requireRole("org_admin"), async (req, res) => {
    try {
      const { fullName, username, email, phone, password: pw, role } = req.body;
      if (!fullName || !username || !pw || !email || !role) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      if (!["org_admin", "dispatcher", "technician"].includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }
      const hashed = await bcrypt.hash(pw, 10);
      const user = await storage.createUser({
        fullName,
        username,
        email,
        phone: phone || null,
        password: hashed,
        role,
        orgId: req.user!.orgId!,
        isActive: true,
      });
      const { password, ...safeUser } = user;
      res.json(safeUser);
    } catch (err: any) {
      if (err.message?.includes("duplicate")) {
        return res.status(400).json({ message: "Username already exists" });
      }
      throw err;
    }
  });

  app.get("/api/technicians", requireAuth, requireOrgAccess, async (req, res) => {
    const techs = await storage.getTechniciansByOrg(req.user!.orgId!);
    const safeTechs = techs.map(({ password, ...u }) => u);
    res.json(safeTechs);
  });

  app.get("/api/clients", requireAuth, requireOrgAccess, async (req, res) => {
    const clients = await storage.getClientsByOrg(req.user!.orgId!);
    res.json(clients);
  });

  app.post("/api/clients", requireAuth, requireRole("org_admin", "dispatcher"), async (req, res) => {
    const { name, contactPerson, email, phone, gstin, address } = req.body;
    if (!name) return res.status(400).json({ message: "Client name is required" });
    const client = await storage.createClient({
      name,
      contactPerson: contactPerson || null,
      email: email || null,
      phone: phone || null,
      gstin: gstin || null,
      address: address || null,
      orgId: req.user!.orgId!,
      isActive: true,
    });
    res.json(client);
  });

  app.patch("/api/clients/:id", requireAuth, requireRole("org_admin", "dispatcher"), async (req, res) => {
    const client = await storage.getClient(parseInt(req.params.id));
    if (!client || client.orgId !== req.user!.orgId!) {
      return res.status(404).json({ message: "Client not found" });
    }
    const { name, contactPerson, email, phone, gstin, address } = req.body;
    const updated = await storage.updateClient(parseInt(req.params.id), {
      name, contactPerson, email, phone, gstin, address,
    });
    res.json(updated);
  });

  app.get("/api/tickets", requireAuth, requireOrgAccess, async (req, res) => {
    let ticketsList;
    if (req.user!.role === "technician") {
      ticketsList = await storage.getTicketsByTech(req.user!.id);
    } else {
      ticketsList = await storage.getTicketsByOrg(req.user!.orgId!);
    }
    res.json(ticketsList);
  });

  app.get("/api/tickets/:id", requireAuth, async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    if (ticket.orgId !== req.user!.orgId!) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (req.user!.role === "technician" && ticket.assignedTechId !== req.user!.id) {
      return res.status(403).json({ message: "Access denied" });
    }
    res.json(ticket);
  });

  app.post("/api/tickets", requireAuth, requireRole("org_admin", "dispatcher"), async (req, res) => {
    const org = await storage.getOrganization(req.user!.orgId!);
    if (!org) return res.status(400).json({ message: "Organization not found" });

    const { clientId, serviceType, priority, description, scheduledDate, estimatedDuration, assignedTechId, status } = req.body;
    if (!clientId || !serviceType || !description) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const client = await storage.getClient(parseInt(clientId));
    if (!client || client.orgId !== req.user!.orgId!) {
      return res.status(400).json({ message: "Invalid client" });
    }

    if (assignedTechId) {
      const tech = await storage.getUser(parseInt(assignedTechId));
      if (!tech || tech.orgId !== req.user!.orgId! || tech.role !== "technician") {
        return res.status(400).json({ message: "Invalid technician" });
      }
    }

    const ticketNumber = await storage.getNextTicketSeq(org.orgCode);
    const isSelfAssigned = assignedTechId && parseInt(assignedTechId) === req.user!.id;

    const ticket = await storage.createTicket({
      ticketNumber,
      orgId: req.user!.orgId!,
      clientId: parseInt(clientId),
      serviceType,
      priority: priority || "P3",
      status: status || "submitted",
      description,
      scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
      estimatedDuration: estimatedDuration || null,
      assignedTechId: assignedTechId ? parseInt(assignedTechId) : null,
      assignedBy: assignedTechId ? req.user!.id : null,
      isSelfAssigned: !!isSelfAssigned,
      totalLaborCost: "0",
      totalPartsCost: "0",
      rating: null,
      ratingComment: null,
    });

    await storage.createAuditLog({
      orgId: req.user!.orgId!,
      userId: req.user!.id,
      action: "ticket_created",
      entityType: "ticket",
      entityId: ticket.id,
      details: { ticketNumber, isSelfAssigned: !!isSelfAssigned },
      ipAddress: req.ip || null,
    });

    res.json(ticket);
  });

  app.patch("/api/tickets/:id", requireAuth, requireOrgAccess, async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    if (ticket.orgId !== req.user!.orgId!) {
      return res.status(403).json({ message: "Access denied" });
    }

    const role = req.user!.role;
    const updateData: any = {};

    if (req.body.status && req.body.status !== ticket.status) {
      const validNext = VALID_TRANSITIONS[ticket.status] || [];
      if (!validNext.includes(req.body.status)) {
        return res.status(400).json({
          message: `Cannot transition from ${ticket.status} to ${req.body.status}. Valid: ${validNext.join(", ")}`,
        });
      }
      updateData.status = req.body.status;

      await storage.createAuditLog({
        orgId: req.user!.orgId!,
        userId: req.user!.id,
        action: "ticket_status_changed",
        entityType: "ticket",
        entityId: ticket.id,
        details: { from: ticket.status, to: req.body.status },
        ipAddress: req.ip || null,
      });
    }

    if (req.body.assignedTechId !== undefined && (role === "org_admin" || role === "dispatcher")) {
      const techId = req.body.assignedTechId ? parseInt(req.body.assignedTechId) : null;
      if (techId) {
        const tech = await storage.getUser(techId);
        if (!tech || tech.orgId !== req.user!.orgId! || tech.role !== "technician") {
          return res.status(400).json({ message: "Invalid technician" });
        }
      }
      const isSelfAssigned = techId === req.user!.id;
      updateData.assignedTechId = techId;
      updateData.assignedBy = req.user!.id;
      updateData.isSelfAssigned = isSelfAssigned;

      await storage.createAuditLog({
        orgId: req.user!.orgId!,
        userId: req.user!.id,
        action: isSelfAssigned ? "ticket_self_assigned" : "ticket_assigned",
        entityType: "ticket",
        entityId: ticket.id,
        details: { techId, isSelfAssigned },
        ipAddress: req.ip || null,
      });
    }

    if (role === "org_admin" || role === "dispatcher") {
      if (req.body.priority) updateData.priority = req.body.priority;
      if (req.body.description) updateData.description = req.body.description;
      if (req.body.scheduledDate !== undefined) updateData.scheduledDate = req.body.scheduledDate;
      if (req.body.estimatedDuration !== undefined) updateData.estimatedDuration = req.body.estimatedDuration;
      if (req.body.totalLaborCost !== undefined) updateData.totalLaborCost = req.body.totalLaborCost;
      if (req.body.totalPartsCost !== undefined) updateData.totalPartsCost = req.body.totalPartsCost;
    }

    if (Object.keys(updateData).length === 0) {
      return res.json(ticket);
    }

    const updated = await storage.updateTicket(parseInt(req.params.id), updateData);
    res.json(updated);
  });

  app.get("/api/tickets/:id/time-entries", requireAuth, requireOrgAccess, async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket || ticket.orgId !== req.user!.orgId!) {
      return res.status(404).json({ message: "Ticket not found" });
    }
    const entries = await storage.getTimeEntriesByTicket(parseInt(req.params.id));
    res.json(entries);
  });

  app.post("/api/tickets/:id/time-entries", requireAuth, requireRole("technician", "org_admin", "dispatcher"), async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket || ticket.orgId !== req.user!.orgId!) {
      return res.status(404).json({ message: "Ticket not found" });
    }
    const { activityType, startTime, endTime, notes } = req.body;
    if (!activityType || !startTime) {
      return res.status(400).json({ message: "Activity type and start time are required" });
    }
    const entry = await storage.createTimeEntry({
      ticketId: parseInt(req.params.id),
      techId: req.user!.id,
      activityType,
      startTime: new Date(startTime),
      endTime: endTime ? new Date(endTime) : null,
      notes: notes || null,
    });
    res.json(entry);
  });

  app.get("/api/parts", requireAuth, requireOrgAccess, async (req, res) => {
    const partsList = await storage.getPartsByOrg(req.user!.orgId!);
    res.json(partsList);
  });

  app.post("/api/parts", requireAuth, requireRole("org_admin"), async (req, res) => {
    const { name, sku, unitCost, quantityInStock, reorderThreshold } = req.body;
    if (!name || !sku || !unitCost) {
      return res.status(400).json({ message: "Name, SKU, and unit cost are required" });
    }
    const qty = parseInt(quantityInStock) || 0;
    if (qty < 0) return res.status(400).json({ message: "Quantity cannot be negative" });
    const part = await storage.createPart({
      name,
      sku,
      unitCost,
      quantityInStock: qty,
      reorderThreshold: parseInt(reorderThreshold) || 5,
      orgId: req.user!.orgId!,
      isActive: true,
    });
    res.json(part);
  });

  app.patch("/api/parts/:id", requireAuth, requireRole("org_admin"), async (req, res) => {
    const part = await storage.getPart(parseInt(req.params.id));
    if (!part || part.orgId !== req.user!.orgId!) {
      return res.status(404).json({ message: "Part not found" });
    }
    const updated = await storage.updatePart(parseInt(req.params.id), req.body);
    res.json(updated);
  });

  app.get("/api/tickets/:id/parts", requireAuth, requireOrgAccess, async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket || ticket.orgId !== req.user!.orgId!) {
      return res.status(404).json({ message: "Ticket not found" });
    }
    const ticketPartsList = await storage.getTicketParts(parseInt(req.params.id));
    res.json(ticketPartsList);
  });

  app.post("/api/tickets/:id/parts", requireAuth, requireRole("technician", "dispatcher", "org_admin"), async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket || ticket.orgId !== req.user!.orgId!) {
      return res.status(404).json({ message: "Ticket not found" });
    }
    const { partId, quantity } = req.body;
    if (!partId || !quantity || quantity <= 0) {
      return res.status(400).json({ message: "Valid part ID and positive quantity are required" });
    }
    const part = await storage.getPart(parseInt(partId));
    if (!part || part.orgId !== req.user!.orgId!) {
      return res.status(400).json({ message: "Part not found in your organization" });
    }
    if (part.quantityInStock < quantity) {
      return res.status(400).json({ message: "Insufficient stock" });
    }
    const tp = await storage.addTicketPart({
      ticketId: parseInt(req.params.id),
      partId: parseInt(partId),
      quantity,
      unitCost: part.unitCost,
    });
    await storage.updatePart(part.id, {
      quantityInStock: part.quantityInStock - quantity,
    });
    res.json(tp);
  });

  app.post("/api/tickets/:id/rate", requireAuth, async (req, res) => {
    const ticket = await storage.getTicket(parseInt(req.params.id));
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    if (ticket.orgId !== req.user!.orgId!) {
      return res.status(403).json({ message: "Access denied" });
    }
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be 1-5" });
    }
    const updated = await storage.updateTicket(parseInt(req.params.id), {
      rating,
      ratingComment: comment || null,
    });
    res.json(updated);
  });

  return httpServer;
}
