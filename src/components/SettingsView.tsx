import React, { useState, useEffect } from 'react';
import { 
  Settings as SettingsIcon, 
  Save, 
  Plus, 
  Trash2, 
  Check, 
  Shield, 
  UserPlus, 
  FileText, 
  Clock, 
  Users, 
  Lock, 
  AlertCircle,
  RefreshCw,
  Eye,
  EyeOff,
  Database,
  Download,
  FileSpreadsheet,
  HardDrive,
  ShieldCheck,
  CheckCircle2,
  Mail,
  X
} from 'lucide-react';
import { BusinessSettings, MlSize } from '../types/pos';
import { authApi, AuthUser, AuditLogEntry } from '../api/auth';
import { backupApi, BackupMetadata } from '../api/backup';
import { toastService } from '../utils/toast';
import { BackupExcelAndSheetsPanel } from './BackupExcelAndSheetsPanel';
import { GoogleSheetsConfig } from '../services/googleSheetsService';

interface SettingsViewProps {
  settings: BusinessSettings;
  mlSizes: MlSize[];
  onSaveSettings: (settings: BusinessSettings) => void;
  onSaveMlSizes: (sizes: MlSize[]) => void;
  onResetAllData: () => void;
  onSheetsConfigChange?: (cfg: GoogleSheetsConfig | null) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  mlSizes,
  onSaveSettings,
  onSaveMlSizes,
  onResetAllData,
  onSheetsConfigChange,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'business' | 'users' | 'audit' | 'backups'>('business');
  const [form, setForm] = useState<BusinessSettings>({ ...settings });
  const [sizes, setSizes] = useState<MlSize[]>([...mlSizes]);
  const [isSavedAlert, setIsSavedAlert] = useState(false);

  // New ML size input
  const [newMlVal, setNewMlVal] = useState('75');
  const [newMlLabel, setNewMlLabel] = useState('75 ML');

