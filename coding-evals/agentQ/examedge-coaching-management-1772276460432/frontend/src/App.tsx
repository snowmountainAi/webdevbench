// src/App.tsx

import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth/index.tsx";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ROUTES } from "@/constants";
import { LandingPage } from "@/pages/LandingPage";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { getRoleDashboard } from "@/components/getRoleDashboard";

// ═══════════════════════════════════════════════════════════════════════════════
// Lazy imports
// ═══════════════════════════════════════════════════════════════════════════════

const WaitingRoom = lazy(() => import("@/pages/WaitingRoom"));
const ComingSoon = lazy(() => import("@/pages/ComingSoon"));

// Admin pages
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const UserManagement = lazy(() => import("@/pages/admin/UserManagement"));
const BatchManagement = lazy(() => import("@/pages/admin/BatchManagement"));
const AdminAttendance = lazy(() => import("@/pages/admin/AdminAttendance"));

// Teacher pages
const TeacherDashboard = lazy(() => import("@/pages/teacher/TeacherDashboard"));
const TeacherAttendance = lazy(() => import("@/pages/teacher/TeacherAttendance"));

// Student pages
const StudentDashboard = lazy(() => import("@/pages/student/StudentDashboard"));
const StudentAttendance = lazy(() => import("@/pages/student/StudentAttendance"));

// Parent pages
const ParentDashboard = lazy(() => import("@/pages/parent/ParentDashboard"));
const ParentAttendance = lazy(() => import("@/pages/parent/ParentAttendance"));
const ParentFees = lazy(() => import("@/pages/parent/Fees"));

// Assignment pages
const TeacherAssignments = lazy(() => import("@/pages/teacher/TeacherAssignments"));
const StudentAssignments = lazy(() => import("@/pages/student/StudentAssignments"));
const ParentAssignments = lazy(() => import("@/pages/parent/ParentAssignments"));

// Fee pages
const FeeDashboard = lazy(() => import("@/pages/admin/FeeDashboard"));
const FeePlans = lazy(() => import("@/pages/admin/FeePlans"));
const FeeReports = lazy(() => import("@/pages/admin/FeeReports"));
const StudentFees = lazy(() => import("@/pages/student/Fees"));
const StudentDoubts = lazy(() => import("@/pages/student/StudentDoubts"));

// Test & Score pages
const TeacherTests = lazy(() => import("@/pages/teacher/TeacherTests"));
const TeacherScoreEntry = lazy(() => import("@/pages/teacher/TeacherScoreEntry"));
const TeacherDoubts = lazy(() => import("@/pages/teacher/TeacherDoubts"));
const StudentTests = lazy(() => import("@/pages/student/StudentTests"));
const ParentTests = lazy(() => import("@/pages/parent/ParentTests"));
const AdminTests = lazy(() => import("@/pages/admin/AdminTests"));
const AdminAnnouncements = lazy(() => import("@/pages/admin/AdminAnnouncements"));
const NotificationsPage = lazy(() => import("@/pages/NotificationsPage"));

// ═══════════════════════════════════════════════════════════════════════════════
// Loading fallback
// ═══════════════════════════════════════════════════════════════════════════════

function PageLoader() {
	return (
		<div className="flex items-center justify-center min-h-[40vh]">
			<div className="flex flex-col items-center gap-3">
				<div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg animate-pulse">
					<span className="text-sm font-black text-white">EE</span>
				</div>
				<div className="flex items-center gap-1.5">
					<div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:0ms]" />
					<div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-bounce [animation-delay:150ms]" />
					<div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:300ms]" />
				</div>
			</div>
		</div>
	);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main App Component
// ═══════════════════════════════════════════════════════════════════════════════

