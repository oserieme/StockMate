import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  DEFAULT_PRODUCT_CATEGORIES,
  LIMITS,
  Product,
  PRODUCT_UNITS,
  ProductFormInput,
} from '../../types';
import { formatNaira } from '../../lib/format';
import { formatReadableError } from '../../lib/firebase';
import { Modal } from '../ui/Modal';

interface ProductModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: ProductFormInput, existing?: Product | null) => Promise<void>;
  existing?: Product | null;
  categories: string[];
}

export function ProductModal({
  open,
  onClose,
  onSave,
  existing,
  categories,
}: ProductModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<string>(DEFAULT_PRODUCT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [unit, setUnit] = useState<string>('pcs');
  const [buyingPrice, setBuyingPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [minThreshold, setMinThreshold] = useState('5');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mergedCategories = Array.from(
    new Set([...DEFAULT_PRODUCT_CATEGORIES, ...categories]),
  );

  useEffect(() => {
    if (open) {
      setName(existing?.name ?? '');
      setSku(existing?.sku ?? '');
      setCategory(existing?.category ?? mergedCategories[0] ?? 'General');
      setCustomCategory('');
      setUnit(existing?.unit ?? 'pcs');
      setBuyingPrice(existing ? String(existing.buyingPrice) : '');
      setSellingPrice(existing ? String(existing.sellingPrice) : '');
      setQuantity(existing ? String(existing.quantity) : '0');
      setMinThreshold(existing ? String(existing.minThreshold) : '5');
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing]);

  const parsedBuy = Number(buyingPrice);
  const parsedSell = Number(sellingPrice);
  const unitMargin =
    Number.isFinite(parsedBuy) && Number.isFinite(parsedSell) && sellingPrice !== ''
      ? parsedSell - parsedBuy
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalCategory =
      category === '__custom__' ? customCategory.trim() : category.trim();

    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }
    if (!finalCategory) {
      setError('Please select or enter a product category.');
      return;
    }
    if (buyingPrice === '' || !Number.isFinite(parsedBuy) || parsedBuy < 0) {
      setError('Enter a valid buying price (0 or higher).');
      return;
    }
    if (sellingPrice === '' || !Number.isFinite(parsedSell) || parsedSell < 0) {
      setError('Enter a valid selling price (0 or higher).');
      return;
    }
    const parsedQty = existing ? existing.quantity : Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty < 0) {
      setError('Enter a valid opening stock quantity.');
      return;
    }
    const parsedMin = Number(minThreshold);
    if (!Number.isFinite(parsedMin) || parsedMin < 0) {
      setError('Enter a valid minimum stock threshold.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          sku: sku.trim(),
          category: finalCategory,
          unit,
          buyingPrice: parsedBuy,
          sellingPrice: parsedSell,
          quantity: Math.floor(parsedQty),
          minThreshold: Math.floor(parsedMin),
        },
        existing,
      );
      onClose();
    } catch (err) {
      setError(formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit Product' : 'Add New Product'}
      subtitle={
        existing
          ? 'To adjust available stock quantity, use Restock / Adjust in Inventory so movement history stays accurate.'
          : 'Enter product details, pricing in Naira (₦), and opening stock.'
      }
      maxWidthClass="max-w-xl"
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Product Name
            </label>
            <input
              id="prod-name"
              type="text"
              required
              maxLength={LIMITS.PRODUCT_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Peak Full Cream Milk 400g"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div>
            <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1.5">
              Code / SKU (optional)
            </label>
            <input
              id="prod-sku"
              type="text"
              maxLength={LIMITS.SKU_MAX}
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. PK-400"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-cat" className="block text-xs font-medium text-slate-700 mb-1.5">
              Category
            </label>
            <select
              id="prod-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
            >
              {mergedCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__custom__">+ Add custom category...</option>
            </select>
          </div>
          <div>
            <label htmlFor="prod-unit" className="block text-xs font-medium text-slate-700 mb-1.5">
              Unit
            </label>
            <select
              id="prod-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
            >
              {PRODUCT_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {category === '__custom__' && (
          <div>
            <label htmlFor="prod-custom-cat" className="block text-xs font-medium text-slate-700 mb-1.5">
              New Category Name
            </label>
            <input
              id="prod-custom-cat"
              type="text"
              required
              maxLength={LIMITS.CATEGORY_MAX}
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="e.g. Baby Care"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
            />
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-buy" className="block text-xs font-medium text-slate-700 mb-1.5">
              Buying Price (₦)
            </label>
            <input
              id="prod-buy"
              type="number"
              required
              min="0"
              step="0.01"
              max={LIMITS.MAX_PRICE}
              value={buyingPrice}
              onChange={(e) => setBuyingPrice(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prod-sell" className="block text-xs font-medium text-slate-700 mb-1.5">
              Selling Price (₦)
            </label>
            <input
              id="prod-sell"
              type="number"
              required
              min="0"
              step="0.01"
              max={LIMITS.MAX_PRICE}
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
            />
          </div>
        </div>

        {unitMargin !== null && (
          <p
            className={`text-xs ${
              unitMargin < 0 ? 'text-red-700' : 'text-[#0F624A]'
            }`}
          >
            Estimated profit per {unit}:{' '}
            <span className="font-mono tabular-nums font-medium">{formatNaira(unitMargin, true)}</span>
            {unitMargin < 0 && ' — selling price is below buying price'}
          </p>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-qty" className="block text-xs font-medium text-slate-700 mb-1.5">
              {existing ? 'Current Stock (read-only)' : 'Opening Stock Quantity'}
            </label>
            <input
              id="prod-qty"
              type="number"
              min="0"
              step="1"
              max={LIMITS.MAX_QTY}
              disabled={Boolean(existing)}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white disabled:bg-slate-50 border border-slate-300 rounded-lg text-slate-900 disabled:text-slate-500 font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prod-min" className="block text-xs font-medium text-slate-700 mb-1.5">
              Low-Stock Alert Threshold
            </label>
            <input
              id="prod-min"
              type="number"
              required
              min="0"
              step="1"
              max={LIMITS.MAX_QTY}
              value={minThreshold}
              onChange={(e) => setMinThreshold(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : existing ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
