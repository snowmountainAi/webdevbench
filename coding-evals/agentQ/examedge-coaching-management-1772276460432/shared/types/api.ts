/**
 * Shared API types between frontend and backend
 */

/**
 * Standard error response from API endpoints
 */
export interface ApiErrorResponse {
  error: string;
}

/**
 * Standard success response wrapper
 */
export interface ApiSuccessResponse<T> {
  data: T;
}

/**
 * Pagination parameters for list endpoints
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  offset?: number;
}

/**
 * Paginated response wrapper
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/**
 * Health check response
 */
export interface HealthCheckResponse {
  status: "ok" | "error";
  timestamp?: string;
}
