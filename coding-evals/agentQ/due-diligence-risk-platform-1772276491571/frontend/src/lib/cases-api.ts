// ═══════════════════════════════════════════════════════════════════════════════
// CASES & DOCUMENTS API SERVICE LAYER
// ═══════════════════════════════════════════════════════════════════════════════

import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface Case {
  id: string;
  workspaceId: string;
  caseName: string;
  targetEntityName: string;
  entityType: "company" | "individual" | "partnership" | "trust" | "government_entity";
  investigationType: "pre_investment" | "post_investment" | "annual_review" | "incident_triggered" | "regulatory_compliance";
  priority: "critical" | "high" | "medium" | "low";
  status: "active" | "archived" | "deleted";
  pipelineStage: "not_started" | "document_collection" | "entity_extraction" | "contradiction_analysis" | "risk_scoring" | "report_generation" | "completed";
  riskScoreOverall: number | null;
  deadline: string | null;
  notes: string | null;
  documentCount: number;
  documents?: Document[];
  latestRiskAssessment?: any;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
}

export interface Document {
  id: string;
  caseId: string;
  workspaceId: string;
  fileName: string;
  fileType: string;
  fileSize: number | null;
  storageKey: string | null;
  isImage: boolean;
  extractionStatus: "pending" | "processing" | "completed" | "failed";
  ocrStatus: string | null;
  ocrConfidence: number | null;
  visionAnalysisStatus: string | null;
  extractedText: string | null;
  downloadUrl?: string | null;
  entities?: any[];
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CaseListResponse {
  cases: Case[];
  total: number;
  page: number;
  limit: number;
}

export interface CaseDetailResponse {
  case: Case;
}

export interface CaseFilters {
  status?: string;
  priority?: string;
  investigation_type?: string;
  entity_type?: string;
  search?: string;
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}

export interface CreateCaseData {
  case_name: string;
  target_entity_name: string;
  entity_type: string;
  investigation_type: string;
  priority: string;
  deadline?: string;
  notes?: string;
}

export interface UploadRequestResponse {
  document: Document;
  uploadUrl: string;
}

export interface DocumentListResponse {
  documents: Document[];
}

export interface DocumentDetailResponse {
  document: Document;
}

export interface SearchResult {
  cases?: Array<{
    id: string;
    caseName: string;
    targetEntityName: string;
    status: string;
    priority: string;
    entityType: string;
  }>;
  documents?: Array<{
    id: string;
    caseId: string;
    fileName: string;
    fileType: string;
    extractionStatus: string;
    snippet: string | null;
  }>;
  query: string;
  type: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CASES API
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchCases(params?: CaseFilters): Promise<CaseListResponse> {
  const searchParams = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.set(key, String(value));
      }
    });
  }
  const queryString = searchParams.toString();
  const path = queryString ? `/data/cases?${queryString}` : "/data/cases";
  return api<CaseListResponse>(path);
}

export async function fetchCase(id: string): Promise<CaseDetailResponse> {
  return api<CaseDetailResponse>(`/data/cases/${id}`);
}

export async function createCase(data: CreateCaseData): Promise<Case> {
  return api<Case>("/data/cases", undefined, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateCase(id: string, data: Partial<CreateCaseData>): Promise<Case> {
  return api<Case>(`/data/cases/${id}`, undefined, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function archiveCase(id: string): Promise<Case> {
  return api<Case>(`/data/cases/${id}/archive`, undefined, {
    method: "PUT",
  });
}

export async function unarchiveCase(id: string): Promise<Case> {
  return api<Case>(`/data/cases/${id}/unarchive`, undefined, {
    method: "PUT",
  });
}

export async function deleteCase(id: string): Promise<{ success: boolean; message: string }> {
  return api<{ success: boolean; message: string }>(`/data/cases/${id}`, undefined, {
    method: "DELETE",
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// DOCUMENTS API
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchDocuments(caseId: string): Promise<Document[]> {
  const resp = await api<DocumentListResponse>(`/data/documents/cases/${caseId}/list`);
  return resp?.documents ?? [];
}

export async function fetchDocument(id: string): Promise<Document> {
  const resp = await api<DocumentDetailResponse>(`/data/documents/${id}`);
  return resp?.document ?? ({} as Document);
}

export async function requestUpload(
  caseId: string,
  data: { fileName: string; fileType: string; fileSize: number }
): Promise<UploadRequestResponse> {
  return api<UploadRequestResponse>(`/data/documents/cases/${caseId}/upload`, undefined, {
    method: "POST",
    body: JSON.stringify({
      file_name: data.fileName,
      file_type: data.fileType,
      file_size: data.fileSize,
    }),
  });
}

export async function uploadFileToPresignedUrl(url: string, file: File): Promise<void> {
  const response = await fetch(url, {
    method: "PUT",
    body: file,
    headers: {
      "Content-Type": file.type,
    },
  });
  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
  }
}

export async function uploadFileWithProgress(
  url: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
      }
    };

    xhr.onerror = () => reject(new Error("Upload failed: Network error"));
    xhr.onabort = () => reject(new Error("Upload aborted"));
    xhr.send(file);
  });
}

export async function confirmUpload(caseId: string, documentId: string): Promise<Document> {
  return api<Document>(`/data/documents/cases/${caseId}/confirm-upload`, undefined, {
    method: "POST",
    body: JSON.stringify({ document_id: documentId }),
  });
}

export async function deleteDocument(id: string): Promise<{ success: boolean; message: string }> {
  return api<{ success: boolean; message: string }>(`/data/documents/${id}`, undefined, {
    method: "DELETE",
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// SEARCH API
// ═══════════════════════════════════════════════════════════════════════════════

export async function searchWorkspace(query: string, type?: string): Promise<SearchResult> {
  const searchParams = new URLSearchParams();
  searchParams.set("q", query);
  if (type && type !== "all") {
    searchParams.set("type", type);
  }
  return api<SearchResult>(`/data/search?${searchParams.toString()}`);
}
