import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FileText,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { DietaryType, MenuCategory, MenuItem, Restaurant } from '../../types';
import {
  createMenuCategory,
  createMenuItem,
  deleteMenuCategory,
  deleteMenuItem,
  reorderMenuItems,
  updateMenuCategory,
  updateMenuItem,
  updateRestaurant,
} from '../../lib/firestoreService';
import { formatCurrency, isValidExternalUrl, isValidImageSrc, normalizeCurrencySymbol } from '../../lib/validation';
import { ImageUploader } from '../../components/ImageUploader';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

interface DigitalMenuTabProps {
  restaurant: Restaurant;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  onRestaurantChange: (next: Restaurant) => void;
  onCategoriesChange: (next: MenuCategory[]) => void;
  onMenuItemsChange: (next: MenuItem[]) => void;
}

export function DigitalMenuTab({
  restaurant,
  categories,
  menuItems,
  onRestaurantChange,
  onCategoriesChange,
  onMenuItemsChange,
}: DigitalMenuTabProps) {
  const toast = useToast();
  const [selectedCatId, setSelectedCatId] = useState<string>('all');

  // Category modal state
  const [catModal, setCatModal] = useState(false);
  const [catForm, setCatForm] = useState<{ id?: string; name: string; description: string; isActive: boolean }>({
    name: '',
    description: '',
    isActive: true,
  });
  const [savingCat, setSavingCat] = useState(false);

  // Item modal state
  const [itemModal, setItemModal] = useState(false);
  const [itemForm, setItemForm] = useState<{
    id?: string;
    categoryId: string;
    name: string;
    description: string;
    price: string;
    imageUrl: string;
    dietary: DietaryType;
    available: boolean;
    featured: boolean;
  }>({
    categoryId: '',
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    dietary: 'veg',
    available: true,
    featured: false,
  });
  const [savingItem, setSavingItem] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // PDF menu state
  const [pdfUrl, setPdfUrl] = useState(restaurant.pdfMenuUrl || '');
  const [pdfName, setPdfName] = useState(restaurant.pdfMenuName || 'Full Printable Menu.pdf');
  const [savingPdf, setSavingPdf] = useState(false);

  // Confirm delete state
  const [deleteCat, setDeleteCat] = useState<MenuCategory | null>(null);
  const [deleteItem, setDeleteItem] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const visibleItems = useMemo(() => {
    return [...menuItems]
      .filter((i) => selectedCatId === 'all' || i.categoryId === selectedCatId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [menuItems, selectedCatId]);

  const openNewCategory = () => {
    setCatForm({ name: '', description: '', isActive: true });
    setFormError(null);
    setCatModal(true);
  };

  const openEditCategory = (cat: MenuCategory) => {
    setCatForm({ id: cat.id, name: cat.name, description: cat.description || '', isActive: cat.isActive });
    setFormError(null);
    setCatModal(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = catForm.name.trim();
    if (!name) {
      setFormError('Category name is required.');
      return;
    }
    setSavingCat(true);
    try {
      if (catForm.id) {
        await updateMenuCategory(restaurant.id, catForm.id, {
          name,
          description: catForm.description.trim(),
          isActive: catForm.isActive,
        });
        onCategoriesChange(
          categories.map((c) =>
            c.id === catForm.id
              ? { ...c, name, description: catForm.description.trim(), isActive: catForm.isActive }
              : c
          )
        );
        toast.success('Category updated.');
      } else {
        const created = await createMenuCategory(restaurant.id, {
          name,
          description: catForm.description.trim(),
          sortOrder: categories.length,
          isActive: catForm.isActive,
        });
        onCategoriesChange([...categories, created]);
        toast.success('Category created.');
      }
      setCatModal(false);
    } catch {
      toast.error('Failed to save category.');
    } finally {
      setSavingCat(false);
    }
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCat) return;
    setDeleting(true);
    try {
      await deleteMenuCategory(restaurant.id, deleteCat.id);
      onCategoriesChange(categories.filter((c) => c.id !== deleteCat.id));
      if (selectedCatId === deleteCat.id) setSelectedCatId('all');
      toast.success(`Deleted category "${deleteCat.name}".`);
      setDeleteCat(null);
    } catch {
      toast.error('Could not delete category.');
    } finally {
      setDeleting(false);
    }
  };

  const openNewItem = () => {
    if (sortedCategories.length === 0) {
      toast.info('Create a menu category first.');
      openNewCategory();
      return;
    }
    setItemForm({
      categoryId: selectedCatId !== 'all' ? selectedCatId : sortedCategories[0].id,
      name: '',
      description: '',
      price: '',
      imageUrl: '',
      dietary: 'veg',
      available: true,
      featured: false,
    });
    setFormError(null);
    setItemModal(true);
  };

  const openEditItem = (item: MenuItem) => {
    setItemForm({
      id: item.id,
      categoryId: item.categoryId,
      name: item.name,
      description: item.description || '',
      price: String(item.price),
      imageUrl: item.imageUrl || '',
      dietary: item.dietary,
      available: item.available,
      featured: Boolean(item.featured),
    });
    setFormError(null);
    setItemModal(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const name = itemForm.name.trim();
    const priceNum = Number(itemForm.price);
    if (!name) {
      setFormError('Item name is required.');
      return;
    }
    if (!itemForm.categoryId) {
      setFormError('Select a menu category.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError('Enter a valid non-negative price.');
      return;
    }

    setSavingItem(true);
    try {
      const payload = {
        categoryId: itemForm.categoryId,
        name,
        description: itemForm.description.trim(),
        price: priceNum,
        imageUrl: itemForm.imageUrl,
        dietary: itemForm.dietary,
        available: itemForm.available,
        featured: itemForm.featured,
      };
      if (itemForm.id) {
        await updateMenuItem(restaurant.id, itemForm.id, payload);
        onMenuItemsChange(
          menuItems.map((i) => (i.id === itemForm.id ? { ...i, ...payload } : i))
        );
        toast.success('Menu item updated.');
      } else {
        const created = await createMenuItem(restaurant.id, {
          ...payload,
          sortOrder: menuItems.length,
        });
        onMenuItemsChange([...menuItems, created]);
        toast.success('Menu item added.');
      }
      setItemModal(false);
    } catch {
      setFormError('Could not save menu item.');
    } finally {
      setSavingItem(false);
    }
  };

  const toggleItemAvailable = async (item: MenuItem) => {
    const next = !item.available;
    onMenuItemsChange(menuItems.map((i) => (i.id === item.id ? { ...i, available: next } : i)));
    try {
      await updateMenuItem(restaurant.id, item.id, { available: next });
    } catch {
      onMenuItemsChange(menuItems);
      toast.error('Failed to update availability.');
    }
  };

  const moveItem = async (item: MenuItem, delta: -1 | 1) => {
    const idx = visibleItems.findIndex((i) => i.id === item.id);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= visibleItems.length) return;
    const copy = [...visibleItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const orderMap = new Map(copy.map((c, i) => [c.id, i]));
    onMenuItemsChange(
      menuItems.map((m) => (orderMap.has(m.id) ? { ...m, sortOrder: orderMap.get(m.id)! } : m))
    );
    try {
      await reorderMenuItems(
        restaurant.id,
        copy.map((c) => c.id)
      );
    } catch {
      toast.error('Could not save item order.');
    }
  };

  const confirmDeleteItem = async () => {
    if (!deleteItem) return;
    setDeleting(true);
    try {
      await deleteMenuItem(restaurant.id, deleteItem.id);
      onMenuItemsChange(menuItems.filter((i) => i.id !== deleteItem.id));
      toast.success(`Removed "${deleteItem.name}".`);
      setDeleteItem(null);
    } catch {
      toast.error('Could not delete item.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSavePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = pdfUrl.trim();
    if (cleanUrl && !isValidExternalUrl(cleanUrl)) {
      toast.error('Enter a valid https:// URL for your PDF menu.');
      return;
    }
    setSavingPdf(true);
    try {
      await updateRestaurant(restaurant.id, {
        pdfMenuUrl: cleanUrl,
        pdfMenuName: pdfName.trim() || 'Menu.pdf',
      });
      onRestaurantChange({
        ...restaurant,
        pdfMenuUrl: cleanUrl,
        pdfMenuName: pdfName.trim() || 'Menu.pdf',
      });
      toast.success(cleanUrl ? 'PDF menu link saved.' : 'PDF menu link removed.');
    } catch {
      toast.error('Could not save PDF menu setting.');
    } finally {
      setSavingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111315]">Digital Menu</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {sortedCategories.length} categories · {menuItems.length} dishes
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openNewCategory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-sm font-medium text-[#111315] hover:bg-neutral-50 whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 text-neutral-500" />
            <span>Add Category</span>
          </button>
          <button
            type="button"
            onClick={openNewItem}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Dish</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-semibold text-neutral-500">Categories</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCatId('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedCatId === 'all'
                ? 'bg-[#111315] text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            All ({menuItems.length})
          </button>
          {sortedCategories.map((cat) => {
            const count = menuItems.filter((i) => i.categoryId === cat.id).length;
            const active = selectedCatId === cat.id;
            return (
              <div
                key={cat.id}
                className={`inline-flex items-center rounded-lg border text-xs font-medium overflow-hidden ${
                  active ? 'border-[#111315] bg-[#111315] text-white' : 'border-neutral-200 bg-white text-neutral-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className="px-3 py-1.5 hover:opacity-85 whitespace-nowrap"
                >
                  {cat.name} ({count})
                </button>
                <button
                  type="button"
                  onClick={() => openEditCategory(cat)}
                  className={`px-1.5 py-1.5 border-l ${
                    active ? 'border-white/20 hover:bg-white/10' : 'border-neutral-200 hover:bg-neutral-100'
                  }`}
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteCat(cat)}
                  className={`px-1.5 py-1.5 border-l ${
                    active ? 'border-white/20 hover:bg-white/10' : 'border-neutral-200 hover:bg-red-50 hover:text-red-600'
                  }`}
                  aria-label={`Delete ${cat.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Menu Items List */}
      {visibleItems.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-[#111315]">No menu items in this view</p>
          <p className="text-sm text-neutral-500 mt-1 mb-5">
            Add dishes with photos, descriptions, prices, and vegetarian/non-vegetarian labels.
          </p>
          <button
            type="button"
            onClick={openNewItem}
            className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640]"
          >
            Add first dish
          </button>
        </div>
      ) : (
        <div className="bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-100 overflow-hidden">
          {visibleItems.map((item, idx) => {
            const cat = categories.find((c) => c.id === item.categoryId);
            return (
              <div
                key={item.id}
                className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/70 transition-colors ${
                  !item.available ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200 shrink-0 flex items-center justify-center text-[11px] text-neutral-400">
                    {isValidImageSrc(item.imageUrl) ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>No photo</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border shrink-0 ${
                          item.dietary === 'non-veg' ? 'border-red-600' : 'border-emerald-700'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            item.dietary === 'non-veg' ? 'bg-red-600' : 'bg-emerald-700'
                          }`}
                        />
                      </span>
                      <p className="font-semibold text-sm text-[#111315] truncate">{item.name}</p>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5 truncate">
                      {cat?.name || 'Uncategorized'} ·{' '}
                      {item.dietary === 'veg'
                        ? 'Vegetarian'
                        : item.dietary === 'vegan'
                        ? 'Vegan'
                        : 'Non-Veg'}
                      {item.featured ? ' · Featured' : ''}
                      {!item.available ? ' · Sold out' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-[62px] sm:pl-0">
                  <div className="text-sm font-mono font-semibold tabular-nums text-[#111315] shrink-0">
                    {formatCurrency(item.price, currency)}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleItemAvailable(item)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                        item.available
                          ? 'border-emerald-200 text-[#0F6E52] hover:bg-emerald-50'
                          : 'border-neutral-200 text-neutral-500 hover:bg-neutral-100'
                      }`}
                    >
                      {item.available ? 'In stock' : 'Sold out'}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(item, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 disabled:opacity-30 hidden sm:inline-flex"
                      aria-label="Move item up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(item, 1)}
                      disabled={idx === visibleItems.length - 1}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 disabled:opacity-30 hidden sm:inline-flex"
                      aria-label="Move item down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditItem(item)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteItem(item)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Optional PDF Menu Link */}
      <form
        onSubmit={handleSavePdf}
        className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-neutral-500" />
          <h2 className="text-sm font-semibold text-[#111315]">Alternative PDF Menu</h2>
        </div>
        <p className="text-xs text-neutral-500">
          Attach a hosted PDF link (Google Drive, Dropbox, or your website). A PDF button will appear
          in the digital menu header for guests who prefer a downloadable file.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            maxLength={160}
            value={pdfName}
            onChange={(e) => setPdfName(e.target.value)}
            placeholder="Autumn Menu 2026.pdf"
            className="px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
          />
          <input
            type="url"
            maxLength={2000}
            value={pdfUrl}
            onChange={(e) => setPdfUrl(e.target.value)}
            placeholder="https://example.com/menu.pdf"
            className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPdf}
            className="px-4 py-2 rounded-lg bg-[#111315] text-white text-xs font-medium hover:bg-neutral-800 disabled:opacity-60"
          >
            {savingPdf ? 'Saving...' : 'Save PDF link'}
          </button>
        </div>
      </form>

      {/* Category Modal */}
      {catModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#111315]">
                {catForm.id ? 'Edit category' : 'New category'}
              </h2>
              <button
                type="button"
                onClick={() => setCatModal(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">Name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={catForm.name}
                  onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Starters & Small Plates"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">
                  Description (optional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={catForm.description}
                  onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Served daily from 12:00 PM"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={catForm.isActive}
                  onChange={(e) => setCatForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="rounded border-neutral-300"
                />
                <span>Visible on public menu</span>
              </label>
              {formError && <p className="text-xs text-red-600">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModal(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640]"
                >
                  {savingCat ? 'Saving...' : 'Save category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dish Item Modal */}
      {itemModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#111315]">
                {itemForm.id ? 'Edit dish' : 'Add menu item'}
              </h2>
              <button
                type="button"
                onClick={() => setItemModal(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveItem} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">Category</label>
                  <select
                    required
                    value={itemForm.categoryId}
                    onChange={(e) => setItemForm((p) => ({ ...p, categoryId: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                  >
                    {sortedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">
                    Price ({currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={itemForm.price}
                    onChange={(e) => setItemForm((p) => ({ ...p, price: e.target.value }))}
                    placeholder="450"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">Dish name</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={itemForm.name}
                  onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Black Truffle Tagliatelle"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={itemForm.description}
                  onChange={(e) => setItemForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Key ingredients, preparation notes, or allergens"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">
                  Dietary label
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['veg', 'vegan', 'non-veg'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setItemForm((p) => ({ ...p, dietary: d }))}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                        itemForm.dietary === d
                          ? 'border-[#0F6E52] bg-[#0F6E52]/10 text-[#0F6E52]'
                          : 'border-neutral-200 text-neutral-600 hover:border-neutral-400'
                      }`}
                    >
                      {d === 'veg' ? 'Vegetarian' : d === 'vegan' ? 'Vegan' : 'Non-Veg'}
                    </button>
                  ))}
                </div>
              </div>

              <ImageUploader
                label="Dish photograph"
                value={itemForm.imageUrl}
                onChange={(url) => setItemForm((p) => ({ ...p, imageUrl: url }))}
                aspectClass="aspect-[4/3]"
                maxDimension={600}
                galleryCategory="dish"
              />

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-sm text-neutral-700">
                  <input
                    type="checkbox"
                    checked={itemForm.available}
                    onChange={(e) => setItemForm((p) => ({ ...p, available: e.target.checked }))}
                    className="rounded border-neutral-300"
                  />
                  <span>Available now</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-neutral-700">
                  <input
                    type="checkbox"
                    checked={itemForm.featured}
                    onChange={(e) => setItemForm((p) => ({ ...p, featured: e.target.checked }))}
                    className="rounded border-neutral-300"
                  />
                  <span>Chef signature</span>
                </label>
              </div>

              {formError && <p className="text-xs text-red-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setItemModal(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640]"
                >
                  {savingItem ? 'Saving...' : itemForm.id ? 'Save dish' : 'Add dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteCat)}
        title="Delete category?"
        description={`"${deleteCat?.name ?? ''}" will be removed. Dishes inside this category should be reassigned or deleted.`}
        confirmLabel="Delete category"
        destructive
        loading={deleting}
        onConfirm={confirmDeleteCategory}
        onCancel={() => setDeleteCat(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteItem)}
        title="Delete dish?"
        description={`"${deleteItem?.name ?? ''}" will be permanently removed from your digital menu.`}
        confirmLabel="Delete dish"
        destructive
        loading={deleting}
        onConfirm={confirmDeleteItem}
        onCancel={() => setDeleteItem(null)}
      />
    </div>
  );
}
