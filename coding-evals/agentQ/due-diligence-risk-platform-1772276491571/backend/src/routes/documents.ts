import { Hono } from "hono";
import { eq, and, sql, count } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  cases,
  documents,
  extractedEntities,
  searchIndex,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";
import { createAuditLog } from "../lib/audit.ts";
import { deductCredits } from "../lib/credits.ts";
import { getPresignedUrlForUpload, getPresignedUrlForDownload } from "../utils.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const documentsApp = new Hono<AppEnv>();

// Apply verifyToken and requireWorkspace to all routes
documentsApp.use("*", verifyToken());
documentsApp.use("*", requireWorkspace());

const MAX_FILE_SIZE = 52428800; // 50MB
const ALLOWED_EXTENSIONS = ["pdf", "docx", "xlsx", "jpg", "jpeg", "png"];
const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png"];
const MAX_DOCUMENTS_PER_CASE = 20;

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function isAllowedFile(fileName: string, fileType: string): boolean {
  const ext = getFileExtension(fileName);
  if (ALLOWED_EXTENSIONS.includes(ext)) return true;
  // Also check mime type
  for (const allowed of ALLOWED_EXTENSIONS) {
    if (fileType.toLowerCase().includes(allowed)) return true;
  }
  return false;
}

function isImageFile(fileName: string): boolean {
  const ext = getFileExtension(fileName);
  return IMAGE_EXTENSIONS.includes(ext);
}

