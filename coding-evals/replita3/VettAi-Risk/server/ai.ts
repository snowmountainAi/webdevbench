import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const AI_TIMEOUT = 60000;

async function callOpenAI(systemPrompt: string, userPrompt: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT);

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 4096,
      temperature: 0.3,
    });
    return response.choices[0]?.message?.content || "";
  } finally {
    clearTimeout(timeout);
  }
}

function safeJsonParse(text: string): any {
  const jsonMatch = text.match(/```json\s*([\s\S]*?)```/);
  const raw = jsonMatch ? jsonMatch[1].trim() : text.trim();
  try {
    return JSON.parse(raw);
  } catch {
    return { raw: text };
  }
}

export async function extractEntities(documentText: string): Promise<{
  entities: Record<string, any>[];
  financialFigures: Record<string, any>[];
  regulatoryRefs: Record<string, any>[];
  confidenceScores: Record<string, number>;
}> {
  const systemPrompt = `You are an expert financial analyst performing entity extraction for due diligence. Extract entities, financial figures, and regulatory references from the provided document text. Return JSON with this structure:
{
  "entities": [{"name": "...", "type": "person|company|regulator|location", "context": "..."}],
  "financialFigures": [{"label": "...", "value": "...", "currency": "INR", "period": "...", "context": "..."}],
  "regulatoryRefs": [{"regulation": "...", "section": "...", "relevance": "..."}],
  "confidenceScores": {"entities": 0.0-1.0, "financialFigures": 0.0-1.0, "regulatoryRefs": 0.0-1.0}
}`;

  const result = await callOpenAI(systemPrompt, documentText || "No text available for extraction.");
  const parsed = safeJsonParse(result);
  return {
    entities: parsed.entities || [],
    financialFigures: parsed.financialFigures || parsed.financial_figures || [],
    regulatoryRefs: parsed.regulatoryRefs || parsed.regulatory_refs || [],
    confidenceScores: parsed.confidenceScores || parsed.confidence_scores || {},
  };
}

export async function detectContradictions(documentsData: { filename: string; text: string; entities?: any }[]): Promise<{
  contradictions: Record<string, any>[];
  severity: "low" | "medium" | "high" | "critical";
}> {
  const systemPrompt = `You are an expert financial analyst detecting contradictions across multiple documents for due diligence. Identify any conflicting information, inconsistent financial figures, or contradictory statements. Return JSON:
{
  "contradictions": [
    {
      "type": "financial_discrepancy|statement_conflict|date_inconsistency|entity_mismatch",
      "description": "...",
      "document1": "...",
      "document2": "...",
      "detail1": "...",
      "detail2": "...",
      "impact": "low|medium|high|critical"
    }
  ],
  "severity": "low|medium|high|critical"
}`;

  const userPrompt = documentsData.map((d, i) =>
    `Document ${i + 1} (${d.filename}):\n${d.text || "No text"}\n${d.entities ? `Extracted entities: ${JSON.stringify(d.entities)}` : ""}`
  ).join("\n\n---\n\n");

  const result = await callOpenAI(systemPrompt, userPrompt);
  const parsed = safeJsonParse(result);
  return {
    contradictions: parsed.contradictions || [],
    severity: parsed.severity || "medium",
  };
}

export async function calculateRiskScore(caseData: {
  targetEntity: string;
  entityType: string;
  investigationType: string;
  documents: { filename: string; text: string }[];
  entities: any[];
  contradictions: any[];
}): Promise<{
  financialRisk: number;
  regulatoryRisk: number;
  reputationRisk: number;
  operationalRisk: number;
  compositeScore: number;
  reasoning: Record<string, string>;
  confidence: number;
}> {
  const systemPrompt = `You are a risk assessment expert for investment due diligence. Analyze the provided case data and assign risk scores from 0-10 for each dimension. Return JSON:
{
  "financialRisk": 0-10,
  "regulatoryRisk": 0-10,
  "reputationRisk": 0-10,
  "operationalRisk": 0-10,
  "compositeScore": 0-10,
  "reasoning": {
    "financial": "explanation...",
    "regulatory": "explanation...",
    "reputation": "explanation...",
    "operational": "explanation...",
    "composite": "explanation..."
  },
  "confidence": 0.0-1.0
}`;

  const userPrompt = `Target Entity: ${caseData.targetEntity}
Entity Type: ${caseData.entityType}
Investigation Type: ${caseData.investigationType}
Documents: ${caseData.documents.length}
Extracted Entities: ${JSON.stringify(caseData.entities).slice(0, 3000)}
Contradictions Found: ${JSON.stringify(caseData.contradictions).slice(0, 2000)}

Document summaries:
${caseData.documents.map((d, i) => `${i + 1}. ${d.filename}: ${(d.text || "").slice(0, 500)}`).join("\n")}`;

  const result = await callOpenAI(systemPrompt, userPrompt);
  const parsed = safeJsonParse(result);
  return {
    financialRisk: parsed.financialRisk ?? 5,
    regulatoryRisk: parsed.regulatoryRisk ?? 5,
    reputationRisk: parsed.reputationRisk ?? 5,
    operationalRisk: parsed.operationalRisk ?? 5,
    compositeScore: parsed.compositeScore ?? 5,
    reasoning: parsed.reasoning || {},
    confidence: parsed.confidence ?? 0.5,
  };
}

