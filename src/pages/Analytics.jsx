import { useState, useEffect, useCallback } from 'react';
import {
  Download,
  TrendingUp,
  TrendingDown,
  Wallet,
  Percent,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatCurrency, formatCompactCurrency, exportToCsv } from '../utils/formatters';
import { DashboardSkeleton } from '../components/Skeleton';

const RANGE_OPTIONS = [
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'last_6_months', label: 'Last 6 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom' },
];

export default function Analytics() {
  const { apiConfigured, settings, showToast, transactions } = useApp();
  const [range, setRange] = useState('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const currency = settings.currency || 'INR';

  const fetchAnalytics = useCallback(async () => {
    if (!apiConfigured) return;
    if (range === 'custom' && (!customStart || !customEnd)) return;
    setLoading(true);
    try {
      const res = await api.getAnalytics({
        range,
        startDate: range === 'custom' ? customStart : undefined,
        endDate: range === 'custom' ? customEnd : undefined,
      });
      setData(res);
    } catch (err) {
      showToast(err.message || 'Failed to load analytics', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiConfigured, range, customStart, customEnd, showToast]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExportReport = () => {
    if (!data) {
      showToast('No analytics data to export', 'info');
      return;
    }
    const rows = (data.categoryBreakdown || []).map((c) => ({
      Category: c.category,
      Amount: c.amount,
      Percentage: `${c.percentage}%`,
      PeriodStart: data.startDate,
      PeriodEnd: data.endDate,
    }));
    const ok = exportToCsv(`velora-analytics-${range}.csv`, rows);
    if (ok) {
      showToast('Analytics report exported to CSV', 'success');
    } else {
      showToast('No category spending in this period to export', 'info');
    }
  };

  const handleExportFilteredTxns = () => {
    if (!data) return;
    const filtered = transactions.filter((t) => {
      if (data.startDate && t.date < data.startDate) return false;
      if (data.endDate && t.date > data.endDate) return false;
      return true;
    });
    const ok = exportToCsv(`velora-transactions-${range}.csv`, filtered, [
      'transactionId',
      'date',
      'title',
      'type',
      'category',
      'amount',
      'paymentMethod',
      'notes',
    ]);
    if (ok) showToast(`Exported ${filtered.length} transactions`, 'success');
    else showToast('No transactions in this period', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Analytics & Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#A1A1AA] mt-0.5">
            Cashflow trends, savings rate, and category intelligence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportFilteredTxns}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-[#292638] bg-white dark:bg-[#151521] hover:border-[#8B5CF6]/40 transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#8B5CF6]" />
            Export Transactions
          </button>
          <button
            onClick={handleExportReport}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white shadow-violetGlow hover:opacity-95 transition-all flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Report
          </button>
        </div>
      </div>

      {/* Date Range Filter Pills */}
      <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638] space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setRange(opt.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                range === opt.id
                  ? 'bg-[#8B5CF6] text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-[#101019] text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-[#292638]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-[#292638] text-xs">
            <span className="text-slate-500 dark:text-[#A1A1AA]">From:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-slate-900 dark:text-[#F8FAFC]"
            />
            <span className="text-slate-500 dark:text-[#A1A1AA]">To:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-slate-900 dark:text-[#F8FAFC]"
            />
          </div>
        )}
      </div>

      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* KPI Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                <span>Total Income</span>
                <TrendingUp className="w-4 h-4 text-[#22C55E]" />
              </div>
              <p className="text-xl font-bold mt-2 text-[#22C55E]">
                {formatCurrency(data?.totalIncome || 0, currency)}
              </p>
            </div>

            <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                <span>Total Expenses</span>
                <TrendingDown className="w-4 h-4 text-[#F87171]" />
              </div>
              <p className="text-xl font-bold mt-2 text-[#F87171]">
                {formatCurrency(data?.totalExpenses || 0, currency)}
              </p>
            </div>

            <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                <span>Net Savings</span>
                <Wallet className="w-4 h-4 text-[#8B5CF6]" />
              </div>
              <p className="text-xl font-bold mt-2 text-slate-900 dark:text-[#F8FAFC]">
                {formatCurrency(data?.totalSavings || 0, currency)}
              </p>
            </div>

            <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                <span>Savings Rate</span>
                <Percent className="w-4 h-4 text-[#A78BFA]" />
              </div>
              <p className="text-xl font-bold mt-2 text-[#A78BFA]">
                {data?.savingsRate ?? 0}%
              </p>
            </div>

            <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                <span>Avg Daily Spend</span>
                <Activity className="w-4 h-4 text-[#8B5CF6]" />
              </div>
              <p className="text-xl font-bold mt-2 text-slate-900 dark:text-[#F8FAFC]">
                {formatCurrency(data?.averageDailySpending || 0, currency)}
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Expense Trend */}
            <div className="surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
              <h2 className="text-base font-semibold mb-1">Daily Expense Trend</h2>
              <p className="text-xs text-slate-500 dark:text-[#71717A] mb-5">
                Day-by-day spending velocity
              </p>
              <div className="h-64 w-full">
                {(data?.dailyExpenseOverview || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No daily data in selected range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.dailyExpenseOverview} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="violetArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#292638" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                      <Area
                        type="monotone"
                        dataKey="expense"
                        name="Expense"
                        stroke="#8B5CF6"
                        strokeWidth={2}
                        fill="url(#violetArea)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Monthly Income vs Expense */}
            <div className="surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
              <h2 className="text-base font-semibold mb-1">Monthly Comparison</h2>
              <p className="text-xs text-slate-500 dark:text-[#71717A] mb-5">
                Income vs expense across months in range
              </p>
              <div className="h-64 w-full">
                {(data?.monthlyIncomeVsExpense || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No monthly data in selected range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthlyIncomeVsExpense} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#292638" vertical={false} />
                      <XAxis dataKey="month" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                      <Bar dataKey="income" name="Income" fill="#22C55E" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="expense" name="Expense" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Highest Spending Categories */}
          <div className="surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
            <h2 className="text-base font-semibold mb-1">Highest Spending Categories</h2>
            <p className="text-xs text-slate-500 dark:text-[#71717A] mb-5">
              Top expense drivers during {data?.startDate || 'selected'} to {data?.endDate || 'period'}
            </p>

            {(data?.categoryBreakdown || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No expense categories recorded in this period.
              </p>
            ) : (
              <div className="space-y-4">
                {data.categoryBreakdown.map((cat) => (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-[#F8FAFC]">
                        {cat.category}
                      </span>
                      <span className="text-slate-500 dark:text-[#A1A1AA]">
                        <strong className="text-slate-900 dark:text-[#F8FAFC]">
                          {formatCurrency(cat.amount, currency)}
                        </strong>{' '}
                        ({cat.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#101019] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, cat.percentage)}%`,
                          backgroundColor: cat.color || '#8B5CF6',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
