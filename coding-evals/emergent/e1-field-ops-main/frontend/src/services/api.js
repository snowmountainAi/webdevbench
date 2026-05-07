import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('fieldops_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  config.headers = { ...config.headers, ...getAuthHeaders() };
  return config;
});

// Organizations
export const createOrganization = (data) => api.post('/organizations', data);
export const getOrganizations = (page = 1, limit = 25) => api.get(`/organizations?page=${page}&limit=${limit}`);
export const getOrganization = (id) => api.get(`/organizations/${id}`);
export const updateOrganization = (id, data) => api.patch(`/organizations/${id}`, data);

// Users
export const createUser = (data) => api.post('/users', data);
export const getUsers = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/users?${query}`);
};
export const getUser = (id) => api.get(`/users/${id}`);
export const updateUser = (id, data) => api.patch(`/users/${id}`, data);
export const deleteUser = (id) => api.delete(`/users/${id}`);

// Clients
export const createClient = (data) => api.post('/clients', data);
export const getClients = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/clients?${query}`);
};
export const getClient = (id) => api.get(`/clients/${id}`);

// Tickets
export const createTicket = (data) => api.post('/tickets', data);
export const getTickets = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/tickets?${query}`);
};
export const getTicket = (id) => api.get(`/tickets/${id}`);
export const updateTicket = (id, data) => api.patch(`/tickets/${id}`, data);
export const updateTicketStatus = (id, data) => api.post(`/tickets/${id}/status`, data);
export const assignTicket = (id, technicianId) => api.post(`/tickets/${id}/assign?technician_id=${technicianId}`);
export const approveTicketClosure = (id) => api.post(`/tickets/${id}/approve-closure`);

// Time Entries
export const createTimeEntry = (data) => api.post('/time-entries', data);
export const getTimeEntries = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/time-entries?${query}`);
};

// Field Notes
export const createFieldNote = (data) => api.post('/field-notes', data);
export const getFieldNotes = (ticketId, params = {}) => {
  const query = new URLSearchParams({ ticket_id: ticketId, ...params }).toString();
  return api.get(`/field-notes?${query}`);
};

// Parts
export const createPart = (data) => api.post('/parts', data);
export const getParts = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/parts?${query}`);
};
export const updatePart = (id, data) => api.patch(`/parts/${id}`, data);

// Parts Requests
export const createPartsRequest = (data) => api.post('/parts-requests', data);
export const getPartsRequests = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/parts-requests?${query}`);
};
export const approvePartsRequest = (id) => api.post(`/parts-requests/${id}/approve`);

// SLA Configs
export const getSLAConfigs = () => api.get('/sla-configs');
export const updateSLAConfig = (priority, data) => api.patch(`/sla-configs/${priority}`, data);

// Invoices
export const createInvoice = (data) => api.post('/invoices', data);
export const getInvoices = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/invoices?${query}`);
};
export const getInvoice = (id) => api.get(`/invoices/${id}`);
export const getInvoicePDF = (id) => api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });

// Schedule
export const getWeeklySchedule = (weekStart, technicianId) => {
  const params = new URLSearchParams({ week_start: weekStart });
  if (technicianId) params.append('technician_id', technicianId);
  return api.get(`/schedule/weekly?${params}`);
};
export const getMyDailySchedule = (date) => api.get(`/schedule/my-daily?date=${date}`);

// Reports
export const getDashboardStats = () => api.get('/reports/dashboard-stats');
export const getTicketStatusBreakdown = () => api.get('/reports/ticket-status-breakdown');

// Audit Logs
export const getAuditLogs = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/audit-logs?${query}`);
};

// Ratings
export const getRatings = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/ratings?${query}`);
};

// File Upload
export const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// Client Portal APIs
export const submitServiceRequest = (data) => api.post('/client-portal/service-requests', data);
export const getMyServiceRequests = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/client-portal/my-requests?${query}`);
};
export const getRequestTimeline = (ticketId) => api.get(`/client-portal/requests/${ticketId}/timeline`);
export const submitRating = (data) => api.post('/client-portal/ratings', data);

export default api;
