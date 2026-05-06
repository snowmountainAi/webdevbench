import { Outlet, useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
    LayoutDashboard, Users, GraduationCap, FileText, Calendar,
    Bell, LogOut, Menu, X, Trophy, ClipboardList, BarChart3,
    MessageCircle, Wallet, AlertTriangle, Languages
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '../components/ui/sheet';
import { useState } from 'react';
import '@/App.css';

const menuConfig = {
    admin: [
        { key: 'overview', icon: LayoutDashboard, label: 'overview' },
        { key: 'users', icon: Users, label: 'users' },
        { key: 'fees', icon: Wallet, label: 'fees' },
        { key: 'announcements', icon: Bell, label: 'announcements' },
        { key: 'reports', icon: FileText, label: 'reports' },
        { key: 'leaderboard', icon: Trophy, label: 'leaderboard' },
    ],
    teacher: [
        { key: 'dashboard', icon: LayoutDashboard, label: 'dashboard' },
        { key: 'attendance', icon: ClipboardList, label: 'attendance' },
        { key: 'assignments', icon: FileText, label: 'assignments' },
        { key: 'scores', icon: BarChart3, label: 'test_scores' },
        { key: 'leaderboard', icon: Trophy, label: 'leaderboard' },
    ],
    student: [
        { key: 'dashboard', icon: LayoutDashboard, label: 'dashboard' },
        { key: 'attendance', icon: ClipboardList, label: 'attendance' },
        { key: 'assignments', icon: FileText, label: 'assignments' },
        { key: 'scores', icon: BarChart3, label: 'test_scores' },
        { key: 'doubts', icon: MessageCircle, label: 'doubts' },
        { key: 'leaderboard', icon: Trophy, label: 'leaderboard' },
    ],
    parent: [
        { key: 'dashboard', icon: LayoutDashboard, label: 'dashboard' },
        { key: 'leaderboard', icon: Trophy, label: 'leaderboard' },
    ],
};

export default function Layout() {
    const { user, logout } = useAuth();
    const { t, toggleLang, lang } = useLanguage();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [mobileOpen, setMobileOpen] = useState(false);

    if (!user) return <Navigate to="/login" />;

    const role = user.role;
    const items = menuConfig[role] || [];
    const defaultSection = role === 'admin' ? 'overview' : 'dashboard';
    const activeSection = searchParams.get('section') || defaultSection;

    const navigateTo = (key) => {
        setSearchParams({ section: key });
        setMobileOpen(false);
    };

    const SidebarContent = () => (
        <div className="flex flex-col h-full">
            <div className="p-6 border-b">
                <h1 className="text-xl font-bold tracking-tight text-blue-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                    ExamEdge Academy
                </h1>
                <p className="text-xs text-slate-500 mt-1">{user.branch || 'All Branches'}</p>
            </div>
            <nav className="flex-1 p-3 space-y-1">
                {items.map((item) => (
                    <button
                        key={item.key}
                        data-testid={`nav-${item.key}`}
                        onClick={() => navigateTo(item.key)}
                        className={`sidebar-item w-full text-left ${activeSection === item.key ? 'active' : 'text-slate-600'}`}
                    >
                        <item.icon size={18} />
                        <span>{t(item.label)}</span>
                    </button>
                ))}
            </nav>
            <div className="p-4 border-t">
                <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-blue-900 flex items-center justify-center text-white text-sm font-bold">
                        {user.name?.[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{user.name}</p>
                        <p className="text-xs text-slate-500 capitalize">{user.role}</p>
                    </div>
                </div>
                <Button
                    data-testid="logout-btn"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => { logout(); navigate('/login'); }}
                >
                    <LogOut size={14} className="mr-2" /> {t('logout')}
                </Button>
            </div>
        </div>
    );

    return (
        <div className="flex h-screen bg-slate-50">
            {/* Desktop Sidebar */}
            <aside className="hidden md:flex w-64 flex-col bg-white border-r shrink-0">
                <SidebarContent />
            </aside>

            {/* Mobile Sidebar */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetContent side="left" className="w-64 p-0">
                    <SidebarContent />
                </SheetContent>
            </Sheet>

            {/* Main Area */}
            <main className="flex-1 flex flex-col overflow-hidden min-w-0">
                {/* Header */}
                <header className="h-14 border-b bg-white flex items-center justify-between px-4 md:px-6 shrink-0">
                    <div className="flex items-center gap-3">
                        <button
                            data-testid="mobile-menu-btn"
                            className="md:hidden"
                            onClick={() => setMobileOpen(true)}
                        >
                            <Menu size={20} />
                        </button>
                        <h2 className="text-lg font-semibold capitalize" style={{ fontFamily: 'Outfit, sans-serif' }}>
                            {t(items.find(i => i.key === activeSection)?.label || 'dashboard')}
                        </h2>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            data-testid="lang-toggle"
                            variant="outline"
                            size="sm"
                            onClick={toggleLang}
                            className="text-xs gap-1.5"
                        >
                            <Languages size={14} />
                            {lang === 'en' ? 'हिंदी' : 'English'}
                        </Button>
                    </div>
                </header>

                {/* Fee Due Banner */}
                {(user.role === 'student' && user.status === 'fee_due') && (
                    <div className="fee-due-banner" data-testid="fee-due-banner">
                        <AlertTriangle size={16} />
                        {t('fee_due_notice')}
                    </div>
                )}

                {/* Content */}
                <div className="flex-1 overflow-auto p-4 md:p-6">
                    <Outlet context={{ section: activeSection }} />
                </div>

                {/* Footer */}
                <footer className="border-t bg-white py-2.5 px-6 text-center shrink-0" data-testid="footer">
                    <p className="text-xs text-slate-400">{t('powered_by')}</p>
                </footer>
            </main>
        </div>
    );
}
