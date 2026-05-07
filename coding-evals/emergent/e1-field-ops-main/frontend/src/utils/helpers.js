// Format amount in Indian lakhs system: ₹xx,xx,xxx
export const formatIndianCurrency = (amount) => {
  if (amount === null || amount === undefined) return '₹0.00';
  
  const num = parseFloat(amount);
  const isNegative = num < 0;
  const absNum = Math.abs(num);
  
  const [integerPart, decimalPart = '00'] = absNum.toFixed(2).split('.');
  
  let formatted;
  if (integerPart.length <= 3) {
    formatted = integerPart;
  } else {
    const lastThree = integerPart.slice(-3);
    const remaining = integerPart.slice(0, -3);
    const formattedRemaining = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formatted = `${formattedRemaining},${lastThree}`;
  }
  
  const result = `₹${formatted}.${decimalPart}`;
  return isNegative ? `-${result}` : result;
};

// Format date as DD/MM/YYYY
export const formatDateIndian = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

// Format date and time as DD/MM/YYYY HH:mm
export const formatDateTimeIndian = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
};

// Format time as 12-hour format for client-facing
export const formatTime12Hour = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

// Format time as 24-hour format for internal logs
export const formatTime24Hour = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
};

// Get relative time (e.g., "2 hours ago")
export const getRelativeTime = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diff = now - date;
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDateIndian(dateString);
};

// Get priority color class
export const getPriorityClass = (priority) => {
  const classes = {
    P1: 'priority-p1',
    P2: 'priority-p2',
    P3: 'priority-p3',
    P4: 'priority-p4',
  };
  return classes[priority] || 'priority-p3';
};

// Get priority label
export const getPriorityLabel = (priority) => {
  const labels = {
    P1: 'P1 - Critical',
    P2: 'P2 - High',
    P3: 'P3 - Normal',
    P4: 'P4 - Low',
  };
  return labels[priority] || priority;
};

// Get status color class
export const getStatusClass = (status) => {
  const statusMap = {
    'Draft': 'status-draft',
    'Submitted': 'status-submitted',
    'Dispatched': 'status-dispatched',
    'En Route': 'status-en-route',
    'On Site': 'status-on-site',
    'Work in Progress': 'status-work-in-progress',
    'Pending Parts': 'status-pending-parts',
    'Completed': 'status-completed',
    'Invoiced': 'status-invoiced',
    'Closed': 'status-closed',
  };
  return statusMap[status] || 'status-draft';
};

// Validate GSTIN format
export const validateGSTIN = (gstin) => {
  const pattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  return pattern.test(gstin?.toUpperCase());
};

// Validate org code format
export const validateOrgCode = (code) => {
  const pattern = /^[A-Z0-9]{3,8}$/;
  return pattern.test(code?.toUpperCase());
};

// Get week start date (Monday)
export const getWeekStart = (date = new Date()) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

// Get array of days in a week
export const getWeekDays = (weekStart) => {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(weekStart);
    day.setDate(day.getDate() + i);
    days.push(day);
  }
  return days;
};

// Format duration in hours
export const formatDuration = (hours) => {
  if (!hours) return '0h';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

// Industry types
export const INDUSTRY_TYPES = [
  { value: 'HVAC', label: 'HVAC' },
  { value: 'Plumbing', label: 'Plumbing' },
  { value: 'Electrical', label: 'Electrical' },
  { value: 'General Maintenance', label: 'General Maintenance' },
  { value: 'IT Services', label: 'IT Services' },
  { value: 'Custom', label: 'Custom' },
];

// User roles
export const USER_ROLES = [
  { value: 'org_admin', label: 'Organization Admin' },
  { value: 'dispatcher', label: 'Dispatcher' },
  { value: 'technician', label: 'Technician' },
];

// Ticket statuses
export const TICKET_STATUSES = [
  'Draft',
  'Submitted',
  'Dispatched',
  'En Route',
  'On Site',
  'Work in Progress',
  'Pending Parts',
  'Completed',
  'Invoiced',
  'Closed',
];

// Priority levels
export const PRIORITIES = [
  { value: 'P1', label: 'P1 - Critical' },
  { value: 'P2', label: 'P2 - High' },
  { value: 'P3', label: 'P3 - Normal' },
  { value: 'P4', label: 'P4 - Low' },
];

// Activity types for time tracking
export const ACTIVITY_TYPES = [
  { value: 'Travel', label: 'Travel' },
  { value: 'Diagnosis', label: 'Diagnosis' },
  { value: 'Repair', label: 'Repair' },
  { value: 'Testing', label: 'Testing' },
  { value: 'Documentation', label: 'Documentation' },
];

// Timezones
export const TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'IST (UTC+5:30)' },
  { value: 'UTC', label: 'UTC' },
];

// Service types (default, can be customized per org)
export const DEFAULT_SERVICE_TYPES = [
  'Installation',
  'Repair',
  'Maintenance',
  'Inspection',
  'Emergency Service',
  'Consultation',
];

// Convert date to ISO string for API
export const toISOString = (date) => {
  if (!date) return null;
  return new Date(date).toISOString();
};

// Check if date is today
export const isToday = (dateString) => {
  if (!dateString) return false;
  const date = new Date(dateString);
  const today = new Date();
  return date.toDateString() === today.toDateString();
};

// Check if SLA is at risk (within 1 hour of breach)
export const isSLAAtRisk = (slaDue) => {
  if (!slaDue) return false;
  const due = new Date(slaDue);
  const now = new Date();
  const diff = due - now;
  return diff > 0 && diff < 3600000; // Within 1 hour
};

// Check if SLA is breached
export const isSLABreached = (slaDue) => {
  if (!slaDue) return false;
  return new Date(slaDue) < new Date();
};
