import { useState } from 'react';
import { Link2, AlertCircle, Check, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { setApiUrlOverride } from '../services/api';
import { useApp } from '../context/AppContext';

export default function SetupBanner() {
  const { apiConfigured, apiError, refreshAll, showToast, user } = useApp();
  const [urlInput, setUrlInput] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  if (apiConfigured && !apiError) return null;

  const handleQuickConnect = async (e) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned.startsWith('https://script.google.com/')) {
      showToast('Please enter a valid Google Apps Script Web App URL (https://script.google.com/...)', 'error');
      return;
    }
    setSaving(true);
    setApiUrlOverride(cleaned);
    await refreshAll();
    setSaving(false);
  };

  return (
    <div className="mb-6 rounded-2xl border border-[#8B5CF6]/40 bg-gradient-to-r from-[#8B5CF6]/10 via-[#151521] to-[#6D28D9]/10 p-5 shadow-violetGlow">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 flex items-center justify-center shrink-0">
            {apiError ? (
              <AlertCircle className="w-5 h-5 text-[#F87171]" />
            ) : (
              <Link2 className="w-5 h-5 text-[#A78BFA]" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {apiError ? 'Backend Connection Issue' : 'Connect Your Google Sheets Backend'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A1A1AA] mt-1 max-w-2xl leading-relaxed">
              {apiError
                ? apiError
                : 'Deploy backend/Code.gs as a Google Apps Script Web App and paste your /exec URL below (or set VITE_APPS_SCRIPT_URL in .env).'}
            </p>
          </div>
        </div>

        <form onSubmit={handleQuickConnect} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full sm:w-72 px-3.5 py-2 rounded-xl bg-white dark:bg-[#08080D] border border-slate-200 dark:border-[#292638] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white transition-colors flex items-center justify-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            {saving ? 'Connecting...' : 'Connect'}
          </button>
          {user && (
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="px-3.5 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-[#292638] text-slate-600 dark:text-[#A1A1AA] hover:text-white hover:bg-[#1C1B2B] transition-colors flex items-center justify-center gap-1"
            >
              Guide <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
