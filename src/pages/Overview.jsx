import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  BarChart3,
  AlertTriangle,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import {
  formatCurrency,
  formatCompactCurrency,
  formatDate,
  getGreeting,
} from '../utils/formatters';
import { getCategoryIcon } from '../utils/icons';
import { DashboardSkeleton } from '../components/Skeleton';

function SummaryCard({ title, amount, currency, icon: Icon, delta, positiveIsGood = true, subtitle }) {
  const hasDelta = delta !== null && delta !== undefined;
  const isUp = delta > 0;
  const isGood = positiveIsGood ? isUp : !isUp;

  return (
    <div className="surface-card p-5 dark:bg-[#151521] dark:border-[#292638] hover:border-[#8B5CF6]/40 transition-all duration-200 group">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-[#A1A1AA]">
          {title}
        </span>
        <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/25 flex items-center justify-center text-[#8B5CF6] dark:text-[#A78BFA] group-hover:shadow-violetGlow transition-all">
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="mt-3">
        <p className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {formatCurrency(amount, currency)}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs">
        {hasDelta ? (
          <span
            className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full ${
              delta === 0
                ? 'bg-slate-100 dark:bg-[#1C1B2B] text-slate-500 dark:text-[#A1A1AA]'
                : isGood
                ? 'bg-[#22C55E]/15 text-[#22C55E]'
                : 'bg-[#F87171]/15 text-[#F87171]'
            }`}
          >
            {isUp ? '+' : ''}
            {delta}% vs last mo
          </span>
        ) : (
          <span className="text-slate-400 dark:text-[#71717A]">{subtitle || 'Current period'}</span>
        )}
      </div>
    </div>
  );
}

export default function Overview() {
  const {
    dashboardSummary,
    categories,
    settings,
    loading,
    apiConfigured,
    openAddTransaction,
  } = useApp();

  const navigate = useNavigate();
  const [monthsFilter, setMonthsFilter] = useState(6);
  const [chartSummary, setChartSummary] = useState(null);
  const [loadingMonths, setLoadingMonths] = useState(false);

  const currency = settings.currency || 'INR';

  useEffect(() => {
    setChartSummary(dashboardSummary);
  }, [dashboardSummary]);

  const handleMonthsChange = async (nextMonths) => {
    setMonthsFilter(nextMonths);
    if (!apiConfigured) return;
    setLoadingMonths(true);
    try {
      const data = await api.getDashboardSummary(nextMonths);
      setChartSummary(data);
    } catch {
      // Keep existing summary on transient error
    } finally {
      setLoadingMonths(false);
    }
  };

  const categoryMetaMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.categoryName] = c;
    });
    return map;
  }, [categories]);

  const todayDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (loading && !dashboardSummary) {
    return <DashboardSkeleton />;
  }

  const cards = chartSummary?.cards || {
    totalBalance: 0,
    totalIncome: 0,
    totalExpenses: 0,
    remainingMonthlyBudget: 0,
    monthlyBudget: 0,
    incomeChangePercent: null,
    expenseChangePercent: null,
    balanceChangePercent: null,
  };

  const budgetProgress = chartSummary?.budgetProgress || {
    budgetAmount: 0,
    spentAmount: 0,
    remainingAmount: 0,
    utilizationPercent: 0,
    isWarning: false,
    isExceeded: false,
  };

  const monthlyOverview = chartSummary?.monthlyOverview || [];
  const categoryBreakdown = chartSummary?.categoryBreakdown || [];
  const recentTransactions = chartSummary?.recentTransactions || [];

  return (
    <div className="space-y-6">
      {/* A. Welcome Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {getGreeting()}, {settings.userName?.split(' ')[0] || 'there'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#A1A1AA] mt-1 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#8B5CF6]" />
            {todayDisplay}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => openAddTransaction('Expense')}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:opacity-95 text-white shadow-violetGlow transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* B. Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryCard
          title="Total Balance"
          amount={cards.totalBalance}
          currency={currency}
          icon={Wallet}
          delta={cards.balanceChangePercent}
          positiveIsGood={true}
          subtitle="All-time net balance"
        />
        <SummaryCard
          title="Monthly Income"
          amount={cards.totalIncome}
          currency={currency}
          icon={TrendingUp}
          delta={cards.incomeChangePercent}
          positiveIsGood={true}
          subtitle="This month"
        />
        <SummaryCard
          title="Monthly Expenses"
          amount={cards.totalExpenses}
          currency={currency}
          icon={TrendingDown}
          delta={cards.expenseChangePercent}
          positiveIsGood={false}
          subtitle="This month"
        />
        <SummaryCard
          title="Remaining Budget"
          amount={cards.remainingMonthlyBudget}
          currency={currency}
          icon={PiggyBank}
          delta={null}
          subtitle={
            cards.monthlyBudget > 0
              ? `of ${formatCurrency(cards.monthlyBudget, currency)} limit`
              : 'No monthly budget set'
          }
        />
      </div>

      {/* C & D. Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* C. Monthly Income vs Expense Bar Chart */}
        <div className="lg:col-span-2 surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Income vs Expenses
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#71717A] mt-0.5">
                Monthly cashflow comparison
              </p>
            </div>
            <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] self-start">
              {[6, 12].map((m) => (
                <button
                  key={m}
                  onClick={() => handleMonthsChange(m)}
                  disabled={loadingMonths}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    monthsFilter === m
                      ? 'bg-[#8B5CF6] text-white shadow-sm'
                      : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Last {m}M
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            {monthlyOverview.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400 dark:text-[#71717A]">
                No transaction data available for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyOverview} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292638" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#A1A1AA', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#A1A1AA', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(139, 92, 246, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#1C1B2B',
                      borderColor: '#292638',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(value) => formatCurrency(value, currency)}
                  />
                  <Bar dataKey="income" name="Income" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="expense" name="Expense" fill="#F87171" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* D. Expense Breakdown Donut Chart */}
        <div className="surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638] flex flex-col">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Expense Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#71717A] mt-0.5">
              This month by category
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-slate-400 dark:text-[#71717A]">
                No expenses recorded this month yet.
              </p>
            </div>
          ) : (
            <>
              <div className="h-52 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell key={entry.category || idx} fill={entry.color || '#8B5CF6'} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1C1B2B',
                        borderColor: '#292638',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                      formatter={(val, name) => [formatCurrency(val, currency), name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 space-y-2.5 max-h-44 overflow-y-auto pr-1">
                {categoryBreakdown.map((item) => (
                  <div key={item.category} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color || '#8B5CF6' }}
                      />
                      <span className="truncate text-slate-700 dark:text-[#F8FAFC] font-medium">
                        {item.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-slate-500 dark:text-[#A1A1AA]">{item.percentage}%</span>
                      <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {formatCurrency(item.amount, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* E, F & G. Recent Transactions + Budget Progress + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* E. Recent Transactions */}
        <div className="lg:col-span-2 surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#71717A] mt-0.5">
                Latest activity from your ledger
              </p>
            </div>
            <button
              onClick={() => navigate('/transactions')}
              className="text-xs font-semibold text-[#8B5CF6] dark:text-[#A78BFA] hover:underline flex items-center gap-1"
            >
              View all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-500 dark:text-[#71717A]">
                No transactions yet. Add your first expense or income to get started.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#292638]">
              {recentTransactions.map((txn) => {
                const meta = categoryMetaMap[txn.category];
                const CatIcon = getCategoryIcon(meta?.icon);
                const isIncome = txn.type === 'Income';
                return (
                  <div
                    key={txn.transactionId}
                    className="py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#1C1B2B]/40 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${meta?.color || '#8B5CF6'}18`,
                          borderColor: `${meta?.color || '#8B5CF6'}35`,
                          color: meta?.color || '#8B5CF6',
                        }}
                      >
                        <CatIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {txn.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#71717A] truncate">
                          {txn.category} • {formatDate(txn.date)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          isIncome ? 'text-[#22C55E]' : 'text-[#F87171]'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(txn.amount, currency)}
                      </span>
                      {isIncome ? (
                        <ArrowDownLeft className="w-4 h-4 text-[#22C55E]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-[#F87171]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* F & G. Budget Progress + Quick Actions */}
        <div className="space-y-6">
          {/* F. Monthly Budget Progress */}
          <div className="surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Budget Progress
              </h2>
              <button
                onClick={() => navigate('/budgets')}
                className="text-xs font-semibold text-[#8B5CF6] dark:text-[#A78BFA] hover:underline"
              >
                Manage
              </button>
            </div>

            {budgetProgress.budgetAmount > 0 ? (
              <div className="space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-[#A1A1AA]">Spent this month</p>
                    <p className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                      {formatCurrency(budgetProgress.spentAmount, currency)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold ${
                      budgetProgress.isExceeded
                        ? 'text-[#F87171]'
                        : budgetProgress.isWarning
                        ? 'text-amber-400'
                        : 'text-[#8B5CF6] dark:text-[#A78BFA]'
                    }`}
                  >
                    {budgetProgress.utilizationPercent}%
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#101019] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      budgetProgress.isExceeded
                        ? 'bg-[#F87171]'
                        : budgetProgress.isWarning
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA]'
                    }`}
                    style={{ width: `${Math.min(100, budgetProgress.utilizationPercent)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
                  <span>
                    Limit: {formatCurrency(budgetProgress.budgetAmount, currency)}
                  </span>
                  <span>
                    {budgetProgress.remainingAmount >= 0
                      ? `${formatCurrency(budgetProgress.remainingAmount, currency)} left`
                      : `${formatCurrency(Math.abs(budgetProgress.remainingAmount), currency)} over`}
                  </span>
                </div>

                {(budgetProgress.isWarning || budgetProgress.isExceeded) && (
                  <div
                    className={`flex items-start gap-2.5 p-3 rounded-xl text-xs border ${
                      budgetProgress.isExceeded
                        ? 'bg-[#F87171]/10 border-[#F87171]/30 text-[#F87171]'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {budgetProgress.isExceeded
                        ? 'Monthly budget exceeded! Review your spending in Budgets.'
                        : 'Heads up: You have utilized over 80% of your monthly budget.'}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-4 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-[#71717A]">
                  Set a monthly spending limit to track your budget utilization.
                </p>
                <button
                  onClick={() => navigate('/budgets')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#8B5CF6]/15 text-[#8B5CF6] dark:text-[#A78BFA] border border-[#8B5CF6]/30 hover:bg-[#8B5CF6]/25 transition-colors"
                >
                  Set Monthly Budget
                </button>
              </div>
            )}
          </div>

          {/* G. Quick Actions */}
          <div className="surface-card p-5 sm:p-6 dark:bg-[#151521] dark:border-[#292638]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC] mb-4">
              Quick Actions
            </h2>
            <div className="space-y-2.5">
              <button
                onClick={() => openAddTransaction('Expense')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#1C1B2B] border border-slate-200 dark:border-[#292638] hover:border-[#8B5CF6]/40 transition-all text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#F87171]/15 text-[#F87171] flex items-center justify-center">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium">Add Expense</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => openAddTransaction('Income')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#1C1B2B] border border-slate-200 dark:border-[#292638] hover:border-[#8B5CF6]/40 transition-all text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center">
                    <ArrowDownLeft className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium">Add Income</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => navigate('/analytics')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#1C1B2B] border border-slate-200 dark:border-[#292638] hover:border-[#8B5CF6]/40 transition-all text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#8B5CF6]/15 text-[#8B5CF6] dark:text-[#A78BFA] flex items-center justify-center">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium">View Analytics</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
