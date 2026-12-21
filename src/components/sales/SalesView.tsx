import React, { useMemo, useState } from 'react';
import { AlertCircle, Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import {
  CartItem,
  LIMITS,
  PAYMENT_METHODS,
  PaymentMethod,
  Product,
  Sale,
} from '../../types';
import { formatDateTime, formatNaira, formatNumber, roundMoney } from '../../lib/format';
import { getSaleMetrics } from '../../lib/salesAnalytics';
import { formatReadableError } from '../../lib/firebase';
import { EmptyState } from '../ui/EmptyState';

interface SalesViewProps {
  products: Product[];
  sales: Sale[];
  loading: boolean;
  onCompleteSale: (params: {
    cart: CartItem[];
    customerName: string;
    paymentMethod: PaymentMethod;
    note: string;
  }) => Promise<{ saleId: string; receiptNumber: string }>;
  onViewSale: (sale: Sale) => void;
  onAddProduct: () => void;
}

export function SalesView({
  products,
  sales,
  loading,
  onCompleteSale,
  onViewSale,
  onAddProduct,
}: SalesViewProps) {
  const [tab, setTab] = useState<'pos' | 'history'>('pos');
  const [search, setSearch] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.sku ?? '').toLowerCase().includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search]);

  const filteredSales = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sales.filter(
      (s) =>
        !q ||
        s.receiptNumber.toLowerCase().includes(q) ||
        (s.customerName ?? '').toLowerCase().includes(q) ||
        s.paymentMethod.toLowerCase().includes(q) ||
        s.items.some((i) => i.productName.toLowerCase().includes(q)),
    );
  }, [sales, historySearch]);

  // Keep cart synced with live product stock/price changes
  const syncedCart = useMemo(
    () =>
      cart
        .map((entry) => {
          const live = products.find((p) => p.id === entry.product.id);
          if (!live) return null;
          return { product: live, quantity: entry.quantity };
        })
        .filter((item): item is CartItem => item !== null),
    [cart, products],
  );

  const addToCart = (product: Product) => {
    setError(null);
    if (product.quantity <= 0) {
      setError(`${product.name} is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) {
          setError(`Only ${product.quantity} ${product.unit} of ${product.name} available.`);
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      if (prev.length >= LIMITS.MAX_SALE_ITEMS) {
        setError(`Maximum ${LIMITS.MAX_SALE_ITEMS} distinct products per receipt.`);
        return prev;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    setError(null);
    const live = products.find((p) => p.id === productId);
    if (!live) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.product.id !== productId));
      return;
    }
    if (nextQty > live.quantity) {
      setError(`Only ${live.quantity} ${live.unit} of ${live.name} available.`);
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.product.id === productId ? { ...c, quantity: Math.floor(nextQty) } : c)),
    );
  };

  const totals = useMemo(() => {
    let amount = 0;
    let profit = 0;
    let units = 0;
    let hasStockError = false;
    for (const item of syncedCart) {
      const selling = roundMoney(Number(item.product.sellingPrice) || 0);
      const buying = roundMoney(Number(item.product.buyingPrice) || 0);
      const lineTotal = roundMoney(selling * item.quantity);
      const lineProfit = roundMoney((selling - buying) * item.quantity);
      amount = roundMoney(amount + lineTotal);
      profit = roundMoney(profit + lineProfit);
      units += item.quantity;
      if (item.quantity > item.product.quantity) hasStockError = true;
    }
    return {
      amount,
      profit,
      units,
      hasStockError,
    };
  }, [syncedCart]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (syncedCart.length === 0) {
      setError('Select at least one product to record a sale.');
      return;
    }
    if (totals.hasStockError) {
      setError('One or more items exceed available stock. Please adjust quantities.');
      return;
    }
    setSubmitting(true);
    try {
      await onCompleteSale({
        cart: syncedCart,
        customerName: customerName.trim(),
        paymentMethod,
        note: note.trim(),
      });
      setCart([]);
      setCustomerName('');
      setNote('');
      setPaymentMethod('Cash');
    } catch (err) {
      setError(formatReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Sales &amp; Checkout</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatic totals, live stock checks, and locked historical prices on every receipt
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('pos')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'pos'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Sale
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'history'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sales History ({sales.length})
          </button>
        </div>
      </div>

      {tab === 'pos' ? (
        products.length === 0 && !loading ? (
          <div className="bg-white border border-slate-200 rounded-xl">
            <EmptyState
              title="Add products before recording a sale"
              description="Once your products and stock quantities are added, you can ring up customers right here."
              actionLabel="Add first product"
              onAction={onAddProduct}
              showIllustration
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Product selector */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products to add to cart..."
                    aria-label="Search products for sale"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              {loading ? (
                <div className="p-4 space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-14 bg-slate-50 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <EmptyState
                  title="No matching products"
                  description="Try a different search term to find the item."
                />
              ) : (
                <ul className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                  {filteredProducts.map((product) => {
                    const inCart = syncedCart.find((c) => c.product.id === product.id)?.quantity ?? 0;
                    const out = product.quantity <= 0;
                    const atLimit = inCart >= product.quantity;
                    return (
                      <li
                        key={product.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {product.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{product.category}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                out
                                  ? 'text-red-700 font-medium'
                                  : product.quantity <= product.minThreshold
                                    ? 'text-amber-700 font-medium'
                                    : 'text-slate-600'
                              }
                            >
                              {out ? 'Out of stock' : `${product.quantity} ${product.unit} available`}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                            {formatNaira(product.sellingPrice)}
                          </span>
                          <button
                            type="button"
                            disabled={out || atLimit}
                            onClick={() => addToCart(product)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F624A] border border-slate-200 hover:bg-[#EFFAF5] rounded-lg transition-colors disabled:opacity-40 disabled:hover:bg-transparent whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {inCart > 0 ? `Add (${inCart})` : 'Add'}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Right: Cart & Checkout */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">Current Sale</h3>
                {syncedCart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCart([]);
                      setError(null);
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-red-600"
                  >
                    Clear cart
                  </button>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleCheckout} className="mt-4 space-y-4">
                {syncedCart.length === 0 ? (
                  <div className="py-10 text-center text-slate-500">
                    <ShoppingBag className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium text-slate-700">No items selected</p>
                    <p className="text-xs mt-1">Click “Add” on any product to start building a sale.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto -mx-1 px-1">
                    {syncedCart.map(({ product, quantity }) => (
                      <li key={product.id} className="py-2.5 flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {product.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {formatNaira(product.sellingPrice)} × {quantity} ={' '}
                            <span className="text-slate-900 font-medium">
                              {formatNaira(product.sellingPrice * quantity)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity - 1)}
                            aria-label={`Decrease quantity of ${product.name}`}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={product.quantity}
                            value={quantity}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v)) updateCartQty(product.id, v);
                            }}
                            aria-label={`Quantity for ${product.name}`}
                            className="w-12 text-center py-1 text-xs font-mono tabular-nums border border-slate-200 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity + 1)}
                            disabled={quantity >= product.quantity}
                            aria-label={`Increase quantity of ${product.name}`}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 0)}
                            aria-label={`Remove ${product.name}`}
                            className="p-1.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div>
                    <label
                      htmlFor="sale-customer"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Customer Name (optional)
                    </label>
                    <input
                      id="sale-customer"
                      type="text"
                      maxLength={LIMITS.CUSTOMER_NAME_MAX}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Walk-in customer"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      Payment Method
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                      {PAYMENT_METHODS.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            paymentMethod === method
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sale-note" className="block text-xs font-medium text-slate-700 mb-1">
                      Note (optional)
                    </label>
                    <input
                      id="sale-note"
                      type="text"
                      maxLength={LIMITS.NOTE_MAX}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Paid via OPay transfer"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Total Units</span>
                    <span className="font-mono tabular-nums">{formatNumber(totals.units)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#0F624A]">
                    <span>Estimated Profit</span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatNaira(totals.profit, true)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-lg font-semibold text-slate-900 pt-1">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatNaira(totals.amount, true)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || syncedCart.length === 0 || totals.hasStockError}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving sale & updating stock...'
                    : `Complete Sale · ${formatNaira(totals.amount)}`}
                </button>
              </form>
            </section>
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search receipts by number, customer, or product..."
                aria-label="Search sales history"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          {filteredSales.length === 0 ? (
            <EmptyState
              title={sales.length === 0 ? 'No sales recorded yet' : 'No matching receipts'}
              description={
                sales.length === 0
                  ? 'Completed sales will be saved here with full product price history.'
                  : 'Try another search term.'
              }
              actionLabel={sales.length === 0 ? 'Start new sale' : undefined}
              onAction={sales.length === 0 ? () => setTab('pos') : undefined}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6 whitespace-nowrap">Receipt</th>
                    <th className="py-3 px-4 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                    <th className="py-3 px-4 whitespace-nowrap">Payment</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Units</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Gross Profit</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSales.map((sale) => {
                    const computed = getSaleMetrics(sale);
                    return (
                      <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-6 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                          {sale.receiptNumber}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(sale.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {sale.customerName || 'Walk-in customer'}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {sale.paymentMethod}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatNumber(computed.units)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatNaira(computed.revenue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F624A] whitespace-nowrap">
                          {formatNaira(computed.profit)}
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onViewSale(sale)}
                            className="text-xs font-medium text-[#0F624A] hover:underline"
                          >
                            View Receipt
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
      )}
    </div>
  );
}
