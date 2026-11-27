import { useState, useEffect } from 'react';
import {
  Save,
  Link2,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Sun,
  Moon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, getApiUrl, setApiUrlOverride } from '../services/api';
import { CURRENCY_OPTIONS, PAYMENT_METHODS, exportToCsv } from '../utils/formatters';

export default function Settings() {
  const {
    theme,
    setTheme,
    settings,
    setSettings,
    transactions,
    showToast,
    refreshAll,
  } = useApp();

  const [apiUrl, setApiUrl] = useState(() => getApiUrl());
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState(null);

  const [userName, setUserName] = useState(settings.userName || '');
  const [userEmail, setUserEmail] = useState(settings.userEmail || '');
  const [currency, setCurrency] = useState(settings.currency || 'INR');
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState(
    settings.defaultPaymentMethod || 'UPI'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUserName(settings.userName || '');
    setUserEmail(settings.userEmail || '');
    setCurrency(settings.currency || 'INR');
    setDefaultPaymentMethod(settings.defaultPaymentMethod || 'UPI');
  }, [settings]);

  const handleTestAndSaveUrl = async () => {
    const cleaned = apiUrl.trim();
    if (!cleaned.startsWith('https://script.google.com/')) {
      showToast('URL must start with https://script.google.com/', 'error');
      return;
    }
    setTestingConn(true);
    setConnStatus(null);
    setApiUrlOverride(cleaned);
    try {
      const res = await api.ping();
      setConnStatus({ ok: true, message: `Connected (v${res?.version || '1.0.0'})` });
      showToast('Connected to Google Apps Script backend', 'success');
      await refreshAll();
    } catch (err) {
      setConnStatus({ ok: false, message: err.message });
      showToast(err.message || 'Connection test failed', 'error');
    } finally {
      setTestingConn(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    const meta = CURRENCY_OPTIONS.find((c) => c.code === currency) || CURRENCY_OPTIONS[0];
    const nextSettings = {
      userName: userName.trim() || 'Alex Morgan',
      userEmail: userEmail.trim() || 'alex@velora.finance',
      currency: meta.code,
      currencySymbol: meta.symbol,
      defaultPaymentMethod,
      theme,
    };

    setSaving(true);
    try {
      const saved = await api.updateSettings(nextSettings);
      setSettings((prev) => ({ ...prev, ...(saved || nextSettings) }));
      showToast('Preferences saved to Google Sheets', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = () => {
    const ok = exportToCsv(
      `velora-full-backup-${new Date().toISOString().slice(0, 10)}.csv`,
      transactions,
      ['transactionId', 'date', 'title', 'type', 'category', 'amount', 'paymentMethod', 'notes']
    );
    if (ok) showToast(`Exported ${transactions.length} transactions`, 'success');
    else showToast('No transactions to export', 'info');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-[#A1A1AA] mt-0.5">
          Configure your Google Apps Script backend, currency, profile, and theme
        </p>
      </div>

      {/* Backend Connection Card */}
      <div className="surface-card p-6 dark:bg-[#151521] dark:border-[#292638] space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6]">
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Google Apps Script Web App URL</h2>
            <p className="text-xs text-slate-500 dark:text-[#71717A]">
              Stored locally in browser or via VITE_APPS_SCRIPT_URL in .env
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-xs font-mono focus:outline-none focus:border-[#8B5CF6]"
          />
          <button
            type="button"
            onClick={handleTestAndSaveUrl}
            disabled={testingConn}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white transition-colors flex items-center justify-center gap-2 shrink-0"
          >
            {testingConn ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Test & Connect
          </button>
        </div>

        {connStatus && (
          <p
            className={`text-xs font-medium ${
              connStatus.ok ? 'text-[#22C55E]' : 'text-[#F87171]'
            }`}
          >
            {connStatus.message}
          </p>
        )}
      </div>

      {/* Profile & Financial Preferences */}
      <form
        onSubmit={handleSavePreferences}
        className="surface-card p-6 dark:bg-[#151521] dark:border-[#292638] space-y-5"
      >
        <h2 className="text-base font-semibold">Profile & Financial Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
              Primary Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm focus:outline-none focus:border-[#8B5CF6]"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
              Default Payment Method
            </label>
            <select
              value={defaultPaymentMethod}
              onChange={(e) => setDefaultPaymentMethod(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm focus:outline-none focus:border-[#8B5CF6]"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Theme Switch */}
        <div className="pt-2 border-t border-slate-200 dark:border-[#292638] flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Interface Theme</p>
            <p className="text-xs text-slate-500 dark:text-[#71717A]">
              Black & Violet dark mode is recommended
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#101019] border border-slate-200 dark:border-[#292638]">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                theme === 'dark' ? 'bg-[#8B5CF6] text-white' : 'text-slate-500 dark:text-[#A1A1AA]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                theme === 'light' ? 'bg-[#8B5CF6] text-white' : 'text-slate-500 dark:text-[#A1A1AA]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white shadow-violetGlow hover:opacity-95 transition-all flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Data Export & Security Note */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="surface-card p-5 dark:bg-[#151521] dark:border-[#292638] space-y-3">
          <h3 className="text-sm font-semibold">Export Ledger Data</h3>
          <p className="text-xs text-slate-500 dark:text-[#A1A1AA] leading-relaxed">
            Download your complete transaction history from Google Sheets as a portable CSV file.
          </p>
          <button
            type="button"
            onClick={handleExportAll}
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-[#292638] hover:border-[#8B5CF6]/40 flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-[#8B5CF6]" />
            Download Full CSV
          </button>
        </div>

        <div className="surface-card p-5 dark:bg-[#151521] dark:border-[#292638] space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
            <span>Security & Access Model</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#A1A1AA] leading-relaxed">
            Keep your Google Sheet private (Restricted). Only the Apps Script Web App executes
            with your authorization via LockService. Never share your Sheet publicly.
          </p>
        </div>
      </div>
    </div>
  );
}
