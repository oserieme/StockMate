import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Product, StockMovement } from '../../types';
import { formatDateTime, formatNaira, formatNumber } from '../../lib/format';
import { EmptyState } from '../ui/EmptyState';

interface InventoryViewProps {
  products: Product[];
  movements: StockMovement[];
  loading: boolean;
  onOpenRestock: (product?: Product) => void;
  onAddProduct: () => void;
}

const MOVEMENT_LABELS: Record<StockMovement['type'], string> = {
  initial: 'Opening Stock',
  restock: 'Incoming Stock',
  sale: 'Sale Deduction',
  adjustment: 'Adjustment',
};

export function InventoryView({
  products,
  movements,
  loading,
  onOpenRestock,
  onAddProduct,
}: InventoryViewProps) {
  const [tab, setTab] = useState<'low' | 'all' | 'history'>('low');
  const [search, setSearch] = useState('');

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.quantity <= p.minThreshold)
        .sort((a, b) => a.quantity - b.quantity),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const source = tab === 'low' ? lowStockProducts : products;
    const q = search.trim().toLowerCase();
    return source
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      .sort((a, b) => (tab === 'low' ? a.quantity - b.quantity : a.name.localeCompare(b.name)));
  }, [tab, lowStockProducts, products, search]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter(
      (m) =>
        !q ||
        m.productName.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q) ||
        MOVEMENT_LABELS[m.type].toLowerCase().includes(q),
    );
  }, [movements, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Inventory &amp; Stock History</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lowStockProducts.length} item{lowStockProducts.length === 1 ? '' : 's'} below minimum
            threshold · {movements.length} recorded movement{movements.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenRestock()}
          disabled={products.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Record Incoming Stock
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setTab('low')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'low'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Low-Stock ({lowStockProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Stock ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'history'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Movement History
            </button>
          </div>

          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'history' ? 'Search history...' : 'Filter products...'}
              aria-label="Filter inventory"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 bg-slate-50 rounded-md animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title="No inventory items yet"
            description="Add products to your catalog first, then record deliveries and track every stock movement here."
            actionLabel="Add first product"
            onAction={onAddProduct}
            showIllustration
          />
        ) : tab === 'history' ? (
          filteredMovements.length === 0 ? (
            <EmptyState
              title="No stock movements recorded"
              description="Deliveries, opening balances, manual adjustments, and sales deductions will appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Product</th>
                    <th className="py-3 px-4 whitespace-nowrap">Movement</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Change</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Before → After</th>
                    <th className="py-3 px-6 whitespace-nowrap">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMovements.map((mv) => {
                    const positive = mv.quantityChange > 0;
                    return (
                      <tr key={mv.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-6 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(mv.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {mv.productName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {MOVEMENT_LABELS[mv.type]}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                            positive ? 'text-[#0F624A]' : 'text-red-700'
                          }`}
                        >
                          {positive ? `+${mv.quantityChange}` : mv.quantityChange}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                          {formatNumber(mv.quantityBefore)} → {formatNumber(mv.quantityAfter)}
                        </td>
                        <td className="py-3 px-6 text-xs text-slate-500 max-w-xs truncate">
                          {mv.note || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            title={tab === 'low' ? 'No low-stock warnings' : 'No matching items'}
            description={
              tab === 'low'
                ? 'Every product in your store is currently above its minimum threshold.'
                : 'Try adjusting your search query.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6 whitespace-nowrap">Product</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Available</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Min Level</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Stock Value (Cost)</th>
                  <th className="py-3 px-4 whitespace-nowrap">Health</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const isOut = product.quantity === 0;
                  const isLow = !isOut && product.quantity <= product.minThreshold;
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">
                        {product.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatNumber(product.quantity)} {product.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatNumber(product.minThreshold)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatNaira(product.quantity * product.buyingPrice)}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs whitespace-nowrap ${
                          isOut
                            ? 'text-red-700 font-medium'
                            : isLow
                              ? 'text-amber-700 font-medium'
                              : 'text-[#0F624A]'
                        }`}
                      >
                        {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'Healthy'}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenRestock(product)}
                          className="px-3 py-1.5 text-xs font-medium text-[#0F624A] border border-slate-200 hover:bg-[#EFFAF5] rounded-lg transition-colors"
                        >
                          Restock / Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
