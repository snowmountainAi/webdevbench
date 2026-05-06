import { ROUTES } from "@/constants";

/**
 * Returns the dashboard route for a given user role
 */
export function getRoleDashboard(role: string): string {
  switch (role) {
    case "superadmin":
      return ROUTES.ADMIN_DASHBOARD;
    case "teacher":
      return ROUTES.TEACHER_DASHBOARD;
    case "student":
      return ROUTES.STUDENT_DASHBOARD;
    case "parent":
      return ROUTES.PARENT_DASHBOARD;
    default:
      return ROUTES.HOME;
  }
}
