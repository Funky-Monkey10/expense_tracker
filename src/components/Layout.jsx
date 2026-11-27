import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  BarChart3,
  PiggyBank,
  Tags,
  Settings,
  Search,
  Plus,
  Sun,
  Moon,
  RefreshCw,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  LogOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import SetupBanner from './SetupBanner';
import TransactionModal from './TransactionModal';
import ToastContainer from './ToastContainer';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children }) {
  const {
    theme,
    setTheme,
    sidebarCollapsed,
    toggleSidebar,
    settings,
    globalSearch,
    setGlobalSearch,
    openAddTransaction,
    refreshAll,
    loading,
    user,
    logout,
  } = useApp();

  const navigate = useNavigate();
  const location = useLocation();

  const handleGlobalSearchChange = (e) => {
    const val = e.target.value;
    setGlobalSearch(val);
    if (val.trim() && location.pathname !== '/transactions') {
      navigate('/transactions');
    }
  };

  const initials = (settings.userName || 'Alex Morgan')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#08080D] text-slate-900 dark:text-[#F8FAFC] transition-colors duration-200">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 border-r border-slate-200 dark:border-[#292638] bg-white dark:bg-[#101019] transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-[#292638]">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] flex items-center justify-center shadow-violetGlow shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                  Velora
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-widest text-[#8B5CF6]">
                  Finance OS
                </span>
              </div>
            )}
          </div>
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-[#71717A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1C1B2B] transition-colors"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#8B5CF6]/20 to-[#6D28D9]/10 text-[#8B5CF6] dark:text-[#A78BFA] border border-[#8B5CF6]/30 shadow-sm'
                    : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1C1B2B]/70 border border-transparent'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`
              }
              title={sidebarCollapsed ? label : undefined}
            >
              <Icon className="w-5 h-5 shrink-0" />
              {!sidebarCollapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Sidebar Bottom: Profile + Version */}
        <div className="p-3 border-t border-slate-200 dark:border-[#292638] space-y-2">
          <div
            className={`flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-[#151521] border border-slate-200 dark:border-[#292638] ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] flex items-center justify-center text-xs font-bold text-white shrink-0">
              {initials}
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                  {settings.userName || user?.name || 'User'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#71717A] truncate">
                  {settings.userEmail || user?.email || ''}
                </p>
              </div>
            )}
            {!sidebarCollapsed && (
              <button
                onClick={logout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#F87171] hover:bg-[#F87171]/10 transition-colors shrink-0"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
          {sidebarCollapsed && (
            <button
              onClick={logout}
              className="w-full flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-[#F87171] hover:bg-[#F87171]/10 transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
          {!sidebarCollapsed && (
            <div className="flex items-center justify-between px-2 text-[11px] text-slate-400 dark:text-[#71717A]">
              <span>Velora Cloud</span>
              <span>v1.0.0</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 pb-20 md:pb-0 ${
          sidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
        }`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-[#292638] bg-white/80 dark:bg-[#08080D]/80 backdrop-blur-md flex items-center justify-between gap-4">
          {/* Mobile Brand */}
          <div className="flex md:hidden items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-base">Velora</span>
          </div>

          {/* Global Search */}
          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={handleGlobalSearchChange}
              placeholder="Search transactions, categories, notes..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-100 dark:bg-[#151521] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6] transition-colors"
            />
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <button
              onClick={() => refreshAll()}
              disabled={loading}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-[#292638] bg-white dark:bg-[#151521] text-slate-600 dark:text-[#A1A1AA] hover:text-[#8B5CF6] dark:hover:text-white transition-colors"
              title="Sync with Google Sheets"
              aria-label="Sync data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#8B5CF6]' : ''}`} />
            </button>

            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-[#292638] bg-white dark:bg-[#151521] text-slate-600 dark:text-[#A1A1AA] hover:text-[#8B5CF6] dark:hover:text-white transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => openAddTransaction('Expense')}
              className="flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:opacity-95 text-white shadow-violetGlow transition-all"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Quick Add</span>
            </button>

            <button
              onClick={logout}
              className="md:hidden p-2.5 rounded-xl border border-slate-200 dark:border-[#292638] bg-white dark:bg-[#151521] text-slate-600 dark:text-[#A1A1AA] hover:text-[#F87171] transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <SetupBanner />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 dark:bg-[#101019]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#292638] flex items-center justify-around px-1">
        {NAV_ITEMS.slice(0, 5).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 px-2 py-1 rounded-xl text-[10px] font-medium transition-colors ${
                isActive
                  ? 'text-[#8B5CF6] dark:text-[#A78BFA]'
                  : 'text-slate-500 dark:text-[#71717A]'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </NavLink>
        ))}
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-2 py-1 rounded-xl text-[10px] font-medium transition-colors ${
              isActive
                ? 'text-[#8B5CF6] dark:text-[#A78BFA]'
                : 'text-slate-500 dark:text-[#71717A]'
            }`
          }
        >
          <Settings className="w-5 h-5" />
          <span>Settings</span>
        </NavLink>
      </nav>

      <TransactionModal />
      <ToastContainer />
    </div>
  );
}
