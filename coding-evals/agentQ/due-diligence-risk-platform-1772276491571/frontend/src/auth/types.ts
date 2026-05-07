// Auth types - re-exported from store for backward compatibility
// The canonical types are in auth/store.ts
import type { AppUser } from "@shared/types/auth.ts";

export type { WorkspaceUser, Workspace, TriggerSignInOptions } from "./store.ts";

export interface AuthStateReturn {
  jwt: string | null;
  user: AppUser | null;
  workspaceUser: {
    id: string;
    email: string;
    name: string;
    avatar_url?: string;
    status?: string;
  } | null;
  workspace: {
    id: string;
    name: string;
    role: string;
  } | null;
  workspaces: {
    id: string;
    name: string;
    role: string;
  }[];
  isNewUser: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface UseAuthReturn {
  authState: AuthStateReturn;
  isAuthenticated: boolean;
  triggerSignIn: (options?: { role?: string; extraParams?: Record<string, string> }) => void;
  logout: () => void;
  refreshToken: () => Promise<void>;
  clearError: () => void;
  hasRole: (role: string) => boolean;
  canAccess: (requiredRoles: string[]) => boolean;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  setAuthFromResponse: (data: {
    token: string;
    user?: { id: string; email: string; name: string; avatar_url?: string; status?: string };
    workspace?: { id: string; name: string; role: string };
    workspaces?: { id: string; name: string; role: string }[];
  }) => void;
}
