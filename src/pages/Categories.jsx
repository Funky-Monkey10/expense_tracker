import { useState, useMemo } from 'react';
import { Plus, Edit3, Trash2, X, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import {
  getCategoryIcon,
  CATEGORY_ICON_OPTIONS,
  CATEGORY_COLOR_OPTIONS,
} from '../utils/icons';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Categories() {
  const { categories, refreshAll, showToast } = useApp();
  const [activeTab, setActiveTab] = useState('Expense');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState('Expense');
  const [catIcon, setCatIcon] = useState('Tag');
  const [catColor, setCatColor] = useState('#8B5CF6');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === activeTab),
    [categories, activeTab]
  );

  const openNewModal = () => {
    setEditingCat(null);
    setCatName('');
    setCatType(activeTab);
    setCatIcon('Tag');
    setCatColor('#8B5CF6');
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setCatName(cat.categoryName);
    setCatType(cat.type);
    setCatIcon(cat.icon || 'Tag');
    setCatColor(cat.color || '#8B5CF6');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!catName.trim()) {
      showToast('Category name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingCat) {
        await api.updateCategory({
          categoryId: editingCat.categoryId,
          categoryName: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
        });
        showToast('Category updated successfully', 'success');
      } else {
        await api.addCategory({
          categoryName: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
        });
        showToast('Category added successfully', 'success');
      }
      setModalOpen(false);
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to save category', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteCategory(deleteTarget.categoryId);
      showToast('Category deleted successfully', 'success');
      setDeleteTarget(null);
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete category', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Categories
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#A1A1AA] mt-0.5">
            Organize income and expense streams with custom colors and icons
          </p>
        </div>

        <button
          onClick={openNewModal}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white shadow-violetGlow hover:opacity-95 transition-all flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#151521] border border-slate-200 dark:border-[#292638]">
        {['Expense', 'Income'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === tab
                ? 'bg-[#8B5CF6] text-white shadow-sm'
                : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab} Categories ({categories.filter((c) => c.type === tab).length})
          </button>
        ))}
      </div>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCategories.map((cat) => {
          const IconComp = getCategoryIcon(cat.icon);
          return (
            <div
              key={cat.categoryId}
              className="surface-card p-4 dark:bg-[#151521] dark:border-[#292638] hover:border-[#8B5CF6]/40 transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: `${cat.color || '#8B5CF6'}18`,
                    borderColor: `${cat.color || '#8B5CF6'}40`,
                    color: cat.color || '#8B5CF6',
                  }}
                >
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold truncate">{cat.categoryName}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#71717A]">{cat.type}</p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => openEditModal(cat)}
                  className="p-2 rounded-lg text-slate-400 hover:text-[#A78BFA] hover:bg-[#8B5CF6]/10 transition-colors"
                  title="Edit category"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDeleteTarget(cat)}
                  className="p-2 rounded-lg text-slate-400 hover:text-[#F87171] hover:bg-[#F87171]/10 transition-colors"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md surface-card p-6 dark:bg-[#151521] dark:border-[#292638] shadow-card max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-[#292638]">
              <h3 className="text-base font-bold">
                {editingCat ? 'Edit Category' : 'New Category'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
                  Category Name <span className="text-[#F87171]">*</span>
                </label>
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Cloud Hosting"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-1.5">
                  Type
                </label>
                <select
                  value={catType}
                  onChange={(e) => setCatType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101019] border border-slate-200 dark:border-[#292638] text-sm focus:outline-none focus:border-[#8B5CF6]"
                >
                  <option value="Expense">Expense</option>
                  <option value="Income">Income</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-2">
                  Color Accent
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_OPTIONS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setCatColor(col)}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        catColor === col ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={`Select color ${col}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#A1A1AA] mb-2">
                  Icon
                </label>
                <div className="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto p-1">
                  {CATEGORY_ICON_OPTIONS.map((iconKey) => {
                    const IconC = getCategoryIcon(iconKey);
                    const selected = catIcon === iconKey;
                    return (
                      <button
                        key={iconKey}
                        type="button"
                        onClick={() => setCatIcon(iconKey)}
                        className={`p-2.5 rounded-xl border flex items-center justify-center transition-all ${
                          selected
                            ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#A78BFA]'
                            : 'bg-slate-50 dark:bg-[#101019] border-slate-200 dark:border-[#292638] text-slate-500 dark:text-[#A1A1AA] hover:border-[#8B5CF6]/40'
                        }`}
                        title={iconKey}
                      >
                        <IconC className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-[#292638]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-[#292638]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white flex items-center gap-1.5"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingCat ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Category"
        message={`Delete "${deleteTarget?.categoryName}"? Existing transactions using this category will retain their category name.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
