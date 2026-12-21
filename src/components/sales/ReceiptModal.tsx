import React from 'react';
import { Printer } from 'lucide-react';
import { Business, Sale } from '../../types';
import { formatDateTime, formatNaira, formatNumber } from '../../lib/format';
import { getSaleMetrics } from '../../lib/salesAnalytics';
import { Modal } from '../ui/Modal';

interface ReceiptModalProps {
  sale: Sale | null;
  business: Business | null;
  onClose: () => void;
}

export function ReceiptModal({ sale, business, onClose }: ReceiptModalProps) {
  if (!sale) return null;
  const computed = getSaleMetrics(sale);

  return (
    <Modal
      open={Boolean(sale)}
      onClose={onClose}
      title={`Receipt ${sale.receiptNumber}`}
      subtitle="Recorded prices are locked to the moment this sale completed."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5">
        <div className="border-b border-dashed border-slate-200 pb-4 text-center">
          <div className="text-lg font-semibold text-slate-900">{business?.name || 'StockMate Shop'}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {business?.category}
            {business?.address ? ` · ${business.address}` : ''}
          </div>
          {business?.phone && <div className="text-xs text-slate-500 mt-0.5">{business.phone}</div>}
          <div className="mt-3 text-xs text-slate-600 flex items-center justify-center gap-2 flex-wrap">
            <span className="font-mono">{sale.receiptNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateTime(sale.createdAt)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block">Customer</span>
            <span className="font-medium text-slate-900">
              {sale.customerName || 'Walk-in customer'}
            </span>
          </div>
          <div className="text-right">
            <span className="text-slate-500 block">Payment Method</span>
            <span className="font-medium text-slate-900">{sale.paymentMethod}</span>
          </div>
        </div>

        <div className="border-t border-b border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500">
                <th className="py-2.5 pr-2">Item</th>
                <th className="py-2.5 px-2 text-right">Qty</th>
                <th className="py-2.5 px-2 text-right">Unit Price</th>
                <th className="py-2.5 pl-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {computed.items.map((item, idx) => (
                <tr key={`${item.productId}-${idx}`}>
                  <td className="py-2.5 pr-2">
                    <div className="font-medium text-slate-900">{item.productName}</div>
                    <div className="text-[11px] text-slate-400">
                      Cost at sale: {formatNaira(item.buyingPrice, true)}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatNumber(item.quantity)} {item.unit}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatNaira(item.sellingPrice, true)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {formatNaira(item.revenue, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between text-slate-600 text-xs">
            <span>Total Units Sold</span>
            <span className="font-mono tabular-nums">{formatNumber(computed.units)}</span>
          </div>
          <div className="flex items-center justify-between text-base font-semibold text-slate-900 pt-1">
            <span>Total Paid</span>
            <span className="font-mono tabular-nums">{formatNaira(computed.revenue, true)}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#0F624A] pt-1">
            <span>Recorded Gross Profit (owner view)</span>
            <span className="font-mono tabular-nums font-medium">
              {formatNaira(computed.profit, true)}
            </span>
          </div>
        </div>

        {sale.note && (
          <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
            Note: {sale.note}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </Modal>
  );
}
