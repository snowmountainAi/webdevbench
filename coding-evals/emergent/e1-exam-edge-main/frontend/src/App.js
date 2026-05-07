import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { Toaster } from './components/ui/sonner';
import Layout from './components/Layout';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import StudentDashboard from './pages/StudentDashboard';
import ParentDashboard from './pages/ParentDashboard';

function ProtectedRoute() {
    const { user, loading } = useAuth();
    if (loading) return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="text-center">
                <div className="w-8 h-8 border-2 border-blue-900 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-slate-500">Loading...</p>
            </div>
        </div>
    );
    if (!user) return <Navigate to="/login" />;
    return <Outlet />;
}

function RoleRedirect() {
    const { user } = useAuth();
    if (!user) return <Navigate to="/login" />;
    return <Navigate to={`/${user.role}`} />;
}

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <LanguageProvider>
                    <Routes>
                        <Route path="/login" element={<Login />} />
                        <Route element={<ProtectedRoute />}>
                            <Route element={<Layout />}>
                                <Route path="/admin" element={<AdminDashboard />} />
                                <Route path="/teacher" element={<TeacherDashboard />} />
                                <Route path="/student" element={<StudentDashboard />} />
                                <Route path="/parent" element={<ParentDashboard />} />
                            </Route>
                        </Route>
                        <Route path="/" element={<RoleRedirect />} />
                        <Route path="*" element={<Navigate to="/login" />} />
                    </Routes>
                    <Toaster position="top-right" richColors />
                </LanguageProvider>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
