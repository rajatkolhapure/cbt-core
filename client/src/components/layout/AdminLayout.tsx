import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  LayoutDashboard,
  HelpCircle,
  FileSpreadsheet,
  Users,
  BarChart3,
  ShieldAlert,
  LogOut,
  GraduationCap,
  Radio,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cbt_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('cbt_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('cbt_theme', 'light');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  const openDrawer = useCallback(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog?.open) return;
    if (!scroller) {
      dialog.close();
      setIsDrawerOpen(false);
      return;
    }
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const dialog = drawerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !sheet) return;

    const visibleThreshold = Math.max(0.001, 1 / Math.max(window.innerWidth, 320));
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
          setIsDrawerOpen(false);
        } else if (entry.intersectionRatio >= 0.99 && dialog.open) {
          setIsDrawerOpen(true);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const handleCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      } else {
        setIsDrawerOpen(false);
      }
    };
    dialog.addEventListener('cancel', handleCancel);

    return () => {
      observer.disconnect();
      dialog.removeEventListener('cancel', handleCancel);
    };
  }, [closeDrawer]);

  // Close mobile drawer on route navigation
  useEffect(() => {
    if (drawerRef.current?.open) {
      drawerRef.current.close();
      setIsDrawerOpen(false);
    }
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Dashboard', path: '/admin', icon: LayoutDashboard },
    { label: 'Live Monitoring', path: '/admin/live', icon: Radio, isLive: true },
    { label: 'Question Bank', path: '/admin/questions', icon: HelpCircle },
    { label: 'Exam Builder', path: '/admin/exams', icon: FileSpreadsheet },
    { label: 'Students', path: '/admin/students', icon: Users },
    { label: 'Assign Test', path: '/admin/assign-test', icon: FileSpreadsheet },
    { label: 'Results & Analytics', path: '/admin/results', icon: BarChart3 },
    { label: 'Integrity Logs', path: '/admin/integrity', icon: ShieldAlert },
  ];

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-150 ${
        theme === 'dark'
          ? 'bg-[#0E1117] text-[#E6E8EC] selection:bg-[#C88A2D] selection:text-[#0E1117]'
          : 'bg-[#FBF9F5] text-[#1C1D21] selection:bg-[#1A2B4C] selection:text-[#FBF9F5]'
      }`}
    >
      {/* Top Academic Masthead */}
      <header className="bg-[#1A2B4C] text-[#FBF9F5] border-b border-[#1C1D21] sticky top-0 z-50 shadow-tactile">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open navigation menu"
              aria-expanded={isDrawerOpen}
              aria-controls="admin-mobile-drawer"
              className="md:hidden inline-flex items-center justify-center min-h-11 min-w-11 -ml-1.5 bg-[#121F38] hover:bg-[#1E2E4A] text-[#C88A2D] hover:text-white border border-[#2E323B] transition btn-tactile shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="w-9 h-9 bg-[#C88A2D] text-[#1C1D21] border border-[#1C1D21] flex items-center justify-center font-bold shadow-xs shrink-0">
              <GraduationCap className="w-5 h-5 text-[#1C1D21]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="font-serif font-bold text-sm sm:text-lg tracking-tight text-white truncate block">
                CBT Control Administration
              </span>
              <span className="hidden md:inline-block ml-2 font-mono text-[10px] uppercase bg-[#121F38] text-[#C88A2D] px-2 py-0.5 border border-[#2E323B]">
                Chief Proctor Console
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-white font-serif">{user?.name || 'Rajat Kolhapure'}</div>
              <div className="text-[10px] text-[#C88A2D] font-mono">{user?.email}</div>
            </div>

            {/* Subtle Dark/Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-center space-x-1.5 min-h-10 min-w-10 sm:min-h-0 sm:min-w-0 bg-[#121F38] hover:bg-[#1E2E4A] text-[#C88A2D] hover:text-[#FBF9F5] text-xs font-mono px-2.5 py-1.5 border border-[#2E323B] transition btn-tactile cursor-pointer"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#C88A2D]" aria-hidden="true" />
                  <span className="hidden sm:inline text-[11px] font-mono">LIGHT</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#C88A2D]" aria-hidden="true" />
                  <span className="hidden sm:inline text-[11px] font-mono">DARK</span>
                </>
              )}
            </button>

            <button
              onClick={handleLogout}
              aria-label="Sign Out"
              className="flex items-center justify-center space-x-1.5 min-h-10 min-w-10 sm:min-h-0 sm:min-w-0 bg-[#121F38] hover:bg-[#A83232] text-white text-xs font-mono px-2.5 sm:px-3 py-1.5 border border-[#2E323B] transition btn-tactile cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">LOGOUT</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        id="admin-mobile-drawer"
        aria-label="Admin navigation"
        className="admin-drawer md:hidden"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="admin-drawer-scroller">
          <nav
            ref={sheetRef}
            aria-label="Admin sections"
            className={`admin-drawer-sheet border-r shadow-tactile-lg ${
              theme === 'dark'
                ? 'bg-[#161B22] text-[#E6E8EC] border-[#2E323B]'
                : 'bg-[#FBF9F5] text-[#1C1D21] border-[#1C1D21]'
            }`}
          >
            <div className="bg-[#1A2B4C] text-[#FBF9F5] px-4 py-3.5 border-b border-[#1C1D21] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 bg-[#C88A2D] text-[#1C1D21] border border-[#1C1D21] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="font-serif font-bold text-sm text-white truncate">
                    {user?.name || 'Admin Console'}
                  </div>
                  <div className="font-mono text-[10px] text-[#C88A2D] truncate">
                    {user?.email || 'Chief Proctor'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                autoFocus
                aria-label="Close navigation menu"
                className="inline-flex items-center justify-center min-h-11 min-w-11 -mr-1.5 bg-[#121F38] hover:bg-[#1E2E4A] text-white border border-[#2E323B] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3 space-y-1.5 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.path === '/admin'
                    ? location.pathname === '/admin'
                    : location.pathname.startsWith(item.path);

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => closeDrawer()}
                    className={`flex items-center justify-between min-h-11 px-3 py-2.5 text-xs font-mono uppercase tracking-wider transition-colors ${
                      isActive
                        ? 'bg-[#1A2B4C] text-[#FBF9F5] font-bold border border-[#C88A2D]/60 shadow-xs'
                        : theme === 'dark'
                          ? 'text-[#E6E8EC] hover:bg-[#21262D]'
                          : 'text-[#1C1D21] hover:bg-[#F4EFEA]'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-[#C88A2D]' : 'text-[#8E929E]'}`} aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                    {item.isLive && (
                      <span className="flex h-2 w-2 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full bg-[#236B47] opacity-75"></span>
                        <span className="relative inline-flex h-2 w-2 bg-[#236B47]"></span>
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div
              className={`p-3 border-t ${
                theme === 'dark' ? 'border-[#2E323B]' : 'border-[#DCD6CD]'
              }`}
            >
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-11 flex items-center justify-center gap-2 bg-[#A83232] hover:bg-[#8E2828] text-white text-xs font-mono font-bold uppercase tracking-wider border border-[#1C1D21] btn-tactile"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </nav>
        </div>
      </dialog>

      {/* Main Container */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex gap-6">
        {/* Navigation Sidebar */}
        <aside className="w-56 shrink-0 hidden md:block">
          <nav
            className={`border shadow-tactile p-2 space-y-1 transition-colors duration-150 ${
              theme === 'dark' ? 'bg-[#161B22] border-[#2E323B]' : 'bg-white border-[#1C1D21]'
            }`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === '/admin'
                  ? location.pathname === '/admin'
                  : location.pathname.startsWith(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center justify-between px-3 py-2.5 text-xs font-mono uppercase tracking-wider transition-colors duration-160 ease-out ${
                    isActive
                      ? theme === 'dark'
                        ? 'bg-[#1A2B4C] text-[#FBF9F5] font-bold border border-[#C88A2D]/50 shadow-xs'
                        : 'bg-[#1A2B4C] text-[#FBF9F5] font-bold border border-[#1C1D21] shadow-xs'
                      : theme === 'dark'
                        ? 'text-[#8E929E] hover:bg-[#21262D] hover:text-[#FBF9F5]'
                        : 'text-[#575A65] hover:bg-[#F4EFEA] hover:text-[#1C1D21]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-[#C88A2D]' : 'text-[#8E929E]'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.isLive && (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full bg-[#236B47] opacity-75"></span>
                      <span className="relative inline-flex h-2 w-2 bg-[#236B47]"></span>
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Dynamic Content Outlet */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
