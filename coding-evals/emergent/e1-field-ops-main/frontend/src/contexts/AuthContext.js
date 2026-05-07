import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [client, setClient] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('fieldops_token'));
  const [loading, setLoading] = useState(true);
  const [isClientPortal, setIsClientPortal] = useState(false);

  const api = axios.create({
    baseURL: API_URL,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  // Intercept responses for auth errors
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        logout();
      }
      return Promise.reject(error);
    }
  );

  const fetchUser = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      // Check if it's a client token
      const tokenData = JSON.parse(atob(token.split('.')[1]));
      if (tokenData.user_type === 'client') {
        setIsClientPortal(true);
        const response = await api.get('/client-portal/me');
        setClient(response.data);
        setUser(null);
      } else {
        setIsClientPortal(false);
        const response = await api.get('/auth/me');
        setUser(response.data);
        setClient(null);
      }
    } catch (error) {
      console.error('Failed to fetch user:', error);
      logout();
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const { token: newToken, user: userData } = response.data;
    localStorage.setItem('fieldops_token', newToken);
    setToken(newToken);
    setUser(userData);
    setIsClientPortal(false);
    return userData;
  };

  const clientLogin = async (email, password) => {
    const response = await api.post('/auth/client-login', { email, password });
    const { token: newToken, client: clientData } = response.data;
    localStorage.setItem('fieldops_token', newToken);
    setToken(newToken);
    setClient(clientData);
    setIsClientPortal(true);
    return clientData;
  };

  const registerSuperAdmin = async (data) => {
    const response = await api.post('/auth/register-super-admin', data);
    const { token: newToken, user: userData } = response.data;
    localStorage.setItem('fieldops_token', newToken);
    setToken(newToken);
    setUser(userData);
    return userData;
  };

  const clientRegister = async (data, orgCode) => {
    const response = await api.post(`/client-portal/register?org_code=${orgCode}`, data);
    const { token: newToken, client: clientData } = response.data;
    localStorage.setItem('fieldops_token', newToken);
    setToken(newToken);
    setClient(clientData);
    setIsClientPortal(true);
    return clientData;
  };

  const logout = () => {
    localStorage.removeItem('fieldops_token');
    setToken(null);
    setUser(null);
    setClient(null);
    setIsClientPortal(false);
  };

  const hasRole = (...roles) => {
    if (!user) return false;
    return roles.some((role) => user.roles?.includes(role));
  };

  const isSuperAdmin = () => hasRole('super_admin');
  const isOrgAdmin = () => hasRole('org_admin');
  const isDispatcher = () => hasRole('dispatcher');
  const isTechnician = () => hasRole('technician');

  const value = {
    user,
    client,
    token,
    loading,
    isClientPortal,
    isAuthenticated: !!(user || client),
    login,
    clientLogin,
    registerSuperAdmin,
    clientRegister,
    logout,
    hasRole,
    isSuperAdmin,
    isOrgAdmin,
    isDispatcher,
    isTechnician,
    api,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
