import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleDisplayName, hasPermission } from '../lib/utils';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu';
import { 
  Shield, LayoutDashboard, Briefcase, FileSearch, 
  Settings, LogOut, Menu, X, Coins, ChevronDown
} from 'lucide-react';
import { cn } from '../lib/utils';

export function DashboardLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, workspace, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/cases', label: 'Cases', icon: Briefcase },
    { 
      path: '/audit', 
      label: 'Audit Trail', 
      icon: FileSearch,
      roles: ['firm_admin', 'compliance_officer']
    },
    { 
      path: '/settings', 
      label: 'Settings', 
      icon: Settings,
      roles: ['firm_admin']
    }
  ];

  const filteredNavItems = navItems.filter(item => {
    if (!item.roles) return true;
    return hasPermission(user?.role, item.roles);
  });

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="sidebar hidden md:flex flex-col">
        <div className="p-4 border-b border-slate-800">
          <Link to="/dashboard" className="flex items-center gap-2">
            <Shield className="h-8 w-8 text-white" />
            <span className="text-xl font-bold" style={{ fontFamily: 'Chivo' }}>VettAI</span>
          </Link>
        </div>
        
        <nav className="flex-1 p-4 space-y-1">
          {filteredNavItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'sidebar-link',
                location.pathname.startsWith(item.path) && 'active'
              )}
              data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Credits Display */}
        <div className="p-4 border-t border-slate-800">
          <div className="bg-slate-800 rounded-md p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-slate-400">Credits</span>
              <Coins className="h-4 w-4 text-amber-400" />
            </div>
            <p className="text-2xl font-bold text-white">{workspace?.credits || 0}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fixed inset-0 bg-slate-900/80" onClick={() => setMobileMenuOpen(false)} />
          <aside className="sidebar fixed left-0 top-0 h-full w-64 z-50">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <Link to="/dashboard" className="flex items-center gap-2">
                <Shield className="h-8 w-8 text-white" />
                <span className="text-xl font-bold" style={{ fontFamily: 'Chivo' }}>VettAI</span>
              </Link>
              <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-5 w-5 text-white" />
              </Button>
            </div>
            
            <nav className="flex-1 p-4 space-y-1">
              {filteredNavItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'sidebar-link',
                    location.pathname.startsWith(item.path) && 'active'
                  )}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <item.icon className="h-5 w-5" />
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="p-4 border-t border-slate-800">
              <div className="bg-slate-800 rounded-md p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-slate-400">Credits</span>
                  <Coins className="h-4 w-4 text-amber-400" />
                </div>
                <p className="text-2xl font-bold text-white">{workspace?.credits || 0}</p>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              className="md:hidden"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden md:block">
              <p className="text-sm text-slate-500">{workspace?.firm_name}</p>
            </div>
          </div>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2" data-testid="user-menu-btn">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.picture} />
                  <AvatarFallback>{user?.name?.charAt(0) || 'U'}</AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline text-sm font-medium">{user?.name}</span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div>
                  <p className="font-medium">{user?.name}</p>
                  <p className="text-xs text-slate-500">{user?.email}</p>
                  <p className="text-xs text-slate-400 mt-1">{getRoleDisplayName(user?.role)}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/settings')} data-testid="menu-settings">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-red-600" data-testid="menu-logout">
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
