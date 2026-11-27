import { useState, useEffect, useCallback, useMemo } from 'react';
import { PiggyBank, AlertTriangle, CheckCircle2, Save, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatCurrency, formatCompactCurrency } from '../utils/formatters';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function Budgets() {
  const { categories, settings, apiConfigured, showToast, refreshAll } = useApp();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [budgetData, setBudgetData] = useState(null);
  const [overallInput, setOverallInput] = useState('');
  const [categoryInputs, setCategoryInputs] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const currency = settings.currency || 'INR';
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'Expense'),
    [categories]
  );

  const loadBudgets = useCallback(async () => {
    if (!apiConfigured) return;
    setLoading(true);
    try {
      const res = await api.getBudgets(month, year);
      setBudgetData(res);
      setOverallInput(res?.overallBudget ? String(res.overallBudget.budgetAmount) : '');
      const catMap = {};
      (res?.categoryBudgets || []).forEach((b) => {
        catMap[b.category] = String(b.budgetAmount);
      });
      setCategoryInputs(catMap);
    } catch (err) {
      showToast(err.message || 'Failed to load budgets', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiConfigured, month, year, showToast]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const budgetsPayload = [];
      if (overallInput !== '') {
        budgetsPayload.push({
          category: 'OVERALL',
          budgetAmount: Math.max(0, Number(overallInput) || 0),
        });
      }
      expenseCategories.forEach((cat) => {
        const val = categoryInputs[cat.categoryName];
        if (val !== undefined && val !== '') {
          budgetsPayload.push({
            category: cat.categoryName,
            budgetAmount: Math.max(0, Number(val) || 0),
          });
        }
      });

      await api.saveBudget({ month, year, budgets: budgetsPayload });
      showToast('Budgets saved to Google Sheets', 'success');
      await Promise.all([loadBudgets(), refreshAll()]);
    } catch (err) {
      showToast(err.message || 'Failed to save budgets', 'error');
    } finally {
      setSaving(false);
    }
  };

  const overall = budgetData?.overallBudget;
  const spentByCategory = budgetData?.spentByCategory || {};

  const chartData = useMemo(() => {
    return expenseCategories
      .map((c) => {
        const planned = Number(categoryInputs[c.categoryName]) || 0;
        const actual = spentByCategory[c.categoryName] || 0;
        return {
          category: c.categoryName,
          Planned: planned,
          Actual: actual,
        };
      })
      .filter((row) => row.Planned > 0 || row.Actual > 0);
  }, [expenseCategories, categoryInputs, spentByCategory]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Budgets
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#A1A1AA] mt-0.5">
            Set monthly spending limits and monitor category utilization
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#151521] border border-slate-200 dark:border-[#292638] text-xs font-medium"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#151521] border border-slate-200 dark:border-[#292638] text-xs font-medium"
          >
            {[year - 1, year, year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* Overall Monthly Budget Card */}
        <div className="surface-card p-6 dark:bg-[#151521] dark:border-[#292638]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6]">
                <PiggyBank className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-semibold">Overall Monthly Budget</h2>
                <p className="text-xs text-slate-500 dark:text-[#71717A]">
                  {MONTHS[month - 1]} {year} total spending cap
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-xs text-slate-500 dark:text-[#A1A1AA]">
                Limit ({settings.currencySymbol || '₹'}):
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={overallInput}
                onChange={(e) => setOverallInput(e.target.value)}
                placeholder="e.g. 50000"
                className="w-40 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm font-semibold focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          {overall && overall.budgetAmount > 0 && (
            <div className="mt-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Spent: <strong>{formatCurrency(overall.spentAmount, currency)}</strong> of{' '}
                  <strong>{formatCurrency(overall.budgetAmount, currency)}</strong>
                </span>
                <span
                  className={`font-bold px-2.5 py-0.5 rounded-full ${
                    overall.status === 'exceeded'
                      ? 'bg-[#F87171]/15 text-[#F87171]'
                      : overall.status === 'warning'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-[#22C55E]/15 text-[#22C55E]'
                  }`}
                >
                  {overall.utilizationPercent}% used
                </span>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-[#101019] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    overall.status === 'exceeded'
                      ? 'bg-[#F87171]'
                      : overall.status === 'warning'
                      ? 'bg-amber-400'
                      : 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA]'
                  }`}
                  style={{ width: `${Math.min(100, overall.utilizationPercent)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                <span>
                  {overall.remainingAmount >= 0
                    ? `${formatCurrency(overall.remainingAmount, currency)} remaining`
                    : `${formatCurrency(Math.abs(overall.remainingAmount), currency)} over budget`}
                </span>
                {overall.status === 'exceeded' ? (
                  <span className="text-[#F87171] flex items-center gap-1 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" /> Budget exceeded
                  </span>
                ) : overall.status === 'warning' ? (
                  <span className="text-amber-400 flex items-center gap-1 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" /> Exceeded 80% threshold
                  </span>
                ) : (
                  <span className="text-[#22C55E] flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> On track
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Planned vs Actual Chart */}
        {chartData.length > 0 && (
          <div className="surface-card p-6 dark:bg-[#151521] dark:border-[#292638]">
            <h2 className="text-base font-semibold mb-1">Planned vs Actual Spending</h2>
            <p className="text-xs text-slate-500 dark:text-[#71717A] mb-5">
              Category budget comparison for {MONTHS[month - 1]} {year}
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292638" vertical={false} />
                  <XAxis dataKey="category" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#A1A1AA', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1C1B2B',
                      borderColor: '#292638',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(val) => formatCurrency(val, currency)}
                  />
                  <Bar dataKey="Planned" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="Actual" fill="#F87171" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Category Budgets Grid */}
        <div className="surface-card p-6 dark:bg-[#151521] dark:border-[#292638]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold">Category Budgets</h2>
              <p className="text-xs text-slate-500 dark:text-[#71717A]">
                Set individual limits per expense category
              </p>
            </div>
            <button
              type="submit"
              disabled={saving || loading}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white shadow-violetGlow hover:opacity-95 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Budgets
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {expenseCategories.map((cat) => {
              const limitVal = Number(categoryInputs[cat.categoryName]) || 0;
              const spent = spentByCategory[cat.categoryName] || 0;
              const pct = limitVal > 0 ? Math.round((spent / limitVal) * 1000) / 10 : 0;
              const isExceeded = limitVal > 0 && pct >= 100;
              const isWarning = limitVal > 0 && pct >= 80 && pct < 100;

              return (
                <div
                  key={cat.categoryId}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#8B5CF6' }}
                      />
                      <span className="text-sm font-semibold truncate">{cat.categoryName}</span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={categoryInputs[cat.categoryName] ?? ''}
                      onChange={(e) =>
                        setCategoryInputs((prev) => ({
                          ...prev,
                          [cat.categoryName]: e.target.value,
                        }))
                      }
                      placeholder="Set limit"
                      className="w-28 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#151521] border border-slate-200 dark:border-[#292638] text-xs font-semibold text-right focus:outline-none focus:border-[#8B5CF6]"
                    />
                  </div>

                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#1C1B2B] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isExceeded
                          ? 'bg-[#F87171]'
                          : isWarning
                          ? 'bg-amber-400'
                          : 'bg-[#8B5CF6]'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A1A1AA]">
                    <span>Spent: {formatCurrency(spent, currency)}</span>
                    <span>
                      {limitVal > 0
                        ? `${pct}% • ${
                            limitVal - spent >= 0
                              ? `${formatCurrency(limitVal - spent, currency)} left`
                              : `${formatCurrency(spent - limitVal, currency)} over`
                          }`
                        : 'No limit set'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </form>
    </div>
  );
}
