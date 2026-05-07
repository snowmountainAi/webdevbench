import { Hono } from "hono";
import { eq, and, or, ilike, ne, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import { cases, documents } from "../db/schema.ts";
import { verifyToken, requireWorkspace } from "../middleware/auth.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const searchApp = new Hono<AppEnv>();

// Apply verifyToken and requireWorkspace to all routes
searchApp.use("*", verifyToken());
searchApp.use("*", requireWorkspace());

// GET / — Full-text search across workspace
searchApp.get("/", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const {
      q,
      type = "all",
      page: pageStr = "1",
      limit: limitStr = "20",
    } = c.req.query();

    if (!q || q.trim() === "") {
      return c.json({ error: "Search query is required" }, 400);
    }

    const page = Math.max(1, Number(pageStr) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitStr) || 20));
    const offset = (page - 1) * limit;
    const searchTerm = `%${q.trim()}%`;

    let caseResults: any[] = [];
    let documentResults: any[] = [];

    // Search cases
    if (type === "all" || type === "cases") {
      caseResults = await db
        .select({
          id: cases.id,
          caseName: cases.caseName,
          targetEntityName: cases.targetEntityName,
          status: cases.status,
          priority: cases.priority,
          entityType: cases.entityType,
        })
        .from(cases)
        .where(
          and(
            eq(cases.workspaceId, workspaceId),
            ne(cases.status, "deleted"),
            or(
              ilike(cases.caseName, searchTerm),
              ilike(cases.targetEntityName, searchTerm)
            )
          )
        )
        .limit(limit)
        .offset(offset);
    }

    // Search documents
    if (type === "all" || type === "documents") {
      const docRows = await db
        .select({
          id: documents.id,
          caseId: documents.caseId,
          fileName: documents.fileName,
          fileType: documents.fileType,
          extractionStatus: documents.extractionStatus,
          extractedText: documents.extractedText,
        })
        .from(documents)
        .where(
          and(
            eq(documents.workspaceId, workspaceId),
            or(
              ilike(documents.fileName, searchTerm),
              ilike(documents.extractedText, searchTerm)
            )
          )
        )
        .limit(limit)
        .offset(offset);

      // Create text snippets
      documentResults = docRows.map((doc: any) => {
        let snippet: string | null = null;
        if (doc.extractedText) {
          const lowerText = doc.extractedText.toLowerCase();
          const lowerQuery = q.trim().toLowerCase();
          const matchIndex = lowerText.indexOf(lowerQuery);
          if (matchIndex >= 0) {
            const start = Math.max(0, matchIndex - 50);
            const end = Math.min(doc.extractedText.length, matchIndex + 150);
            snippet = (start > 0 ? "..." : "") + doc.extractedText.substring(start, end) + (end < doc.extractedText.length ? "..." : "");
          } else {
            snippet = doc.extractedText.substring(0, 200) + (doc.extractedText.length > 200 ? "..." : "");
          }
        }
        return {
          id: doc.id,
          caseId: doc.caseId,
          fileName: doc.fileName,
          fileType: doc.fileType,
          extractionStatus: doc.extractionStatus,
          snippet,
        };
      });
    }

    return c.json({
      cases: caseResults,
      documents: documentResults,
      query: q,
      type,
    });
  } catch (err: any) {
    console.error("search error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

export default searchApp;
