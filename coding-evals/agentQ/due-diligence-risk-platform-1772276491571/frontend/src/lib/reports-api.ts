// ═══════════════════════════════════════════════════════════════════════════════
// REPORTS & AUDIT TRAIL API SERVICE LAYER
// ═══════════════════════════════════════════════════════════════════════════════

import { api, publicApi, getStoredJwt } from "@/api";
import { BACKEND_SERVER_URL } from "@/constants";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface Report {
  id: string;
  caseId: string;
  workspaceId: string;
  /** Backend returns reportType (from DB column report_type) */
  reportType: string;
  /** Alias kept for backward compat */
  type?: string;
  title: string;
  status: "draft" | "ready_for_review" | "changes_requested" | "approved" | "flagged";
  contentJson: Record<string, any> | null;
  overallConfidence?: number | null;
  flagNote?: string | null;
  feedback: string | null;
  previousStatusBeforeFlag?: string | null;
  isLocked: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  caseName?: string;
  shareLinks?: ShareLink[];
}

export interface ReportVersion {
  id: string;
  reportId: string;
  /** Backend returns versionNumber; aliased as version for convenience */
  versionNumber: number;
  version: number;
  contentJson: Record<string, any> | null;
  createdBy: string | null;
  createdAt: string;
  /** Backend returns changeDescription; aliased as changesSummary for convenience */
  changeDescription: string | null;
  changesSummary: string | null;
}

export interface VersionDiff {
  added: Array<{ sectionKey: string; title?: string; content?: any }>;
  removed: Array<{ sectionKey: string; title?: string; content?: any }>;
  modified: Array<{ sectionKey: string; title?: string; before?: any; after?: any }>;
}

export interface Annotation {
  id: string;
  reportId: string;
  sectionKey: string;
  overrideText: string;
  justification: string;
  createdBy: string | null;
  createdByName?: string;
  createdAt: string;
}