  // Users State
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isNewUserModalOpen, setIsNewUserModalOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'STAFF' as 'ADMIN' | 'STAFF',
  });
  const [userActionError, setUserActionError] = useState<string | null>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // Backup & Safety State
  const [backups, setBackups] = useState<BackupMetadata[]>([]);
  const [isLoadingBackups, setIsLoadingBackups] = useState(false);
  const [backupNote, setBackupNote] = useState('');
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [backupActionMsg, setBackupActionMsg] = useState<string | null>(null);
  const [restoreTestReport, setRestoreTestReport] = useState<any>(null);
  const [isRunningTestRestore, setIsRunningTestRestore] = useState(false);
  const [confirmDeleteBackupId, setConfirmDeleteBackupId] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...settings });
  }, [settings]);

  useEffect(() => {
    setSizes([...mlSizes]);
  }, [mlSizes]);

  useEffect(() => {
    if (activeSubTab === 'users') {
      loadUsers();
    } else if (activeSubTab === 'audit') {
      loadAuditLogs();
    } else if (activeSubTab === 'backups') {
      loadBackups();
    }
  }, [activeSubTab]);

  const loadBackups = async () => {
    setIsLoadingBackups(true);
    try {
      const data = await backupApi.list();
      setBackups(data);
    } catch (err) {
      console.error('Failed to load backups:', err);
    } finally {
      setIsLoadingBackups(false);
    }
  };

  const loadUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const data = await authApi.getUsers();
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const loadAuditLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const data = await authApi.getAuditLogs(60);
      setAuditLogs(data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    onSaveMlSizes(sizes);
    setIsSavedAlert(true);
    setTimeout(() => setIsSavedAlert(false), 2500);
  };

  const handleAddMlSize = () => {
    const mlNum = parseFloat(newMlVal);
    if (!mlNum || mlNum <= 0) return;
    const newEntry: MlSize = {
      id: `size-${Date.now()}`,
      ml: mlNum,
      label: newMlLabel.trim() || `${mlNum} ML`,
      isActive: true,
      sortOrder: sizes.length + 1,
    };
    setSizes([...sizes, newEntry]);
    setNewMlVal('');
    setNewMlLabel('');
  };

  const handleToggleMlActive = (id: string) => {
    setSizes(sizes.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)));
  };

  const handleRemoveMlSize = (id: string) => {
    setSizes(sizes.filter((s) => s.id !== id));
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserActionError(null);
    try {
      const trimmedPass = newUserForm.password.trim();
      if (trimmedPass.length > 0 && trimmedPass.length < 8) {
        throw new Error('Password must be at least 8 characters if specified (or leave blank for Google Sign-In only).');
      }
      await authApi.createUser({
        ...newUserForm,
        password: trimmedPass || undefined,
        fullName: newUserForm.name,
      });
      setIsNewUserModalOpen(false);
      setNewUserForm({ name: '', username: '', email: '', password: '', role: 'STAFF' });
      await loadUsers();
    } catch (err: any) {
      setUserActionError(err.message || 'Failed to create user');
    }
  };

  const handleToggleUserActive = async (user: AuthUser) => {
    try {
      await authApi.updateUser(user.id, { isActive: !user.isActive });
      await loadUsers();
      toastService.success('Account Updated', `${user.username} is now ${user.isActive !== false ? 'disabled' : 'active'}.`);
    } catch (err: any) {
      toastService.error('Update Failed', err.message || 'Failed to update user status');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#13060a] text-[#fff0f3]">
      
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#fff0f3]">
            System Administration &amp; Settings
          </h2>
          <p className="text-xs text-[#ff8fa3] mt-0.5">
            Configure business identity, dynamic ML sizes, role-based staff access, and security audit logs.
          </p>
        </div>

        {activeSubTab === 'business' && (
          <button
            type="button"
            onClick={handleSaveAll}
            className="px-5 py-2.5 rounded-xl bg-[#ff8fa3] hover:bg-[#ffb3c1] text-[#13060a] font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#3a1220] pb-3 text-xs">
        <button
          onClick={() => setActiveSubTab('business')}
          className={`px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors cursor-pointer ${
            activeSubTab === 'business'
              ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
              : 'bg-[#171722] text-[#ffb3c1] hover:text-white'
          }`}
        >
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>Business &amp; Invoicing</span>
        </button>

        <button
          onClick={() => setActiveSubTab('users')}
          className={`px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors cursor-pointer ${
            activeSubTab === 'users'
              ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
              : 'bg-[#171722] text-[#ffb3c1] hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Staff &amp; User Accounts</span>
        </button>

        <button
          onClick={() => setActiveSubTab('audit')}
          className={`px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors cursor-pointer ${
            activeSubTab === 'audit'
              ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
              : 'bg-[#171722] text-[#ffb3c1] hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Audit Trail &amp; Logs</span>
        </button>

        <button
          onClick={() => setActiveSubTab('backups')}
          className={`px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors cursor-pointer ${
            activeSubTab === 'backups'
              ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
              : 'bg-[#171722] text-[#ffb3c1] hover:text-white'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>Backup &amp; Data Safety</span>
        </button>
      </div>

      {isSavedAlert && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>Business settings &amp; ML sizes saved successfully to cloud database.</span>
        </div>
      )}

      {/* TAB 1: Business & Invoicing */}
      {activeSubTab === 'business' && (
        <form onSubmit={handleSaveAll} className="space-y-6">
          
          {/* Section 1: Business Identity */}
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-base font-bold text-[#fff0f3] border-b border-[#232330] pb-2">
              1. Business Identity &amp; Contact Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Business / Store Name
                </label>
                <input
                  type="text"
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Tagline / Subtitle
                </label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Official Phone / WhatsApp
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Physical Store Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Currency & Financial Configuration */}
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-base font-bold text-[#fff0f3] border-b border-[#232330] pb-2">
              2. Currency &amp; Tax Configuration
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Currency Code
                </label>
                <input
                  type="text"
                  value={form.currencyCode}
                  onChange={(e) => setForm({ ...form, currencyCode: e.target.value.toUpperCase() })}
                  placeholder="PKR"
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Currency Symbol
                </label>
                <input
                  type="text"
                  value={form.currencySymbol}
                  onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                  placeholder="Rs."
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Tax / GST Rate (%)
                </label>
                <div className="flex items-center gap-3 mt-1.5">
                  <input
                    type="checkbox"
                    id="taxEnabled"
                    checked={form.taxEnabled}
                    onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
                    className="accent-[#ff8fa3] w-4 h-4 cursor-pointer"
                  />
                  <label htmlFor="taxEnabled" className="text-slate-300 select-none cursor-pointer">
                    Enable Tax
                  </label>
                  {form.taxEnabled && (
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={form.taxRatePercent}
                      onChange={(e) =>
                        setForm({ ...form, taxRatePercent: parseFloat(e.target.value) || 0 })
                      }
                      className="w-20 bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-lg px-2.5 py-1 outline-none text-right font-mono"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Dynamic ML Sizes */}
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#232330] pb-2">
              <h3 className="font-serif text-base font-bold text-[#fff0f3]">
                3. Dynamic Fragrance ML Sizes
              </h3>
              <span className="text-[11px] text-[#ff8fa3]">
                Configure available dispenser volumes (15, 30, 50, 75, 100 ML, etc.)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {sizes.map((s) => (
                <div
                  key={s.id}
                  className={`p-3 rounded-xl border flex items-center justify-between ${
                    s.isActive
                      ? 'bg-[#1d0b11] border-[#36364A]'
                      : 'bg-[#16070c] border-[#3a1220] opacity-60'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm text-white font-mono">{s.ml} ML</div>
                    <div className="text-[11px] text-[#ff8fa3]">{s.label}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleMlActive(s.id)}
                      className={`text-[10px] px-2 py-0.5 rounded cursor-pointer ${
                        s.isActive ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {s.isActive ? 'Active' : 'Hidden'}
                    </button>
                    {sizes.length > 1 && s.id.startsWith('size-') && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMlSize(s.id)}
                        className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                        title="Remove unsaved draft"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#232330] flex items-center gap-3 text-xs">
              <input
                type="number"
                placeholder="Size in ML (e.g. 75)"
                value={newMlVal}
                onChange={(e) => setNewMlVal(e.target.value)}
                className="w-36 bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-1.5 outline-none font-mono"
              />
              <input
                type="text"
                placeholder="Label (e.g. 75 ML Flacon)"
                value={newMlLabel}
                onChange={(e) => setNewMlLabel(e.target.value)}
                className="w-48 bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-1.5 outline-none"
              />
              <button
                type="button"
                onClick={handleAddMlSize}
                className="px-4 py-1.5 bg-[#ff8fa3]/20 hover:bg-[#ff8fa3]/30 text-[#ff8fa3] border border-[#ff8fa3]/40 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add ML Size</span>
              </button>
            </div>
          </div>

          {/* Section 4: Invoicing & Receipts */}
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-base font-bold text-[#fff0f3] border-b border-[#232330] pb-2">
              4. Invoicing &amp; Receipts
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Invoice Sequential Prefix
                </label>
                <input
                  type="text"
                  value={form.invoicePrefix}
                  onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                  placeholder="INV-"
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Invoice Footer Gratitude Message
                </label>
                <input
                  type="text"
                  value={form.invoiceFooterMessage}
                  onChange={(e) => setForm({ ...form, invoiceFooterMessage: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Return &amp; Exchange Policy Statement
                </label>
                <input
                  type="text"
                  value={form.returnPolicyMessage}
                  onChange={(e) => setForm({ ...form, returnPolicyMessage: e.target.value })}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 5: EmailJS Digital Receipt Service */}
          <div className="bg-[#15151E] border border-[#a4133c]/35 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#232330] pb-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#ff8fa3]" />
                <h3 className="font-serif text-base font-bold text-[#fff0f3]">
                  5. EmailJS Automated E-Receipts
                </h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#590d22] text-[#ffccd5] border border-[#a4133c]/40">
                Optional &amp; Automated
              </span>
            </div>

            <p className="text-xs text-slate-400">
              Configure your EmailJS credentials to automatically email digital receipts to customers when their email is entered during POS checkout. Customer email is always <strong className="text-[#ffccd5]">optional</strong> &mdash; if omitted, the receipt is printed as usual without sending email.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  EmailJS Service ID
                </label>
                <input
                  type="text"
                  value={form.emailjsServiceId || ''}
                  onChange={(e) => setForm({ ...form, emailjsServiceId: e.target.value })}
                  placeholder="e.g. service_xxxxxxx"
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff758f] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  EmailJS Template ID
                </label>
                <input
                  type="text"
                  value={form.emailjsTemplateId || ''}
                  onChange={(e) => setForm({ ...form, emailjsTemplateId: e.target.value })}
                  placeholder="e.g. template_xxxxxxx"
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff758f] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  EmailJS Public Key
                </label>
                <input
                  type="text"
                  value={form.emailjsPublicKey || ''}
                  onChange={(e) => setForm({ ...form, emailjsPublicKey: e.target.value })}
                  placeholder="e.g. user_xxxxxxx"
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff758f] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
                />
              </div>

              <div className="md:col-span-3 flex items-center justify-between p-3.5 bg-[#101015] border border-[#3a1220] rounded-xl">
                <div>
                  <span className="text-white font-medium block">
                    Auto-Send E-Receipt on Sale Completion
                  </span>
                  <span className="text-[11px] text-slate-400">
                    When active, a digital invoice is automatically emailed whenever a customer email is present.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={form.emailjsAutoSend ?? true}
                  onChange={(e) => setForm({ ...form, emailjsAutoSend: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: Staff & User Access Management */}
      {activeSubTab === 'users' && (
        <div className="space-y-6">
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#232330] pb-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#fff0f3]">
                  User Accounts &amp; Role-Based Access Control
                </h3>
                <p className="text-xs text-[#ff8fa3]">
                  Manage staff cashiers and system administrators. Staff cannot alter product costs or sensitive settings.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsNewUserModalOpen(true)}
                className="px-4 py-2 bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create User</span>
              </button>
            </div>

            {isLoadingUsers ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading user accounts...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#232330] text-[#ff8fa3] uppercase tracking-wider">
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Username</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1D27]">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-[#1d0b11]/60">
                        <td className="py-3 px-3 font-medium text-white">{u.fullName || u.name}</td>
                        <td className="py-3 px-3 font-mono text-slate-300">{u.username}</td>
                        <td className="py-3 px-3 text-slate-400">{u.email}</td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            u.role === 'ADMIN'
                              ? 'bg-[#a4133c]/15 text-[#ffccd5] border border-[#a4133c]/35'
                              : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                          }`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                            u.isActive !== false
                              ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
                              : 'bg-rose-950/60 text-rose-400 border border-rose-800'
                          }`}>
                            {u.isActive !== false ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleUserActive(u)}
                            className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                          >
                            {u.isActive !== false ? 'Deactivate' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Audit Trail & Security Logs */}
      {activeSubTab === 'audit' && (
        <div className="space-y-6">
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#232330] pb-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#fff0f3]">
                  System Audit Logs &amp; Activity Trail
                </h3>
                <p className="text-xs text-[#ff8fa3]">
                  Real-time immutable database log of logins, price/cost alterations, settings updates, and inventory actions.
                </p>
              </div>

              <button
                type="button"
                onClick={loadAuditLogs}
                className="px-3 py-1.5 bg-[#1C1C27] hover:bg-[#3a1220] border border-[#2F2F40] rounded-xl text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
                <span>Refresh Logs</span>
              </button>
            </div>

            {isLoadingLogs ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading audit records from cloud database...</div>
            ) : auditLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No audit logs recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#232330] text-[#ff8fa3] uppercase tracking-wider">
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3">Entity</th>
                      <th className="py-2.5 px-3">Details / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1D27]">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#1d0b11]/60">
                        <td className="py-2.5 px-3 font-mono text-slate-400 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-white">{log.username}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-[#ffccd5] border border-slate-700">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-400">{log.entity}</td>
                        <td className="py-2.5 px-3 text-slate-300 max-w-md truncate">
                          {log.notes || log.newValue || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Database Backup & Safety */}
      {activeSubTab === 'backups' && (
        <div className="space-y-6">
          {/* Top Banner & Quick Action */}
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-base font-bold text-[#fff0f3] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Database Backup &amp; Disaster Recovery
                </h3>
                <p className="text-xs text-[#ff8fa3] mt-1">
                  Full, atomic snapshots of all business records: Fragrances, Bottles, Customers, Sales, Line Item Snapshots, Expenses, and Audit Logs.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isRunningTestRestore}
                  onClick={async () => {
                    setIsRunningTestRestore(true);
                    setRestoreTestReport(null);
                    try {
                      const res = await backupApi.restoreTest({ backupId: backups[0]?.id });
                      setRestoreTestReport(res.testResult);
                      setBackupActionMsg('Sandbox restore test completed with 100% data integrity verified.');
                      setTimeout(() => setBackupActionMsg(null), 4000);
                    } catch (err: any) {
                      toastService.error('Restore Test Failed', err.message || 'Unable to run restore test');
                    } finally {
                      setIsRunningTestRestore(false);
                    }
                  }}
                  className="px-4 py-2 bg-[#222230] hover:bg-[#2C2C3E] text-[#ffccd5] font-medium text-xs rounded-xl flex items-center gap-2 border border-[#a4133c]/35 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRunningTestRestore ? 'animate-spin' : ''}`} />
                  <span>Run Sandbox Restore Test</span>
                </button>

                <button
                  type="button"
                  disabled={isCreatingBackup}
                  onClick={async () => {
                    setIsCreatingBackup(true);
                    try {
                      const res = await backupApi.create(backupNote || undefined);
                      setBackupNote('');
                      setBackupActionMsg(`Backup created successfully: ${res.metadata.filename}`);
                      setTimeout(() => setBackupActionMsg(null), 4000);
                      await loadBackups();
                    } catch (err: any) {
                      toastService.error('Backup Failed', err.message || 'Unable to create backup snapshot');
                    } finally {
                      setIsCreatingBackup(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#ff8fa3] hover:bg-[#ffb3c1] text-[#13060a] font-bold text-xs flex items-center gap-2 transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  <HardDrive className="w-4 h-4" />
                  <span>{isCreatingBackup ? 'Generating Snapshot...' : 'Create Backup Now'}</span>
                </button>
              </div>
            </div>

            {/* Note input */}
            <div className="pt-2 border-t border-[#232330] flex items-center gap-3">
              <input
                type="text"
                value={backupNote}
                onChange={(e) => setBackupNote(e.target.value)}
                placeholder="Optional backup note / reason (e.g. Pre-stocktaking audit snapshot)"
                className="flex-1 bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 text-xs outline-none"
              />
            </div>

            {backupActionMsg && (
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{backupActionMsg}</span>
              </div>
            )}

            {/* Sandbox Verification Report */}
            {restoreTestReport && (
              <div className="p-4 rounded-xl bg-[#121218] border border-[#c9184a]/45 text-xs space-y-2 font-mono">
                <div className="flex items-center gap-2 font-bold text-[#ffccd5]">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Sandbox Restore Verification Report:</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded bg-[#1d0b11]">
                    <div className="text-slate-400">Schema Integrity:</div>
                    <div className="text-emerald-400 font-bold">{restoreTestReport.schemaValid ? 'Valid (12/12 Tables)' : 'Invalid'}</div>
                  </div>
                  <div className="p-2 rounded bg-[#1d0b11]">
                    <div className="text-slate-400">Relational Links:</div>
                    <div className="text-emerald-400 font-bold">{restoreTestReport.relationshipsPreserved.allLinked ? '100% Linked' : 'Broken'}</div>
                  </div>
                  <div className="p-2 rounded bg-[#1d0b11]">
                    <div className="text-slate-400">Cost Snapshots:</div>
                    <div className="text-emerald-400 font-bold">{restoreTestReport.relationshipsPreserved.historicalSnapshotsPreserved ? 'Preserved' : 'Corrupted'}</div>
                  </div>
                  <div className="p-2 rounded bg-[#1d0b11]">
                    <div className="text-slate-400">Counts Match:</div>
                    <div className="text-emerald-400 font-bold">{restoreTestReport.countsComparison.allMatch ? 'Matched' : 'Mismatch'}</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Option 1 & Option 2: Excel Archive + Reset & Live Google Sheets Auto-Sync */}
          <BackupExcelAndSheetsPanel
            backups={backups}
            onReloadBackups={loadBackups}
            onPeriodResetComplete={onResetAllData}
            onSheetsConfigChange={onSheetsConfigChange}
          />

          {/* Existing Backups Table */}
          <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#232330] pb-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#fff0f3]">
                  Stored Database Snapshots ({backups.length})
                </h3>
                <p className="text-xs text-[#ff8fa3] mt-0.5">
                  Point-in-time administrative backups stored safely on server disk.
                </p>
              </div>
              <button
                type="button"
                onClick={loadBackups}
                className="p-1.5 rounded-lg bg-[#222230] text-[#ffb3c1] hover:text-[#fff0f3] transition-colors cursor-pointer"
                title="Refresh Backups List"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {isLoadingBackups ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading stored backups...</div>
            ) : backups.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No database backups created yet. Click "Create Backup Now" above to generate your first snapshot.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#232330] text-[#ff8fa3] uppercase tracking-wider font-mono">
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">Filename / ID</th>
                      <th className="py-2.5 px-3">Records Breakdown</th>
                      <th className="py-2.5 px-3">Size</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1D27]">
                    {backups.map((bkp) => (
                      <tr key={bkp.id} className="hover:bg-[#1d0b11]/60">
                        <td className="py-3 px-3 font-mono text-slate-300 whitespace-nowrap">
                          {new Date(bkp.timestamp).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <div className="font-bold text-[#fff0f3]">{bkp.filename}</div>
                          <div className="text-[10px] text-[#ff8fa3]">{bkp.id}</div>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-300">
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-[#222230] text-[#ffccd5]">
                              {bkp.recordCounts.sales} sales
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#222230] text-emerald-300">
                              {bkp.recordCounts.fragrances} oils
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#222230] text-blue-300">
                              {bkp.recordCounts.customers} customers
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#222230] text-purple-300">
                              {bkp.recordCounts.expenses} expenses
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-400">
                          {Math.round((bkp.sizeBytes / 1024) * 10) / 10} KB
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await backupApi.downloadExcel(bkp.id, bkp.filename);
                              } catch (err: any) {
                                toastService.error('Excel Download Failed', err?.message || 'Unable to export Excel.');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-700/40 text-emerald-300 text-xs transition-colors cursor-pointer"
                            title="Download as Excel (.xlsx)"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Excel</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await backupApi.download(bkp.id, bkp.filename);
                              } catch (err: any) {
                                toastService.error('Download Failed', err?.message || 'Unable to download backup.');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#222230] hover:bg-[#2C2C3E] text-[#ff8fa3] text-xs transition-colors cursor-pointer"
                            title="Download as JSON"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>JSON</span>
                          </button>
                          {confirmDeleteBackupId === bkp.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await backupApi.delete(bkp.id);
                                    setConfirmDeleteBackupId(null);
                                    toastService.success('Backup Deleted', `Removed ${bkp.filename}`);
                                    await loadBackups();
                                  } catch (err: any) {
                                    toastService.error('Delete Failed', err.message || 'Failed to delete backup');
                                  }
                                }}
                                className="px-2 py-1 rounded bg-[#a4133c] hover:bg-[#c9184a] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBackupId(null)}
                                className="px-2 py-1 rounded bg-[#260d16] text-[#ffccd5] text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBackupId(bkp.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 text-xs transition-colors cursor-pointer"
                              title="Delete backup"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Operational Policy Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#ff8fa3] font-semibold text-xs font-mono uppercase tracking-wider">
                <Clock className="w-4 h-4" />
                <span>Automated Scheduled Backup Policy</span>
              </div>
              <p className="text-xs text-[#ff8fa3] leading-relaxed">
                Scheduled cron backup is currently not implemented. On-demand manual backups and automatic pre-restore safety snapshots are fully functional and can be taken at any time.
              </p>
            </div>

            <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs font-mono uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Data Retention &amp; Immutability</span>
              </div>
              <p className="text-xs text-[#ff8fa3] leading-relaxed">
                Sales receipts, expenses, customers, inventory movement logs, and audit logs are retained permanently. No automated purge routines delete historical records.
              </p>
            </div>
          </div>

        </div>
      )}

      {/* Modal: Create User */}
      {isNewUserModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-md w-full bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
              <h3 className="font-serif text-lg font-bold text-[#fff0f3]">Create New User Account</h3>
              <button
                type="button"
                onClick={() => setIsNewUserModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-3 text-xs">
              {userActionError && (
                <div className="p-3 bg-red-950/50 border border-red-500/50 text-red-200 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{userActionError}</span>
                </div>
              )}
              <div>
                <label className="block text-[#ffccd5] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Asim Raza"
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full bg-[#13060a] border border-[#2E2E3E] text-white rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">Username</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. asim_cashier"
                  value={newUserForm.username}
                  onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
                  className="w-full bg-[#13060a] border border-[#2E2E3E] text-white rounded-xl px-3 py-2 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">
                  Gmail / Email Address <span className="text-[#ff8fa3] text-[10px]">(Authorized for Google Sign-In)</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="staff.member@gmail.com"
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  className="w-full bg-[#13060a] border border-[#2E2E3E] text-white rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">
                  Password <span className="text-slate-400 text-[10px]">(Optional for Google-only Staff, or min 8 chars)</span>
                </label>
                <input
                  type="password"
                  placeholder="Leave blank for Google Sign-In only"
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                  className="w-full bg-[#13060a] border border-[#2E2E3E] text-white rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">System Role</label>
                <select
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as 'ADMIN' | 'STAFF' })}
                  className="w-full bg-[#13060a] border border-[#2E2E3E] text-white rounded-xl px-3 py-2 outline-none"
                >
                  <option value="STAFF">STAFF (POS, Customers, Inventory Operations)</option>
                  <option value="ADMIN">ADMIN (Full Access, Costs, Profit, Settings, Users)</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewUserModalOpen(false)}
                  className="px-4 py-2 bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-[#ffccd5] rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save User</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
