import { create } from 'zustand';
import { api } from '@/api';

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface BatchRecord {
  id: number;
  name: string;
  branchId: number | null;
  description: string | null;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  branchName: string | null;
  studentCount?: number;
  teacherCount?: number;
}

export interface BatchDetail extends BatchRecord {
  students: { id: number; name: string; email: string }[];
  teachers: { id: number; name: string; email: string; subject: string }[];
}

export interface BranchRecord {
  id: number;
  name: string;
}

export interface SimpleUser {
  id: number;
  name: string;
  email: string;
}

interface BatchListResponse {
  data: BatchRecord[];
  total: number;
  page: number;
  limit: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Store
// ═══════════════════════════════════════════════════════════════════════════════

interface BatchStore {
  batches: BatchRecord[];
  total: number;
  loading: boolean;
  error: string | null;
  selectedBatch: BatchDetail | null;
  branches: BranchRecord[];
  branchesLoaded: boolean;
  filterBranchId: string;

  fetchBatches: () => Promise<void>;
  createBatch: (data: { name: string; branch_id: number; description?: string }) => Promise<BatchRecord>;
  updateBatch: (id: number, data: { name?: string; description?: string; is_active?: boolean }) => Promise<void>;
  fetchBatchDetails: (id: number) => Promise<void>;
  assignStudent: (batchId: number, studentId: number) => Promise<void>;
  removeStudent: (batchId: number, studentId: number) => Promise<void>;
  assignTeacher: (batchId: number, teacherId: number, subject: string) => Promise<void>;
  removeTeacher: (batchId: number, teacherId: number) => Promise<void>;
  fetchBranches: () => Promise<void>;
  setFilterBranchId: (id: string) => void;
  setSelectedBatch: (batch: BatchDetail | null) => void;
  clearError: () => void;
}

export const useBatchStore = create<BatchStore>((set, get) => ({
  batches: [],
  total: 0,
  loading: false,
  error: null,
  selectedBatch: null,
  branches: [],
  branchesLoaded: false,
  filterBranchId: '',

  fetchBatches: async () => {
    set({ loading: true, error: null });
    try {
      const { filterBranchId } = get();
      const params = new URLSearchParams();
      if (filterBranchId) params.set('branch_id', filterBranchId);
      params.set('limit', '100');
      const qs = params.toString();
      const res = await api<BatchListResponse>(`/admin/batches${qs ? `?${qs}` : ''}`);
      set({ batches: res?.data ?? [], total: res?.total ?? 0, loading: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch batches';
      set({ error: msg, loading: false });
    }
  },

  createBatch: async (data) => {
    const res = await api<BatchRecord>('/admin/batches', undefined, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    void get().fetchBatches();
    return res;
  },

  updateBatch: async (id, data) => {
    await api(`/admin/batches/${id}`, undefined, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    void get().fetchBatches();
  },

  fetchBatchDetails: async (id) => {
    set({ loading: true, error: null });
    try {
      const res = await api<BatchDetail>(`/admin/batches/${id}`);
      set({ selectedBatch: res ?? null, loading: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch batch details';
      set({ error: msg, loading: false });
    }
  },

  assignStudent: async (batchId, studentId) => {
    await api(`/admin/batches/${batchId}/students`, undefined, {
      method: 'POST',
      body: JSON.stringify({ student_id: studentId }),
    });
    void get().fetchBatchDetails(batchId);
  },

  removeStudent: async (batchId, studentId) => {
    await api(`/admin/batches/${batchId}/students/${studentId}`, undefined, {
      method: 'DELETE',
    });
    void get().fetchBatchDetails(batchId);
  },

  assignTeacher: async (batchId, teacherId, subject) => {
    await api(`/admin/batches/${batchId}/teachers`, undefined, {
      method: 'POST',
      body: JSON.stringify({ teacher_id: teacherId, subject }),
    });
    void get().fetchBatchDetails(batchId);
  },

  removeTeacher: async (batchId, teacherId) => {
    await api(`/admin/batches/${batchId}/teachers/${teacherId}`, undefined, {
      method: 'DELETE',
    });
    void get().fetchBatchDetails(batchId);
  },

  fetchBranches: async () => {
    if (get().branchesLoaded) return;
    try {
      const res = await api<BranchRecord[]>('/admin/branches');
      set({ branches: Array.isArray(res) ? res : [], branchesLoaded: true });
    } catch {
      try {
        const res = await api<{ data: BranchRecord[] }>('/admin/branches');
        set({ branches: res?.data ?? [], branchesLoaded: true });
      } catch {
        set({ branches: [], branchesLoaded: true });
      }
    }
  },

  setFilterBranchId: (id) => set({ filterBranchId: id }),
  setSelectedBatch: (batch) => set({ selectedBatch: batch }),
  clearError: () => set({ error: null }),
}));