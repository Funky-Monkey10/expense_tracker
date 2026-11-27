import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  api,
  isApiConfigured,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
  clearAuthSession,
  setOnUnauthorized,
} from '../services/api';

const AppContext = createContext(null);

const THEME_STORAGE_KEY = 'velora_theme';
const SIDEBAR_STORAGE_KEY = 'velora_sidebar_collapsed';

export function AppProvider({ children }) {
  const [theme, setThemeState] = useState(() => localStorage.getItem(THEME_STORAGE_KEY) || 'dark');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  );

  const [user, setUser] = useState(() => (getStoredToken() ? getStoredUser() : null));
  const [apiConfigured, setApiConfigured] = useState(() => isApiConfigured());
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState({
    currency: 'INR',
    currencySymbol: '₹',
    theme: 'dark',
    userName: '',
    userEmail: '',
    defaultPaymentMethod: 'UPI',
  });

  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState([]);
  const [txnModal, setTxnModal] = useState({
    isOpen: false,
    initialType: 'Expense',
    editingTransaction: null,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openAddTransaction = useCallback((initialType = 'Expense', editingTransaction = null) => {
    setTxnModal({ isOpen: true, initialType, editingTransaction });
  }, []);

  const closeTransactionModal = useCallback(() => {
    setTxnModal({ isOpen: false, initialType: 'Expense', editingTransaction: null });
  }, []);

  const resetWorkspaceState = useCallback(() => {
    setDashboardSummary(null);
    setTransactions([]);
    setCategories([]);
    setGlobalSearch('');
    setApiError(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (isApiConfigured() && getStoredToken()) {
        await api.logout();
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAuthSession();
      setUser(null);
      resetWorkspaceState();
      showToast('Signed out', 'info');
    }
  }, [resetWorkspaceState, showToast]);

  useEffect(() => {
    setOnUnauthorized(() => {
      clearAuthSession();
      setUser(null);
      resetWorkspaceState();
    });
  }, [resetWorkspaceState]);

  const refreshAll = useCallback(
    async (months = 6) => {
      const configured = isApiConfigured();
      setApiConfigured(configured);
      if (!configured || !getStoredToken()) {
        setApiError(null);
        return;
      }
      setLoading(true);
      setApiError(null);
      try {
        const [summaryData, txnsData, catsData] = await Promise.all([
          api.getDashboardSummary(months),
          api.getTransactions({ sortBy: 'newest' }),
          api.getCategories(),
        ]);
        setDashboardSummary(summaryData);
        setTransactions(txnsData?.items || []);
        setCategories(Array.isArray(catsData) ? catsData : []);
        if (summaryData?.settings) {
          setSettings((prev) => ({ ...prev, ...summaryData.settings }));
        }
      } catch (err) {
        setApiError(err.message || 'Failed to connect to Google Apps Script backend.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const login = useCallback(
    async (email, password) => {
      const res = await api.login({ email, password });
      saveAuthSession(res.token, res.user);
      setUser(res.user);
      setSettings((prev) => ({
        ...prev,
        userName: res.user.name,
        userEmail: res.user.email,
      }));
      await refreshAll(6);
      return res.user;
    },
    [refreshAll]
  );

  const register = useCallback(
    async (name, email, password) => {
      const res = await api.register({ name, email, password });
      saveAuthSession(res.token, res.user);
      setUser(res.user);
      setSettings((prev) => ({
        ...prev,
        userName: res.user.name,
        userEmail: res.user.email,
      }));
      await refreshAll(6);
      return res.user;
    },
    [refreshAll]
  );

  useEffect(() => {
    if (user) {
      refreshAll(6);
    }
  }, [user, refreshAll]);

  const value = {
    user,
    login,
    register,
    logout,
    theme,
    setTheme,
    sidebarCollapsed,
    toggleSidebar,
    apiConfigured,
    setApiConfigured,
    loading,
    apiError,
    dashboardSummary,
    transactions,
    categories,
    settings,
    setSettings,
    globalSearch,
    setGlobalSearch,
    toasts,
    showToast,
    dismissToast,
    txnModal,
    openAddTransaction,
    closeTransactionModal,
    refreshAll,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
