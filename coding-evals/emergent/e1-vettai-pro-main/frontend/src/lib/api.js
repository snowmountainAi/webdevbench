import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

// Create axios instance with credentials
const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('session_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear auth state and redirect to login
      localStorage.removeItem('session_token');
      if (window.location.pathname !== '/' && window.location.pathname !== '/auth/callback') {
        window.location.href = '/';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  exchangeSession: (sessionId) => api.post('/auth/session', { session_id: sessionId }),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

// Workspace API
export const workspaceAPI = {
  create: (data) => api.post('/workspaces', data),
  getCurrent: () => api.get('/workspaces/current'),
  update: (data) => api.put('/workspaces/current', data),
  getUsers: () => api.get('/workspaces/current/users'),
  inviteUser: (email, role) => api.post('/workspaces/current/invite', { email, role }),
  updateUserRole: (userId, role) => api.put(`/workspaces/current/users/${userId}/role`, { role }),
};

// Cases API
export const casesAPI = {
  create: (data) => api.post('/cases', data),
  list: (params) => api.get('/cases', { params }),
  get: (caseId) => api.get(`/cases/${caseId}`),
  update: (caseId, data) => api.put(`/cases/${caseId}`, data),
};

// Documents API
export const documentsAPI = {
  upload: (caseId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/cases/${caseId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  list: (caseId) => api.get(`/cases/${caseId}/documents`),
  get: (documentId) => api.get(`/documents/${documentId}`),
  delete: (documentId) => api.delete(`/documents/${documentId}`),
  extract: (documentId) => api.post(`/documents/${documentId}/extract`),
};

// Analysis API
export const analysisAPI = {
  extractEntities: (documentId) => api.post(`/documents/${documentId}/extract`),
  detectContradictions: (caseId) => api.post(`/cases/${caseId}/contradiction-detection`),
  calculateRiskScore: (caseId) => api.post(`/cases/${caseId}/risk-scoring`),
  generateFinalReport: (caseId) => api.post(`/cases/${caseId}/final-report`),
  runMonteCarlo: (caseId) => api.post(`/cases/${caseId}/monte-carlo`),
  listForCase: (caseId, analysisType) => api.get(`/cases/${caseId}/analyses`, { params: { analysis_type: analysisType } }),
};

// Reports API
export const reportsAPI = {
  listForCase: (caseId) => api.get(`/cases/${caseId}/reports`),
  get: (reportId) => api.get(`/reports/${reportId}`),
  addAnnotation: (reportId, data) => api.post(`/reports/${reportId}/annotate`, data),
  updateStatus: (reportId, status) => api.put(`/reports/${reportId}/status`, { status }),
};

// Audit API
export const auditAPI = {
  list: (params) => api.get('/audit-trail', { params }),
  export: (params) => api.get('/audit-trail/export', { params, responseType: 'blob' }),
};

// Dashboard API
export const dashboardAPI = {
  getOverview: () => api.get('/dashboard/overview'),
  getCaseDashboard: (caseId) => api.get(`/dashboard/case/${caseId}`),
};

// Search API
export const searchAPI = {
  search: (query) => api.get('/search', { params: { q: query } }),
};

export default api;
