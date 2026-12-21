import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { LIMITS, Product } from '../../types';
import { formatNaira, formatNumber } from '../../lib/format';
import { formatReadableError } from '../../lib/firebase';
import { Modal } from '../ui/Modal';

interface StockMovementModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  initialProduct?: Product | null;
  onSubmit: (
    productId: string,
    params: {
      type: 'restock' | 'adjustment';
      quantityChange: number;
      note: string;
      newBuyingPrice?: number;
    },
  ) => Promise<void>;
}

export function StockMovementModal({
  open,
  onClose,
  products,
  initialProduct,
  onSubmit,
}: StockMovementModalProps) {
  const [productId, setProductId] = useState('');
  const [mode, setMode] = useState<'restock' | 'remove'>('restock');
  const [qty, setQty] = useState('');
  const [newBuyingPrice, setNewBuyingPrice] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const target = initialProduct ?? products[0] ?? null;
      setProductId(target?.id ?? '');
      setMode('restock');
      setQty('');
      setNewBuyingPrice(target ? String(target.buyingPrice) : '');
      setNote('');
      setError(null);
    }
  }, [open, initialProduct, products]);

  const selectedProduct = products.find((p) => p.id === productId) ?? null;

  const handleProductChange = (id: string) => {
    setProductId(id);
    const prod = products.find((p) => p.id === id);
    if (prod) setNewBuyingPrice(String(prod.buyingPrice));
  };

  const parsedQty = Math.floor(Number(qty));
  const resultingStock =
    selectedProduct && Number.isFinite(parsedQty) && qty !== ''
      ? mode === 'restock'
        ? selectedProduct.quantity + parsedQty
        : selectedProduct.quantity - parsedQty
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedProduct) {
      setError('Please select a product.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('Enter a quantity greater than 0.');
      return;
    }
    const change = mode === 'restock' ? parsedQty : -parsedQty;
    if (selectedProduct.quantity + change < 0) {
      setError(
        `Cannot remove ${parsedQty} ${selectedProduct.unit}. Only ${selectedProduct.quantity} available.`,
      );
      return;
    }

    let updatedCost: number | undefined;
    if (mode === 'restock' && newBuyingPrice.trim() !== '') {
      const parsedCost = Number(newBuyingPrice);
      if (!Number.isFinite(parsedCost) || parsedCost < 0 || parsedCost > LIMITS.MAX_PRICE) {
        setError('Enter a valid buying price.');
        return;
      }
      if (parsedCost !== selectedProduct.buyingPrice) {
        updatedCost = parsedCost;
      }
    }

    setSaving(true);
    try {
      await onSubmit(selectedProduct.id, {
        type: mode === 'restock' ? 'restock' : 'adjustment',
        quantityChange: change,
        note: note.trim(),
        newBuyingPrice: updatedCost,
      });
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
      title={mode === 'restock' ? 'Record Incoming Stock' : 'Adjust Stock Down'}
      subtitle="Every update is saved atomically to your stock movement history."
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented mode switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('restock')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              mode === 'restock'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Add Incoming Stock
          </button>
          <button
            type="button"
            onClick={() => setMode('remove')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              mode === 'remove'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Remove / Damaged
          </button>
        </div>

        <div>
          <label htmlFor="mv-prod" className="block text-xs font-medium text-slate-700 mb-1.5">
            Product
          </label>
          <select
            id="mv-prod"
            required
            value={productId}
            onChange={(e) => handleProductChange(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.quantity} {p.unit} in stock)
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="mv-qty" className="block text-xs font-medium text-slate-700 mb-1.5">
              {mode === 'restock' ? 'Quantity Received' : 'Quantity to Deduct'}
            </label>
            <input
              id="mv-qty"
              type="number"
              required
              min="1"
              step="1"
              max={LIMITS.MAX_QTY}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="e.g. 24"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
            />
          </div>

          {mode === 'restock' && (
            <div>
              <label htmlFor="mv-cost" className="block text-xs font-medium text-slate-700 mb-1.5">
                Unit Buying Price (₦)
              </label>
              <input
                id="mv-cost"
                type="number"
                min="0"
                step="0.01"
                max={LIMITS.MAX_PRICE}
                value={newBuyingPrice}
                onChange={(e) => setNewBuyingPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums"
              />
            </div>
          )}
        </div>

        {selectedProduct && resultingStock !== null && (
          <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
            <span className="text-slate-600">Updated stock level</span>
            <span
              className={`font-mono tabular-nums font-medium ${
                resultingStock < 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {formatNumber(selectedProduct.quantity)} → {formatNumber(resultingStock)}{' '}
              {selectedProduct.unit}
            </span>
          </div>
        )}

        <div>
          <label htmlFor="mv-note" className="block text-xs font-medium text-slate-700 mb-1.5">
            Note / Supplier (optional)
          </label>
          <input
            id="mv-note"
            type="text"
            maxLength={LIMITS.NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              mode === 'restock'
                ? 'e.g. Delivery from Balogun distributor'
                : 'e.g. Damaged packaging or expired stock'
            }
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
          />
        </div>

        {mode === 'restock' && selectedProduct && newBuyingPrice !== '' && (
          <p className="text-xs text-slate-500">
            Current saved buying price: {formatNaira(selectedProduct.buyingPrice, true)}. Updating
            it here applies to future sales only—past receipts keep their original prices.
          </p>
        )}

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
            disabled={saving || !selectedProduct}
            className={`px-5 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 ${
              mode === 'remove'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#0F624A] hover:bg-[#0C4F3C]'
            }`}
          >
            {saving
              ? 'Updating...'
              : mode === 'restock'
                ? 'Record Stock In'
                : 'Apply Adjustment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
