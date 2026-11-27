import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  Download,
  Edit3,
  Trash2,
  Eye,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  Receipt,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatCurrency, formatDate, exportToCsv } from '../utils/formatters';
import { getCategoryIcon } from '../utils/icons';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonBox } from '../components/Skeleton';

const PAGE_SIZE = 10;

export default function Transactions() {
  const {
    transactions,
    categories,
    settings,
    loading,
    globalSearch,
    setGlobalSearch,
    openAddTransaction,
    refreshAll,
    showToast,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [viewingTxn, setViewingTxn] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const currency = settings.currency || 'INR';

  const categoryMetaMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.categoryName] = c;
    });
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = globalSearch.toLowerCase().trim();
    const list = transactions.filter((t) => {
      if (typeFilter !== 'All' && t.type !== typeFilter) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.notes} ${t.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'oldest') return (a.date || '').localeCompare(b.date || '');
      if (sortBy === 'highest') return Number(b.amount) - Number(a.amount);
      if (sortBy === 'lowest') return Number(a.amount) - Number(b.amount);
      const dCmp = (b.date || '').localeCompare(a.date || '');
      if (dCmp !== 0) return dCmp;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    return list;
  }, [transactions, typeFilter, categoryFilter, startDate, endDate, globalSearch, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, categoryFilter, startDate, endDate, globalSearch, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteTransaction(deleteTarget.transactionId);
      showToast('Transaction deleted successfully', 'success');
      setDeleteTarget(null);
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete transaction', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const ok = exportToCsv(
      `velora-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered,
      ['transactionId', 'date', 'title', 'type', 'category', 'amount', 'paymentMethod', 'notes']
    );
    if (ok) {
      showToast(`Exported ${filtered.length} transactions to CSV`, 'success');
    } else {
      showToast('No transactions to export', 'info');
    }
  };

  const clearFilters = () => {
    setGlobalSearch('');
    setTypeFilter('All');
    setCategoryFilter('All');
    setStartDate('');
    setEndDate('');
    setSortBy('newest');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Transactions
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#A1A1AA] mt-0.5">
            {filtered.length} {filtered.length === 1 ? 'record' : 'records'} found
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportCsv}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-[#292638] bg-white dark:bg-[#151521] text-slate-700 dark:text-[#F8FAFC] hover:border-[#8B5CF6]/40 transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-[#8B5CF6]" />
            Export CSV
          </button>
          <button
            onClick={() => openAddTransaction('Expense')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white shadow-violetGlow hover:opacity-95 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search title, notes, method..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          {/* Type */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="All">All Types</option>
            <option value="Expense">Expense</option>
            <option value="Income">Income</option>
          </select>

          {/* Category */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c.categoryId} value={c.categoryName}>
                {c.categoryName}
              </option>
            ))}
          </select>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="highest">Sort: Highest Amount</option>
            <option value="lowest">Sort: Lowest Amount</option>
          </select>

          {/* Reset */}
          <button
            onClick={clearFilters}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#292638] text-xs font-medium text-slate-500 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1C1B2B] transition-colors"
          >
            Reset Filters
          </button>
        </div>

        {/* Date Range */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-slate-500 dark:text-[#71717A] font-medium">Date range:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>
      </div>

      {/* Table / List */}
      <div className="surface-card overflow-hidden dark:bg-[#151521] dark:border-[#292638]">
        {loading && transactions.length === 0 ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonBox key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center mx-auto text-[#8B5CF6]">
              <Receipt className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
              No transactions found
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#71717A] max-w-sm mx-auto">
              Try adjusting your search or filters, or add a new transaction to your Google Sheets ledger.
            </p>
            <button
              onClick={() => openAddTransaction('Expense')}
              className="mt-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#8B5CF6] text-white hover:bg-[#7C3AED] transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Transaction
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#292638] text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#71717A]">
                    <th className="py-3.5 px-5 font-semibold">Transaction</th>
                    <th className="py-3.5 px-4 font-semibold">Category</th>
                    <th className="py-3.5 px-4 font-semibold hidden md:table-cell">Method</th>
                    <th className="py-3.5 px-4 font-semibold">Date</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#292638] text-sm">
                  {paginated.map((txn) => {
                    const meta = categoryMetaMap[txn.category];
                    const CatIcon = getCategoryIcon(meta?.icon);
                    const isIncome = txn.type === 'Income';
                    return (
                      <tr
                        key={txn.transactionId}
                        className="hover:bg-slate-50/80 dark:hover:bg-[#1C1B2B]/50 transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                              style={{
                                backgroundColor: `${meta?.color || '#8B5CF6'}18`,
                                borderColor: `${meta?.color || '#8B5CF6'}35`,
                                color: meta?.color || '#8B5CF6',
                              }}
                            >
                              <CatIcon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-[#F8FAFC] truncate max-w-[200px]">
                                {txn.title}
                              </p>
                              <p className="text-[11px] text-slate-400 dark:text-[#71717A]">
                                {txn.transactionId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#1C1B2B] text-slate-700 dark:text-[#A1A1AA]">
                            {txn.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-[#A1A1AA] hidden md:table-cell">
                          {txn.paymentMethod || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-[#A1A1AA] whitespace-nowrap">
                          {formatDate(txn.date)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              isIncome ? 'text-[#22C55E]' : 'text-[#F87171]'
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                            {isIncome ? '+' : '-'}
                            {formatCurrency(txn.amount, currency)}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setViewingTxn(txn)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#8B5CF6] hover:bg-[#8B5CF6]/10 transition-colors"
                              title="View details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openAddTransaction(txn.type, txn)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#A78BFA] hover:bg-[#8B5CF6]/10 transition-colors"
                              title="Edit transaction"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(txn)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#F87171] hover:bg-[#F87171]/10 transition-colors"
                              title="Delete transaction"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#292638] flex items-center justify-between text-xs text-slate-500 dark:text-[#A1A1AA]">
              <span>
                Page {page} of {totalPages} ({filtered.length} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-[#292638] disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-[#1C1B2B]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-[#292638] disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-[#1C1B2B]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* View Transaction Detail Modal */}
      {viewingTxn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md surface-card p-6 dark:bg-[#151521] dark:border-[#292638] shadow-card">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-[#292638]">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Transaction Details
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#71717A] mt-0.5">
                  {viewingTxn.transactionId}
                </p>
              </div>
              <button
                onClick={() => setViewingTxn(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#292638]">
                <span className="text-slate-500 dark:text-[#A1A1AA]">Title</span>
                <span className="font-semibold">{viewingTxn.title}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#292638]">
                <span className="text-slate-500 dark:text-[#A1A1AA]">Amount</span>
                <span
                  className={`font-bold ${
                    viewingTxn.type === 'Income' ? 'text-[#22C55E]' : 'text-[#F87171]'
                  }`}
                >
                  {viewingTxn.type === 'Income' ? '+' : '-'}
                  {formatCurrency(viewingTxn.amount, currency)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#292638]">
                <span className="text-slate-500 dark:text-[#A1A1AA]">Type</span>
                <span>{viewingTxn.type}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#292638]">
                <span className="text-slate-500 dark:text-[#A1A1AA]">Category</span>
                <span>{viewingTxn.category}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#292638]">
                <span className="text-slate-500 dark:text-[#A1A1AA]">Payment Method</span>
                <span>{viewingTxn.paymentMethod || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-[#292638]">
                <span className="text-slate-500 dark:text-[#A1A1AA]">Date</span>
                <span>{formatDate(viewingTxn.date)}</span>
              </div>
              {viewingTxn.notes && (
                <div className="pt-2">
                  <span className="text-xs text-slate-500 dark:text-[#A1A1AA] block mb-1">Notes</span>
                  <p className="p-3 rounded-xl bg-slate-50 dark:bg-[#101019] text-xs leading-relaxed">
                    {viewingTxn.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This will permanently remove it from your Google Sheet.`}
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
