import type { Request, Response, NextFunction } from "express";
import { storage } from "./storage";

declare module "express-session" {
  interface SessionData {
    userId: number;
    workspaceId: number;
    role: string;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.session?.userId) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.session?.userId) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }
    if (!roles.includes(req.session.role!)) {
      res.status(403).json({ message: "Insufficient permissions" });
      return;
    }
    next();
  };
}

export function auditLog(action: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (req.session?.userId && req.session?.workspaceId) {
      try {
        await storage.createAuditLog({
          workspaceId: req.session.workspaceId,
          userId: req.session.userId,
          action,
          details: {
            method: req.method,
            path: req.path,
            params: req.params,
            body: req.method !== "GET" ? sanitizeBody(req.body) : undefined,
          },
          ipAddress: req.ip || req.socket.remoteAddress || null,
          aiModel: null,
          creditCost: null,
        });
      } catch (err) {
        console.error("Audit log error:", err);
      }
    }
    next();
  };
}

function sanitizeBody(body: any): any {
  if (!body) return {};
  const sanitized = { ...body };
  if (sanitized.password) sanitized.password = "[REDACTED]";
  return sanitized;
}
