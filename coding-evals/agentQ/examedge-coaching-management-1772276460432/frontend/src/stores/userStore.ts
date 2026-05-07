import { create } from 'zustand';
import { api } from '@/api';

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface UserRecord {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  appRole: string;
  status: string | null;
  isActive: boolean;
  branchId: number | null;
  preferredLanguage: string | null;
  profileImageUrl: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  branchName: string | null;
}

export interface BranchRecord {
  id: number;
  name: string;
}

interface UserFilters {
  role: string;
  branch_id: string;
  is_active: string;
  search: string;
}

interface UserListResponse {
  data: UserRecord[];
  total: number;
  page: number;
  limit: number;
}

interface CreateUserData {
  name: string;
  email: string;
  phone?: string;
  app_role: string;
  branch_id?: number | null;
  preferred_language?: string;
}

interface UpdateUserData {
  name?: string;
  phone?: string;
  branch_id?: number | null;
  preferred_language?: string;
  is_active?: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Store
// ═══════════════════════════════════════════════════════════════════════════════

interface UserStore {
  users: UserRecord[];
  total: number;
  loading: boolean;
  error: string | null;
  filters: UserFilters;
  selectedUser: UserRecord | null;
  branches: BranchRecord[];
  branchesLoaded: boolean;

  fetchUsers: () => Promise<void>;
  createUser: (data: CreateUserData) => Promise<UserRecord>;
  updateUser: (id: number, data: UpdateUserData) => Promise<UserRecord>;
  deactivateUser: (id: number) => Promise<void>;
  activateUser: (id: number) => Promise<void>;
  fetchBranches: () => Promise<void>;
  setFilter: (key: keyof UserFilters, value: string) => void;
  setSelectedUser: (user: UserRecord | null) => void;
  clearError: () => void;
}

export const useUserStore = create<UserStore>((set, get) => ({
  users: [],
  total: 0,
  loading: false,
  error: null,
  filters: { role: '', branch_id: '', is_active: '', search: '' },
  selectedUser: null,
  branches: [],
  branchesLoaded: false,

  fetchUsers: async () => {
    set({ loading: true, error: null });
    try {
      const { filters } = get();
      const params = new URLSearchParams();
      if (filters.role) params.set('role', filters.role);
      if (filters.branch_id) params.set('branch_id', filters.branch_id);
      if (filters.is_active) params.set('is_active', filters.is_active);
      if (filters.search) params.set('search', filters.search);
      params.set('limit', '100');

      const qs = params.toString();
      const res = await api<UserListResponse>(`/admin/users${qs ? `?${qs}` : ''}`);
      set({ users: res?.data ?? [], total: res?.total ?? 0, loading: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch users';
      set({ error: msg, loading: false });
    }
  },

  createUser: async (data) => {
    const res = await api<UserRecord>('/admin/users', undefined, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    // Refresh list
    void get().fetchUsers();
    return res;
  },

  updateUser: async (id, data) => {
    const res = await api<UserRecord>(`/admin/users/${id}`, undefined, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    void get().fetchUsers();
    return res;
  },

  deactivateUser: async (id) => {
    await api(`/admin/users/${id}/deactivate`, undefined, { method: 'PUT' });
    void get().fetchUsers();
  },

  activateUser: async (id) => {
    await api(`/admin/users/${id}/activate`, undefined, { method: 'POST' });
    void get().fetchUsers();
  },

  fetchBranches: async () => {
    if (get().branchesLoaded) return;
    try {
      const res = await api<BranchRecord[]>('/admin/branches');
      set({ branches: Array.isArray(res) ? res : [], branchesLoaded: true });
    } catch {
      // If branches endpoint returns paginated data
      try {
        const res = await api<{ data: BranchRecord[] }>('/admin/branches');
        set({ branches: res?.data ?? [], branchesLoaded: true });
      } catch {
        set({ branches: [], branchesLoaded: true });
      }
    }
  },

  setFilter: (key, value) => {
    set((state) => ({ filters: { ...state.filters, [key]: value } }));
  },

  setSelectedUser: (user) => set({ selectedUser: user }),

  clearError: () => set({ error: null }),
}));