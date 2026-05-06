import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import ConnectPgSimple from "connect-pg-simple";
import { storage } from "./storage";
import { requireAuth, requireRole, auditLog } from "./middleware";
import {
  extractEntities,
  detectContradictions,
  calculateRiskScore,
  generateReport,
  runMonteCarloSimulation,
  runTemporalTrajectory,
} from "./ai";
import { insertCaseSchema, insertAnnotationSchema } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [".pdf", ".doc", ".docx", ".txt", ".csv", ".xlsx", ".xls"];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  if (!fs.existsSync("uploads")) {
    fs.mkdirSync("uploads", { recursive: true });
  }

  const PgSession = ConnectPgSimple(session);
  app.use(
    session({
      store: new PgSession({
        conString: process.env.DATABASE_URL,
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000,
      },
    })
  );

  app.post("/api/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ message: "Username and password required" });
      }

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const hashedInput = crypto.createHash("sha256").update(password).digest("hex");
      if (user.password !== hashedInput) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      req.session.userId = user.id;
      req.session.workspaceId = user.workspaceId;
      req.session.role = user.role;

      await storage.createAuditLog({
        workspaceId: user.workspaceId,
        userId: user.id,
        action: "login",
        details: {},
        ipAddress: req.ip || null,
        aiModel: null,
        creditCost: null,
      });

      const { password: _, ...safeUser } = user;
      return res.json(safeUser);
    } catch (error: any) {
      console.error("Login error:", error);
      return res.status(500).json({ message: "Login failed" });
    }
  });

  app.post("/api/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.clearCookie("connect.sid");
      return res.json({ message: "Logged out" });
    });
  });

  app.get("/api/user", async (req: Request, res: Response) => {
    if (!req.session?.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    const workspace = await storage.getWorkspace(user.workspaceId);
    const { password: _, ...safeUser } = user;
    return res.json({
      ...safeUser,
      workspaceName: workspace?.firmName || "Workspace",
      credits: workspace?.credits || 0,
    });
  });

  app.get("/api/workspaces", requireAuth, async (req: Request, res: Response) => {
    try {
      if (req.session.role === "firm_admin") {
        const workspaces = await storage.getAllWorkspaces();
        return res.json(workspaces);
      }
      const workspace = await storage.getWorkspace(req.session.workspaceId!);
      return res.json(workspace ? [workspace] : []);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/workspaces/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const workspace = await storage.getWorkspace(parseInt(req.params.id as string));
      if (!workspace) return res.status(404).json({ message: "Workspace not found" });
      if (workspace.id !== req.session.workspaceId && req.session.role !== "firm_admin") {
        return res.status(403).json({ message: "Access denied" });
      }
      return res.json(workspace);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/workspaces/:id", requireAuth, requireRole("firm_admin"), auditLog("update_workspace"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const updated = await storage.updateWorkspace(id, req.body);
      if (!updated) return res.status(404).json({ message: "Workspace not found" });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/workspaces/:id/credits", requireAuth, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      if (id !== req.session.workspaceId && req.session.role !== "firm_admin") {
        return res.status(403).json({ message: "Access denied" });
      }
      const balance = await storage.getBalance(id);
      const history = await storage.getCreditHistory(id);
      return res.json({ balance, history });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases", requireAuth, async (req: Request, res: Response) => {
    try {
      const cases = await storage.getCasesByWorkspace(req.session.workspaceId!);
      return res.json(cases);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseData = await storage.getCase(parseInt(req.params.id as string));
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      return res.json(caseData);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  const createCaseBody = z.object({
    name: z.string().min(1).max(200),
    targetEntity: z.string().min(1).max(200),
    entityType: z.string().min(1),
    investigationType: z.string().min(1),
    priority: z.string().min(1),
    deadline: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
  });

  app.post("/api/cases", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), auditLog("create_case"), async (req: Request, res: Response) => {
    try {
      const parsed = createCaseBody.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }
      const caseData = await storage.createCase({
        ...parsed.data,
        workspaceId: req.session.workspaceId!,
        createdBy: req.session.userId!,
      });
      return res.status(201).json(caseData);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/cases/:id", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), auditLog("update_case"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const existing = await storage.getCase(id);
      if (!existing) return res.status(404).json({ message: "Case not found" });
      if (existing.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const updated = await storage.updateCase(id, req.body);
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/cases/:id", requireAuth, requireRole("firm_admin", "lead_analyst"), auditLog("delete_case"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const existing = await storage.getCase(id);
      if (!existing) return res.status(404).json({ message: "Case not found" });
      if (existing.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      await storage.deleteCase(id);
      return res.json({ message: "Case deleted" });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id/documents", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const docs = await storage.getDocumentsByCase(caseId);
      return res.json(docs);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/documents", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), upload.single("file"), auditLog("upload_document"), async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      let extractedText: string | null = null;
      if (file.originalname.endsWith(".txt")) {
        extractedText = fs.readFileSync(file.path, "utf-8");
      }

      const doc = await storage.createDocument({
        filename: file.originalname,
        filePath: file.path,
        extractedText,
        ocrStatus: extractedText ? "completed" : "pending",
        caseId,
        workspaceId: req.session.workspaceId!,
      });

      return res.status(201).json(doc);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/documents/:id", requireAuth, requireRole("firm_admin", "lead_analyst"), auditLog("delete_document"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const doc = await storage.getDocument(id);
      if (!doc) return res.status(404).json({ message: "Document not found" });
      if (doc.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      if (doc.filePath && fs.existsSync(doc.filePath)) {
        fs.unlinkSync(doc.filePath);
      }
      await storage.deleteDocument(id);
      return res.json({ message: "Document deleted" });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/extract", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), async (req: Request, res: Response) => {
    const caseId = parseInt(req.params.id as string);
    const creditCost = 3;
    try {
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const docs = await storage.getDocumentsByCase(caseId);
      if (docs.length === 0) return res.status(400).json({ message: "No documents to analyze" });

      const totalCost = creditCost * docs.length;
      await storage.deductCredits(req.session.workspaceId!, req.session.userId!, totalCost, "entity_extraction", caseId);

      try {
        const results = [];
        for (const doc of docs) {
          const extraction = await extractEntities(doc.extractedText || doc.filename);
          const saved = await storage.createEntityExtraction({
            documentId: doc.id,
            entities: extraction.entities,
            financialFigures: extraction.financialFigures,
            regulatoryRefs: extraction.regulatoryRefs,
            confidenceScores: extraction.confidenceScores,
            caseId,
          });
          results.push(saved);
        }

        await storage.createAuditLog({
          workspaceId: req.session.workspaceId!,
          userId: req.session.userId!,
          action: "entity_extraction",
          details: { caseId, documentsProcessed: docs.length },
          ipAddress: req.ip || null,
          aiModel: "gpt-4o",
          creditCost: totalCost,
        });

        return res.json({ extractions: results, creditCost: totalCost });
      } catch (aiError: any) {
        await storage.refundCredits(req.session.workspaceId!, req.session.userId!, totalCost, "entity_extraction", caseId);
        throw aiError;
      }
    } catch (error: any) {
      console.error("Entity extraction error:", error);
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/contradictions", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), async (req: Request, res: Response) => {
    const caseId = parseInt(req.params.id as string);
    const creditCost = 5;
    try {
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const docs = await storage.getDocumentsByCase(caseId);
      if (docs.length < 2) return res.status(400).json({ message: "Need at least 2 documents for contradiction detection" });

      await storage.deductCredits(req.session.workspaceId!, req.session.userId!, creditCost, "contradiction_detection", caseId);

      try {
        const extractions = await storage.getExtractionsByCase(caseId);
        const documentsData = docs.map(d => ({
          filename: d.filename,
          text: d.extractedText || "",
          entities: extractions.find(e => e.documentId === d.id)?.entities,
        }));

        const result = await detectContradictions(documentsData);
        const saved = await storage.createContradiction({
          caseId,
          contradictionData: result.contradictions,
          severity: result.severity,
          status: "detected",
        });

        await storage.createAuditLog({
          workspaceId: req.session.workspaceId!,
          userId: req.session.userId!,
          action: "contradiction_detection",
          details: { caseId, contradictionsFound: result.contradictions.length },
          ipAddress: req.ip || null,
          aiModel: "gpt-4o",
          creditCost,
        });

        return res.json({ contradiction: saved, creditCost });
      } catch (aiError: any) {
        await storage.refundCredits(req.session.workspaceId!, req.session.userId!, creditCost, "contradiction_detection", caseId);
        throw aiError;
      }
    } catch (error: any) {
      console.error("Contradiction detection error:", error);
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/risk-score", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), async (req: Request, res: Response) => {
    const caseId = parseInt(req.params.id as string);
    const creditCost = 8;
    try {
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.deductCredits(req.session.workspaceId!, req.session.userId!, creditCost, "risk_scoring", caseId);

      try {
        const docs = await storage.getDocumentsByCase(caseId);
        const extractions = await storage.getExtractionsByCase(caseId);
        const contradictions = await storage.getContradictionsByCase(caseId);

        const result = await calculateRiskScore({
          targetEntity: caseData.targetEntity,
          entityType: caseData.entityType,
          investigationType: caseData.investigationType,
          documents: docs.map(d => ({ filename: d.filename, text: d.extractedText || "" })),
          entities: extractions.flatMap(e => e.entities || []),
          contradictions: contradictions.flatMap(c => c.contradictionData || []),
        });

        const saved = await storage.createRiskScore({
          caseId,
          financialRisk: result.financialRisk,
          regulatoryRisk: result.regulatoryRisk,
          reputationRisk: result.reputationRisk,
          operationalRisk: result.operationalRisk,
          compositeScore: result.compositeScore,
          reasoning: result.reasoning,
          confidence: result.confidence,
        });

        await storage.createAuditLog({
          workspaceId: req.session.workspaceId!,
          userId: req.session.userId!,
          action: "risk_scoring",
          details: { caseId, compositeScore: result.compositeScore },
          ipAddress: req.ip || null,
          aiModel: "gpt-4o",
          creditCost,
        });

        return res.json({ riskScore: saved, creditCost });
      } catch (aiError: any) {
        await storage.refundCredits(req.session.workspaceId!, req.session.userId!, creditCost, "risk_scoring", caseId);
        throw aiError;
      }
    } catch (error: any) {
      console.error("Risk scoring error:", error);
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/report", requireAuth, requireRole("firm_admin", "lead_analyst"), async (req: Request, res: Response) => {
    const caseId = parseInt(req.params.id as string);
    const creditCost = 20;
    try {
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.deductCredits(req.session.workspaceId!, req.session.userId!, creditCost, "report_generation", caseId);

      try {
        const docs = await storage.getDocumentsByCase(caseId);
        const extractions = await storage.getExtractionsByCase(caseId);
        const contradictions = await storage.getContradictionsByCase(caseId);
        const riskScoresData = await storage.getRiskScoresByCase(caseId);

        const reportData = await generateReport({
          name: caseData.name,
          targetEntity: caseData.targetEntity,
          entityType: caseData.entityType,
          investigationType: caseData.investigationType,
          documents: docs.map(d => ({ filename: d.filename, text: d.extractedText || "" })),
          entities: extractions.flatMap(e => e.entities || []),
          contradictions: contradictions.flatMap(c => c.contradictionData || []),
          riskScores: riskScoresData[0] || {},
        });

        const existingReports = await storage.getReportsByCase(caseId);
        const nextVersion = existingReports.length > 0
          ? Math.max(...existingReports.map(r => r.version)) + 1
          : 1;

        const report = await storage.createReport({
          caseId,
          reportData,
          status: "draft",
          version: nextVersion,
          createdBy: req.session.userId!,
          approvedBy: null,
        });

        await storage.createReportVersion({
          reportId: report.id,
          versionNumber: nextVersion,
          content: reportData,
        });

        await storage.createAuditLog({
          workspaceId: req.session.workspaceId!,
          userId: req.session.userId!,
          action: "report_generation",
          details: { caseId, reportId: report.id, version: nextVersion },
          ipAddress: req.ip || null,
          aiModel: "gpt-4o",
          creditCost,
        });

        return res.json({ report, creditCost });
      } catch (aiError: any) {
        await storage.refundCredits(req.session.workspaceId!, req.session.userId!, creditCost, "report_generation", caseId);
        throw aiError;
      }
    } catch (error: any) {
      console.error("Report generation error:", error);
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/simulate/monte-carlo", requireAuth, requireRole("firm_admin", "lead_analyst"), async (req: Request, res: Response) => {
    const caseId = parseInt(req.params.id as string);
    const creditCost = 15;
    try {
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.deductCredits(req.session.workspaceId!, req.session.userId!, creditCost, "monte_carlo_simulation", caseId);

      try {
        const riskScoresData = await storage.getRiskScoresByCase(caseId);
        const extractions = await storage.getExtractionsByCase(caseId);

        const results = await runMonteCarloSimulation({
          targetEntity: caseData.targetEntity,
          riskScores: riskScoresData[0] || {},
          financialData: extractions.flatMap(e => e.financialFigures || []),
        });

        const simulation = await storage.createSimulation({
          caseId,
          type: "monte_carlo",
          inputParams: {
            riskScores: riskScoresData[0] || {},
            financialDataCount: extractions.length,
          },
          results,
          createdBy: req.session.userId!,
        });

        await storage.createAuditLog({
          workspaceId: req.session.workspaceId!,
          userId: req.session.userId!,
          action: "monte_carlo_simulation",
          details: { caseId, simulationId: simulation.id },
          ipAddress: req.ip || null,
          aiModel: "gpt-4o",
          creditCost,
        });

        return res.json({ simulation, creditCost });
      } catch (aiError: any) {
        await storage.refundCredits(req.session.workspaceId!, req.session.userId!, creditCost, "monte_carlo_simulation", caseId);
        throw aiError;
      }
    } catch (error: any) {
      console.error("Monte Carlo simulation error:", error);
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/cases/:id/simulate/temporal", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), async (req: Request, res: Response) => {
    const caseId = parseInt(req.params.id as string);
    const creditCost = 10;
    try {
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.deductCredits(req.session.workspaceId!, req.session.userId!, creditCost, "temporal_trajectory", caseId);

      try {
        const riskScoresData = await storage.getRiskScoresByCase(caseId);

        const results = await runTemporalTrajectory({
          targetEntity: caseData.targetEntity,
          riskScores: riskScoresData[0] || {},
          historicalData: riskScoresData,
        });

        const simulation = await storage.createSimulation({
          caseId,
          type: "temporal",
          inputParams: { riskScores: riskScoresData[0] || {} },
          results,
          createdBy: req.session.userId!,
        });

        await storage.createAuditLog({
          workspaceId: req.session.workspaceId!,
          userId: req.session.userId!,
          action: "temporal_trajectory",
          details: { caseId, simulationId: simulation.id },
          ipAddress: req.ip || null,
          aiModel: "gpt-4o",
          creditCost,
        });

        return res.json({ simulation, creditCost });
      } catch (aiError: any) {
        await storage.refundCredits(req.session.workspaceId!, req.session.userId!, creditCost, "temporal_trajectory", caseId);
        throw aiError;
      }
    } catch (error: any) {
      console.error("Temporal trajectory error:", error);
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id/extractions", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const extractions = await storage.getExtractionsByCase(caseId);
      return res.json(extractions);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id/contradictions", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const contradictions = await storage.getContradictionsByCase(caseId);
      return res.json(contradictions);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id/risk-scores", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const scores = await storage.getRiskScoresByCase(caseId);
      return res.json(scores);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id/simulations", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const sims = await storage.getSimulationsByCase(caseId);
      return res.json(sims);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/reports", requireAuth, async (req: Request, res: Response) => {
    try {
      const reports = await storage.getReportsByWorkspace(req.session.workspaceId!);
      return res.json(reports);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/reports/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const report = await storage.getReport(parseInt(req.params.id as string));
      if (!report) return res.status(404).json({ message: "Report not found" });
      const caseData = await storage.getCase(report.caseId);
      if (!caseData || caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      return res.json(report);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/reports/:id/versions", requireAuth, async (req: Request, res: Response) => {
    try {
      const reportId = parseInt(req.params.id as string);
      const report = await storage.getReport(reportId);
      if (!report) return res.status(404).json({ message: "Report not found" });
      const caseData = await storage.getCase(report.caseId);
      if (!caseData || caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const versions = await storage.getReportVersionsByReport(reportId);
      return res.json(versions);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/reports/:id/annotations", requireAuth, async (req: Request, res: Response) => {
    try {
      const reportId = parseInt(req.params.id as string);
      const report = await storage.getReport(reportId);
      if (!report) return res.status(404).json({ message: "Report not found" });
      const caseData = await storage.getCase(report.caseId);
      if (!caseData || caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const annotations = await storage.getAnnotationsByReport(reportId);
      return res.json(annotations);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/reports/:id/annotations", requireAuth, requireRole("firm_admin", "lead_analyst", "junior_analyst"), auditLog("create_annotation"), async (req: Request, res: Response) => {
    try {
      const reportId = parseInt(req.params.id as string);
      const report = await storage.getReport(reportId);
      if (!report) return res.status(404).json({ message: "Report not found" });
      if (report.status === "finalized") {
        return res.status(400).json({ message: "Cannot annotate finalized report" });
      }
      const caseData = await storage.getCase(report.caseId);
      if (!caseData || caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const annotationBody = z.object({
        section: z.string().min(1),
        originalContent: z.string(),
        overrideContent: z.string().min(1),
        justification: z.string().min(1),
      });
      const parsed = annotationBody.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }
      const annotation = await storage.createAnnotation({
        reportId,
        ...parsed.data,
        userId: req.session.userId!,
      });
      return res.status(201).json(annotation);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/reports/:id/approve", requireAuth, requireRole("firm_admin", "lead_analyst", "compliance_officer"), auditLog("approve_report"), async (req: Request, res: Response) => {
    try {
      const reportId = parseInt(req.params.id as string);
      const report = await storage.getReport(reportId);
      if (!report) return res.status(404).json({ message: "Report not found" });
      if (report.status !== "draft") {
        return res.status(400).json({ message: "Only draft reports can be approved" });
      }
      const caseData = await storage.getCase(report.caseId);
      if (!caseData || caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updated = await storage.updateReport(reportId, {
        status: "approved",
        approvedBy: req.session.userId!,
      });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/reports/:id/finalize", requireAuth, requireRole("firm_admin", "compliance_officer"), auditLog("finalize_report"), async (req: Request, res: Response) => {
    try {
      const reportId = parseInt(req.params.id as string);
      const report = await storage.getReport(reportId);
      if (!report) return res.status(404).json({ message: "Report not found" });
      if (report.status !== "approved") {
        return res.status(400).json({ message: "Only approved reports can be finalized" });
      }
      const caseData = await storage.getCase(report.caseId);
      if (!caseData || caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updated = await storage.updateReport(reportId, { status: "finalized" });
      return res.json(updated);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/audit-logs", requireAuth, requireRole("firm_admin", "compliance_officer"), async (req: Request, res: Response) => {
    try {
      const filters: {
        userId?: number;
        action?: string;
        startDate?: Date;
        endDate?: Date;
      } = {};

      if (req.query.userId) filters.userId = parseInt(req.query.userId as string);
      if (req.query.action) filters.action = req.query.action as string;
      if (req.query.startDate) filters.startDate = new Date(req.query.startDate as string);
      if (req.query.endDate) filters.endDate = new Date(req.query.endDate as string);

      const logs = await storage.getAuditLogs(req.session.workspaceId!, filters);
      return res.json(logs);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/audit-logs/export", requireAuth, requireRole("firm_admin", "compliance_officer"), async (req: Request, res: Response) => {
    try {
      const filters: {
        userId?: number;
        action?: string;
        startDate?: Date;
        endDate?: Date;
      } = {};

      if (req.query.userId) filters.userId = parseInt(req.query.userId as string);
      if (req.query.action) filters.action = req.query.action as string;
      if (req.query.startDate) filters.startDate = new Date(req.query.startDate as string);
      if (req.query.endDate) filters.endDate = new Date(req.query.endDate as string);

      const logs = await storage.getAuditLogs(req.session.workspaceId!, filters);

      const csvHeader = "ID,Timestamp,User ID,Action,Details,IP Address,AI Model,Credit Cost\n";
      const csvRows = logs.map(l =>
        `${l.id},"${l.timestamp.toISOString()}",${l.userId},"${l.action}","${JSON.stringify(l.details).replace(/"/g, '""')}","${l.ipAddress || ""}","${l.aiModel || ""}",${l.creditCost || 0}`
      ).join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=audit_logs.csv");
      return res.send(csvHeader + csvRows);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/dashboard/stats", requireAuth, async (req: Request, res: Response) => {
    try {
      const workspaceId = req.session.workspaceId!;
      const allCases = await storage.getCasesByWorkspace(workspaceId);
      const activeCases = allCases.filter(c => c.status !== "closed");
      const creditBalance = await storage.getBalance(workspaceId);

      let totalDocuments = 0;
      let totalAnalyses = 0;
      const riskDistribution: Record<string, number> = { low: 0, medium: 0, high: 0, critical: 0 };
      const upcomingDeadlines: any[] = [];

      for (const c of allCases) {
        const docs = await storage.getDocumentsByCase(c.id);
        totalDocuments += docs.length;

        const extractions = await storage.getExtractionsByCase(c.id);
        const contradictions = await storage.getContradictionsByCase(c.id);
        const scores = await storage.getRiskScoresByCase(c.id);
        totalAnalyses += extractions.length + contradictions.length + scores.length;

        if (scores.length > 0) {
          const latest = scores[0];
          if (latest.compositeScore >= 8) riskDistribution.critical++;
          else if (latest.compositeScore >= 6) riskDistribution.high++;
          else if (latest.compositeScore >= 4) riskDistribution.medium++;
          else riskDistribution.low++;
        }

        if (c.deadline && new Date(c.deadline) > new Date()) {
          upcomingDeadlines.push({
            caseId: c.id,
            caseName: c.name,
            deadline: c.deadline,
            priority: c.priority,
          });
        }
      }

      upcomingDeadlines.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

      return res.json({
        activeCases: activeCases.length,
        totalCases: allCases.length,
        totalDocuments,
        totalAnalyses,
        creditBalance,
        riskDistribution,
        upcomingDeadlines: upcomingDeadlines.slice(0, 10),
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/dashboard/credit-consumption", requireAuth, async (req: Request, res: Response) => {
    try {
      const history = await storage.getCreditHistory(req.session.workspaceId!);
      return res.json(history);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/dashboard/recent-activity", requireAuth, async (req: Request, res: Response) => {
    try {
      const logs = await storage.getAuditLogs(req.session.workspaceId!);
      return res.json(logs.slice(0, 20));
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/users", requireAuth, requireRole("firm_admin"), async (req: Request, res: Response) => {
    try {
      const users = await storage.getUsersByWorkspace(req.session.workspaceId!);
      const safeUsers = users.map(({ password, ...u }) => u);
      return res.json(safeUsers);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  const createUserBody = z.object({
    username: z.string().min(2).max(50),
    password: z.string().min(6).max(100),
    email: z.string().email(),
    role: z.enum(["firm_admin", "lead_analyst", "junior_analyst", "compliance_officer", "viewer"]),
  });

  app.post("/api/users", requireAuth, requireRole("firm_admin"), auditLog("create_user"), async (req: Request, res: Response) => {
    try {
      const parsed = createUserBody.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }
      const { username, password, email, role } = parsed.data;

      const existing = await storage.getUserByUsername(username);
      if (existing) {
        return res.status(409).json({ message: "Username already exists" });
      }

      const hashedPassword = crypto.createHash("sha256").update(password).digest("hex");
      const user = await storage.createUser({
        username,
        password: hashedPassword,
        email,
        role,
        workspaceId: req.session.workspaceId!,
      });

      const { password: _, ...safeUser } = user;
      return res.status(201).json(safeUser);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/users/:id", requireAuth, requireRole("firm_admin"), auditLog("update_user"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const user = await storage.getUser(id);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updateData: any = { ...req.body };
      if (updateData.password) {
        updateData.password = crypto.createHash("sha256").update(updateData.password).digest("hex");
      }

      const updated = await storage.updateUser(id, updateData);
      if (!updated) return res.status(404).json({ message: "User not found" });
      const { password: _, ...safeUser } = updated;
      return res.json(safeUser);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/users/:id", requireAuth, requireRole("firm_admin"), auditLog("delete_user"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const user = await storage.getUser(id);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      if (user.id === req.session.userId) {
        return res.status(400).json({ message: "Cannot delete yourself" });
      }
      await storage.deleteUser(id);
      return res.json({ message: "User deleted" });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/cases/:id/reports", requireAuth, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id as string);
      const caseData = await storage.getCase(caseId);
      if (!caseData) return res.status(404).json({ message: "Case not found" });
      if (caseData.workspaceId !== req.session.workspaceId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const reports = await storage.getReportsByCase(caseId);
      return res.json(reports);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  return httpServer;
}