export interface ShareLink {
  id: string;
  reportId: string;
  token: string;
  hasPassword: boolean;
  accessCount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  userId: string | null;
  userName: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  changes: Record<string, any> | null;
  ipAddress: string | null;
  aiModel: string | null;
  creditsUsed: number | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AuditTrailResponse {
  entries: AuditEntry[];
  total: number;
  page: number;
  limit: number;
}

export interface NotificationResponse {
  notifications: Notification[];
  unread_count: number;
  unreadCount?: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// REPORTS API
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchCaseReports(caseId: string): Promise<Report[]> {
  const resp = await api<{ data: Report[] }>(`/data/cases/${caseId}/reports`);
  // Backend returns { data: Report[] }
  if (Array.isArray(resp)) return resp;
  return (resp as any)?.data ?? (resp as any)?.reports ?? [];
}

export async function fetchReport(reportId: string): Promise<Report> {
  // Backend returns report object directly (not wrapped)
  return api<Report>(`/data/reports/${reportId}`);
}

export async function markReadyForReview(reportId: string): Promise<void> {
  await api(`/data/reports/${reportId}/status/ready-for-review`, undefined, {
    method: "PUT",
  });
}

export async function requestChanges(reportId: string, feedback: string): Promise<void> {
  await api(`/data/reports/${reportId}/status/request-changes`, undefined, {
    method: "PUT",
    body: JSON.stringify({ feedback }),
  });
}

export async function approveReport(reportId: string): Promise<void> {
  await api(`/data/reports/${reportId}/status/approve`, undefined, {
    method: "PUT",
  });
}

export async function flagReport(reportId: string, note: string): Promise<void> {
  await api(`/data/reports/${reportId}/status/flag`, undefined, {
    method: "PUT",
    body: JSON.stringify({ note }),
  });
}

export async function unflagReport(reportId: string): Promise<void> {
  await api(`/data/reports/${reportId}/status/unflag`, undefined, {
    method: "PUT",
  });
}

function normalizeVersion(v: any): ReportVersion {
  return {
    ...v,
    version: v.versionNumber ?? v.version ?? 0,
    versionNumber: v.versionNumber ?? v.version ?? 0,
    changesSummary: v.changeDescription ?? v.changesSummary ?? null,
    changeDescription: v.changeDescription ?? v.changesSummary ?? null,
  };
}

export async function fetchVersions(reportId: string): Promise<ReportVersion[]> {
  const resp = await api<{ data: ReportVersion[] }>(
    `/data/reports/${reportId}/versions`
  );
  // Backend returns { data: versions[] }
  const raw = Array.isArray(resp) ? resp : ((resp as any)?.data ?? (resp as any)?.versions ?? []);
  return raw.map(normalizeVersion);
}

export async function fetchVersion(
  reportId: string,
  versionId: string
): Promise<ReportVersion> {
  const resp = await api<ReportVersion>(
    `/data/reports/${reportId}/versions/${versionId}`
  );
  // Backend returns the version object directly
  return normalizeVersion(resp);
}

export async function fetchVersionDiff(
  reportId: string,
  versionId: string
): Promise<VersionDiff> {
  // Backend returns { sections: [{ key, status: "added"|"removed"|"changed"|"unchanged", before?, after? }] }
  // Frontend expects { added, removed, modified } arrays
  const resp = await api<{ sections: Array<{ key: string; status: string; before?: any; after?: any }> }>(
    `/data/reports/${reportId}/versions/${versionId}/diff`
  );
  const sections = resp?.sections ?? [];
  return {
    added: sections
      .filter((s) => s.status === "added")
      .map((s) => ({ sectionKey: s.key, title: s.key, content: s.after })),
    removed: sections
      .filter((s) => s.status === "removed")
      .map((s) => ({ sectionKey: s.key, title: s.key, content: s.before })),
    modified: sections
      .filter((s) => s.status === "changed")
      .map((s) => ({ sectionKey: s.key, title: s.key, before: s.before, after: s.after })),
  };
}

export async function createAnnotation(
  reportId: string,
  data: { section_key: string; override_text: string; justification: string }
): Promise<Annotation> {
  // Backend expects camelCase: sectionKey, overrideText, justification
  return api<Annotation>(`/data/reports/${reportId}/annotations`, undefined, {
    method: "POST",
    body: JSON.stringify({
      sectionKey: data.section_key,
      overrideText: data.override_text,
      justification: data.justification,
    }),
  });
}

export async function fetchAnnotations(reportId: string): Promise<Annotation[]> {
  const resp = await api<{ data: Annotation[] }>(
    `/data/reports/${reportId}/annotations`
  );
  // Backend returns { data: annotations[] }
  if (Array.isArray(resp)) return resp;
  return (resp as any)?.data ?? (resp as any)?.annotations ?? [];
}

export async function createShareLink(
  reportId: string,
  password?: string
): Promise<ShareLink & { url?: string }> {
  // Backend returns { url, token, expiresAt, id }
  return api<ShareLink & { url?: string }>(`/data/reports/${reportId}/share`, undefined, {
    method: "POST",
    body: JSON.stringify({ password: password || undefined }),
  });
}

export async function revokeShareLink(
  reportId: string,
  linkId: string
): Promise<void> {
  await api(`/data/reports/${reportId}/share/${linkId}`, undefined, {
    method: "DELETE",
  });
}

export async function fetchSharedReport(
  token: string,
  password?: string
): Promise<Report> {
  const query = password ? `?password=${encodeURIComponent(password)}` : "";
  // Backend returns { title, contentJson, reportType, version, createdAt } directly
  return publicApi<Report>(`/data/reports/shared/${token}${query}`);
}

export async function exportReportPdf(reportId: string): Promise<void> {
  const jwt = getStoredJwt();
  if (!jwt) throw new Error("Not authenticated");

  const response = await fetch(`${BACKEND_SERVER_URL}/data/reports/${reportId}/export/pdf`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${jwt}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "Unknown error");
    throw new Error(`PDF export failed: ${response.status} — ${errorText}`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `report-${reportId}.pdf`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

export async function generateReport(caseId: string): Promise<any> {
  return api(`/data/analysis/cases/${caseId}/analyze/generate-report`, undefined, {
    method: "POST",
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUDIT TRAIL API
// ═══════════════════════════════════════════════════════════════════════════════

export interface AuditTrailFilters {
  page?: number;
  limit?: number;
  start_date?: string;
  end_date?: string;
  user_id?: string;
  action_type?: string;
  entity_type?: string;
}

export async function fetchAuditTrail(
  filters?: AuditTrailFilters
): Promise<AuditTrailResponse> {
  const params = new URLSearchParams();
  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    });
  }
  const query = params.toString();
  const path = query ? `/data/audit-trail?${query}` : "/data/audit-trail";
  // Backend returns { data: [...], total, page, limit }
  // where each entry has: { id, timestamp, userEmail, action, entityType, entityId, before, after, ipAddress, aiModelUsed, creditCost }
  const resp = await api<any>(path);
  const rawEntries: any[] = resp?.data ?? resp?.entries ?? [];
  const entries: AuditEntry[] = rawEntries.map((e: any) => ({
    id: e.id,
    userId: e.userId ?? null,
    userName: e.userEmail ?? e.userName ?? null,
    action: e.action ?? "",
    entityType: e.entityType ?? null,
    entityId: e.entityId ?? null,
    changes: e.after ?? e.changes ?? (e.before ? { before: e.before, after: e.after } : null),
    ipAddress: e.ipAddress ?? null,
    aiModel: e.aiModelUsed ?? e.aiModel ?? null,
    creditsUsed: e.creditCost ?? e.creditsUsed ?? null,
    createdAt: e.timestamp ?? e.createdAt ?? "",
  }));
  return {
    entries,
    total: resp?.total ?? 0,
    page: resp?.page ?? 1,
    limit: resp?.limit ?? 20,
  };
}

export async function exportAuditTrailCsv(
  filters?: AuditTrailFilters
): Promise<void> {
  const jwt = getStoredJwt();
  if (!jwt) throw new Error("Not authenticated");

  const params = new URLSearchParams();
  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    });
  }
  const query = params.toString();
  const path = query
    ? `/data/audit-trail/export/csv?${query}`
    : "/data/audit-trail/export/csv";

