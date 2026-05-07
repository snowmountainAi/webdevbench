export type TicketStatus =
  | "draft"
  | "submitted"
  | "dispatched"
  | "en_route"
  | "on_site"
  | "work_in_progress"
  | "pending_parts"
  | "completed"
  | "invoiced"
  | "closed";

export type TicketPriority = "p1" | "p2" | "p3" | "p4";

/**
 * Valid state transitions for the ticket lifecycle.
 * Key = current status, Value = array of allowed next statuses.
 */
export const VALID_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  draft: ["submitted"],
  submitted: ["dispatched"],
  dispatched: ["en_route"],
  en_route: ["on_site"],
  on_site: ["work_in_progress"],
  work_in_progress: ["pending_parts", "completed"],
  pending_parts: ["work_in_progress"],
  completed: ["invoiced"],
  invoiced: ["closed"],
  closed: [],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export const STATUS_LABELS: Record<TicketStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  dispatched: "Dispatched",
  en_route: "En Route",
  on_site: "On Site",
  work_in_progress: "Work in Progress",
  pending_parts: "Pending Parts",
  completed: "Completed",
  invoiced: "Invoiced",
  closed: "Closed",
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  p1: "P1 - Critical",
  p2: "P2 - High",
  p3: "P3 - Normal",
  p4: "P4 - Low",
};

export const PRIORITY_COLORS: Record<TicketPriority, string> = {
  p1: "destructive",
  p2: "warning",
  p3: "secondary",
  p4: "muted",
};