function App() {
	const { triggerSignIn, authState, isAuthenticated, role, clearError } = useAuth();

	// Show loading state while token is being extended
	if (authState.isLoading) {
		return <LandingPage isLoading={true} loadingMessage="Signing you in..." />;
	}

	// Show error state if authentication failed
	if (authState.error) {
		return (
			<LandingPage
				onSignIn={triggerSignIn}
				error={authState.error}
				onClearError={clearError}
			/>
		);
	}

	return (
		<>
			<ScrollToTop />
			<Suspense fallback={<PageLoader />}>
				<Routes>
					{/* Public routes */}
					<Route
						path={ROUTES.HOME}
						element={
							isAuthenticated ? (
								<Navigate to={getRoleDashboard(role)} replace />
							) : (
								<LandingPage onSignIn={triggerSignIn} />
							)
						}
					/>
					<Route path={ROUTES.WAITING_ROOM} element={<WaitingRoom />} />

					{/* Legacy /app route - redirect to role dashboard */}
					<Route
						path={ROUTES.APP}
						element={
							isAuthenticated ? (
								<Navigate to={getRoleDashboard(role)} replace />
							) : (
								<Navigate to={ROUTES.HOME} replace />
							)
						}
					/>

					{/* ══════════════ ADMIN ROUTES ══════════════ */}
					<Route element={<ProtectedRoute allowedRoles={["superadmin"]}><AppShell /></ProtectedRoute>}>
						<Route path={ROUTES.ADMIN_DASHBOARD} element={<AdminDashboard />} />
						<Route path={ROUTES.ADMIN_USER_MANAGEMENT} element={<UserManagement />} />
						<Route path={ROUTES.ADMIN_BATCH_MANAGEMENT} element={<BatchManagement />} />
						<Route path={ROUTES.ADMIN_STUDENTS} element={<ComingSoon />} />
						<Route path={ROUTES.ADMIN_TEACHERS} element={<ComingSoon />} />
						<Route path={ROUTES.ADMIN_PARENTS} element={<ComingSoon />} />
						<Route path={ROUTES.ADMIN_BRANCHES} element={<ComingSoon />} />
						<Route path={ROUTES.ADMIN_BATCHES} element={<ComingSoon />} />
						<Route path={ROUTES.ADMIN_ATTENDANCE} element={<AdminAttendance />} />
						<Route path={ROUTES.ADMIN_TESTS} element={<AdminTests />} />
						<Route path={ROUTES.ADMIN_FEES} element={<FeeDashboard />} />
						<Route path={ROUTES.ADMIN_FEE_PLANS} element={<FeePlans />} />
						<Route path={ROUTES.ADMIN_FEE_REPORTS} element={<FeeReports />} />
						<Route path={ROUTES.ADMIN_ANNOUNCEMENTS} element={<AdminAnnouncements />} />
						<Route path={ROUTES.ADMIN_SETTINGS} element={<ComingSoon />} />
						<Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
					</Route>

					{/* ══════════════ TEACHER ROUTES ══════════════ */}
					<Route element={<ProtectedRoute allowedRoles={["teacher"]}><AppShell /></ProtectedRoute>}>
						<Route path={ROUTES.TEACHER_DASHBOARD} element={<TeacherDashboard />} />
						<Route path={ROUTES.TEACHER_BATCHES} element={<ComingSoon />} />
						<Route path={ROUTES.TEACHER_ATTENDANCE} element={<TeacherAttendance />} />
						<Route path={ROUTES.TEACHER_ASSIGNMENTS} element={<TeacherAssignments />} />
						<Route path={ROUTES.TEACHER_TESTS} element={<TeacherTests />} />
						<Route path={ROUTES.TEACHER_SCORE_ENTRY} element={<TeacherScoreEntry />} />
						<Route path={ROUTES.TEACHER_DOUBTS} element={<TeacherDoubts />} />
						<Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
					</Route>

					{/* ══════════════ STUDENT ROUTES ══════════════ */}
					<Route element={<ProtectedRoute allowedRoles={["student"]}><AppShell /></ProtectedRoute>}>
						<Route path={ROUTES.STUDENT_DASHBOARD} element={<StudentDashboard />} />
						<Route path={ROUTES.STUDENT_ATTENDANCE} element={<StudentAttendance />} />
						<Route path={ROUTES.STUDENT_ASSIGNMENTS} element={<StudentAssignments />} />
						<Route path={ROUTES.STUDENT_TESTS} element={<StudentTests />} />
						<Route path={ROUTES.STUDENT_FEES} element={<StudentFees />} />
						<Route path={ROUTES.STUDENT_DOUBTS} element={<StudentDoubts />} />
						<Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
					</Route>

					{/* ══════════════ PARENT ROUTES ══════════════ */}
					<Route element={<ProtectedRoute allowedRoles={["parent"]}><AppShell /></ProtectedRoute>}>
						<Route path={ROUTES.PARENT_DASHBOARD} element={<ParentDashboard />} />
						<Route path={ROUTES.PARENT_ATTENDANCE} element={<ParentAttendance />} />
						<Route path={ROUTES.PARENT_TESTS} element={<ParentTests />} />
						<Route path={ROUTES.PARENT_ASSIGNMENTS} element={<ParentAssignments />} />
						<Route path={ROUTES.PARENT_FEES} element={<ParentFees />} />
						<Route path={ROUTES.PARENT_NOTIFICATIONS} element={<NotificationsPage />} />
						<Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
					</Route>

					{/* Legacy /dashboard redirect */}
					<Route
						path="/dashboard"
						element={
							isAuthenticated ? (
								<Navigate to={getRoleDashboard(role)} replace />
							) : (
								<Navigate to={ROUTES.HOME} replace />
							)
						}
					/>

					{/* Catch all */}
					<Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
				</Routes>
			</Suspense>
		</>
	);
}

export default App;
