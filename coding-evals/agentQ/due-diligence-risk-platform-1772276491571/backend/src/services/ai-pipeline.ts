import { eq, and, ne, desc, sql } from "drizzle-orm";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import {
  documents,
  cases,
  extractedEntities,
  extractedRelationships,
  extractedFinancials,
  contradictions,
  contradictionAnalyses,
  riskAssessments,
  riskDimensions,
  visionAnalysisResults,
  workspaces,
  auditTrail,
} from "../db/schema.ts";
import { deductCredits, refundCredits } from "./credits.ts";

// Helper to create AI provider
function createAIProvider(token: string) {
  const VITE_API_BASE_URL = Deno.env.get("VITE_API_BASE_URL") || "";
  const VITE_APP_ID = Deno.env.get("VITE_APP_ID") || "";
  const aiBaseURL = `${VITE_API_BASE_URL}/api/apps/v1/${VITE_APP_ID}/ai`;
  const googleProvider = createGoogleGenerativeAI({ baseURL: aiBaseURL, apiKey: token });
  return googleProvider;
}

// ============================================================
// Function A: Extract Entities from a document
// ============================================================
export async function extractEntities(
  db: any,
  documentId: string,
  caseId: string,
  workspaceId: string,
  userId: string,
  token: string
): Promise<{ success: boolean; message: string; data?: any }> {
  let ledgerEntry: any = null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    // Get document
    const [doc] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.caseId, caseId)))
      .limit(1);

    if (!doc) {
      return { success: false, message: "Document not found" };
    }

    if (!doc.extractedText || doc.extractedText.trim() === "") {
      return { success: false, message: "Document has no extracted text" };
    }

    // Deduct credits
    ledgerEntry = await deductCredits(db, workspaceId, userId, 3, "entity_extraction", {
      caseId,
      documentId,
      aiModelUsed: "gemini-2.0-flash",
      description: `Entity extraction for document ${doc.fileName}`,
    });

    // Set up AI
    const googleProvider = createAIProvider(token);
    const model = googleProvider("gemini-2.0-flash");

    const entitySchema = z.object({
      entities: z.array(z.object({
        entity_type: z.enum(["person", "company", "amount", "date", "location", "regulatory_ref"]),
        entity_value: z.string(),
        metadata: z.any().nullable(),
        confidence_score: z.number().min(0).max(100),
        source_page: z.number().nullable(),
      })),
      relationships: z.array(z.object({
        source_entity_index: z.number(),
        target_entity_index: z.number(),
        relationship_type: z.string(),
        confidence_score: z.number(),
      })),
      financials: z.array(z.object({
        metric_name: z.string(),
        metric_value: z.string(),
        numeric_value: z.number().nullable(),
        currency: z.string(),
        period: z.string().nullable(),
        confidence_score: z.number(),
        source_page: z.number().nullable(),
      })),
    });

    const result = await generateObject({
      model,
      schema: entitySchema,
      system: "You are a financial document analyzer specializing in Indian financial documents. Only extract information explicitly present in the document. If information is not found, return empty arrays. Never fabricate or assume data.",
      prompt: `Analyze the following document text and extract:\n1. Entities: persons, companies, monetary amounts, dates, locations, regulatory references\n2. Relationships between entities\n3. Key financial metrics\n\nDocument text:\n${doc.extractedText.substring(0, 30000)}`,
      abortSignal: controller.signal,
    });

    const aiResult = result.object;

    // Insert entities
    const insertedEntityIds: string[] = [];
    for (const entity of aiResult.entities) {
      const [inserted] = await db
        .insert(extractedEntities)
        .values({
          documentId,
          caseId,
          workspaceId,
          entityType: entity.entity_type,
          entityValue: entity.entity_value,
          entityMetadata: entity.metadata,
          confidenceScore: entity.confidence_score,
          isLowConfidence: entity.confidence_score < 60,
          sourcePage: entity.source_page,
          analystReviewStatus: "pending",
        })
        .returning();
      insertedEntityIds.push(inserted.id);
    }

    // Insert relationships (mapping indices to actual entity IDs)
    for (const rel of aiResult.relationships) {
      const sourceId = insertedEntityIds[rel.source_entity_index] ?? null;
      const targetId = insertedEntityIds[rel.target_entity_index] ?? null;
      if (sourceId && targetId) {
        await db.insert(extractedRelationships).values({
          documentId,
          caseId,
          workspaceId,
          sourceEntityId: sourceId,
          targetEntityId: targetId,
          relationshipType: rel.relationship_type,
          confidenceScore: rel.confidence_score,
        });
      }
    }

    // Insert financials
    for (const fin of aiResult.financials) {
      await db.insert(extractedFinancials).values({
        documentId,
        caseId,
        workspaceId,
        metricName: fin.metric_name,
        metricValue: fin.metric_value,
        numericValue: fin.numeric_value,
        currency: fin.currency || "INR",
        period: fin.period,
        confidenceScore: fin.confidence_score,
        sourcePage: fin.source_page,
      });
    }

    // Update document extraction status
    await db
      .update(documents)
      .set({ extractionStatus: "completed", updatedAt: sql`now()` })
      .where(eq(documents.id, documentId));

    // Check if ALL documents in this case have extraction completed
    const allDocs = await db
      .select({ id: documents.id, extractionStatus: documents.extractionStatus })
      .from(documents)
      .where(eq(documents.caseId, caseId));

    const allCompleted = allDocs.every((d: any) => d.extractionStatus === "completed");
    if (allCompleted && allDocs.length > 0) {
      await db
        .update(cases)
        .set({ pipelineStage: "entity_extraction", lastActivityAt: sql`now()`, updatedAt: sql`now()` })
        .where(eq(cases.id, caseId));
    }

    // Audit log
    try {
      await db.insert(auditTrail).values({
        workspaceId,
        userId,
        action: "entity_extraction",
        entityType: "document",
        entityId: documentId,
        metadata: {
          entitiesCount: aiResult.entities.length,
          relationshipsCount: aiResult.relationships.length,
          financialsCount: aiResult.financials.length,
        },
      });
    } catch (_e) { /* audit log failure is non-fatal */ }

    return {
      success: true,
      message: "Entity extraction completed",
      data: {
        entitiesExtracted: aiResult.entities.length,
        relationshipsExtracted: aiResult.relationships.length,
        financialsExtracted: aiResult.financials.length,
      },
    };
  } catch (err: any) {
    console.error("extractEntities error:", err);

    // Refund credits if deducted
    if (ledgerEntry) {
      try {
        await refundCredits(db, workspaceId, ledgerEntry.id, `Refund: entity extraction failed - ${err.message}`);
      } catch (refundErr) {
        console.error("Refund failed:", refundErr);
      }
    }

    // Update document status to failed
    try {
      await db
        .update(documents)
        .set({ extractionStatus: "failed", updatedAt: sql`now()` })
        .where(eq(documents.id, documentId));
    } catch (_e) { /* ignore */ }

    if ((err as any).status === 402) {
      return { success: false, message: "Insufficient credits", data: { required: 3, currentBalance: (err as any).currentBalance } };
    }

    return { success: false, message: `Entity extraction failed: ${err.message}` };
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// Function B: Analyze Vision for image documents
// ============================================================
export async function analyzeVision(
  db: any,
  documentId: string,
  caseId: string,
  workspaceId: string,
  userId: string,
  token: string
): Promise<{ success: boolean; message: string; data?: any }> {
  let ledgerEntry: any = null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    // Get document
    const [doc] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.caseId, caseId)))
      .limit(1);

    if (!doc) {
      return { success: false, message: "Document not found" };
    }

    if (!doc.isImage) {
      return { success: false, message: "Document is not an image" };
    }

    // Deduct credits
    ledgerEntry = await deductCredits(db, workspaceId, userId, 5, "vision_analysis", {
      caseId,
      documentId,
      aiModelUsed: "gemini-2.0-flash",
      description: `Vision analysis for document ${doc.fileName}`,
    });

    // Set up AI
    const googleProvider = createAIProvider(token);
    const model = googleProvider("gemini-2.0-flash");

    const visionSchema = z.object({
      detected_document_type: z.string(),
      extracted_tables: z.array(z.any()),
      stamps_signatures: z.array(z.object({
        type: z.string(),
        description: z.string(),
        location: z.string(),
      })),
      handwritten_notes: z.array(z.object({
        text: z.string(),
        location: z.string(),
      })),
      image_quality: z.enum(["good", "fair", "poor", "unusable"]),
    });

    // We send available text/metadata as context for the vision analysis
    const docContext = [
      `File name: ${doc.fileName}`,
      `File type: ${doc.fileType}`,
      doc.extractedText ? `Available OCR text: ${doc.extractedText.substring(0, 20000)}` : "No OCR text available.",
      doc.storageKey ? `Storage key: ${doc.storageKey}` : "",
    ].join("\n");

    const result = await generateObject({
      model,
      schema: visionSchema,
      system: "You are a document image analyzer. Identify document type, extract table data, detect stamps/signatures/watermarks, extract handwritten annotations. Only report what you see. Never fabricate.",
      prompt: `Analyze the following document image metadata and any available OCR text:\n\n${docContext}\n\nProvide your analysis of what this document contains.`,
      abortSignal: controller.signal,
    });

    const aiResult = result.object;

    // Check image quality
    if (aiResult.image_quality === "unusable") {
      // Refund credits
      await refundCredits(db, workspaceId, ledgerEntry.id, "Refund: image quality unusable");

      // Store results with refunded status
      await db.insert(visionAnalysisResults).values({
        documentId,
        caseId,
        workspaceId,
        detectedDocumentType: aiResult.detected_document_type,
        extractedTables: aiResult.extracted_tables,
        stampsSignatures: aiResult.stamps_signatures,
        handwrittenNotes: aiResult.handwritten_notes,
        imageQuality: aiResult.image_quality,
        refusalMessage: "Image quality is unusable - credits refunded",
        aiModelUsed: "gemini-2.0-flash",
        creditsCharged: 0,
        analysisStatus: "refunded",
      });

      await db
        .update(documents)
        .set({ visionAnalysisStatus: "failed", updatedAt: sql`now()` })
        .where(eq(documents.id, documentId));

      return { success: true, message: "Image quality unusable - credits refunded", data: { refunded: true } };
    }

    // Store results
    await db.insert(visionAnalysisResults).values({
      documentId,
      caseId,
      workspaceId,
      detectedDocumentType: aiResult.detected_document_type,
      extractedTables: aiResult.extracted_tables,
      stampsSignatures: aiResult.stamps_signatures,
      handwrittenNotes: aiResult.handwritten_notes,
      imageQuality: aiResult.image_quality,
      aiModelUsed: "gemini-2.0-flash",
      creditsCharged: 5,
      analysisStatus: "completed",
    });

    await db
      .update(documents)
      .set({ visionAnalysisStatus: "completed", updatedAt: sql`now()` })
      .where(eq(documents.id, documentId));

    return {
      success: true,
      message: "Vision analysis completed",
      data: aiResult,
    };
  } catch (err: any) {
    console.error("analyzeVision error:", err);

    if (ledgerEntry) {
      try {
        await refundCredits(db, workspaceId, ledgerEntry.id, `Refund: vision analysis failed - ${err.message}`);
      } catch (refundErr) {
        console.error("Refund failed:", refundErr);
      }
    }

    try {
      await db
        .update(documents)
        .set({ visionAnalysisStatus: "failed", updatedAt: sql`now()` })
        .where(eq(documents.id, documentId));
    } catch (_e) { /* ignore */ }

    if ((err as any).status === 402) {
      return { success: false, message: "Insufficient credits", data: { required: 5, currentBalance: (err as any).currentBalance } };
    }

    return { success: false, message: `Vision analysis failed: ${err.message}` };
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// Function C: Detect Contradictions across documents in a case
// ============================================================
export async function detectContradictions(
  db: any,
  caseId: string,
  workspaceId: string,
  userId: string,
  token: string
): Promise<{ success: boolean; message: string; data?: any }> {
  let ledgerEntry: any = null;
  let analysisRecord: any = null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    // Get all documents for this case with completed extraction
    const caseDocs = await db
      .select()
      .from(documents)
      .where(and(eq(documents.caseId, caseId), eq(documents.extractionStatus, "completed")));

    if (caseDocs.length < 2) {
      return { success: false, message: "At least 2 documents with completed extraction are required" };
    }

    // Deduct credits
    ledgerEntry = await deductCredits(db, workspaceId, userId, 5, "contradiction_detection", {
      caseId,
      aiModelUsed: "gemini-2.0-flash",
      description: `Contradiction detection for case`,
    });

    // Create analysis record
    const [analysis] = await db
      .insert(contradictionAnalyses)
      .values({
        caseId,
        workspaceId,
        triggeredBy: userId,
        status: "processing",
        aiModelUsed: "gemini-2.0-flash",
        creditsCharged: 5,
        ledgerEntryId: ledgerEntry.id,
      })
      .returning();
    analysisRecord = analysis;

    // Gather entities and financials per document (exclude rejected entities)
    const docIds = caseDocs.map((d: any) => d.id);
    const allEntities = await db
      .select()
      .from(extractedEntities)
      .where(and(
        eq(extractedEntities.caseId, caseId),
        ne(extractedEntities.analystReviewStatus, "rejected")
      ));

    const allFinancials = await db
      .select()
      .from(extractedFinancials)
      .where(eq(extractedFinancials.caseId, caseId));

    // Organize by document
    const dataByDocument: Record<string, any> = {};
    for (const doc of caseDocs) {
      dataByDocument[doc.id] = {
        fileName: doc.fileName,
        entities: allEntities.filter((e: any) => e.documentId === doc.id).map((e: any) => ({
          type: e.entityType,
          value: e.entityValue,
          confidence: e.confidenceScore,
        })),
        financials: allFinancials.filter((f: any) => f.documentId === doc.id).map((f: any) => ({
          metric: f.metricName,
          value: f.metricValue,
          numeric: f.numericValue,
          currency: f.currency,
          period: f.period,
        })),
      };
    }

    // Set up AI
    const googleProvider = createAIProvider(token);
    const model = googleProvider("gemini-2.0-flash");

    const contradictionSchema = z.object({
      contradictions: z.array(z.object({
        category: z.enum(["financial", "date", "entity", "regulatory", "missing_info"]),
        severity: z.enum(["critical", "moderate", "minor"]),
        description: z.string(),
        document_a_id: z.string().nullable(),
        document_a_reference: z.string().nullable(),
        document_a_value: z.string().nullable(),
        document_b_id: z.string().nullable(),
        document_b_reference: z.string().nullable(),
        document_b_value: z.string().nullable(),
        reasoning: z.string(),
      })),
    });

    const dataStr = JSON.stringify(dataByDocument, null, 2).substring(0, 30000);

    const result = await generateObject({
      model,
      schema: contradictionSchema,
      system: "You are a financial contradiction detector. Compare data across multiple documents for the same case. Flag inconsistencies. Cite specific documents and values. If you cannot determine severity with confidence, default to moderate.",
      prompt: `Analyze the following data extracted from multiple documents in the same case. Find:\n1. Financial figure contradictions (>5% difference)\n2. Date inconsistencies\n3. Conflicting entity relationships\n4. Missing expected information\n\nDocument IDs and their extracted data:\n${dataStr}\n\nReturn all contradictions found. Use the document IDs as provided.`,
      abortSignal: controller.signal,
    });

    const aiResult = result.object;

    // Insert contradictions
    let criticalCount = 0;
    let moderateCount = 0;
    let minorCount = 0;

    for (const c of aiResult.contradictions) {
      if (c.severity === "critical") criticalCount++;
      else if (c.severity === "moderate") moderateCount++;
      else minorCount++;

      await db.insert(contradictions).values({
        caseId,
        workspaceId,
        analysisId: analysis.id,
        contradictionType: c.category,
        category: c.category,
        severity: c.severity,
        description: c.description,
        documentAId: docIds.includes(c.document_a_id) ? c.document_a_id : null,
        documentBId: docIds.includes(c.document_b_id) ? c.document_b_id : null,
        documentAReference: c.document_a_reference,
        documentAValue: c.document_a_value,
        documentBReference: c.document_b_reference,
        documentBValue: c.document_b_value,
        aiReasoning: c.reasoning,
        aiExplanation: c.reasoning,
        status: "pending",
      });
    }

    // Update analysis record
    await db
      .update(contradictionAnalyses)
      .set({
        status: "completed",
        totalContradictions: aiResult.contradictions.length,
        criticalCount,
        moderateCount,
        minorCount,
      })
      .where(eq(contradictionAnalyses.id, analysis.id));

    // Update case pipeline stage
    await db
      .update(cases)
      .set({ pipelineStage: "contradiction_analysis", lastActivityAt: sql`now()`, updatedAt: sql`now()` })
      .where(eq(cases.id, caseId));

    // Audit log
    try {
      await db.insert(auditTrail).values({
        workspaceId,
        userId,
        action: "contradiction_detection",
        entityType: "case",
        entityId: caseId,
        metadata: {
          analysisId: analysis.id,
          total: aiResult.contradictions.length,
          critical: criticalCount,
          moderate: moderateCount,
          minor: minorCount,
        },
      });
    } catch (_e) { /* non-fatal */ }

    return {
      success: true,
      message: "Contradiction detection completed",
      data: {
        analysisId: analysis.id,
        totalContradictions: aiResult.contradictions.length,
        criticalCount,
        moderateCount,
        minorCount,
      },
    };
  } catch (err: any) {
    console.error("detectContradictions error:", err);

    if (ledgerEntry) {
      try {
        await refundCredits(db, workspaceId, ledgerEntry.id, `Refund: contradiction detection failed - ${err.message}`);
      } catch (refundErr) {
        console.error("Refund failed:", refundErr);
      }
    }

    if (analysisRecord) {
      try {
        await db
          .update(contradictionAnalyses)
          .set({ status: "failed" })
          .where(eq(contradictionAnalyses.id, analysisRecord.id));
      } catch (_e) { /* ignore */ }
    }

    if ((err as any).status === 402) {
      return { success: false, message: "Insufficient credits", data: { required: 5, currentBalance: (err as any).currentBalance } };
    }

    return { success: false, message: `Contradiction detection failed: ${err.message}` };
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// Function D-MC: Run Monte Carlo Simulation
// ============================================================
export async function runMonteCarloSimulation(
  token: string,
  inputAssumptions: any,
  analystOverrides: any,
  customAssumptions: any
): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);

  try {
    const googleProvider = createAIProvider(token);
    const model = googleProvider("gemini-2.0-flash");

    const monteCarloSchema = z.object({
      histogram_data: z.array(z.object({
        range_start: z.number(),
        range_end: z.number(),
        probability: z.number(),
        count: z.number(),
      })).length(20),
      scenario_best: z.object({
        composite_score: z.number(),
        risk_level: z.enum(["low", "moderate", "high", "critical"]),
        variable_values: z.array(z.object({ name: z.string(), value: z.number() })),
      }),
      scenario_median: z.object({
        composite_score: z.number(),
        risk_level: z.enum(["low", "moderate", "high", "critical"]),
        variable_values: z.array(z.object({ name: z.string(), value: z.number() })),
      }),
      scenario_worst: z.object({
        composite_score: z.number(),
        risk_level: z.enum(["low", "moderate", "high", "critical"]),
        variable_values: z.array(z.object({ name: z.string(), value: z.number() })),
      }),
      sensitivity_analysis: z.array(z.object({
        variable_name: z.string(),
        base_impact: z.number(),
        stressed_impact: z.number(),
        delta: z.number(),
        rank: z.number(),
      })),
      confidence_interval: z.object({
        lower_bound: z.number(),
        upper_bound: z.number(),
        confidence_level: z.number(),
      }),
    });

    const financialVarsStr = JSON.stringify(inputAssumptions);
    const overridesStr = analystOverrides && analystOverrides.length > 0 ? JSON.stringify(analystOverrides) : "None";
    const customStr = customAssumptions && customAssumptions.length > 0 ? JSON.stringify(customAssumptions) : "None";

    const result = await generateObject({
      model,
      schema: monteCarloSchema,
      system: `You are a quantitative risk analyst performing Monte Carlo simulation for investment due diligence.

Your task:
1. Take the provided financial variables with their extracted values and any analyst overrides.
2. Apply custom assumptions if provided.
3. Model correlations between variables (e.g., revenue decline impacts debt-to-equity ratio).
4. Simulate 1,000 scenario paths by varying each input variable ±20% with correlated Gaussian noise.
5. For each scenario, calculate a composite risk score (0-100) using variable importance weights.
6. Return structured results with exactly 20 histogram buckets covering the 0-100 risk score range.
7. The confidence_level in confidence_interval must be 90.
8. Rank sensitivity_analysis entries by impact (rank 1 = most impactful).
9. scenario_best should have the lowest composite_score, scenario_worst the highest.
10. risk_level: low (0-25), moderate (26-50), high (51-75), critical (76-100).`,
      prompt: `Perform Monte Carlo risk simulation on the following data:

FINANCIAL VARIABLES:
${financialVarsStr}

ANALYST OVERRIDES:
${overridesStr}

CUSTOM ASSUMPTIONS:
${customStr}

Generate 1,000 simulated scenarios and return the structured analysis.`,
      abortSignal: controller.signal,
    });

    return result.object;
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// Function D-TT: Run Temporal Trajectory Analysis
// ============================================================
export async function runTemporalTrajectory(
  token: string,
  historicalData: any
): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);

  try {
    const googleProvider = createAIProvider(token);
    const model = googleProvider("gemini-2.0-flash");

    const temporalSchema = z.object({
      metrics: z.array(z.object({
        metric_name: z.string(),
        unit: z.string(),
        historical_points: z.array(z.object({
          period: z.string(),
          value: z.number(),
        })),
        projected_points: z.array(z.object({
          period: z.string(),
          value: z.number(),
          upper_bound: z.number(),
          lower_bound: z.number(),
        })),
      })),
    });

    const historicalStr = JSON.stringify(historicalData);

    const result = await generateObject({
      model,
      schema: temporalSchema,
      system: `You are a financial trend analyst performing temporal trajectory analysis for investment due diligence.

Your task:
1. Take historical financial metrics with their time periods.
2. Analyze trends, seasonality, and patterns in historical data.
3. Project forward 4 quarters using trend extrapolation.
4. Each projection point must include confidence bands (upper_bound and lower_bound) that WIDEN over time — uncertainty grows with each successive quarter.
5. Use the unit from the input data (default to 'USD' if not specified).
6. Return one entry per unique metric found in the data.
7. historical_points should reflect the actual data provided.
8. projected_points should have exactly 4 entries representing the next 4 quarters (e.g., Q1 2025, Q2 2025, Q3 2025, Q4 2025).`,
      prompt: `Analyze the following historical financial data and project forward 4 quarters:

HISTORICAL DATA:
${historicalStr}

Return structured temporal trajectory analysis with confidence bands that widen over time.`,
      abortSignal: controller.signal,
    });

    return result.object;
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// Function D: Score Risk for a case
// ============================================================
export async function scoreRisk(
  db: any,
  caseId: string,
  workspaceId: string,
  userId: string,
  token: string
): Promise<{ success: boolean; message: string; data?: any }> {
  let ledgerEntry: any = null;
  let assessmentRecord: any = null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    // Verify contradiction analysis completed
    const completedAnalyses = await db
      .select()
      .from(contradictionAnalyses)
      .where(and(
        eq(contradictionAnalyses.caseId, caseId),
        eq(contradictionAnalyses.status, "completed")
      ))
      .orderBy(desc(contradictionAnalyses.createdAt))
      .limit(1);

    if (completedAnalyses.length === 0) {
      return { success: false, message: "Contradiction analysis must be completed before risk scoring" };
    }

    // Deduct credits
    ledgerEntry = await deductCredits(db, workspaceId, userId, 8, "risk_scoring", {
      caseId,
      aiModelUsed: "gemini-2.0-flash",
      description: `Risk scoring for case`,
    });

    // Create assessment record
    const [assessment] = await db
      .insert(riskAssessments)
      .values({
        caseId,
        workspaceId,
        status: "processing",
        triggeredBy: userId,
        createdBy: userId,
        aiModelUsed: "gemini-2.0-flash",
        creditsCharged: 8,
        ledgerEntryId: ledgerEntry.id,
      })
      .returning();
    assessmentRecord = assessment;

    // Get workspace risk weights
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    const riskWeights = (workspace?.riskWeights as any) || {
      financial: 25,
      regulatory: 25,
      reputation: 25,
      operational: 25,
    };
    const wFinancial = Number(riskWeights.financial) || 25;
    const wRegulatory = Number(riskWeights.regulatory) || 25;
    const wReputation = Number(riskWeights.reputation) || 25;
    const wOperational = Number(riskWeights.operational) || 25;

    // Gather all data
    const allEntities = await db
      .select()
      .from(extractedEntities)
      .where(and(eq(extractedEntities.caseId, caseId), ne(extractedEntities.analystReviewStatus, "rejected")));

    const allFinancials = await db
      .select()
      .from(extractedFinancials)
      .where(eq(extractedFinancials.caseId, caseId));

    const allContradictions = await db
      .select()
      .from(contradictions)
      .where(eq(contradictions.caseId, caseId));

    const visionResults = await db
      .select()
      .from(visionAnalysisResults)
      .where(and(eq(visionAnalysisResults.caseId, caseId), eq(visionAnalysisResults.analysisStatus, "completed")));

    // Build data summary for AI
    const dataSummary = {
      entities: allEntities.map((e: any) => ({ type: e.entityType, value: e.entityValue, confidence: e.confidenceScore })),
      financials: allFinancials.map((f: any) => ({ metric: f.metricName, value: f.metricValue, numeric: f.numericValue, currency: f.currency, period: f.period })),
      contradictions: allContradictions.map((c: any) => ({ category: c.category || c.contradictionType, severity: c.severity, description: c.description })),
      visionAnalyses: visionResults.map((v: any) => ({ documentType: v.detectedDocumentType, quality: v.imageQuality })),
      riskWeights: { financial: wFinancial, regulatory: wRegulatory, reputation: wReputation, operational: wOperational },
    };

    // Set up AI
    const googleProvider = createAIProvider(token);
    const model = googleProvider("gemini-2.0-flash");

    const riskSchema = z.object({
      financial: z.object({
        score: z.number().min(1).max(10),
        reasoning: z.string(),
        evidence: z.array(z.object({ document_id: z.string().nullable(), reference: z.string(), detail: z.string() })),
        confidence: z.enum(["High", "Medium", "Low"]),
      }),
      regulatory: z.object({
        score: z.number().min(1).max(10),
        reasoning: z.string(),
        evidence: z.array(z.object({ document_id: z.string().nullable(), reference: z.string(), detail: z.string() })),
        confidence: z.enum(["High", "Medium", "Low"]),
      }),
      reputation: z.object({
        score: z.number().min(1).max(10),
        reasoning: z.string(),
        evidence: z.array(z.object({ document_id: z.string().nullable(), reference: z.string(), detail: z.string() })),
        confidence: z.enum(["High", "Medium", "Low"]),
      }),
      operational: z.object({
        score: z.number().min(1).max(10),
        reasoning: z.string(),
        evidence: z.array(z.object({ document_id: z.string().nullable(), reference: z.string(), detail: z.string() })),
        confidence: z.enum(["High", "Medium", "Low"]),
      }),
    });

    const dataStr = JSON.stringify(dataSummary, null, 2).substring(0, 30000);

    const result = await generateObject({
      model,
      schema: riskSchema,
      system: "You are an investment risk assessment expert specializing in Indian markets. Base all scores strictly on evidence found in the provided documents. If data for a dimension is insufficient, score conservatively (higher risk) and note Low confidence. Never fabricate evidence. Use Indian financial conventions.",
      prompt: `Based on the following extracted data from due diligence documents, provide risk scores (1-10, where 10 is highest risk) for 4 dimensions: financial, regulatory, reputation, operational.\n\nFor each dimension provide:\n- Score (1-10)\n- Detailed reasoning chain\n- Supporting evidence with document references\n- Confidence level (High/Medium/Low)\n\nData:\n${dataStr}`,
      abortSignal: controller.signal,
    });

    const aiResult = result.object;

    // Validate all dimensions have reasoning
    if (!aiResult.financial.reasoning || !aiResult.regulatory.reasoning || !aiResult.reputation.reasoning || !aiResult.operational.reasoning) {
      throw new Error("AI response missing reasoning for one or more dimensions");
    }

    // Calculate composite score
    const compositeScore = (
      aiResult.financial.score * wFinancial +
      aiResult.regulatory.score * wRegulatory +
      aiResult.reputation.score * wReputation +
      aiResult.operational.score * wOperational
    ) / 100;

    // Check for high risk flag
    const hasHighRisk = aiResult.financial.score >= 8 || aiResult.regulatory.score >= 8 ||
      aiResult.reputation.score >= 8 || aiResult.operational.score >= 8;

    // Update risk assessment
    await db
      .update(riskAssessments)
      .set({
        status: "completed",
        overallScore: Math.round(compositeScore * 10), // store as integer 0-100
        compositeScore,
        financialScore: aiResult.financial.score,
        financialReasoning: aiResult.financial.reasoning,
        financialEvidence: aiResult.financial.evidence,
        financialConfidence: aiResult.financial.confidence,
        regulatoryScore: aiResult.regulatory.score,
        regulatoryReasoning: aiResult.regulatory.reasoning,
        regulatoryEvidence: aiResult.regulatory.evidence,
        regulatoryConfidence: aiResult.regulatory.confidence,
        reputationScore: aiResult.reputation.score,
        reputationReasoning: aiResult.reputation.reasoning,
        reputationEvidence: aiResult.reputation.evidence,
        reputationConfidence: aiResult.reputation.confidence,
        operationalScore: aiResult.operational.score,
        operationalReasoning: aiResult.operational.reasoning,
        operationalEvidence: aiResult.operational.evidence,
        operationalConfidence: aiResult.operational.confidence,
        weightFinancial: wFinancial,
        weightRegulatory: wRegulatory,
        weightReputation: wReputation,
        weightOperational: wOperational,
        assessmentData: aiResult,
        updatedAt: sql`now()`,
      })
      .where(eq(riskAssessments.id, assessment.id));

    // Also store as risk dimensions for backward compat
    for (const dim of ["financial", "regulatory", "reputation", "operational"]) {
      const dimData = (aiResult as any)[dim];
      await db.insert(riskDimensions).values({
        assessmentId: assessment.id,
        dimensionName: dim,
        score: dimData.score,
        reasoning: dimData.reasoning,
        evidence: JSON.stringify(dimData.evidence),
        confidence: dimData.confidence === "High" ? 0.9 : dimData.confidence === "Medium" ? 0.7 : 0.5,
      });
    }

    // Update case
    const caseUpdateData: any = {
      pipelineStage: "risk_scoring",
      riskScoreOverall: Math.round(compositeScore * 10),
      lastActivityAt: sql`now()`,
      updatedAt: sql`now()`,
    };
    await db.update(cases).set(caseUpdateData).where(eq(cases.id, caseId));

    // Audit log
    try {
      await db.insert(auditTrail).values({
        workspaceId,
        userId,
        action: "risk_scoring",
        entityType: "case",
        entityId: caseId,
        metadata: {
          assessmentId: assessment.id,
          compositeScore,
          hasHighRisk,
          financial: aiResult.financial.score,
          regulatory: aiResult.regulatory.score,
          reputation: aiResult.reputation.score,
          operational: aiResult.operational.score,
        },
      });
    } catch (_e) { /* non-fatal */ }

    return {
      success: true,
      message: "Risk scoring completed",
      data: {
        assessmentId: assessment.id,
        compositeScore,
        hasHighRisk,
        financial: aiResult.financial,
        regulatory: aiResult.regulatory,
        reputation: aiResult.reputation,
        operational: aiResult.operational,
      },
    };
  } catch (err: any) {
    console.error("scoreRisk error:", err);

    if (ledgerEntry) {
      try {
        await refundCredits(db, workspaceId, ledgerEntry.id, `Refund: risk scoring failed - ${err.message}`);
      } catch (refundErr) {
        console.error("Refund failed:", refundErr);
      }
    }

    if (assessmentRecord) {
      try {
        await db
          .update(riskAssessments)
          .set({ status: "failed", updatedAt: sql`now()` })
          .where(eq(riskAssessments.id, assessmentRecord.id));
      } catch (_e) { /* ignore */ }
    }

    if ((err as any).status === 402) {
      return { success: false, message: "Insufficient credits", data: { required: 8, currentBalance: (err as any).currentBalance } };
    }

    return { success: false, message: `Risk scoring failed: ${err.message}` };
  } finally {
    clearTimeout(timeout);
  }
}