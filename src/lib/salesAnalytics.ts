import { PAYMENT_METHODS, Sale, SaleItem } from '../types';
import { endOfDay, roundMoney, startOfDay, toDate } from './format';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface ComputedSaleItemMetrics {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  buyingPrice: number;
  sellingPrice: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface ComputedSaleMetrics {
  revenue: number;
  cost: number;
  profit: number;
  units: number;
  items: ComputedSaleItemMetrics[];
}

export interface PeriodSummary {
  revenue: number;
  cost: number;
  profit: number;
  units: number;
  count: number;
}

export interface ChartBucket {
  key: string;
  label: string;
  revenue: number;
  profit: number;
}

export interface TopProductStat {
  productId: string;
  name: string;
  unit: string;
  units: number;
  revenue: number;
  profit: number;
}

export interface PaymentBreakdownEntry {
  method: string;
  amount: number;
  count: number;
  /** Exact proportion 0..100 for bar widths */
  share: number;
  /** Rounded integer percentage whose sum equals 100 when total revenue > 0 */
  percent: number;
}

export interface DateRanges {
  todayStart: Date;
  todayEnd: Date;
  weekStart: Date;
  monthStart: Date;
}

export interface NormalizedSale {
  sale: Sale;
  date: Date | null;
  metrics: ComputedSaleMetrics;
}

export interface SalesAnalytics {
  ranges: DateRanges;
  dailySales: NormalizedSale[];
  weeklySales: NormalizedSale[];
  monthlySales: NormalizedSale[];
  allSales: NormalizedSale[];
  daily: PeriodSummary;
  weekly: PeriodSummary;
  monthly: PeriodSummary;
  allTime: PeriodSummary;
  undatedCount: number;
  last7DaysChart: ChartBucket[];
}

const NON_SALE_TYPES = new Set(['initial', 'restock', 'adjustment']);

/**
 * Defensive guard so non-sale records (such as stock movements or restocks)
 * can never be counted in sales, revenue, or profit calculations.
 */
export function isValidSaleRecord(sale: Sale | null | undefined): sale is Sale {
  if (!sale || typeof sale !== 'object') return false;
  const maybeType = (sale as unknown as { type?: unknown }).type;
  if (typeof maybeType === 'string' && NON_SALE_TYPES.has(maybeType.toLowerCase())) {
    return false;
  }
  return Array.isArray(sale.items) && sale.items.length > 0;
}

/**
 * Compute authoritative metrics for a single recorded sale item using the
 * snapshot selling and buying prices stored at the time of sale:
 *   revenue = sellingPrice * quantity
 *   cost    = buyingPrice * quantity
 *   profit  = (sellingPrice - buyingPrice) * quantity
 */
export function getSaleItemMetrics(item: SaleItem): ComputedSaleItemMetrics {
  const quantity = Math.max(0, Number(item.quantity) || 0);
  const buyingPrice = roundMoney(Math.max(0, Number(item.buyingPriceAtSale) || 0));
  const sellingPrice = roundMoney(Math.max(0, Number(item.sellingPriceAtSale) || 0));
  const revenue = roundMoney(sellingPrice * quantity);
  const cost = roundMoney(buyingPrice * quantity);
  const profit = roundMoney((sellingPrice - buyingPrice) * quantity);

  return {
    productId: item.productId,
    productName: item.productName,
    unit: item.unit || 'pcs',
    quantity,
    buyingPrice,
    sellingPrice,
    revenue,
    cost,
    profit,
  };
}

/**
 * Derive authoritative sale totals strictly from recorded line items.
 * Stored top-level fields (`totalAmount`, `grossProfit`, etc.) are never
 * trusted blindly, preventing silent drift between Dashboard, Reports,
 * Receipts, Payment Breakdown, and CSV exports.
 */
export function getSaleMetrics(sale: Sale): ComputedSaleMetrics {
  if (!Array.isArray(sale.items) || sale.items.length === 0) {
    const revenue = roundMoney(Number(sale.totalAmount) || 0);
    const cost = roundMoney(Number(sale.totalCost) || 0);
    const profit = roundMoney(revenue - cost);
    const units = Math.max(0, Number(sale.totalUnits) || 0);
    return { revenue, cost, profit, units, items: [] };
  }

  let revenue = 0;
  let cost = 0;
  let profit = 0;
  let units = 0;
  const items: ComputedSaleItemMetrics[] = [];

  for (const raw of sale.items) {
    const computed = getSaleItemMetrics(raw);
    items.push(computed);
    revenue = roundMoney(revenue + computed.revenue);
    cost = roundMoney(cost + computed.cost);
    profit = roundMoney(profit + computed.profit);
    units += computed.quantity;
  }

  return { revenue, cost, profit, units, items };
}

/**
 * Shared local calendar-day boundaries used across Dashboard and Reports:
 *   daily   = today 00:00:00.000 .. today 23:59:59.999
 *   weekly  = (today - 6 days) 00:00:00.000 .. today 23:59:59.999
 *   monthly = (today - 29 days) 00:00:00.000 .. today 23:59:59.999
 */
export function getDateRanges(referenceDate: Date = new Date()): DateRanges {
  const todayStart = startOfDay(referenceDate);
  const todayEnd = endOfDay(referenceDate);
  const weekStart = new Date(todayStart);
  weekStart.setDate(todayStart.getDate() - 6);
  const monthStart = new Date(todayStart);
  monthStart.setDate(todayStart.getDate() - 29);

  return { todayStart, todayEnd, weekStart, monthStart };
}

export function getDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Resolve a sale's effective timestamp. Pending optimistic writes (whose
 * Firestore serverTimestamp has not resolved yet) are anchored to `now` so
 * a freshly recorded sale immediately appears consistently in Dashboard and
 * Reports rather than briefly vanishing from dated totals.
 */
