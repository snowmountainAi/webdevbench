import React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";

const navItems: Record<string, { key: string; path: string }[]> = {
  admin: [
    { key: "dashboard", path: "/" },
    { key: "students", path: "/students" },
    { key: "teachers", path: "/teachers" },
    { key: "attendance", path: "/attendance" },
    { key: "assignments", path: "/assignments" },
    { key: "tests", path: "/tests" },
    { key: "fees", path: "/fees" },
    { key: "announcements", path: "/announcements" },
    { key: "leaderboard", path: "/leaderboard" },
  ],
  teacher: [
    { key: "dashboard", path: "/" },
    { key: "attendance", path: "/attendance" },
    { key: "assignments", path: "/assignments" },
    { key: "tests", path: "/tests" },
    { key: "doubts", path: "/doubts" },
    { key: "leaderboard", path: "/leaderboard" },
  ],
  student: [
    { key: "dashboard", path: "/" },
    { key: "attendance", path: "/attendance" },
    { key: "assignments", path: "/assignments" },
    { key: "tests", path: "/tests" },
    { key: "doubts", path: "/doubts" },
    { key: "leaderboard", path: "/leaderboard" },
  ],
  parent: [
    { key: "dashboard", path: "/" },
    { key: "attendance", path: "/attendance" },
    { key: "assignments", path: "/assignments" },
    { key: "tests", path: "/tests" },
    { key: "fees", path: "/fees" },
    { key: "leaderboard", path: "/leaderboard" },
  ],
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, signOut } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const items = navItems[role ?? "student"] ?? [];

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-card shadow-sm">
        <div className="container mx-auto flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-2">
            <button className="md:hidden p-2" onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" className="font-bold text-lg text-primary">ExamEdge</Link>
          </div>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {items.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  location.pathname === item.path
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="text-xs font-medium"
            >
              {lang === "en" ? "हिंदी" : "EN"}
            </Button>
            <Link to="/notifications">
              <Button variant="ghost" size="icon">
                <Bell className="h-4 w-4" />
              </Button>
            </Link>
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Mobile nav */}
        {menuOpen && (
          <nav className="md:hidden border-t bg-card px-4 pb-3">
            {items.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMenuOpen(false)}
                className={`block px-3 py-2 rounded-md text-sm font-medium ${
                  location.pathname === item.path
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1 container mx-auto px-4 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t bg-card py-4 text-center text-sm text-muted-foreground">
        {t("powered_by")}
      </footer>
    </div>
  );
};
