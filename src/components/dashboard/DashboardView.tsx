import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import { AppView, Product, Sale } from '../../types';
import {
  formatDateTime,
  formatNaira,
  formatNairaCompact,
  formatNumber,
} from '../../lib/format';
import { computeSalesAnalytics, getSaleMetrics } from '../../lib/salesAnalytics';
import { StatCard } from '../ui/StatCard';
import { EmptyState } from '../ui/EmptyState';

interface DashboardViewProps {
  products: Product[];
  sales: Sale[];
  todayKey: string;
  loading: boolean;
  onNavigate: (view: AppView) => void;
  onQuickAddProduct: () => void;
  onQuickRestock: (product: Product) => void;
  onViewSale: (sale: Sale) => void;
}

export function DashboardView({
  products,
  sales,
  todayKey,
  loading,
  onNavigate,
  onQuickAddProduct,
  onQuickRestock,
  onViewSale,
}: DashboardViewProps) {
  const analytics = useMemo(
    () => computeSalesAnalytics(sales, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sales, todayKey],
  );

  const inventoryStats = useMemo(() => {
    const lowStock = products
      .filter((p) => p.quantity <= p.minThreshold)
      .sort((a, b) => a.quantity - b.quantity);

    const outOfStockCount = products.filter((p) => p.quantity === 0).length;
    const stockRetailValue = products.reduce(
      (sum, p) => sum + (Number(p.sellingPrice) || 0) * (Number(p.quantity) || 0),
      0,
    );

    return {
      lowStock,
      outOfStockCount,
      stockRetailValue,
    };
  }, [products]);

  const recentSales = analytics.allSales.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Sales Today"
          value={formatNaira(analytics.daily.revenue)}
          meta={`${formatNumber(analytics.daily.count)} transaction${analytics.daily.count === 1 ? '' : 's'} · ${formatNumber(analytics.daily.units)} unit${analytics.daily.units === 1 ? '' : 's'}`}
          tone={analytics.daily.revenue > 0 ? 'positive' : 'default'}
          loading={loading}
        />
        <StatCard
          label="Total Products"
          value={formatNumber(products.length)}
          meta={`Shelf value ${formatNairaCompact(inventoryStats.stockRetailValue)}`}
          loading={loading}
        />
        <StatCard
          label="Total Revenue (All Time)"
          value={formatNaira(analytics.allTime.revenue)}
          meta={`Est. gross profit ${formatNairaCompact(analytics.allTime.profit)} · ${formatNumber(analytics.allTime.count)} receipt${analytics.allTime.count === 1 ? '' : 's'}`}
          tone="positive"
          loading={loading}
        />
        <StatCard
          label="Low-Stock Products"
          value={formatNumber(inventoryStats.lowStock.length)}
          meta={
            inventoryStats.outOfStockCount > 0
              ? `${inventoryStats.outOfStockCount} out of stock`
              : inventoryStats.lowStock.length > 0
                ? 'Needs restocking soon'
                : 'All stock healthy'
          }
          tone={
            inventoryStats.outOfStockCount > 0
              ? 'danger'
              : inventoryStats.lowStock.length > 0
                ? 'warning'
                : 'default'
          }
          loading={loading}
        />
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* 7-day sales chart */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Last 7 Days Sales</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily revenue recorded in Nigerian Naira (₦)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F624A] hover:underline whitespace-nowrap"
            >
              Open full reports
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full">
            {loading ? (
              <div className="h-full w-full bg-slate-50 rounded-lg animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.last7DaysChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatNairaCompact(Number(v))}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    width={64}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      formatNaira(Number(value), true),
                      name === 'revenue' ? 'Revenue' : 'Gross Profit',
                    ]}
                  />
                  <Bar dataKey="revenue" fill="#0F624A" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Low-stock alert panel */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Low-Stock Alerts</h2>
              <p className="text-xs text-slate-500 mt-0.5">Items at or below minimum level</p>
            </div>
            {inventoryStats.lowStock.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-[#0F624A] hover:underline whitespace-nowrap"
              >
                View all
              </button>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-50 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title="No products yet"
              description="Add your shop items to start tracking stock levels and low-stock warnings."
              actionLabel="Add first product"
              onAction={onQuickAddProduct}
              showIllustration
            />
          ) : inventoryStats.lowStock.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-800">All products are well stocked</p>
              <p className="mt-1 text-xs text-slate-500">
                Items will appear here when quantity drops to or below the minimum threshold.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {inventoryStats.lowStock.slice(0, 6).map((item) => {
                const isOut = item.quantity === 0;
                return (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{item.name}</div>
                      <div className="text-xs mt-0.5 flex items-center gap-1.5">
                        <span className={isOut ? 'text-red-700 font-medium' : 'text-amber-700 font-medium'}>
                          {isOut ? 'Out of stock' : `${item.quantity} ${item.unit} left`}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500">Min {item.minThreshold}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickRestock(item)}
                      className="px-3 py-1.5 text-xs font-medium text-[#0F624A] border border-slate-200 hover:bg-[#EFFAF5] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Restock
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Sales Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Sales</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest completed transactions with price snapshots
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Record sale
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-slate-50 rounded-md animate-pulse" />
            ))}
          </div>
        ) : recentSales.length === 0 ? (
          <EmptyState
            title="No sales recorded yet"
            description="Once you complete your first checkout, receipts and daily revenue will appear right here."
            actionLabel="Create first sale"
            onAction={() => onNavigate('sales')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6 whitespace-nowrap">Receipt</th>
                  <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                  <th className="py-3 px-4 whitespace-nowrap">Payment</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Units</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Date</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSales.map(({ sale, metrics }) => {
                  const computed = metrics ?? getSaleMetrics(sale);
                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {sale.receiptNumber}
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
                      <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(sale.createdAt)}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewSale(sale)}
                          className="text-xs font-medium text-[#0F624A] hover:underline"
                        >
                          Receipt
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
