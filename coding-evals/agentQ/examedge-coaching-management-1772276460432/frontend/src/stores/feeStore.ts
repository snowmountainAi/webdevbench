import { create } from "zustand";
import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface FeePlan {
  id: number;
  name: string;
  courseType: string | null;
  planType: string;
  amount: number;
  discountPercentage: number | null;
  isActive: boolean | null;
  createdAt: string | null;
  updatedAt: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface FeeRecord {
  id: number;
  student_name: string;
  student_id: number;
  branch_name: string | null;
  batch_name: string | null;
  course_type: string | null;
  month: number;
  year: number;
  amount_due: number;
  amount_paid: number | null;
  status: string;
  due_date: string | null;
  paid_date: string | null;
}

export interface FeeListResponse {
  data: FeeRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface FeeReportSummary {
  total_collected: number;
  total_pending: number;
  total_overdue: number;
  total_students: number;
}

export interface BranchBreakdown {
  branch_name: string;
  collected: number;
  pending: number;
  overdue: number;
  student_count: number;
}

export interface ReportStudent {
  student_name: string;
  branch: string;
  batch: string;
  amount_due: number;
  amount_paid: number;
  status: string;
}

export interface FeeReport {
  month: number;
  year: number;
  summary: FeeReportSummary;
  branch_breakdown: BranchBreakdown[];
  students: ReportStudent[];
}

export interface StudentFeeData {
  fee_plan: { name: string; plan_type: string; amount: number } | null;
  fees: {
    id: number;
    month: number;
    year: number;
    amount_due: number;
    amount_paid: number | null;
    status: string;
    due_date: string | null;
    paid_date: string | null;
  }[];
}

export interface FeeOverdueStatus {
  has_overdue: boolean;
  overdue_months: { month: number; year: number; amount_due: number }[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// Store
// ═══════════════════════════════════════════════════════════════════════════════

interface FeeStore {
  // Fee Plans
  feePlans: FeePlan[];
  feePlansLoading: boolean;
  fetchFeePlans: () => Promise<void>;
  createFeePlan: (data: Record<string, unknown>) => Promise<void>;
  updateFeePlan: (id: number, data: Record<string, unknown>) => Promise<void>;

  // Fee Records (admin)
  feeRecords: FeeRecord[];
  feeRecordsTotal: number;
  feeRecordsLoading: boolean;
  feeRecordsPage: number;
  fetchFeeRecords: (params?: Record<string, string | number>) => Promise<void>;
  markFeePaid: (id: number, data: { amount_paid: number; paid_date: string }) => Promise<void>;
  assignFeePlan: (studentId: number, data: { fee_plan_id: number; start_month: number; start_year: number }) => Promise<void>;

  // Fee Reports
  feeReport: FeeReport | null;
  feeReportLoading: boolean;
  fetchFeeReport: (month: number, year: number) => Promise<void>;

  // Student fees
  studentFeeData: StudentFeeData | null;
  studentFeeLoading: boolean;
  fetchStudentFees: () => Promise<void>;
  fetchStudentFeeStatus: () => Promise<FeeOverdueStatus>;

  // Parent fees
  parentFeeData: StudentFeeData | null;
  parentFeeLoading: boolean;
  fetchParentFees: (studentId: number) => Promise<void>;
}

export const useFeeStore = create<FeeStore>((set, get) => ({
  // Fee Plans
  feePlans: [],
  feePlansLoading: false,

  fetchFeePlans: async () => {
    set({ feePlansLoading: true });
    try {
      const data = await api<FeePlan[]>("/admin/fee-plans");
      set({ feePlans: data ?? [], feePlansLoading: false });
    } catch (err) {
      console.error("Failed to fetch fee plans:", err);
      set({ feePlansLoading: false });
      throw err;
    }
  },

  createFeePlan: async (data) => {
    await api("/admin/fee-plans", undefined, {
      method: "POST",
      body: JSON.stringify(data),
    });
    await get().fetchFeePlans();
  },

  updateFeePlan: async (id, data) => {
    await api(`/admin/fee-plans/${id}`, undefined, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    await get().fetchFeePlans();
  },

  // Fee Records
  feeRecords: [],
  feeRecordsTotal: 0,
  feeRecordsLoading: false,
  feeRecordsPage: 1,

  fetchFeeRecords: async (params) => {
    set({ feeRecordsLoading: true });
    try {
      const qp = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== "" && v !== "all") {
            qp.set(k, String(v));
          }
        });
      }
      const res = await api<FeeListResponse>(`/admin/fees?${qp.toString()}`);
      set({
        feeRecords: res?.data ?? [],
        feeRecordsTotal: res?.total ?? 0,
        feeRecordsPage: res?.page ?? 1,
        feeRecordsLoading: false,
      });
    } catch (err) {
      console.error("Failed to fetch fee records:", err);
      set({ feeRecordsLoading: false });
      throw err;
    }
  },

  markFeePaid: async (id, data) => {
    await api(`/admin/fees/${id}/mark-paid`, undefined, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  assignFeePlan: async (studentId, data) => {
    await api(`/admin/students/${studentId}/assign-fee-plan`, undefined, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Fee Reports
  feeReport: null,
  feeReportLoading: false,

  fetchFeeReport: async (month, year) => {
    set({ feeReportLoading: true });
    try {
      const data = await api<FeeReport>(`/admin/fees/report/${month}/${year}`);
      set({ feeReport: data ?? null, feeReportLoading: false });
    } catch (err) {
      console.error("Failed to fetch fee report:", err);
      set({ feeReportLoading: false });
      throw err;
    }
  },

  // Student fees
  studentFeeData: null,
  studentFeeLoading: false,

  fetchStudentFees: async () => {
    set({ studentFeeLoading: true });
    try {
      const data = await api<StudentFeeData>("/student/fees");
      set({ studentFeeData: data ?? null, studentFeeLoading: false });
    } catch (err) {
      console.error("Failed to fetch student fees:", err);
      set({ studentFeeLoading: false });
      throw err;
    }
  },

  fetchStudentFeeStatus: async () => {
    try {
      const data = await api<FeeOverdueStatus>("/student/fees/status");
      return data ?? { has_overdue: false, overdue_months: [] };
    } catch {
      return { has_overdue: false, overdue_months: [] };
    }
  },

  // Parent fees
  parentFeeData: null,
  parentFeeLoading: false,

  fetchParentFees: async (studentId) => {
    set({ parentFeeLoading: true });
    try {
      const data = await api<StudentFeeData>(`/parent/fees/${studentId}`);
      set({ parentFeeData: data ?? null, parentFeeLoading: false });
    } catch (err) {
      console.error("Failed to fetch parent fees:", err);
      set({ parentFeeLoading: false });
      throw err;
    }
  },
}));
