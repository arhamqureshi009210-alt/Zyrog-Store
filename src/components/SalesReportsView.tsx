import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Loader2, RefreshCw, TrendingUp, DollarSign, Layers, Calendar } from 'lucide-react';
import { BusinessSettings } from '../types/pos';
import { SalesReportData } from '../types/storefront';
import { customerFeaturesApi } from '../api/customerFeatures';
import { formatMoney } from '../utils/money';
import { toastService } from '../utils/toast';

interface SalesReportsViewProps {
  settings: BusinessSettings;
}

type ReportTab = 'day' | 'month' | 'product' | 'size';

function csvEscape(v: unknown): string {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const SalesReportsView: React.FC<SalesReportsViewProps> = ({ settings }) => {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d' | 'year' | 'all'>('30d');
  const [tab, setTab] = useState<ReportTab>('day');
  const [report, setReport] = useState<SalesReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = async (selectedPeriod = period) => {
    setLoading(true);
    setError(null);
    try {
      const data = await customerFeaturesApi.getSalesReport(selectedPeriod);
      setReport(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load sales reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport(period);
  }, [period]);

  const handleExportCsv = () => {
    if (!report) return;
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (tab === 'day') {
      headers = ['Date', 'Orders', 'Revenue (PKR)', 'Cost (PKR)', 'Profit (PKR)'];
      rows = report.byDay.map((r) => [r.date, r.orders, r.revenue, r.cost, r.profit]);
    } else if (tab === 'month') {
      headers = ['Month', 'Orders', 'Revenue (PKR)', 'Cost (PKR)', 'Profit (PKR)'];
      rows = report.byMonth.map((r) => [r.month, r.orders, r.revenue, r.cost, r.profit]);
    } else if (tab === 'product') {
      headers = ['Perfume', 'Units Sold', 'Total ML', 'Revenue (PKR)', 'Cost (PKR)', 'Profit (PKR)'];
      rows = report.byProduct.map((r) => [r.name, r.quantity, r.mlTotal, r.revenue, r.cost, r.profit]);
    } else {
      headers = ['Size', 'Units Sold', 'Revenue (PKR)', 'Cost (PKR)', 'Profit (PKR)'];
      rows = report.bySizeMl.map((r) => [r.label, r.quantity, r.revenue, r.cost, r.profit]);
    }

    const csvContent = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zyrog-sales-${tab}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toastService.success('CSV Exported', `Downloaded ${tab} report (${period}).`);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#13060a] text-[#fff0f3] custom-scroll">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ffccd5]/15 pb-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#ff8fa3]" />
            <span>Admin Sales &amp; Profit Reports</span>
          </h2>
          <p className="text-xs text-[#ffb3c1]/75 mt-0.5">
            Combined POS + Website sales grouped by day, month, perfume, and bottle volume.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#19080e] border border-[#3a1220] rounded-xl p-1 text-xs">
            {(['7d', '30d', '90d', 'year', 'all'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg uppercase font-mono text-[11px] cursor-pointer ${
                  period === p ? 'bg-[#a4133c] text-white font-semibold' : 'text-[#ffb3c1]/75 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadReport(period)}
            className="px-3 py-2 bg-[#1d0b11] hover:bg-[#2b1019] border border-[#ffccd5]/20 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!report}
            className="px-3.5 py-2 bg-[#a4133c] hover:bg-[#c9184a] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#ffccd5]">
          <Loader2 className="w-5 h-5 animate-spin text-[#ff8fa3]" />
          <span>Compiling financial report...</span>
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-red-950/30 border border-red-400/30 text-sm text-red-200">{error}</div>
      ) : report ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#ffccd5]">
                <span>Total Revenue</span>
                <DollarSign className="w-4 h-4 text-[#ff8fa3]" />
              </div>
              <div className="text-xl font-mono font-bold text-white">
                {formatMoney(report.totals.revenue, settings.currencySymbol)}
              </div>
              <p className="text-[11px] font-mono text-[#ffb3c1]/70">
                {report.totals.posOrdersCount} POS · {report.totals.onlineOrdersCount} Online
              </p>
            </div>

            <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#ffccd5]">
                <span>Estimated COGS</span>
                <Layers className="w-4 h-4 text-[#ff8fa3]" />
              </div>
              <div className="text-xl font-mono font-bold text-white">
                {formatMoney(report.totals.cost, settings.currencySymbol)}
              </div>
              <p className="text-[11px] font-mono text-[#ffb3c1]/70">Oil + flacon cost basis</p>
            </div>

            <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono text-emerald-300">
                <span>Gross Profit</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-xl font-mono font-bold text-emerald-300">
                {formatMoney(report.totals.profit, settings.currencySymbol)}
              </div>
              <p className="text-[11px] font-mono text-emerald-300/75">
                {report.totals.marginPercent}% average margin
              </p>
            </div>

            <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#ffccd5]">
                <span>Total Orders</span>
                <Calendar className="w-4 h-4 text-[#ff8fa3]" />
              </div>
              <div className="text-xl font-mono font-bold text-white">{report.totals.ordersCount}</div>
              <p className="text-[11px] font-mono text-[#ffb3c1]/70">Completed &amp; active sales</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'day', label: `By Day (${report.byDay.length})` },
              { id: 'month', label: `By Month (${report.byMonth.length})` },
              { id: 'product', label: `By Perfume (${report.byProduct.length})` },
              { id: 'size', label: `By Bottle Size (${report.bySizeMl.length})` },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-medium cursor-pointer border ${
                  tab === t.id
                    ? 'bg-[#a4133c] text-white border-[#a4133c]'
                    : 'bg-[#19080e] text-[#ffccd5] border-[#4a1829] hover:border-[#ff8fa3]/50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="bg-[#1d0b11] border border-[#4a1829] rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#3a1220] text-[#ff8fa3] font-mono uppercase">
                  <th className="py-3 px-4">
                    {tab === 'day' ? 'Date' : tab === 'month' ? 'Month' : tab === 'product' ? 'Perfume' : 'Size'}
                  </th>
                  <th className="py-3 px-4 text-right">{tab === 'product' || tab === 'size' ? 'Units' : 'Orders'}</th>
                  {tab === 'product' && <th className="py-3 px-4 text-right">Volume</th>}
                  <th className="py-3 px-4 text-right">Revenue</th>
                  <th className="py-3 px-4 text-right">Cost</th>
                  <th className="py-3 px-4 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d0f1a]">
                {tab === 'day' &&
                  report.byDay.map((row) => (
                    <tr key={row.date} className="hover:bg-[#240d15]">
                      <td className="py-3 px-4 font-mono text-white">{row.date}</td>
                      <td className="py-3 px-4 text-right font-mono">{row.orders}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatMoney(row.revenue, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#ffb3c1]/80">{formatMoney(row.cost, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-300 font-semibold">{formatMoney(row.profit, settings.currencySymbol)}</td>
                    </tr>
                  ))}
                {tab === 'month' &&
                  report.byMonth.map((row) => (
                    <tr key={row.month} className="hover:bg-[#240d15]">
                      <td className="py-3 px-4 font-mono text-white">{row.month}</td>
                      <td className="py-3 px-4 text-right font-mono">{row.orders}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatMoney(row.revenue, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#ffb3c1]/80">{formatMoney(row.cost, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-300 font-semibold">{formatMoney(row.profit, settings.currencySymbol)}</td>
                    </tr>
                  ))}
                {tab === 'product' &&
                  report.byProduct.map((row) => (
                    <tr key={row.name} className="hover:bg-[#240d15]">
                      <td className="py-3 px-4 font-medium text-white">{row.name}</td>
                      <td className="py-3 px-4 text-right font-mono">{row.quantity}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#ffb3c1]">{row.mlTotal} ML</td>
                      <td className="py-3 px-4 text-right font-mono">{formatMoney(row.revenue, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#ffb3c1]/80">{formatMoney(row.cost, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-300 font-semibold">{formatMoney(row.profit, settings.currencySymbol)}</td>
                    </tr>
                  ))}
                {tab === 'size' &&
                  report.bySizeMl.map((row) => (
                    <tr key={row.mlSize} className="hover:bg-[#240d15]">
                      <td className="py-3 px-4 font-mono font-bold text-white">{row.label}</td>
                      <td className="py-3 px-4 text-right font-mono">{row.quantity}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatMoney(row.revenue, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#ffb3c1]/80">{formatMoney(row.cost, settings.currencySymbol)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-300 font-semibold">{formatMoney(row.profit, settings.currencySymbol)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
};