  const response = await fetch(`${BACKEND_SERVER_URL}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${jwt}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "Unknown error");
    throw new Error(`CSV export failed: ${response.status} — ${errorText}`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `audit-trail-${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

export async function fetchAuditActions(): Promise<string[]> {
  const resp = await api<{ actions: string[] } | string[]>("/data/audit-trail/actions");
  if (Array.isArray(resp)) return resp;
  return resp?.actions ?? [];
}

// ═══════════════════════════════════════════════════════════════════════════════
// NOTIFICATIONS API
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchNotifications(): Promise<NotificationResponse> {
  // Backend returns { data: Notification[], total, page, limit, unreadCount }
  const resp = await api<any>("/data/notifications");
  const rawItems: any[] = resp?.data ?? resp?.notifications ?? [];
  // Normalize backend fields to frontend Notification shape
  const notifications: Notification[] = rawItems.map((n: any) => ({
    ...n,
    entityType: n.relatedEntityType ?? n.entityType ?? null,
    entityId: n.relatedEntityId ?? n.entityId ?? null,
    isRead: n.readAt != null || n.isRead === true,
  }));
  return {
    notifications,
    unread_count: resp?.unreadCount ?? resp?.unread_count ?? 0,
  };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await api(`/data/notifications/${notificationId}/read`, undefined, {
    method: "PUT",
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await api("/data/notifications/read-all", undefined, {
    method: "PUT",
  });
}
