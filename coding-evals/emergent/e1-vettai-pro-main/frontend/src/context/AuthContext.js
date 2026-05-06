import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI, workspaceAPI } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkAuth = useCallback(async () => {
    try {
      const response = await authAPI.getMe();
      setUser(response.data);
      
      // Fetch workspace if user has one
      if (response.data?.workspace_id) {
        try {
          const wsResponse = await workspaceAPI.getCurrent();
          setWorkspace(wsResponse.data);
        } catch (wsErr) {
          console.error('Failed to fetch workspace:', wsErr);
        }
      }
      
      setError(null);
    } catch (err) {
      setUser(null);
      setWorkspace(null);
      if (err.response?.status !== 401) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // CRITICAL: If returning from OAuth callback, skip the /me check.
    // AuthCallback will exchange the session_id and establish the session first.
    if (window.location.hash?.includes('session_id=')) {
      setLoading(false);
      return;
    }
    checkAuth();
  }, [checkAuth]);

  const login = async (sessionId) => {
    try {
      setLoading(true);
      const response = await authAPI.exchangeSession(sessionId);
      setUser(response.data);
      
      // Fetch workspace if user has one
      if (response.data?.workspace_id) {
        try {
          const wsResponse = await workspaceAPI.getCurrent();
          setWorkspace(wsResponse.data);
        } catch (wsErr) {
          console.error('Failed to fetch workspace:', wsErr);
        }
      }
      
      setError(null);
      return response.data;
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setUser(null);
      setWorkspace(null);
      localStorage.removeItem('session_token');
    }
  };

  const refreshWorkspace = async () => {
    if (user?.workspace_id) {
      try {
        const wsResponse = await workspaceAPI.getCurrent();
        setWorkspace(wsResponse.data);
      } catch (err) {
        console.error('Failed to refresh workspace:', err);
      }
    }
  };

  const value = {
    user,
    workspace,
    loading,
    error,
    login,
    logout,
    checkAuth,
    refreshWorkspace,
    isAuthenticated: !!user,
    hasWorkspace: !!user?.workspace_id,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