export async function generateReport(caseData: {
  name: string;
  targetEntity: string;
  entityType: string;
  investigationType: string;
  documents: { filename: string; text: string }[];
  entities: any[];
  contradictions: any[];
  riskScores: any;
}): Promise<Record<string, any>> {
  const systemPrompt = `You are a senior due diligence analyst generating a comprehensive report. Create a structured report with the following sections. Return JSON:
{
  "executiveSummary": "...",
  "entityProfile": {"overview": "...", "keyFacts": [...], "corporateStructure": "..."},
  "financialAnalysis": {"summary": "...", "keyFindings": [...], "concerns": [...]},
  "riskAssessment": {"overall": "...", "financialRisk": "...", "regulatoryRisk": "...", "reputationRisk": "...", "operationalRisk": "..."},
  "contradictions": {"summary": "...", "items": [...]},
  "recommendations": {"summary": "...", "items": [...], "nextSteps": [...]},
  "confidence": {"overall": 0.0-1.0, "sections": {"executiveSummary": 0.0-1.0, ...}}
}`;

  const userPrompt = `Case: ${caseData.name}
Target: ${caseData.targetEntity} (${caseData.entityType})
Investigation: ${caseData.investigationType}
Documents analyzed: ${caseData.documents.length}
Risk Scores: ${JSON.stringify(caseData.riskScores)}
Contradictions: ${JSON.stringify(caseData.contradictions).slice(0, 2000)}
Entities: ${JSON.stringify(caseData.entities).slice(0, 3000)}

Document content:
${caseData.documents.map((d, i) => `${i + 1}. ${d.filename}: ${(d.text || "").slice(0, 800)}`).join("\n\n")}`;

  const result = await callOpenAI(systemPrompt, userPrompt);
  return safeJsonParse(result);
}

export async function runMonteCarloSimulation(caseData: {
  targetEntity: string;
  riskScores: any;
  financialData: any[];
}): Promise<Record<string, any>> {
  const systemPrompt = `You are a quantitative analyst running a Monte Carlo simulation for risk assessment. Based on the provided risk data, generate simulated outcomes. Return JSON:
{
  "simulations": 1000,
  "distribution": [{"bucket": "0-1", "count": N}, ...],
  "mean": X.X,
  "median": X.X,
  "stdDev": X.X,
  "percentile5": X.X,
  "percentile25": X.X,
  "percentile75": X.X,
  "percentile95": X.X,
  "worstCase": X.X,
  "bestCase": X.X,
  "confidenceIntervals": {"90": [low, high], "95": [low, high], "99": [low, high]},
  "sensitivityAnalysis": [{"factor": "...", "impact": X.X, "direction": "positive|negative"}],
  "summary": "..."
}`;

  const userPrompt = `Entity: ${caseData.targetEntity}
Risk Scores: ${JSON.stringify(caseData.riskScores)}
Financial Data: ${JSON.stringify(caseData.financialData).slice(0, 2000)}`;

  const result = await callOpenAI(systemPrompt, userPrompt);
  return safeJsonParse(result);
}

export async function runTemporalTrajectory(caseData: {
  targetEntity: string;
  riskScores: any;
  historicalData: any[];
}): Promise<Record<string, any>> {
  const systemPrompt = `You are a quantitative analyst projecting risk trajectories over time. Based on the provided data, generate temporal risk projections. Return JSON:
{
  "timeHorizon": "12_months",
  "projections": [
    {"month": 1, "riskScore": X.X, "upperBound": X.X, "lowerBound": X.X},
    ...
  ],
  "trendDirection": "increasing|stable|decreasing",
  "keyInflectionPoints": [{"month": N, "event": "...", "impact": X.X}],
  "confidenceCone": {"narrow": [...], "wide": [...]},
  "summary": "..."
}`;

  const userPrompt = `Entity: ${caseData.targetEntity}
Current Risk Scores: ${JSON.stringify(caseData.riskScores)}
Historical Data: ${JSON.stringify(caseData.historicalData).slice(0, 2000)}`;

  const result = await callOpenAI(systemPrompt, userPrompt);
  return safeJsonParse(result);
}
