// src/App.tsx

import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "@/auth";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ROUTES } from "@/constants";
import { LandingPage } from "@/pages/LandingPage";
import { WaitingRoom } from "@/pages/WaitingRoom";
import { AppShell } from "@/components/layout/AppShell";
import { ProtectedRoute } from "@/lib/auth/guards";
import { AppDashboard } from "@/pages/app/Dashboard";
import { Profile } from "@/pages/app/Profile";
import { Users } from "@/pages/app/Users";
import { PlaceholderPage } from "@/pages/app/PlaceholderPage";
import { SubjectManagement } from "@/pages/app/SubjectManagement";
import { RoomManagement } from "@/pages/app/RoomManagement";
import { BatchManagement } from "@/pages/app/BatchManagement";
import { BatchDetail } from "@/pages/app/BatchDetail";
import { Schedule } from "@/pages/app/Schedule";
import { AttendanceMarking } from "@/pages/app/AttendanceMarking";
import { AttendanceAdmin } from "@/pages/app/AttendanceAdmin";
import { MyAttendance } from "@/pages/app/MyAttendance";
import { ChildAttendance } from "@/pages/app/ChildAttendance";
import { TestsPage } from "@/pages/app/TestsPage";
import { ScoreEntryPage } from "@/pages/app/ScoreEntryPage";
import { PerformancePage } from "@/pages/app/PerformancePage";
import FeesPage from "@/pages/app/FeesPage";
import MaterialsPage from "@/pages/app/MaterialsPage";
import MessagesPage from "@/pages/app/MessagesPage";
import NotificationsPage from "@/pages/app/NotificationsPage";

// Icons for placeholder pages
import {
	Calendar,
	ClipboardCheck,
	FileText,
	BookOpen,
	MessageSquare,
	Bell,
	ClipboardList,
	Building2,
	Settings,
} from "lucide-react";

/**
 * Main App Component
 */
function App() {
	const { triggerSignIn, authState, isAuthenticated, clearError } = useAuth();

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
			<Routes>
				{/* Landing */}
				<Route
					path={ROUTES.HOME}
					element={
						isAuthenticated ? (
							<Navigate to={ROUTES.DASHBOARD} replace />
						) : (
							<LandingPage onSignIn={triggerSignIn} />
						)
					}
				/>

				{/* Waiting Room (standalone, no AppShell) */}
				<Route path={ROUTES.WAITING_ROOM} element={<WaitingRoom />} />

				{/* App Shell - all authenticated routes */}
				<Route path={ROUTES.APP} element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
					{/* Dashboard - all roles */}
					<Route index element={<Navigate to={ROUTES.DASHBOARD} replace />} />
					<Route path="dashboard" element={<AppDashboard />} />

					{/* Profile - all roles */}
					<Route path="profile" element={<Profile />} />

					{/* Users - admin/superadmin only */}
					<Route
						path="users"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin"]}>
								<Users />
							</ProtectedRoute>
						}
					/>

					{/* Branches - admin/superadmin */}
					<Route
						path="branches"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin"]}>
								<PlaceholderPage title="Branches" icon={Building2} />
							</ProtectedRoute>
						}
					/>

					{/* Subjects - admin/superadmin */}
					<Route
						path="subjects"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin"]}>
								<SubjectManagement />
							</ProtectedRoute>
						}
					/>

					{/* Rooms - admin/superadmin */}
					<Route
						path="rooms"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin"]}>
								<RoomManagement />
							</ProtectedRoute>
						}
					/>

					{/* Batches - admin/superadmin/teacher */}
					<Route
						path="batches"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher"]}>
								<BatchManagement />
							</ProtectedRoute>
						}
					/>

					{/* Batch Detail */}
					<Route
						path="batches/:id"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher"]}>
								<BatchDetail />
							</ProtectedRoute>
						}
					/>

					{/* Schedule - admin, teacher, student */}
					<Route
						path="schedule"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher", "student"]}>
								<Schedule />
							</ProtectedRoute>
						}
					/>

					{/* Attendance - admin view */}
					<Route
						path="attendance"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin"]}>
								<AttendanceAdmin />
							</ProtectedRoute>
						}
					/>

					{/* Attendance Marking - teacher, admin */}
					<Route
						path="attendance/mark"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher"]}>
								<AttendanceMarking />
							</ProtectedRoute>
						}
					/>

					{/* My Attendance - student */}
					<Route
						path="my-attendance"
						element={
							<ProtectedRoute allowedRoles={["student"]}>
								<MyAttendance />
							</ProtectedRoute>
						}
					/>

					{/* Child Attendance - parent */}
					<Route
						path="child-attendance"
						element={
							<ProtectedRoute allowedRoles={["parent"]}>
								<ChildAttendance />
							</ProtectedRoute>
						}
					/>

					{/* Tests - admin, teacher, student, parent */}
					<Route
						path="tests"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher", "student", "parent"]}>
								<TestsPage />
							</ProtectedRoute>
						}
					/>

					{/* Score Entry/View */}
					<Route
						path="tests/:testId/scores"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher", "student", "parent"]}>
								<ScoreEntryPage />
							</ProtectedRoute>
						}
					/>

					{/* Performance Analytics */}
					<Route
						path="performance"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher", "student", "parent"]}>
								<PerformancePage />
							</ProtectedRoute>
						}
					/>

					{/* Fees - admin, parent, student */}
					<Route
						path="fees"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "parent", "student"]}>
								<FeesPage />
							</ProtectedRoute>
						}
					/>

					{/* Materials - admin, teacher, student */}
					<Route
						path="materials"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher", "student"]}>
								<MaterialsPage />
							</ProtectedRoute>
						}
					/>

					{/* Messages - admin, teacher, parent */}
					<Route
						path="messages"
						element={
							<ProtectedRoute allowedRoles={["superadmin", "admin", "teacher", "parent"]}>
								<MessagesPage />
							</ProtectedRoute>
						}
					/>

					{/* Notifications - all roles */}
					<Route path="notifications" element={<NotificationsPage />} />

					{/* Assignments - student only */}
					<Route
						path="assignments"
						element={
							<ProtectedRoute allowedRoles={["student"]}>
								<PlaceholderPage title="Assignments" icon={ClipboardList} />
							</ProtectedRoute>
						}
					/>

					{/* Settings - all roles */}
					<Route path="settings" element={<PlaceholderPage title="Settings" icon={Settings} />} />
				</Route>

				{/* Catch-all */}
				<Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
			</Routes>
		</>
	);
}

export default App;

