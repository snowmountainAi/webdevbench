import { create } from "zustand";
import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface UnreadCountResponse {
  unreadCount: number;
}

interface NotificationStoreState {
  notificationCount: number;
  messageCount: number;
  isPolling: boolean;
  pollIntervalId: number | null;

  fetchUnreadCounts: () => Promise<void>;
  decrementNotificationCount: () => void;
  decrementMessageCount: () => void;
  resetNotificationCount: () => void;
  resetMessageCount: () => void;
  startPolling: () => void;
  stopPolling: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STORE
// ═══════════════════════════════════════════════════════════════════════════════

export const useNotificationStore = create<NotificationStoreState>((set, get) => ({
  notificationCount: 0,
  messageCount: 0,
  isPolling: false,
  pollIntervalId: null,

  fetchUnreadCounts: async () => {
    try {
      const results = await Promise.allSettled([
        api<UnreadCountResponse>("/api/notifications/unread-count"),
        api<UnreadCountResponse>("/api/messages/unread-count"),
      ]);

      const updates: Partial<NotificationStoreState> = {};

      if (results[0].status === "fulfilled") {
        updates.notificationCount = results[0].value?.unreadCount ?? 0;
      }
      if (results[1].status === "fulfilled") {
        updates.messageCount = results[1].value?.unreadCount ?? 0;
      }

      if (Object.keys(updates).length > 0) {
        set(updates);
      }
    } catch {
      // Silently fail — keep old values
    }
  },

  decrementNotificationCount: () => {
    set((s) => ({
      notificationCount: Math.max(0, s.notificationCount - 1),
    }));
  },

  decrementMessageCount: () => {
    set((s) => ({
      messageCount: Math.max(0, s.messageCount - 1),
    }));
  },

  resetNotificationCount: () => {
    set({ notificationCount: 0 });
  },

  resetMessageCount: () => {
    set({ messageCount: 0 });
  },

  startPolling: () => {
    const state = get();
    if (state.isPolling) return;

    // Fetch immediately
    void state.fetchUnreadCounts();

    // Set interval for every 60 seconds
    const intervalId = window.setInterval(() => {
      void get().fetchUnreadCounts();
    }, 60000);

    set({ isPolling: true, pollIntervalId: intervalId });
  },

  stopPolling: () => {
    const state = get();
    if (state.pollIntervalId !== null) {
      window.clearInterval(state.pollIntervalId);
    }
    set({ isPolling: false, pollIntervalId: null });
  },
}));

// ═══════════════════════════════════════════════════════════════════════════════
// HELPER HOOKS
// ═══════════════════════════════════════════════════════════════════════════════

export const useTotalUnreadCount = () =>
  useNotificationStore((s) => s.notificationCount + s.messageCount);