export function getSaleDate(sale: Sale, now: Date): Date | null {
  const parsed = toDate(sale.createdAt);
  if (parsed) return parsed;
  if (sale.isPending) return now;
  return null;
}

export function summariseSales(list: NormalizedSale[]): PeriodSummary {
  let revenue = 0;
  let cost = 0;
  let profit = 0;
  let units = 0;

  for (const entry of list) {
    revenue = roundMoney(revenue + entry.metrics.revenue);
    cost = roundMoney(cost + entry.metrics.cost);
    profit = roundMoney(profit + entry.metrics.profit);
    units += entry.metrics.units;
  }

  return {
    revenue,
    cost,
    profit,
    units,
    count: list.length,
  };
}

function buildDayBuckets(
  list: NormalizedSale[],
  todayStart: Date,
  daysCount: number,
  labelOptions: Intl.DateTimeFormatOptions,
): ChartBucket[] {
  const buckets: ChartBucket[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - i);
    buckets.push({
      key: getDayKey(d),
      label: d.toLocaleDateString('en-NG', labelOptions),
      revenue: 0,
      profit: 0,
    });
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const entry of list) {
    if (!entry.date) continue;
    const bucket = map.get(getDayKey(entry.date));
    if (bucket) {
      bucket.revenue = roundMoney(bucket.revenue + entry.metrics.revenue);
      bucket.profit = roundMoney(bucket.profit + entry.metrics.profit);
    }
  }
  return buckets;
}

export function buildPeriodChartBuckets(
  list: NormalizedSale[],
  period: ReportPeriod,
  ranges: DateRanges,
): ChartBucket[] {
  if (period === 'daily') {
    const buckets: ChartBucket[] = [];
    for (let h = 0; h < 24; h += 2) {
      buckets.push({
        key: String(h),
        label: `${String(h).padStart(2, '0')}:00`,
        revenue: 0,
        profit: 0,
      });
    }
    for (const entry of list) {
      if (!entry.date) continue;
      const bin = Math.floor(entry.date.getHours() / 2) * 2;
      const bucket = buckets.find((b) => b.key === String(bin));
      if (bucket) {
        bucket.revenue = roundMoney(bucket.revenue + entry.metrics.revenue);
        bucket.profit = roundMoney(bucket.profit + entry.metrics.profit);
      }
    }
    return buckets;
  }

  if (period === 'weekly') {
    return buildDayBuckets(list, ranges.todayStart, 7, { weekday: 'short', day: 'numeric' });
  }

  return buildDayBuckets(list, ranges.todayStart, 30, { day: 'numeric', month: 'short' });
}

