import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, History, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type {
  InventoryHistoryRecord,
  JewelleryCategory,
  JewelleryItem,
  MakingChargeType,
  MaterialType,
} from '../../../shared/types.ts';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';
import { api, extractApiError, getAuthToken } from '../../services/api.ts';
import { formatCarat, formatDateTime, formatWeight } from '../../utils/format.ts';

const MATERIALS: MaterialType[] = ['Gold', 'Silver', 'Platinum', 'Diamond'];
const CATEGORIES: JewelleryCategory[] = [
  'Rings',
  'Chains',
  'Necklaces',
  'Earrings',
  'Bangles',
  'Bracelets',
  'Pendants',
  'Mangalsutra',
  'Anklets',
  'Other',
];

const EMPTY_FORM = {
  designId: '',
  name: '',
  material: 'Gold' as MaterialType,
  category: 'Rings' as JewelleryCategory,
  description: '',
  imageUrl: '/src/assets/images/gold_necklace_editorial_1798262881052.jpg',
  grossWeightGrams: '10',
  netMetalWeightGrams: '10',
  stoneWeightGrams: '0',
  purity: '22K',
  metalBaseForDiamond: 'Platinum' as 'Gold' | 'Platinum' | 'Silver',
  metalPurityForDiamond: '950',
  diamondCarat: '1.0',
  diamondCut: 'Ideal Round',
  diamondClarity: 'VS1',
  diamondColour: 'F',
  diamondSetting: 'Four-Prong',
  diamondCertification: 'GIA Certified',
  makingChargeType: 'per_gram' as MakingChargeType,
  makingChargeValue: '600',
  wastagePercentage: '8',
  stoneValue: '0',
  quantity: '5',
  featured: false,
  tags: '',
};

