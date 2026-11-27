import { useState } from 'react';
import { Sparkles, Mail, Lock, User, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import SetupBanner from '../components/SetupBanner';

export default function Auth() {
  const { login, register, showToast, apiConfigured } = useApp();
  const [mode, setMode] = useState('login'); // 'login' | 'register'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!apiConfigured) {
      setError('Please connect your Google Apps Script Web App URL above first.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Full name is required.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(name.trim(), email.trim(), password);
        showToast('Account created! Welcome to Velora.', 'success');
      } else {
        await login(email.trim(), password);
        showToast('Signed in successfully', 'success');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080D] text-[#F8FAFC] flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle Violet Ambient Glow */}
      <div className="pointer-events-none fixed top-[-180px] left-1/2 -translate-x-1/2 w-[640px] h-[360px] rounded-full bg-[#8B5CF6]/15 blur-[120px]" />

      <div className="w-full max-w-2xl z-10">
        <SetupBanner />
      </div>

      <div className="w-full max-w-md z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] flex items-center justify-center shadow-violetGlow mb-3">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Velora Finance OS</h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Private multi-user expense & budget ledger backed by Google Sheets
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl bg-[#151521] border border-[#292638] p-6 sm:p-7 shadow-card">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#101019] border border-[#292638] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'register'
                  ? 'bg-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101019] border border-[#292638] text-sm text-[#F8FAFC] placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101019] border border-[#292638] text-sm text-[#F8FAFC] placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#101019] border border-[#292638] text-sm text-[#F8FAFC] placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101019] border border-[#292638] text-sm text-[#F8FAFC] placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-[#F87171]/10 border border-[#F87171]/30 text-xs text-[#F87171]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:opacity-95 text-white shadow-violetGlow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'register' ? 'Create Separate Account' : 'Sign In'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#292638] flex items-center justify-center gap-2 text-[11px] text-[#71717A]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Each account maintains isolated transactions, budgets & categories</span>
          </div>
        </div>
      </div>
    </div>
  );
}
