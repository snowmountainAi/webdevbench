import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Home, Ticket, Clock, UserCircle, LogOut } from 'lucide-react';

const TechnicianLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Home', icon: Home, path: '/technician' },
    { label: 'Tickets', icon: Ticket, path: '/technician/tickets' },
  ];

  const isActive = (path) => {
    if (path === '/technician') return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-slate-900 text-white z-40 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="font-bold text-lg font-['Manrope']">FieldOps</span>
          <span className="text-xs bg-amber-500 text-black px-1.5 py-0.5 rounded font-semibold">Pro</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-300">{user?.name}</span>
          <button
            onClick={handleLogout}
            className="p-2 hover:bg-slate-800 rounded-lg"
            data-testid="tech-logout-btn"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="pt-16 px-4">
        <div className="animate-fade-in-up">
          {children}
        </div>
      </main>

      {/* Bottom Navigation */}
      <nav className="mobile-nav" data-testid="tech-bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-1 px-4 py-1 ${
                active ? 'text-amber-500' : 'text-slate-500'
              }`}
              data-testid={`tech-nav-${item.label.toLowerCase()}`}
            >
              <Icon className={`h-6 w-6 ${active ? 'text-amber-500' : ''}`} />
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={handleLogout}
          className="flex flex-col items-center gap-1 px-4 py-1 text-slate-500"
          data-testid="tech-nav-logout"
        >
          <LogOut className="h-6 w-6" />
          <span className="text-xs font-medium">Logout</span>
        </button>
      </nav>
    </div>
  );
};

export default TechnicianLayout;