export function AdminInventoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<JewelleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [filterMat, setFilterMat] = useState<MaterialType | ''>('');
  const [filterCat, setFilterCat] = useState<JewelleryCategory | ''>('');
  const [showArchived, setShowArchived] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<JewelleryItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');

  // History drawer
  const [historyItem, setHistoryItem] = useState<JewelleryItem | null>(null);
  const [historyLogs, setHistoryLogs] = useState<InventoryHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ items: JewelleryItem[] }>('/jewellery/admin/all');
      setItems(res.data.items);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load inventory.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: JewelleryItem) => {
    setEditingItem(item);
    setForm({
      designId: item.designId,
      name: item.name,
      material: item.material,
      category: item.category,
      description: item.description,
      imageUrl: item.imageUrl,
      grossWeightGrams: String(item.grossWeightGrams),
      netMetalWeightGrams: String(item.netMetalWeightGrams),
      stoneWeightGrams: String(item.stoneWeightGrams),
      purity: item.purity,
      metalBaseForDiamond: item.metalBaseForDiamond ?? 'Platinum',
      metalPurityForDiamond: item.metalPurityForDiamond ?? '950',
      diamondCarat: String(item.diamondDetails?.carat ?? 1.0),
      diamondCut: item.diamondDetails?.cut ?? 'Ideal Round',
      diamondClarity: item.diamondDetails?.clarity ?? 'VS1',
      diamondColour: item.diamondDetails?.colour ?? 'F',
      diamondSetting: item.diamondDetails?.setting ?? 'Four-Prong',
      diamondCertification: item.diamondDetails?.certification ?? '',
      makingChargeType: item.makingChargeType,
      makingChargeValue: String(item.makingChargeValue),
      wastagePercentage: String(item.wastagePercentage),
      stoneValue: String(item.stoneValue),
      quantity: String(item.quantity),
      featured: item.featured,
      tags: (item.tags ?? []).join(', '),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const token = getAuthToken();
      const res = await fetch('/api/jewellery/upload-image', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed.');
      setForm((prev) => ({ ...prev, imageUrl: json.imageUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      material: form.material,
      category: form.category,
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      grossWeightGrams: Number(form.grossWeightGrams),
      netMetalWeightGrams: Number(form.netMetalWeightGrams),
      stoneWeightGrams: Number(form.stoneWeightGrams) || 0,
      purity: form.purity.trim(),
      makingChargeType: form.makingChargeType,
      makingChargeValue: Number(form.makingChargeValue),
      wastagePercentage: Number(form.wastagePercentage),
      stoneValue: Number(form.stoneValue) || 0,
      quantity: Number(form.quantity),
      featured: form.featured,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    if (form.material === 'Diamond') {
      payload.metalBaseForDiamond = form.metalBaseForDiamond;
      payload.metalPurityForDiamond = form.metalPurityForDiamond;
      payload.diamondDetails = {
        carat: Number(form.diamondCarat),
        cut: form.diamondCut.trim(),
        clarity: form.diamondClarity.trim(),
        colour: form.diamondColour.trim(),
        setting: form.diamondSetting.trim(),
        certification: form.diamondCertification.trim() || undefined,
      };
    }

    try {
      if (editingItem) {
        await api.put(`/jewellery/${editingItem.id}`, payload);
        notify(`Updated ${editingItem.designId}`);
      } else {
        await api.post('/jewellery', { ...payload, designId: form.designId.trim().toUpperCase() });
        notify(`Added design ${form.designId.trim().toUpperCase()}`);
      }
      setModalOpen(false);
      await loadInventory();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save jewellery design.'));
    } finally {
      setSaving(false);
    }
  };

  const adjustQuantity = async (item: JewelleryItem, nextQty: number) => {
    if (nextQty < 0) return;
    try {
      await api.patch(`/jewellery/${item.id}/stock`, {
        quantity: nextQty,
        note: `Quick adjustment from ${item.quantity} to ${nextQty}`,
      });
      await loadInventory();
      notify(`${item.designId} stock updated to ${nextQty}`);
    } catch (err) {
      setError(extractApiError(err, 'Unable to update stock.'));
    }
  };

  const toggleArchive = async (item: JewelleryItem) => {
    try {
      await api.patch(`/jewellery/${item.id}/archive`, { archived: !item.isArchived });
      await loadInventory();
      notify(item.isArchived ? `Restored ${item.designId}` : `Archived ${item.designId}`);
    } catch (err) {
      setError(extractApiError(err, 'Unable to change archive status.'));
    }
  };

  const handleDelete = async (item: JewelleryItem) => {
    try {
      const res = await api.delete<{ deleted: boolean; archivedInstead?: boolean }>(`/jewellery/${item.id}`);
      await loadInventory();
      notify(
        res.data.archivedInstead
          ? `${item.designId} archived to preserve historical quote records.`
          : `Deleted ${item.designId}`
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete design.'));
    }
  };

  const openHistory = async (item: JewelleryItem) => {
    setHistoryItem(item);
    setHistoryLoading(true);
    try {
      const res = await api.get<{ history: InventoryHistoryRecord[] }>(
        `/jewellery/history/logs?jewelleryId=${encodeURIComponent(item.id)}`
      );
      setHistoryLogs(res.data.history);
    } catch {
      setHistoryLogs([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!showArchived && item.isArchived) return false;
      if (filterMat && item.material !== filterMat) return false;
      if (filterCat && item.category !== filterCat) return false;
      if (q) {
        const hay = `${item.designId} ${item.name} ${item.purity} ${item.material} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, filterMat, filterCat, showArchived]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DFD3] pb-5">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311] sm:text-4xl">
            Jewellery Inventory
          </h1>
          <p className="mt-1 text-xs text-[#5F594F]">
            Add designs, upload images, adjust stock quantities, and inspect change history.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 bg-[#141311] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2722] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Design</span>
        </button>
      </div>

      {toast && (
        <div className="border border-[#BDD5C3] bg-[#F3F9F4] px-4 py-2.5 text-xs font-medium text-[#2F5E3E]">
          {toast}
        </div>
      )}

      {error && (
        <div className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 border border-[#E5DFD3] bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8477]" aria-hidden="true" />
          <label htmlFor="inv-search" className="sr-only">Search inventory</label>
          <input
            id="inv-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Design ID, name, purity…"
            className="w-full border border-[#D8D0C0] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm focus:border-[#7E6028]"
          />
        </div>

        <select
          aria-label="Filter by material"
          value={filterMat}
          onChange={(e) => setFilterMat(e.target.value as MaterialType | '')}
          className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-sm"
        >
          <option value="">All materials</option>
          {MATERIALS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value as JewelleryCategory | '')}
          className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-sm"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 text-xs text-[#5F594F] cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          <span>Show archived</span>
        </label>
      </div>

      {/* Inventory Table */}
      <div className="overflow-x-auto border border-[#E5DFD3] bg-white">
        <table className="w-full text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-xs text-[#5F594F]">
              <th className="px-4 py-3 font-medium">Design</th>
              <th className="px-4 py-3 font-medium">Material / Category</th>
              <th className="px-4 py-3 font-medium text-right">Weight / Carat</th>
              <th className="px-4 py-3 font-medium text-center">Stock Qty</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-[#5F594F]">Loading inventory…</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-[#5F594F]">No designs match your filters.</td>
              </tr>
            ) : (
              filtered.map((item) => {
                const statusLabel = item.isArchived
                  ? 'Archived'
                  : item.isAvailable && item.quantity > 0
                    ? 'Available'
                    : 'Out of Stock';
                const statusClass = item.isArchived
                  ? 'text-[#5F594F]'
                  : item.isAvailable && item.quantity > 0
                    ? 'text-[#2F5E3E]'
                    : 'text-[#8C3B2B]';

                return (
                  <tr key={item.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-14 shrink-0 overflow-hidden bg-[#F3F0EA]">
                          <ImageWithFallback src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-medium text-[#7E6028]">{item.designId}</p>
                          <p className="truncate font-medium text-[#141311] max-w-[240px]">{item.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5F594F]">
                      <span className="text-[#141311]">{item.material}</span> ({item.purity}) · {item.category}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#141311]">
                      <div>{formatWeight(item.netMetalWeightGrams)}</div>
                      {item.diamondDetails && (
                        <div className="text-[#7E6028]">{formatCarat(item.diamondDetails.carat)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void adjustQuantity(item, Math.max(0, item.quantity - 1))}
                          aria-label={`Decrease stock for ${item.designId}`}
                          disabled={item.isArchived || item.quantity <= 0}
                          className="h-7 w-7 border border-[#D8D0C0] bg-white text-xs hover:border-[#141311] disabled:opacity-40 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-medium">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => void adjustQuantity(item, item.quantity + 1)}
                          aria-label={`Increase stock for ${item.designId}`}
                          disabled={item.isArchived}
                          className="h-7 w-7 border border-[#D8D0C0] bg-white text-xs hover:border-[#141311] disabled:opacity-40 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${statusClass}`}>{statusLabel}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openHistory(item)}
                          aria-label={`View history for ${item.designId}`}
                          className="border border-[#E5DFD3] p-1.5 text-[#5F594F] hover:border-[#141311] hover:text-[#141311] cursor-pointer"
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Edit ${item.designId}`}
                          className="border border-[#E5DFD3] p-1.5 text-[#5F594F] hover:border-[#141311] hover:text-[#141311] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleArchive(item)}
                          aria-label={item.isArchived ? `Restore ${item.designId}` : `Archive ${item.designId}`}
                          className="border border-[#E5DFD3] p-1.5 text-[#5F594F] hover:border-[#7E6028] hover:text-[#7E6028] cursor-pointer"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          aria-label={`Delete ${item.designId}`}
                          className="border border-[#E5DFD3] p-1.5 text-[#5F594F] hover:border-[#8C3B2B] hover:text-[#8C3B2B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label={editingItem ? 'Edit design' : 'Add jewellery design'}>
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col border border-[#E5DFD3] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
              <h2 className="font-editorial text-2xl font-semibold text-[#141311]">
                {editingItem ? `Edit ${editingItem.designId}` : 'Add New Jewellery Design'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close form"
                className="p-1 text-[#5F594F] hover:text-[#141311] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-design-id" className="block text-xs font-medium text-[#141311]">Design ID *</label>
                  <input
                    id="f-design-id"
                    type="text"
                    required
                    disabled={Boolean(editingItem)}
                    value={form.designId}
                    onChange={(e) => setForm({ ...form, designId: e.target.value.toUpperCase() })}
                    placeholder="AUR-G-112"
                    className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono uppercase disabled:bg-[#F3F0EA]"
                  />
                </div>
                <div>
                  <label htmlFor="f-name" className="block text-xs font-medium text-[#141311]">Jewellery Name *</label>
                  <input
                    id="f-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full border border-[#D8D0C0] px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="f-material" className="block text-xs font-medium text-[#141311]">Material *</label>
                  <select
                    id="f-material"
                    value={form.material}
                    onChange={(e) => {
                      const nextMat = e.target.value as MaterialType;
                      const defaultPurity =
                        nextMat === 'Gold' ? '22K' : nextMat === 'Silver' ? '925' : nextMat === 'Platinum' ? '950' : 'VS1';
                      setForm({ ...form, material: nextMat, purity: defaultPurity });
                    }}
                    className="mt-1 w-full border border-[#D8D0C0] px-3 py-2"
                  >
                    {MATERIALS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-category" className="block text-xs font-medium text-[#141311]">Category *</label>
                  <select
                    id="f-category"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as JewelleryCategory })}
                    className="mt-1 w-full border border-[#D8D0C0] px-3 py-2"
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-purity" className="block text-xs font-medium text-[#141311]">Purity / Grade *</label>
                  <input
                    id="f-purity"
                    type="text"
                    required
                    value={form.purity}
                    onChange={(e) => setForm({ ...form, purity: e.target.value })}
                    className="mt-1 w-full border border-[#D8D0C0] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="f-desc" className="block text-xs font-medium text-[#141311]">Description *</label>
                <textarea
                  id="f-desc"
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full border border-[#D8D0C0] px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-img" className="block text-xs font-medium text-[#141311]">Image URL</label>
                  <input
                    id="f-img"
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="f-upload" className="block text-xs font-medium text-[#141311]">Or Upload Image (JPEG/PNG/WebP)</label>
                  <label
                    htmlFor="f-upload"
                    className="mt-1 flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#C8C0B2] bg-[#FAF9F6] px-3 py-2 text-xs hover:border-[#7E6028]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{uploading ? 'Uploading…' : 'Choose image file'}</span>
                    <input id="f-upload" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleImageUpload} />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label htmlFor="f-gross" className="block text-xs font-medium text-[#141311]">Gross Weight (g)</label>
                  <input id="f-gross" type="number" step="0.01" min="0" required value={form.grossWeightGrams} onChange={(e) => setForm({ ...form, grossWeightGrams: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label htmlFor="f-net" className="block text-xs font-medium text-[#141311]">Net Metal (g)</label>
                  <input id="f-net" type="number" step="0.01" min="0" required value={form.netMetalWeightGrams} onChange={(e) => setForm({ ...form, netMetalWeightGrams: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label htmlFor="f-stone-wt" className="block text-xs font-medium text-[#141311]">Stone Weight (g)</label>
                  <input id="f-stone-wt" type="number" step="0.01" min="0" value={form.stoneWeightGrams} onChange={(e) => setForm({ ...form, stoneWeightGrams: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label htmlFor="f-qty" className="block text-xs font-medium text-[#141311]">Quantity *</label>
                  <input id="f-qty" type="number" step="1" min="0" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
              </div>

              {form.material === 'Diamond' && (
                <div className="grid grid-cols-2 gap-3 border border-[#E5DFD3] bg-[#FAF9F6] p-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="f-d-base" className="block text-xs font-medium text-[#141311]">Mount Metal</label>
                    <select id="f-d-base" value={form.metalBaseForDiamond} onChange={(e) => setForm({ ...form, metalBaseForDiamond: e.target.value as 'Gold' | 'Platinum' | 'Silver' })} className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs">
                      <option value="Platinum">Platinum</option>
                      <option value="Gold">Gold</option>
                      <option value="Silver">Silver</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f-d-bp" className="block text-xs font-medium text-[#141311]">Mount Purity</label>
                    <input id="f-d-bp" type="text" value={form.metalPurityForDiamond} onChange={(e) => setForm({ ...form, metalPurityForDiamond: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="f-d-carat" className="block text-xs font-medium text-[#141311]">Carat</label>
                    <input id="f-d-carat" type="number" step="0.01" min="0.01" value={form.diamondCarat} onChange={(e) => setForm({ ...form, diamondCarat: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 font-mono text-xs" />
                  </div>
                  <div>
                    <label htmlFor="f-d-cut" className="block text-xs font-medium text-[#141311]">Cut</label>
                    <input id="f-d-cut" type="text" value={form.diamondCut} onChange={(e) => setForm({ ...form, diamondCut: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="f-d-clarity" className="block text-xs font-medium text-[#141311]">Clarity</label>
                    <input id="f-d-clarity" type="text" value={form.diamondClarity} onChange={(e) => setForm({ ...form, diamondClarity: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="f-d-colour" className="block text-xs font-medium text-[#141311]">Colour</label>
                    <input id="f-d-colour" type="text" value={form.diamondColour} onChange={(e) => setForm({ ...form, diamondColour: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label htmlFor="f-mk-type" className="block text-xs font-medium text-[#141311]">Making Type</label>
                  <select id="f-mk-type" value={form.makingChargeType} onChange={(e) => setForm({ ...form, makingChargeType: e.target.value as MakingChargeType })} className="mt-1 w-full border border-[#D8D0C0] px-2.5 py-2 text-xs">
                    <option value="per_gram">Per gram</option>
                    <option value="fixed">Fixed</option>
                    <option value="percentage">Percentage</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="f-mk-val" className="block text-xs font-medium text-[#141311]">Making Value</label>
                  <input id="f-mk-val" type="number" step="0.01" min="0" required value={form.makingChargeValue} onChange={(e) => setForm({ ...form, makingChargeValue: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label htmlFor="f-wastage" className="block text-xs font-medium text-[#141311]">Wastage (%)</label>
                  <input id="f-wastage" type="number" step="0.1" min="0" max="100" required value={form.wastagePercentage} onChange={(e) => setForm({ ...form, wastagePercentage: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label htmlFor="f-stone-val" className="block text-xs font-medium text-[#141311]">Stone Value</label>
                  <input id="f-stone-val" type="number" step="1" min="0" value={form.stoneValue} onChange={(e) => setForm({ ...form, stoneValue: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-center">
                <div>
                  <label htmlFor="f-tags" className="block text-xs font-medium text-[#141311]">Tags (comma-separated)</label>
                  <input id="f-tags" type="text" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="daily wear, lightweight, minimal" className="mt-1 w-full border border-[#D8D0C0] px-3 py-2 text-xs" />
                </div>
                <label className="mt-4 inline-flex items-center gap-2 text-xs text-[#141311] cursor-pointer">
                  <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
                  <span>Feature on storefront homepage</span>
                </label>
              </div>

              {formError && (
                <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-3.5 py-2.5 text-xs text-[#8C3B2B]" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-[#E5DFD3] pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="border border-[#D8D0C0] px-5 py-2 text-xs font-medium text-[#141311] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="bg-[#141311] px-6 py-2 text-xs font-medium text-[#FAF9F6] disabled:opacity-50 cursor-pointer">
                  {saving ? 'Saving…' : editingItem ? 'Save Changes' : 'Add Design'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Drawer */}
      {historyItem && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45" role="dialog" aria-modal="true" aria-label={`History for ${historyItem.designId}`}>
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#E5DFD3] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#141311]">{historyItem.designId}</h2>
                <p className="text-xs text-[#5F594F]">Inventory movement history</p>
              </div>
              <button type="button" onClick={() => setHistoryItem(null)} aria-label="Close history" className="p-1 text-[#5F594F] cursor-pointer">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {historyLoading ? (
                <p className="text-sm text-[#5F594F]">Loading history…</p>
              ) : historyLogs.length === 0 ? (
                <p className="text-sm text-[#5F594F]">No recorded changes yet.</p>
              ) : (
                <ol className="space-y-4">
                  {historyLogs.map((log) => (
                    <li key={log.id} className="border-b border-[#EFECE5] pb-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium capitalize text-[#141311]">{log.action.replace('_', ' ')}</span>
                        <span className="text-[#5F594F] tabular-nums">{formatDateTime(log.timestamp)}</span>
                      </div>
                      <p className="mt-1 text-[#5F594F]">{log.note}</p>
                      {(log.previousQuantity !== undefined || log.newQuantity !== undefined) && (
                        <p className="mt-1 font-mono text-[#7E6028] tabular-nums">
                          Qty: {log.previousQuantity ?? '—'} → {log.newQuantity ?? '—'}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-[#8C8477]">By {log.performedBy}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
