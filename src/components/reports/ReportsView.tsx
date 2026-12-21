import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { Business, Sale } from '../../types';
import {
  exportToCsv,
  formatCsvDateTime,
  formatNaira,
  formatNairaCompact,
  formatNumber,
} from '../../lib/format';
import {
  buildPeriodChartBuckets,
  computePaymentBreakdown,
  computeSalesAnalytics,
  computeTopProducts,
  ReportPeriod,
} from '../../lib/salesAnalytics';
import { StatCard } from '../ui/StatCard';
import { EmptyState } from '../ui/EmptyState';

interface ReportsViewProps {
  business: Business | null;
  sales: Sale[];
  todayKey: string;
  loading: boolean;
}

export function ReportsView({ business, sales, todayKey, loading }: ReportsViewProps) {
  const [period, setPeriod] = useState<ReportPeriod>('daily');

  const analytics = useMemo(() => {
    const base = computeSalesAnalytics(sales, new Date());
    const activeList =
      period === 'daily'
        ? base.dailySales
        : period === 'weekly'
          ? base.weeklySales
          : base.monthlySales;
    const activeSummary =
      period === 'daily' ? base.daily : period === 'weekly' ? base.weekly : base.monthly;

    const chartBuckets = buildPeriodChartBuckets(activeList, period, base.ranges);
    const topProducts = computeTopProducts(activeList);
    const paymentBreakdown = computePaymentBreakdown(activeList);

    return {
      ...base,
      activeSummary,
      activeList,
      chartBuckets,
      topProducts,
      paymentBreakdown,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales, period, todayKey]);

  const marginPercent =
    analytics.activeSummary.revenue > 0
      ? ((analytics.activeSummary.profit / analytics.activeSummary.revenue) * 100).toFixed(1)
      : '0.0';

  const handleExportCsv = () => {
    const headers = [
      'Receipt Number',
      'Date & Time',
      'Customer',
      'Payment Method',
      'Items',
      'Units Sold',
      'Revenue (NGN)',
      'Cost (NGN)',
      'Gross Profit (NGN)',
      'Margin (%)',
    ];
    const rows = analytics.activeList.map((entry) => {
      const { sale, date, metrics } = entry;
      const itemList = metrics.items
        .map((i) => `${i.productName} x${i.quantity}`)
        .join('; ');
      const margin =
        metrics.revenue > 0 ? ((metrics.profit / metrics.revenue) * 100).toFixed(1) : '0.0';
      return [
        sale.receiptNumber,
        formatCsvDateTime(date),
        sale.customerName || 'Walk-in customer',
        sale.paymentMethod || 'Unspecified',
        itemList,
        metrics.units,
        metrics.revenue.toFixed(2),
        metrics.cost.toFixed(2),
        metrics.profit.toFixed(2),
        margin,
      ];
    });
    const safeName = (business?.name || 'stockmate').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    exportToCsv(`${safeName}-${period}-sales-report.csv`, headers, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Sales &amp; Profit Reports</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gross profit is calculated strictly from the buying and selling prices recorded at each
            sale
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly (7d)' },
                { id: 'monthly', label: 'Monthly (30d)' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  period === p.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={analytics.activeList.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Period Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Daily Sales (Today)"
          value={formatNaira(analytics.daily.revenue)}
          meta={`${formatNumber(analytics.daily.units)} unit${analytics.daily.units === 1 ? '' : 's'} · ${formatNumber(analytics.daily.count)} receipt${analytics.daily.count === 1 ? '' : 's'}`}
          loading={loading}
        />
        <StatCard
          label="Weekly Sales (7 Days)"
          value={formatNaira(analytics.weekly.revenue)}
          meta={`${formatNumber(analytics.weekly.units)} unit${analytics.weekly.units === 1 ? '' : 's'} · ${formatNumber(analytics.weekly.count)} receipt${analytics.weekly.count === 1 ? '' : 's'}`}
          loading={loading}
        />
        <StatCard
          label="Monthly Sales (30 Days)"
          value={formatNaira(analytics.monthly.revenue)}
          meta={`${formatNumber(analytics.monthly.units)} unit${analytics.monthly.units === 1 ? '' : 's'} · ${formatNumber(analytics.monthly.count)} receipt${analytics.monthly.count === 1 ? '' : 's'}`}
          loading={loading}
        />
        <StatCard
          label={`Gross Profit (${period === 'daily' ? 'Today' : period === 'weekly' ? '7d' : '30d'})`}
          value={formatNaira(analytics.activeSummary.profit)}
          meta={`Margin ${marginPercent}% · ${formatNumber(analytics.activeSummary.units)} units sold`}
          tone={analytics.activeSummary.profit >= 0 ? 'positive' : 'danger'}
          loading={loading}
        />
      </div>

      {analytics.allTime.count > analytics.monthly.count && (
        <p className="text-xs text-slate-500">
          Showing dated totals for the last 30 days ({formatNumber(analytics.monthly.count)} of{' '}
          {formatNumber(analytics.allTime.count)} total recorded receipts · All-time revenue{' '}
          {formatNaira(analytics.allTime.revenue)}).
        </p>
      )}

      {/* Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {period === 'daily'
                ? 'Today’s Revenue & Profit'
                : period === 'weekly'
                  ? '7-Day Revenue & Profit'
                  : '30-Day Revenue & Profit'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare sales revenue against estimated gross profit
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F624A]" aria-hidden="true" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" aria-hidden="true" />
              Gross Profit
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          {loading ? (
            <div className="h-full w-full bg-slate-50 rounded-lg animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.chartBuckets}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F624A" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0F624A" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatNairaCompact(Number(v))}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  width={64}
                />
                <Tooltip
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
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0F624A"
                  strokeWidth={2}
                  fill="url(#revFill)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#64748B"
                  strokeWidth={1.75}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Bottom Split: Top Products & Payment Methods */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">Top-Selling Products</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked by revenue for the selected{' '}
              {period === 'daily' ? 'day' : period === 'weekly' ? '7 days' : '30 days'}
            </p>
          </div>
          {analytics.topProducts.length === 0 ? (
            <EmptyState
              title="No product sales in this period"
              description="Record sales or switch to a wider timeframe (Weekly or Monthly) to see performance."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Product</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Units Sold</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Revenue</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">Gross Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.topProducts.slice(0, 10).map((item, i) => (
                    <tr key={`${item.productId || item.name}-${i}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-6 font-medium text-slate-900">{item.name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatNumber(item.units)} {item.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatNaira(item.revenue)}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums text-[#0F624A] whitespace-nowrap">
                        {formatNaira(item.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">Payment Breakdown</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Share of sales by payment channel (
            {period === 'daily' ? 'Today' : period === 'weekly' ? '7 days' : '30 days'})
          </p>
          {analytics.paymentBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No payments in this period.</p>
          ) : (
            <div className="space-y-4">
              {analytics.paymentBreakdown.map((entry) => (
                <div key={entry.method}>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-medium text-slate-800 truncate">
                      {entry.method}{' '}
                      <span className="font-normal text-slate-400">
                        ({entry.count} {entry.count === 1 ? 'sale' : 'sales'})
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                      {formatNaira(entry.amount)} · {entry.percent}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F624A] rounded-full transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, entry.share))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
