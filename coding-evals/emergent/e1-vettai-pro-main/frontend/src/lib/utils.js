import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Format amount in Indian notation (lakhs/crores)
export function formatIndianCurrency(amount) {
  if (!amount && amount !== 0) return 'N/A';
  
  const num = typeof amount === 'string' ? parseFloat(amount.replace(/[^0-9.-]/g, '')) : amount;
  
  if (isNaN(num)) return amount;
  
  const absNum = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  
  if (absNum >= 10000000) {
    // Crores
    return `${sign}₹${(absNum / 10000000).toFixed(2)} Cr`;
  } else if (absNum >= 100000) {
    // Lakhs
    return `${sign}₹${(absNum / 100000).toFixed(2)} L`;
  } else if (absNum >= 1000) {
    // Thousands
    return `${sign}₹${(absNum / 1000).toFixed(2)}K`;
  } else {
    return `${sign}₹${absNum.toFixed(2)}`;
  }
}

// Format date for display
export function formatDate(dateString, options = {}) {
  if (!dateString) return 'N/A';
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  
  const defaultOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options
  };
  
  return date.toLocaleDateString('en-IN', defaultOptions);
}

// Format datetime for display
export function formatDateTime(dateString) {
  if (!dateString) return 'N/A';
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

// Get risk level from score
export function getRiskLevel(score) {
  if (score >= 7) return 'high';
  if (score >= 4) return 'medium';
  return 'low';
}

// Get risk color classes
export function getRiskColorClasses(level) {
  switch (level) {
    case 'high':
      return {
        bg: 'bg-red-100',
        text: 'text-red-800',
        border: 'border-red-200',
        badge: 'badge-high-risk'
      };
    case 'medium':
      return {
        bg: 'bg-amber-100',
        text: 'text-amber-800',
        border: 'border-amber-200',
        badge: 'badge-medium-risk'
      };
    case 'low':
      return {
        bg: 'bg-emerald-100',
        text: 'text-emerald-800',
        border: 'border-emerald-200',
        badge: 'badge-low-risk'
      };
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-800',
        border: 'border-slate-200',
        badge: 'badge-neutral'
      };
  }
}

// Get confidence badge class
export function getConfidenceClass(confidence) {
  switch (confidence?.toLowerCase()) {
    case 'high':
      return 'confidence-high';
    case 'medium':
      return 'confidence-medium';
    case 'low':
      return 'confidence-low';
    default:
      return 'confidence-medium';
  }
}

// Get document status display
export function getDocumentStatusDisplay(status) {
  switch (status) {
    case 'pending':
      return { label: 'Pending', color: 'text-amber-600', dot: 'doc-status-pending' };
    case 'extracted':
      return { label: 'Extracted', color: 'text-emerald-600', dot: 'doc-status-extracted' };
    case 'ocr_unreliable':
      return { label: 'OCR Unreliable', color: 'text-amber-600', dot: 'doc-status-unreliable' };
    case 'failed':
      return { label: 'Failed', color: 'text-red-600', dot: 'doc-status-failed' };
    default:
      return { label: status, color: 'text-slate-600', dot: 'doc-status-pending' };
  }
}

// Format file size
export function formatFileSize(bytes) {
  if (!bytes) return 'N/A';
  
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

// Get priority display
export function getPriorityDisplay(priority) {
  switch (priority) {
    case 'critical':
      return { label: 'Critical', color: 'text-red-600', bg: 'bg-red-100' };
    case 'standard':
      return { label: 'Standard', color: 'text-blue-600', bg: 'bg-blue-100' };
    default:
      return { label: priority, color: 'text-slate-600', bg: 'bg-slate-100' };
  }
}

// Get case status display
export function getCaseStatusDisplay(status) {
  switch (status) {
    case 'active':
      return { label: 'Active', color: 'text-emerald-600', bg: 'bg-emerald-100' };
    case 'completed':
      return { label: 'Completed', color: 'text-blue-600', bg: 'bg-blue-100' };
    case 'archived':
      return { label: 'Archived', color: 'text-slate-600', bg: 'bg-slate-100' };
    default:
      return { label: status, color: 'text-slate-600', bg: 'bg-slate-100' };
  }
}

// Get role display name
export function getRoleDisplayName(role) {
  const roleNames = {
    firm_admin: 'Firm Admin',
    lead_analyst: 'Lead Analyst',
    junior_analyst: 'Junior Analyst',
    compliance_officer: 'Compliance Officer',
    viewer: 'Viewer'
  };
  return roleNames[role] || role;
}

// Check if user has permission
export function hasPermission(userRole, requiredRoles) {
  if (!userRole) return false;
  return requiredRoles.includes(userRole);
}

// Calculate days until deadline
export function getDaysUntilDeadline(deadline) {
  if (!deadline) return null;
  
  const deadlineDate = new Date(deadline);
  const now = new Date();
  const diffTime = deadlineDate - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays;
}

// Get deadline urgency
export function getDeadlineUrgency(deadline) {
  const days = getDaysUntilDeadline(deadline);
  if (days === null) return null;
  if (days < 0) return 'overdue';
  if (days <= 2) return 'critical';
  if (days <= 7) return 'warning';
  return 'normal';
}

// Truncate text
export function truncateText(text, maxLength = 100) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

// Validate SEBI registration number
export function validateSebiNumber(sebiNumber) {
  const regex = /^INZ\d{9}$/;
  return regex.test(sebiNumber);
}

// Generate initials from name
export function getInitials(name) {
  if (!name) return '';
  return name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
}
