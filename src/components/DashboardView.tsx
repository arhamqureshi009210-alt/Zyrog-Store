import React, { useState } from 'react';
import { 
  TrendingUp, 
  ShoppingBag, 
  DollarSign, 
  Receipt, 
  AlertTriangle, 
  Boxes, 
  ArrowUpRight, 
  Clock, 
  Globe, 
  Plus, 
  Calendar,
  Eye,
  CheckCircle,
  FileText,
  Lock,
  RefreshCw
} from 'lucide-react';
import { 
  Invoice, 
  Expense, 
  Fragrance, 
  Bottle, 
  BusinessSettings, 
  DashboardMetrics 
} from '../types/pos';
import { OnlineOrder } from '../types/storefront';
import { formatMoney } from '../utils/money';

interface DashboardViewProps {
  invoices: Invoice[];
  expenses: Expense[];
  fragrances: Fragrance[];
  bottles: Bottle[];
  onlineOrders?: OnlineOrder[];
  settings: BusinessSettings;
  metrics: DashboardMetrics;
  dateFilter: 'today' | 'week' | 'month' | 'year' | 'all';
  onChangeDateFilter: (filter: 'today' | 'week' | 'month' | 'year' | 'all') => void;
  onViewInvoice: (invoice: Invoice) => void;
  onOpenExpenseModal: () => void;
  onOpenOnlineOrders?: () => void;
  onReorderItem?: (itemType: 'fragrance' | 'bottle', itemId: string) => void;
  canViewProfit?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  invoices,
  expenses: _expenses,
  fragrances,
  bottles,
  onlineOrders = [],
  settings,
  metrics,
  dateFilter,
  onChangeDateFilter,
  onViewInvoice,
  onOpenExpenseModal,
  onOpenOnlineOrders,
  onReorderItem,
  canViewProfit = true,
}) => {
  const lowStockFragrances = fragrances.filter((f) => f.stockMl <= f.minStockAlertMl);
  const lowStockBottles = bottles.filter((b) => b.stockPieces <= b.minStockAlertPieces);
  const pendingOnlineCount = onlineOrders.filter((o) => o.status === 'Pending').length;
  const activeOnlineCount = onlineOrders.filter((o) =>
    ['Pending', 'Confirmed', 'Packing'].includes(o.status)
  ).length;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#13060a] text-[#fff0f3] custom-scroll min-h-0">
      
      {/* Top Bar: Title & Date Range Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white tracking-wide flex items-center gap-2">
            <span>Store Performance &amp; Analytics</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#590d22] text-[#ffccd5] border border-[#a4133c]/40">Live Cloud Sync</span>
          </h2>
          <p className="text-xs text-[#ffb3c1]/70 mt-0.5">
            Live store revenue, profit, and inventory alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center bg-[#19080e] border border-[#3a1220] rounded-xl p-1 text-xs gap-0.5">
          {([
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'year', label: 'This Year' },
            { id: 'all', label: 'All Time' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeDateFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg transition-colors font-medium cursor-pointer inline-flex items-center gap-1.5 ${
                dateFilter === opt.id
                  ? 'bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-semibold'
                  : 'text-[#ffb3c1]/75 hover:text-[#fff0f3]'
              }`}
            >
              {opt.id === 'today' ? <Clock className="w-3 h-3" /> : <Calendar className="w-3 h-3" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* KPI Stat Cards Grid with Multi-Color Neon Lights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        
        {/* 1. Total Sales (Neon Amber) */}
        <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-[#ffccd5] text-xs font-mono font-bold">
            <span>Sales Revenue</span>
            <DollarSign className="w-4 h-4 text-[#ff8fa3] drop-shadow-sm" />
          </div>
          <div className="font-mono text-xl font-bold text-white drop-shadow-sm">
            {formatMoney(metrics.todaySales, settings.currencySymbol)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {metrics.todayOrdersCount} invoice{metrics.todayOrdersCount !== 1 ? 's' : ''}
          </div>
        </div>

        {/* 2. Product Cost (COGS) (Neon Cyan) */}
        <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-[#ffccd5] text-xs font-mono font-bold">
            <span>Product Cost</span>
            <Boxes className="w-4 h-4 text-[#ff8fa3] drop-shadow-sm" />
          </div>
          {canViewProfit ? (
            <>
              <div className="font-mono text-xl font-bold text-white drop-shadow-sm">
                {formatMoney(metrics.todayProductCost, settings.currencySymbol)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Oils + Bottles cost
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-slate-500 py-1 font-mono">
              <Lock className="w-3.5 h-3.5 text-[#ff758f]/60" />
              <span>Admin Protected</span>
            </div>
          )}
        </div>

        {/* 3. Gross Profit (Neon Emerald) */}
        <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-emerald-300 text-xs font-mono font-bold">
            <span>Gross Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-400 drop-shadow-sm" />
          </div>
          {canViewProfit ? (
            <>
              <div className="font-mono text-xl font-bold text-emerald-300 drop-shadow-sm">
                {formatMoney(metrics.todayGrossProfit, settings.currencySymbol)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {metrics.todaySales > 0
                  ? `${Math.round((metrics.todayGrossProfit / metrics.todaySales) * 100)}% margin`
                  : '0% margin'}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-slate-500 py-1 font-mono">
              <Lock className="w-3.5 h-3.5 text-[#ff758f]/60" />
              <span>Admin Protected</span>
            </div>
          )}
        </div>

        {/* 4. Expenses (Neon Rose) */}
        <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-rose-300 text-xs font-mono font-bold">
            <span>Operating Expenses</span>
            <button
              type="button"
              onClick={onOpenExpenseModal}
              className="text-[#ff8fa3] hover:text-[#fff0f3] text-[10px] cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add</span>
            </button>
          </div>
          <div className="font-mono text-xl font-bold text-rose-300 drop-shadow-sm">
            {formatMoney(metrics.todayExpenses, settings.currencySymbol)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Store operations &amp; bills
          </div>
        </div>

        {/* 5. Net Profit (Neon Purple) */}
        <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-purple-300 text-xs font-mono font-bold">
            <span>Net Profit</span>
            <TrendingUp className={`w-4 h-4 ${metrics.todayNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`} />
          </div>
          {canViewProfit ? (
            <>
              <div
                className={`font-mono text-xl font-bold ${
                  metrics.todayNetProfit >= 0 ? 'text-purple-300 drop-shadow-sm' : 'text-rose-400'
                }`}
              >
                {formatMoney(metrics.todayNetProfit, settings.currencySymbol)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Gross profit minus expenses
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-slate-500 py-1 font-mono">
              <Lock className="w-3.5 h-3.5 text-[#ff758f]/60" />
              <span>Admin Protected</span>
            </div>
          )}
        </div>

        {/* 6. Inventory Valuation & Low Stock Count */}
        <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-[#ffccd5] text-xs font-mono font-bold">
            <span>Stock Status</span>
            <AlertTriangle className={`w-4 h-4 ${lowStockFragrances.length + lowStockBottles.length > 0 ? 'text-[#ff8fa3]' : 'text-emerald-400'}`} />
          </div>
          <div className="font-mono text-xl font-bold text-white">
            {lowStockFragrances.length + lowStockBottles.length} Alerts
          </div>
          <div className="text-[11px] text-[#ffccd5] font-mono">
            {lowStockFragrances.length} oils, {lowStockBottles.length} bottles low
          </div>
        </div>

      </div>

      {/* Main Two Columns: Recent Invoices (Left 2 cols) and Low Stock / Operational Queue (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Invoices List */}
        <div className="lg:col-span-2 bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#3a1220] pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#ff8fa3]" />
              <h3 className="font-serif text-base font-bold text-white tracking-wide">
                Recent Invoices ({invoices.length})
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              80mm Thermal Receipts Available
            </span>
          </div>

          {invoices.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#ff8fa3]">
              No sales recorded for this period yet. Open the POS Register to create your first sale.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232330] text-[#ff8fa3] uppercase tracking-wider font-mono">
                    <th className="py-2.5 px-3">Invoice #</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    {canViewProfit && <th className="py-2.5 px-3 text-right">Profit</th>}
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D1D27]">
                  {invoices.slice(0, 15).map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#1d0b11]/60 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#fff0f3]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-3 text-[#ffb3c1] font-mono text-[11px] whitespace-nowrap">
                        {dateFilter === 'today'
                          ? new Date(inv.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : `${new Date(inv.createdAt).toLocaleDateString()} ${new Date(inv.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#fff0f3]">{inv.customerName || 'Walk-in Customer'}</div>
                        {inv.customerPhone && (
                          <div className="text-[10px] text-[#ff8fa3] font-mono">{inv.customerPhone}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="capitalize font-mono text-[10px] px-2 py-0.5 rounded bg-[#222230] text-[#ffb3c1]">
                          {inv.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#fff0f3]">
                        {formatMoney(inv.grandTotal, settings.currencySymbol)}
                      </td>
                      {canViewProfit && (
                        <td className="py-3 px-3 text-right font-mono text-emerald-400">
                          {formatMoney(inv.grossProfit, settings.currencySymbol)}
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onViewInvoice(inv)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#ff8fa3] hover:text-[#ffccd5] bg-[#222230] hover:bg-[#2C2C3E] px-2 py-1 rounded transition-colors cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 1 Col: Low Stock Alerts & Online Store Queue */}
        <div className="space-y-6">
          
          {/* Low Stock Warning Card (Neon Rose / Amber) */}
          <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="font-serif text-base font-bold text-white tracking-wide">
                Critical Low Stock Warnings
              </h3>
            </div>

            {(lowStockFragrances.length === 0 && lowStockBottles.length === 0) ? (
              <div className="text-xs text-slate-400 py-4 text-center">
                All fragrances and bottles are above minimum stock thresholds.
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {lowStockFragrances.map((f) => (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-lg bg-amber-950/30 border border-[#c9184a]/45 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{f.name}</div>
                      <div className="text-[10px] text-[#ffccd5] font-mono">
                        Fragrance Oil: {f.stockMl} ML remaining (Min: {f.minStockAlertMl} ML)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReorderItem?.('fragrance', f.id)}
                      className="shrink-0 text-[10px] uppercase font-mono font-bold px-2.5 py-1 rounded-md bg-[#a4133c]/25 hover:bg-[#a4133c] text-[#ffccd5] hover:text-[#fff0f3] border border-[#c9184a]/45 transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reorder</span>
                    </button>
                  </div>
                ))}

                {lowStockBottles.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-lg bg-[#2b0c18] border border-[#ff4d6d]/35 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{b.name}</div>
                      <div className="text-[10px] text-[#ffb3c1] font-mono">
                        Empty Bottles: {b.stockPieces} pieces remaining (Min: {b.minStockAlertPieces})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReorderItem?.('bottle', b.id)}
                      className="shrink-0 text-[10px] uppercase font-mono font-bold px-2.5 py-1 rounded-md bg-[#c9184a]/25 hover:bg-[#c9184a] text-[#ffccd5] hover:text-[#fff0f3] border border-[#ff4d6d]/40 transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reorder</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Online Store Queue (Neon Cyan) */}
          <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#ff8fa3]" />
                <h3 className="font-serif text-base font-bold text-white tracking-wide">
                  Online E-Commerce Sync
                </h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#590d22] text-[#ffccd5] border border-[#a4133c]/40">
                Cloud Ready
              </span>
            </div>

            <p className="text-xs text-[#ff8fa3]">
              Online customer orders placed through the e-commerce storefront will synchronize directly into this POS inventory queue.
            </p>

            <div className="p-4 rounded-xl bg-[#16070c] border border-[#4a1829] text-center text-xs space-y-2">
              {activeOnlineCount > 0 ? (
                <>
                  <ShoppingBag className="w-5 h-5 mx-auto text-[#ff8fa3]" />
                  <div className="font-semibold text-[#fff0f3]">
                    {pendingOnlineCount > 0
                      ? `${pendingOnlineCount} Pending · ${activeOnlineCount} Active Online Orders`
                      : `${activeOnlineCount} Orders Awaiting Dispatch`}
                  </div>
                  <div className="text-[11px] text-[#ffb3c1]/80 font-mono">
                    {onlineOrders.length} total web order{onlineOrders.length !== 1 ? 's' : ''} recorded
                  </div>
                  {onOpenOnlineOrders && (
                    <button
                      type="button"
                      onClick={onOpenOnlineOrders}
                      className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>Manage Online Orders</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5 mx-auto text-emerald-400" />
                  <div className="font-medium text-[#ffb3c1]">Inventory Sync Active</div>
                  <div className="text-[10px] text-[#ff8fa3]">
                    {onlineOrders.length > 0
                      ? `${onlineOrders.length} online order${onlineOrders.length !== 1 ? 's' : ''} — all fulfilled or closed`
                      : 'No pending e-commerce shipments awaiting dispatch'}
                  </div>
                </>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
