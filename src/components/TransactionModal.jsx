import { useState, useEffect, useMemo } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { getTodayIso, PAYMENT_METHODS } from '../utils/formatters';

export default function TransactionModal() {
  const {
    txnModal,
    closeTransactionModal,
    categories,
    settings,
    showToast,
    refreshAll,
  } = useApp();

  const { isOpen, initialType, editingTransaction } = txnModal;
  const isEditing = Boolean(editingTransaction);

  const [type, setType] = useState('Expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [date, setDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (editingTransaction) {
      setType(editingTransaction.type || 'Expense');
      setTitle(editingTransaction.title || '');
      setAmount(String(editingTransaction.amount || ''));
      setCategory(editingTransaction.category || '');
      setPaymentMethod(editingTransaction.paymentMethod || settings.defaultPaymentMethod || 'UPI');
      setDate(editingTransaction.date || getTodayIso());
      setNotes(editingTransaction.notes || '');
    } else {
      const nextType = initialType || 'Expense';
      setType(nextType);
      setTitle('');
      setAmount('');
      const firstCat = categories.find((c) => c.type === nextType);
      setCategory(firstCat ? firstCat.categoryName : '');
      setPaymentMethod(settings.defaultPaymentMethod || 'UPI');
      setDate(getTodayIso());
      setNotes('');
    }
  }, [isOpen, editingTransaction, initialType, categories, settings.defaultPaymentMethod]);

  // Keep category valid when switching Income/Expense
  useEffect(() => {
    if (!isOpen) return;
    if (filteredCategories.length > 0 && !filteredCategories.some((c) => c.categoryName === category)) {
      setCategory(filteredCategories[0].categoryName);
    }
  }, [type, filteredCategories, category, isOpen]);

  if (!isOpen) return null;

  const validate = () => {
    const next = {};
    if (!title.trim()) next.title = 'Title is required';
    const num = Number(amount);
    if (!amount || !isFinite(num) || num <= 0) next.amount = 'Enter a valid amount greater than 0';
    if (!category) next.category = 'Select a category';
    if (!date) next.date = 'Select a transaction date';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        amount: Number(amount),
        type,
        category,
        paymentMethod,
        date,
        notes: notes.trim(),
      };

      if (isEditing) {
        await api.updateTransaction({
          ...payload,
          transactionId: editingTransaction.transactionId,
        });
        showToast('Transaction updated successfully', 'success');
      } else {
        await api.addTransaction(payload);
        showToast('Transaction added successfully', 'success');
      }
      closeTransactionModal();
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to save transaction', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg surface-card rounded-t-3xl sm:rounded-2xl p-6 shadow-card dark:bg-[#151521] dark:border-[#292638] max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-[#292638]">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              {isEditing ? 'Edit Transaction' : 'New Transaction'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#71717A] mt-0.5">
              Synced directly to your Google Sheets ledger
            </p>
          </div>
          <button
            onClick={closeTransactionModal}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:text-[#A1A1AA] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1C1B2B] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#101019] border border-slate-200 dark:border-[#292638]">
            <button
              type="button"
              onClick={() => setType('Expense')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                type === 'Expense'
                  ? 'bg-[#F87171]/15 text-[#F87171] border border-[#F87171]/30 shadow-sm'
                  : 'text-slate-500 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => setType('Income')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                type === 'Income'
                  ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 shadow-sm'
                  : 'text-slate-500 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              Income
            </button>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
              Title <span className="text-[#F87171]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'Expense' ? 'e.g. Whole Foods Groceries' : 'e.g. Monthly Salary'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6] transition-colors"
            />
            {errors.title && <p className="text-xs text-[#F87171] mt-1">{errors.title}</p>}
          </div>

          {/* Amount + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
                Amount ({settings.currencySymbol || '₹'}) <span className="text-[#F87171]">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6] transition-colors"
              />
              {errors.amount && <p className="text-xs text-[#F87171] mt-1">{errors.amount}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
                Date <span className="text-[#F87171]">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6] transition-colors"
              />
              {errors.date && <p className="text-xs text-[#F87171] mt-1">{errors.date}</p>}
            </div>
          </div>

          {/* Category + Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
                Category <span className="text-[#F87171]">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6] transition-colors"
              >
                {filteredCategories.length === 0 ? (
                  <option value="">No categories available</option>
                ) : (
                  filteredCategories.map((c) => (
                    <option key={c.categoryId} value={c.categoryName}>
                      {c.categoryName}
                    </option>
                  ))
                )}
              </select>
              {errors.category && <p className="text-xs text-[#F87171] mt-1">{errors.category}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6] transition-colors"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any extra context, merchant, or receipt reference..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#71717A] focus:outline-none focus:border-[#8B5CF6] transition-colors resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-[#292638]">
            <button
              type="button"
              onClick={closeTransactionModal}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-[#292638] text-slate-700 dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-[#1C1B2B] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:opacity-95 text-white shadow-violetGlow transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEditing ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
