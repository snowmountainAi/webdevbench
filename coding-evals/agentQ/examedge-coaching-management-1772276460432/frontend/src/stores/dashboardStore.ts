import { create } from "zustand";
import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface BranchCount {
  branchId: string;
  branchName: string;
  count: number;
}

interface FeeCollection {
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  branchWise: Array<Record<string, unknown>>;
}

interface RecentUser {
  id: string;
  name: string;
  email: string;
  appRole: string;
  createdAt: string;
}

export interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalParents: number;
  totalBranches: number;
  branchWiseStudents: BranchCount[];
  branchWiseTeachers: BranchCount[];
  branchAttendance: Array<Record<string, unknown>>;
  feeCollection: FeeCollection;
  upcomingTests: Array<Record<string, unknown>>;
  recentUsers: RecentUser[];
}

interface LeaderboardEntry {
  id?: string;
  name?: string;
  score?: number;
  rank?: number;
  [key: string]: unknown;
}

export interface DashboardStore {
  stats: DashboardStats | null;
  leaderboard: LeaderboardEntry[];
  leaderboardMessage: string;
  loading: boolean;
  leaderboardLoading: boolean;
  error: string | null;
  fetchDashboardStats: () => Promise<void>;
  fetchLeaderboard: () => Promise<void>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEFAULT VALUES
// ═══════════════════════════════════════════════════════════════════════════════

const defaultStats: DashboardStats = {
  totalStudents: 0,
  totalTeachers: 0,
  totalParents: 0,
  totalBranches: 0,
  branchWiseStudents: [],
  branchWiseTeachers: [],
  branchAttendance: [],
  feeCollection: {
    totalCollected: 0,
    totalPending: 0,
    totalOverdue: 0,
    branchWise: [],
  },
  upcomingTests: [],
  recentUsers: [],
};

// ═══════════════════════════════════════════════════════════════════════════════
// STORE
// ═══════════════════════════════════════════════════════════════════════════════

export const useDashboardStore = create<DashboardStore>((set) => ({
  stats: null,
  leaderboard: [],
  leaderboardMessage: "",
  loading: false,
  leaderboardLoading: false,
  error: null,

  fetchDashboardStats: async () => {
    set({ loading: true, error: null });
    try {
      const response = await api<DashboardStats>("/admin/dashboard");
      set({
        stats: {
          totalStudents: response?.totalStudents ?? defaultStats.totalStudents,
          totalTeachers: response?.totalTeachers ?? defaultStats.totalTeachers,
          totalParents: response?.totalParents ?? defaultStats.totalParents,
          totalBranches: response?.totalBranches ?? defaultStats.totalBranches,
          branchWiseStudents: response?.branchWiseStudents ?? defaultStats.branchWiseStudents,
          branchWiseTeachers: response?.branchWiseTeachers ?? defaultStats.branchWiseTeachers,
          branchAttendance: response?.branchAttendance ?? defaultStats.branchAttendance,
          feeCollection: response?.feeCollection ?? defaultStats.feeCollection,
          upcomingTests: response?.upcomingTests ?? defaultStats.upcomingTests,
          recentUsers: response?.recentUsers ?? defaultStats.recentUsers,
        },
        loading: false,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch dashboard stats";
      set({ error: message, loading: false });
    }
  },

  fetchLeaderboard: async () => {
    set({ leaderboardLoading: true });
    try {
      const response = await api<{ data: LeaderboardEntry[]; message: string }>("/leaderboard/top10");
      set({
        leaderboard: response?.data ?? [],
        leaderboardMessage: response?.message ?? "",
        leaderboardLoading: false,
      });
    } catch (err: unknown) {
      // Silently handle leaderboard errors - it's not critical
      const message = err instanceof Error ? err.message : "";
      set({
        leaderboard: [],
        leaderboardMessage: message || "Leaderboard data unavailable",
        leaderboardLoading: false,
      });
    }
  },
}));
