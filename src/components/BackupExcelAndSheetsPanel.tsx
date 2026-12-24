import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  X,
  Unlink,
  Plus,
  Link2,
} from 'lucide-react';
import { backupApi, BackupMetadata } from '../api/backup';
import {
  connectGoogleSheetsToken,
  getInMemoryGoogleAccessToken,
  getInMemoryGmailSession,
} from '../firebase/auth';
import {
  googleSheetsService,
  GoogleSheetsConfig,
} from '../services/googleSheetsService';
import { salesApi } from '../api/sales';
import { onlineOrdersApi } from '../api/onlineOrders';
import { toastService } from '../utils/toast';

interface BackupExcelAndSheetsPanelProps {
  backups: BackupMetadata[];
  onReloadBackups: () => Promise<void>;
  onPeriodResetComplete: () => Promise<void> | void;
  onSheetsConfigChange?: (cfg: GoogleSheetsConfig | null) => void;
}

export const BackupExcelAndSheetsPanel: React.FC<BackupExcelAndSheetsPanelProps> = ({
  backups,
  onReloadBackups,
  onPeriodResetComplete,
  onSheetsConfigChange,
}) => {
  // Option 1: Excel Export & Safe Period Reset
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetNote, setResetNote] = useState('');
  const [resetCredits, setResetCredits] = useState(false);
  const [keepActiveOrders, setKeepActiveOrders] = useState(true);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  // Option 2: Google Sheets Live Auto-Sync
  const [sheetsConfig, setSheetsConfig] = useState<GoogleSheetsConfig | null>(null);
  const [isLoadingSheetsCfg, setIsLoadingSheetsCfg] = useState(true);
  const [hasLiveToken, setHasLiveToken] = useState(() => Boolean(getInMemoryGoogleAccessToken()));
  const [isConnectingSheets, setIsConnectingSheets] = useState(false);
  const [existingSheetInput, setExistingSheetInput] = useState('');
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [isSyncConfirmOpen, setIsSyncConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    backupApi
      .getSheetsConfig()
      .then((cfg) => {
        if (!active) return;
        const normalized = cfg && cfg.spreadsheetId ? (cfg as GoogleSheetsConfig) : null;
        setSheetsConfig(normalized);
        onSheetsConfigChange?.(normalized);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingSheetsCfg(false);
      });
    return () => {
      active = false;
    };
  }, [onSheetsConfigChange]);

  const persistSheetsConfig = async (cfg: GoogleSheetsConfig | null) => {
    const saved = await backupApi.saveSheetsConfig(cfg);
    const normalized = saved && saved.spreadsheetId ? (saved as GoogleSheetsConfig) : null;
    setSheetsConfig(normalized);
    onSheetsConfigChange?.(normalized);
    return normalized;
  };

  const ensureSheetsToken = async (): Promise<{ accessToken: string; email: string | null }> => {
    const existingToken = getInMemoryGoogleAccessToken();
    const session = getInMemoryGmailSession();
    if (existingToken) {
      setHasLiveToken(true);
      return { accessToken: existingToken, email: session.email };
    }
    const res = await connectGoogleSheetsToken();
    setHasLiveToken(true);
    return { accessToken: res.accessToken, email: res.email };
  };

  const handleExportLiveExcel = async () => {
    setIsExportingExcel(true);
    try {
      await backupApi.exportExcel();
      toastService.success('Excel Downloaded', 'Multi-sheet .xlsx report downloaded successfully.');
    } catch (err: any) {
      toastService.error('Excel Export Failed', err?.message || 'Unable to generate Excel workbook.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleConfirmArchiveReset = async () => {
    if (confirmPhrase.trim().toUpperCase() !== 'RESET') {
      toastService.error('Confirmation Required', 'Please type RESET to confirm archiving and resetting.');
      return;
    }
    setIsResetting(true);
    try {
      const result = await backupApi.archiveAndReset({
        notes: resetNote.trim() || undefined,
        confirmPhrase: confirmPhrase.trim(),
        resetCredits,
        resetCompletedOrdersOnly: keepActiveOrders,
      });

      // Automatically download the Excel archive workbook to the admin's device
      try {
        await backupApi.downloadExcel(result.metadata.id, result.metadata.filename);
      } catch {
        toastService.info(
          'Archive Saved in Cloud',
          'You can download the Excel file anytime from the Stored Snapshots table below.'
        );
      }

      // Also append the closure summary row to Google Sheets if connected
      if (sheetsConfig?.autoSyncEnabled && sheetsConfig?.spreadsheetId) {
        void googleSheetsService.tryAutoAppendClosure(sheetsConfig, result.metadata);
      }

      setIsResetModalOpen(false);
      setConfirmPhrase('');
      setResetNote('');
      setResetCredits(false);

      toastService.success(
        'Period Closed & Reset',
        `Archive saved (${result.metadata.id}). Dashboard & POS refreshed to 0 — stock & products are safe.`
      );

      await onReloadBackups();
      await onPeriodResetComplete();
    } catch (err: any) {
      toastService.error('Reset Failed', err?.message || 'Unable to archive and reset period.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleCreateNewSheet = async () => {
    setIsConnectingSheets(true);
    try {
      const { accessToken, email } = await ensureSheetsToken();
      const created = await googleSheetsService.createSpreadsheet(accessToken);
      const nextCfg: GoogleSheetsConfig = {
        ...created,
        autoSyncEnabled: true,
        connectedEmail: email,
        lastSyncedAt: new Date().toISOString(),
      };
      await persistSheetsConfig(nextCfg);
      toastService.success('Google Sheet Created', `Connected to "${created.spreadsheetTitle}".`);
    } catch (err: any) {
      toastService.error('Google Sheets Failed', err?.message || 'Unable to create Google Sheet.');
    } finally {
      setIsConnectingSheets(false);
    }
  };

  const handleConnectExistingSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!existingSheetInput.trim()) return;
    setIsConnectingSheets(true);
    try {
      const { accessToken, email } = await ensureSheetsToken();
      const connected = await googleSheetsService.connectExistingSpreadsheet(
        accessToken,
        existingSheetInput.trim()
      );
      const nextCfg: GoogleSheetsConfig = {
        ...connected,
        autoSyncEnabled: true,
        connectedEmail: email,
        lastSyncedAt: new Date().toISOString(),
      };
      await persistSheetsConfig(nextCfg);
      setExistingSheetInput('');
      toastService.success('Google Sheet Connected', `Linked to "${connected.spreadsheetTitle}".`);
    } catch (err: any) {
      toastService.error('Connection Failed', err?.message || 'Could not link that Google Sheet.');
    } finally {
      setIsConnectingSheets(false);
    }
  };

  const handleReconnectGoogle = async () => {
    setIsConnectingSheets(true);
    try {
      const res = await connectGoogleSheetsToken();
      setHasLiveToken(true);
      if (sheetsConfig) {
        await persistSheetsConfig({ ...sheetsConfig, connectedEmail: res.email });
      }
      toastService.success('Google Sheets Ready', `Live auto-sync active as ${res.email}.`);
    } catch (err: any) {
      toastService.error('Reconnect Failed', err?.message || 'Google sign-in was cancelled.');
    } finally {
      setIsConnectingSheets(false);
    }
  };

  const handleToggleAutoSync = async () => {
    if (!sheetsConfig) return;
    try {
      const updated = await persistSheetsConfig({
        ...sheetsConfig,
        autoSyncEnabled: !sheetsConfig.autoSyncEnabled,
      });
      toastService.info(
        updated?.autoSyncEnabled ? 'Auto-Sync Enabled' : 'Auto-Sync Paused',
        updated?.autoSyncEnabled
          ? 'New POS sales and online orders will sync to your Google Sheet.'
          : 'Live auto-sync paused.'
      );
    } catch (err: any) {
      toastService.error('Update Failed', err?.message || 'Could not update auto-sync setting.');
    }
  };

  const handleDisconnectSheet = async () => {
    try {
      await persistSheetsConfig(null);
      toastService.info('Disconnected', 'Google Sheet link removed. Your sheet in Google Drive is untouched.');
    } catch (err: any) {
      toastService.error('Disconnect Failed', err?.message || 'Failed to disconnect Google Sheet.');
    }
  };

  const handleConfirmSyncAll = async () => {
    if (!sheetsConfig) return;
    setIsSyncingAll(true);
    try {
      const { accessToken } = await ensureSheetsToken();
      const [sales, orders] = await Promise.all([
        salesApi.getAll(1000).catch(() => []),
        onlineOrdersApi.listOrders().catch(() => []),
      ]);
      const stats = await googleSheetsService.syncAllCurrentRecords(
        accessToken,
        sheetsConfig.spreadsheetId,
        {
          sales: Array.isArray(sales) ? sales : [],
          onlineOrders: Array.isArray(orders) ? orders : [],
          backups,
        }
      );
      await persistSheetsConfig({
        ...sheetsConfig,
        lastSyncedAt: new Date().toISOString(),
      });
      setIsSyncConfirmOpen(false);
      toastService.success(
        'Google Sheet Synced',
        `Synced ${stats.salesRows} sales, ${stats.orderRows} online orders & ${stats.archiveRows} archives.`
      );
    } catch (err: any) {
      if (err?.status === 401) setHasLiveToken(false);
      toastService.error('Sync Failed', err?.message || 'Unable to sync records to Google Sheets.');
    } finally {
      setIsSyncingAll(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Option 1: Multi-sheet Excel Export + Safe Period Close/Reset */}
      <div className="bg-[#15151E] border border-emerald-700/40 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-serif text-base font-bold text-[#fff0f3] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>Option 1: Excel Archive (.xlsx) &amp; Fresh Start</span>
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Export all records into a clean 9-sheet Excel file (<em>Summary, Sales, Sale Items, Online Orders, Expenses, Purchases, Inventory Logs, Customers, Current Stock</em>). Use <strong>Archive &amp; Reset Period</strong> to save everything safely and start Dashboard &amp; POS totals from <strong>0</strong> — while keeping your perfumes, stock, bottles, settings &amp; staff safe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isExportingExcel}
              onClick={handleExportLiveExcel}
              className="px-4 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-200 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className={`w-4 h-4 ${isExportingExcel ? 'animate-pulse' : ''}`} />
              <span>{isExportingExcel ? 'Building Excel...' : 'Export Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmPhrase('');
                setIsResetModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 font-bold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Archive Excel &amp; Reset to 0</span>
            </button>
          </div>
        </div>
      </div>

      {/* Option 2: Live Google Sheets Auto-Sync */}
      <div className="bg-[#15151E] border border-blue-500/35 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-serif text-base font-bold text-[#fff0f3] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-blue-400" />
              <span>Option 2: Live Google Sheets Auto-Sync</span>
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Automatically save every new POS sale, online order, and period closure summary directly into a live Google Sheet (with separate <em>POS Sales</em>, <em>Online Orders</em>, and <em>Period Closures</em> tabs). OAuth stays in memory only — no secrets saved on server.
            </p>
          </div>
          {sheetsConfig && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleAutoSync}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  sheetsConfig.autoSyncEnabled
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#222230] border-[#3d3d4f] text-slate-300'
                }`}
              >
                {sheetsConfig.autoSyncEnabled ? 'Auto-Sync ON' : 'Auto-Sync OFF'}
              </button>
            </div>
          )}
        </div>

        {isLoadingSheetsCfg ? (
          <div className="text-xs text-slate-400 py-2">Checking Google Sheets connection...</div>
        ) : !sheetsConfig ? (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isConnectingSheets}
                onClick={handleCreateNewSheet}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#1f1f1f] font-semibold text-xs inline-flex items-center gap-2.5 shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <Plus className="w-3.5 h-3.5 text-emerald-700" />
                <span>{isConnectingSheets ? 'Connecting...' : 'Sign in & Create Live Google Sheet'}</span>
              </button>
            </div>

            <form onSubmit={handleConnectExistingSheet} className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={existingSheetInput}
                onChange={(e) => setExistingSheetInput(e.target.value)}
                placeholder="Or paste an existing Google Sheet URL or ID..."
                className="flex-1 bg-[#101015] border border-[#323242] focus:border-blue-400 text-[#fff0f3] rounded-xl px-3.5 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={isConnectingSheets || !existingSheetInput.trim()}
                className="px-4 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/40 text-blue-200 font-semibold text-xs cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                Link Existing Sheet
              </button>
            </form>
          </div>
        ) : (
          <div className="rounded-xl bg-[#101015] border border-[#2c2c3c] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#fff0f3]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">{sheetsConfig.spreadsheetTitle}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {sheetsConfig.connectedEmail && <span>Account: {sheetsConfig.connectedEmail}</span>}
                  {sheetsConfig.lastSyncedAt && (
                    <span>Last sync: {new Date(sheetsConfig.lastSyncedAt).toLocaleString()}</span>
                  )}
                </div>
                {!hasLiveToken && (
                  <p className="text-[11px] text-amber-300 pt-0.5">
                    Click <strong>Reconnect Google</strong> once in this browser session to resume live background syncing.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {sheetsConfig.spreadsheetUrl && (
                  <a
                    href={sheetsConfig.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-lg bg-[#222230] hover:bg-[#2c2c3e] text-blue-300 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Sheet</span>
                  </a>
                )}

                {!hasLiveToken && (
                  <button
                    type="button"
                    disabled={isConnectingSheets}
                    onClick={handleReconnectGoogle}
                    className="px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isConnectingSheets ? 'animate-spin' : ''}`} />
                    <span>Reconnect Google</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSyncingAll}
                  onClick={() => setIsSyncConfirmOpen(true)}
                  className="px-3 py-2 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/40 text-blue-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-spin' : ''}`} />
                  <span>Sync All Now</span>
                </button>

                <button
                  type="button"
                  onClick={handleDisconnectSheet}
                  className="p-2 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 cursor-pointer"
                  title="Disconnect Google Sheet"
                >
                  <Unlink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal: Archive to Excel & Reset Period */}
      {isResetModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-lg w-full bg-[#1d0b11] border border-amber-500/50 rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e]">
              <h3 className="font-serif text-lg font-bold text-[#fff0f3] flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <span>Archive to Excel &amp; Reset Period</span>
              </h3>
              <button
                type="button"
                onClick={() => !isResetting && setIsResetModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-amber-950/35 border border-amber-500/35 p-3 space-y-1">
                  <div className="font-mono uppercase tracking-wider text-amber-300 font-bold text-[10px]">
                    Will Reset to 0 (Archived First)
                  </div>
                  <ul className="text-slate-200 space-y-0.5 list-disc list-inside">
                    <li>Dashboard revenue &amp; profit</li>
                    <li>POS sales &amp; invoices</li>
                    <li>Expenses &amp; purchases</li>
                    <li>Inventory movement logs</li>
                    <li>Customer order/spend totals</li>
                    <li>{keepActiveOrders ? 'Delivered/Cancelled online orders' : 'All online orders'}</li>
                  </ul>
                </div>

                <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 p-3 space-y-1">
                  <div className="font-mono uppercase tracking-wider text-emerald-300 font-bold text-[10px] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Kept 100% Safe</span>
                  </div>
                  <ul className="text-slate-200 space-y-0.5 list-disc list-inside">
                    <li>All perfumes &amp; fragrances</li>
                    <li><strong>Current oil &amp; bottle stock</strong></li>
                    <li>Storefront catalog &amp; design</li>
                    <li>Customer profiles {!resetCredits && '& Udhar'}</li>
                    <li>Staff &amp; Admin accounts</li>
                    <li>Business settings &amp; archives</li>
                  </ul>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepActiveOrders}
                    onChange={(e) => setKeepActiveOrders(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Keep active/pending online orders (only archive Delivered &amp; Cancelled)</span>
                </label>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetCredits}
                    onChange={(e) => setResetCredits(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>Also reset customer Udhar (credit balance) to Rs. 0</span>
                </label>
              </div>

              <div>
                <label className="block text-[#ffccd5] mb-1">Period Archive Note (optional)</label>
                <input
                  type="text"
                  value={resetNote}
                  onChange={(e) => setResetNote(e.target.value)}
                  placeholder="e.g. December 2026 closing report"
                  className="w-full bg-[#13060a] border border-[#3a1220] text-white rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-amber-300 font-semibold mb-1">
                  Type <span className="font-mono bg-black/40 px-1.5 py-0.5 rounded">RESET</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmPhrase}
                  onChange={(e) => setConfirmPhrase(e.target.value)}
                  placeholder="RESET"
                  className="w-full bg-[#13060a] border border-amber-500/50 text-white font-mono rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => setIsResetModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#260d16] hover:bg-[#35111e] text-[#ffccd5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isResetting || confirmPhrase.trim().toUpperCase() !== 'RESET'}
                  onClick={handleConfirmArchiveReset}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#13060a] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{isResetting ? 'Archiving & Resetting...' : 'Archive Excel & Reset to 0'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal: Full Sync to Google Sheets */}
      {isSyncConfirmOpen && sheetsConfig && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-md w-full bg-[#1d0b11] border border-blue-500/50 rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e]">
              <h3 className="font-serif text-base font-bold text-[#fff0f3]">
                Update Google Sheet Tabs?
              </h3>
              <button
                type="button"
                onClick={() => !isSyncingAll && setIsSyncConfirmOpen(false)}
                className="p-1.5 rounded-lg bg-[#260d16] text-[#ffb3c1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-200">
              <p>
                This will refresh the <strong>POS Sales</strong>, <strong>Online Orders</strong>, and <strong>Period Closures</strong> tabs inside <strong>{sheetsConfig.spreadsheetTitle}</strong> with your current live records and {backups.length} stored archive(s).
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSyncingAll}
                  onClick={() => setIsSyncConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#260d16] text-[#ffccd5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSyncingAll}
                  onClick={handleConfirmSyncAll}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-spin' : ''}`} />
                  <span>{isSyncingAll ? 'Syncing...' : 'Confirm & Sync Sheet'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