export function computeTopProducts(list: NormalizedSale[]): TopProductStat[] {
  const productStats = new Map<string, TopProductStat>();
  for (const entry of list) {
    for (const item of entry.metrics.items) {
      const key = item.productId || item.productName;
      const cur = productStats.get(key) ?? {
        productId: item.productId,
        name: item.productName,
        unit: item.unit,
        units: 0,
        revenue: 0,
        profit: 0,
      };
      cur.units += item.quantity;
      cur.revenue = roundMoney(cur.revenue + item.revenue);
      cur.profit = roundMoney(cur.profit + item.profit);
      productStats.set(key, cur);
    }
  }
  return Array.from(productStats.values()).sort((a, b) => b.revenue - a.revenue);
}

/**
 * Compute payment channel breakdown using the exact same authoritative revenue
 * figures. Uses largest-remainder rounding so integer percentages always add up
 * to 100% whenever total revenue is positive.
 */
export function computePaymentBreakdown(list: NormalizedSale[]): PaymentBreakdownEntry[] {
  const totals = new Map<string, { amount: number; count: number }>();
  let totalRevenue = 0;

  for (const entry of list) {
    const method = (entry.sale.paymentMethod || '').trim() || 'Unspecified';
    const prev = totals.get(method) ?? { amount: 0, count: 0 };
    const nextAmount = roundMoney(prev.amount + entry.metrics.revenue);
    totals.set(method, { amount: nextAmount, count: prev.count + 1 });
    totalRevenue = roundMoney(totalRevenue + entry.metrics.revenue);
  }

  const orderIndex = new Map<string, number>(
    PAYMENT_METHODS.map((m, idx) => [m, idx]),
  );

  const sorted = Array.from(totals.entries()).sort((a, b) => {
    if (b[1].amount !== a[1].amount) return b[1].amount - a[1].amount;
    const oA = orderIndex.get(a[0]) ?? 99;
    const oB = orderIndex.get(b[0]) ?? 99;
    if (oA !== oB) return oA - oB;
    return a[0].localeCompare(b[0]);
  });

  if (sorted.length === 0) return [];

  if (totalRevenue <= 0) {
    return sorted.map(([method, data]) => ({
      method,
      amount: data.amount,
      count: data.count,
      share: 0,
      percent: 0,
    }));
  }

  const rawPcts = sorted.map(([, data]) => (data.amount / totalRevenue) * 100);
  const floors = rawPcts.map((p) => Math.floor(p));
  let remainder = 100 - floors.reduce((sum, n) => sum + n, 0);

  const indicesByFraction = rawPcts
    .map((p, idx) => ({ idx, frac: p - Math.floor(p) }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < indicesByFraction.length && remainder > 0; i++) {
    floors[indicesByFraction[i].idx] += 1;
    remainder -= 1;
  }

  return sorted.map(([method, data], idx) => ({
    method,
    amount: data.amount,
    count: data.count,
    share: rawPcts[idx],
    percent: floors[idx],
  }));
}

/**
 * Single source of truth for Dashboard and Reports calculations.
 */
export function computeSalesAnalytics(sales: Sale[], referenceDate: Date = new Date()): SalesAnalytics {
  const ranges = getDateRanges(referenceDate);
  const allSales: NormalizedSale[] = [];
  const dailySales: NormalizedSale[] = [];
  const weeklySales: NormalizedSale[] = [];
  const monthlySales: NormalizedSale[] = [];
  let undatedCount = 0;

  for (const sale of sales) {
    if (!isValidSaleRecord(sale)) continue;
    const date = getSaleDate(sale, referenceDate);
    const metrics = getSaleMetrics(sale);
    const normalized: NormalizedSale = { sale, date, metrics };
    allSales.push(normalized);

    if (!date) {
      undatedCount += 1;
      continue;
    }

    const time = date.getTime();
    if (time >= ranges.todayStart.getTime() && time <= ranges.todayEnd.getTime()) {
      dailySales.push(normalized);
    }
    if (time >= ranges.weekStart.getTime() && time <= ranges.todayEnd.getTime()) {
      weeklySales.push(normalized);
    }
    if (time >= ranges.monthStart.getTime() && time <= ranges.todayEnd.getTime()) {
      monthlySales.push(normalized);
    }
  }

  return {
    ranges,
    dailySales,
    weeklySales,
    monthlySales,
    allSales,
    daily: summariseSales(dailySales),
    weekly: summariseSales(weeklySales),
    monthly: summariseSales(monthlySales),
    allTime: summariseSales(allSales),
    undatedCount,
    last7DaysChart: buildDayBuckets(weeklySales, ranges.todayStart, 7, { weekday: 'short' }),
  };
}
