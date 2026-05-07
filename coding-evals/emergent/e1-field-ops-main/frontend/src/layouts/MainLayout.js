import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard,
  Building2,
  Users,
  UserCircle,
  Ticket,
  Package,
  Calendar,
  FileText,
  Shield,
  ClipboardList,
  BarChart3,
  LogOut,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';

const MainLayout = ({ children }) => {
  const { user, logout, hasRole, isSuperAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      path: '/dashboard',
      roles: ['super_admin', 'org_admin', 'dispatcher', 'technician'],
    },
    {
      label: 'Organizations',
      icon: Building2,
      path: '/organizations',
      roles: ['super_admin'],
    },
    {
      label: 'Users',
      icon: Users,
      path: '/users',
      roles: ['super_admin', 'org_admin'],
    },
    {
      label: 'Clients',
      icon: UserCircle,
      path: '/clients',
      roles: ['super_admin', 'org_admin', 'dispatcher'],
    },
    {
      label: 'Tickets',
      icon: Ticket,
      path: '/tickets',
      roles: ['super_admin', 'org_admin', 'dispatcher', 'technician'],
    },
    {
      label: 'Schedule',
      icon: Calendar,
      path: '/schedule',
      roles: ['super_admin', 'org_admin', 'dispatcher'],
    },
    {
      label: 'Parts Inventory',
      icon: Package,
      path: '/parts',
      roles: ['super_admin', 'org_admin', 'dispatcher'],
    },
    {
      label: 'Invoices',
      icon: FileText,
      path: '/invoices',
      roles: ['super_admin', 'org_admin', 'dispatcher'],
    },
    {
      label: 'SLA Config',
      icon: Shield,
      path: '/sla-config',
      roles: ['super_admin', 'org_admin'],
    },
    {
      label: 'Audit Logs',
      icon: ClipboardList,
      path: '/audit-logs',
      roles: ['super_admin', 'org_admin'],
    },
    {
      label: 'Reports',
      icon: BarChart3,
      path: '/reports',
      roles: ['super_admin', 'org_admin', 'dispatcher'],
    },
  ];

  const filteredNavItems = navItems.filter((item) =>
    item.roles.some((role) => hasRole(role))
  );

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-slate-900 text-white z-40 flex items-center justify-between px-4">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 hover:bg-slate-800 rounded-lg"
          data-testid="mobile-menu-toggle"
        >
          {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        <div className="flex items-center gap-2">
          <span className="font-bold text-lg font-['Manrope']">FieldOps</span>
          <span className="text-xs bg-amber-500 text-black px-1.5 py-0.5 rounded font-semibold">Pro</span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="p-2 hover:bg-slate-800 rounded-lg" data-testid="mobile-user-menu">
              <UserCircle className="h-6 w-6" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <div className="px-2 py-1.5 text-sm font-medium">{user?.name}</div>
            <div className="px-2 py-1 text-xs text-muted-foreground">{user?.email}</div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-red-600">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full w-64 bg-slate-900 text-slate-300 z-50 transform transition-transform duration-200 ease-out
          lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo */}
        <div className="h-16 flex items-center gap-2 px-6 border-b border-slate-800">
          <span className="font-bold text-xl text-white font-['Manrope']">FieldOps</span>
          <span className="text-xs bg-amber-500 text-black px-1.5 py-0.5 rounded font-semibold">Pro</span>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1 overflow-y-auto h-[calc(100vh-8rem)]">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`sidebar-item ${active ? 'active' : ''}`}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-800">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 transition-colors" data-testid="sidebar-user-menu">
                <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-slate-900 font-semibold text-sm">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="flex-1 text-left">
                  <div className="text-sm font-medium text-white truncate">{user?.name}</div>
                  <div className="text-xs text-slate-400 truncate">{user?.roles?.join(', ')}</div>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5">
                <div className="text-sm font-medium">{user?.name}</div>
                <div className="text-xs text-muted-foreground">{user?.email}</div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="lg:ml-64 pt-16 lg:pt-0 min-h-screen">
        <div className="page-container animate-fade-in-up">
          {children}
        </div>
      </main>
    </div>
  );
};

export default MainLayout;