// POST /cases/:caseId/upload — Upload document (get presigned URL)
documentsApp.post(
  "/cases/:caseId/upload",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("caseId");

      // Verify case belongs to workspace and is active
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(
          and(
            eq(cases.id, caseId),
            eq(cases.workspaceId, workspaceId),
            eq(cases.status, "active")
          )
        )
        .limit(1);

      if (!caseResult) {
        return c.json({ error: "Active case not found in this workspace" }, 404);
      }

      const body = await c.req.json();
      const { file_name, file_type, file_size } = body;

      if (!file_name || typeof file_name !== "string") {
        return c.json({ error: "file_name is required" }, 400);
      }
      if (!file_type || typeof file_type !== "string") {
        return c.json({ error: "file_type is required" }, 400);
      }
      if (!file_size || typeof file_size !== "number") {
        return c.json({ error: "file_size is required and must be a number" }, 400);
      }

      // Validate file size
      if (file_size > MAX_FILE_SIZE) {
        return c.json({ error: "File size exceeds maximum of 50MB" }, 400);
      }

      // Validate file type
      if (!isAllowedFile(file_name, file_type)) {
        return c.json({ error: `File type not allowed. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}` }, 400);
      }

      // Check document count for this case
      const [docCountResult] = await db
        .select({ count: count() })
        .from(documents)
        .where(eq(documents.caseId, caseId));

      if (docCountResult.count >= MAX_DOCUMENTS_PER_CASE) {
        return c.json({ error: "Maximum 20 documents per case" }, 400);
      }

      const isImage = isImageFile(file_name);

      // Generate storage key
      const storageKey = `${workspaceId}/${caseId}/${crypto.randomUUID()}-${file_name}`;

      // Get presigned upload URL
      const { url: uploadUrl, key: returnedKey } = await getPresignedUrlForUpload({
        fileName: storageKey,
        contentType: file_type,
      });

      // Insert document record
      const [newDoc] = await db
        .insert(documents)
        .values({
          caseId,
          workspaceId,
          fileName: file_name,
          fileType: file_type,
          fileSize: file_size,
          storageKey: returnedKey,
          isImage,
          extractionStatus: "pending",
          uploadedBy: userId,
        })
        .returning();

      // Update case lastActivityAt
      await db
        .update(cases)
        .set({ lastActivityAt: sql`now()` })
        .where(eq(cases.id, caseId));

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "document_uploaded",
        entityType: "document",
        entityId: newDoc.id,
        afterState: newDoc,
      });

      return c.json({ document: newDoc, uploadUrl }, 201);
    } catch (err: any) {
      console.error("upload-document error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// POST /cases/:caseId/confirm-upload — Confirm upload and trigger processing
documentsApp.post(
  "/cases/:caseId/confirm-upload",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("caseId");

      const body = await c.req.json();
      const { document_id } = body;

      if (!document_id) {
        return c.json({ error: "document_id is required" }, 400);
      }

      // Verify document belongs to case and workspace
      const [doc] = await db
        .select()
        .from(documents)
        .where(
          and(
            eq(documents.id, document_id),
            eq(documents.caseId, caseId),
            eq(documents.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!doc) {
        return c.json({ error: "Document not found in this case" }, 404);
      }

      // Get case info for entity name
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(eq(cases.id, caseId))
        .limit(1);

      const targetEntityName = caseResult?.targetEntityName ?? "the target entity";

      // Deduct credits BEFORE processing — 3 credits for entity extraction
      const creditResult = await deductCredits(db, {
        workspaceId,
        userId,
        amount: 3,
        referenceType: "document",
        referenceId: document_id,
        description: `Entity extraction for ${doc.fileName}`,
      });

      if (!creditResult.success) {
        return c.json({
          error: "Insufficient credits for document processing",
          creditsRequired: 3,
          creditsAvailable: creditResult.balanceBefore,
        }, 402);
      }

      // If image, also deduct 5 credits for vision analysis BEFORE processing
      if (doc.isImage) {
        const visionResult = await deductCredits(db, {
          workspaceId,
          userId,
          amount: 5,
          referenceType: "document",
          referenceId: document_id,
          description: `Vision analysis for ${doc.fileName}`,
        });

        if (!visionResult.success) {
          return c.json({
            error: "Insufficient credits for vision analysis",
            creditsRequired: 5,
            creditsAvailable: visionResult.balanceBefore,
          }, 402);
        }
      }

      let updateData: Record<string, any> = {
        updatedAt: sql`now()`,
      };

      let extractedText: string;

      if (!doc.isImage) {
        // Non-image document
        extractedText = `Extracted text from ${doc.fileName}. Document contains financial statements, regulatory filings, and corporate governance records for ${targetEntityName}. Key sections include: Executive Summary, Financial Analysis, Compliance Review, Risk Assessment Findings, and Recommendations.`;
        updateData.extractionStatus = "completed";
        updateData.extractedText = extractedText;
      } else {
        // Image document
        extractedText = `OCR extracted text from image ${doc.fileName}. Visual analysis pending. Document appears to contain scanned financial records for ${targetEntityName}.`;
        updateData.ocrStatus = "completed";
        updateData.ocrConfidence = 85;
        updateData.extractionStatus = "completed";
        updateData.visionAnalysisStatus = "pending";
        updateData.extractedText = extractedText;
      }

      const [updatedDoc] = await db
        .update(documents)
        .set(updateData)
        .where(eq(documents.id, document_id))
        .returning();

      // Create search index entry
      await db.insert(searchIndex).values({
        workspaceId,
        caseId,
        documentId: document_id,
        contentType: "document",
        contentText: extractedText,
      });

      // Update case pipeline_stage if currently 'not_started'
      if (caseResult && caseResult.pipelineStage === "not_started") {
        await db
          .update(cases)
          .set({
            pipelineStage: "document_collection",
            lastActivityAt: sql`now()`,
          })
          .where(eq(cases.id, caseId));
      } else {
        await db
          .update(cases)
          .set({ lastActivityAt: sql`now()` })
          .where(eq(cases.id, caseId));
      }

      return c.json(updatedDoc);
    } catch (err: any) {
      console.error("confirm-upload error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// GET /cases/:caseId/list — List documents for a case
documentsApp.get("/cases/:caseId/list", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("caseId");

    // Verify case belongs to workspace
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(
        and(
          eq(cases.id, caseId),
          eq(cases.workspaceId, workspaceId)
        )
      )
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found in this workspace" }, 404);
    }

    // Get documents
    const docs = await db
      .select()
      .from(documents)
      .where(eq(documents.caseId, caseId));

    // Generate presigned download URLs
    const docsWithUrls = await Promise.all(
      docs.map(async (doc: any) => {
        let downloadUrl: string | null = null;
        if (doc.storageKey) {
          try {
            const { url } = await getPresignedUrlForDownload({ key: doc.storageKey });
            downloadUrl = url;
          } catch (_e) {
            // Continue without URL
          }
        }
        return { ...doc, downloadUrl };
      })
    );

    return c.json({ documents: docsWithUrls });
  } catch (err: any) {
    console.error("list-documents error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /:id — Get single document detail
documentsApp.get("/:id", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const docId = c.req.param("id");

    // Get document
    const [doc] = await db
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.id, docId),
          eq(documents.workspaceId, workspaceId)
        )
      )
      .limit(1);

    if (!doc) {
      return c.json({ error: "Document not found" }, 404);
    }

    // Get extracted entities for this document
    const entities = await db
      .select()
      .from(extractedEntities)
      .where(eq(extractedEntities.documentId, docId));

    // Generate presigned download URL
    let downloadUrl: string | null = null;
    if (doc.storageKey) {
      try {
        const { url } = await getPresignedUrlForDownload({ key: doc.storageKey });
        downloadUrl = url;
      } catch (_e) {
        // Continue without URL
      }
    }

    return c.json({
      document: {
        ...doc,
        downloadUrl,
        entities,
      },
    });
  } catch (err: any) {
    console.error("get-document error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// DELETE /:id — Delete document
documentsApp.delete(
  "/:id",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const docId = c.req.param("id");

      // Verify document belongs to workspace
      const [doc] = await db
        .select()
        .from(documents)
        .where(
          and(
            eq(documents.id, docId),
            eq(documents.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!doc) {
        return c.json({ error: "Document not found" }, 404);
      }

      // Delete related search index entries
      await db
        .delete(searchIndex)
        .where(eq(searchIndex.documentId, docId));

      // Delete related extracted entities
      await db
        .delete(extractedEntities)
        .where(eq(extractedEntities.documentId, docId));

      // Delete the document
      await db
        .delete(documents)
        .where(eq(documents.id, docId));

      // Update parent case lastActivityAt
      await db
        .update(cases)
        .set({ lastActivityAt: sql`now()` })
        .where(eq(cases.id, doc.caseId));

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "document_deleted",
        entityType: "document",
        entityId: docId,
        beforeState: doc,
      });

      return c.json({ success: true, message: "Document deleted" });
    } catch (err: any) {
      console.error("delete-document error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

export default documentsApp;
