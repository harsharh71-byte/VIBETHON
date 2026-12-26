import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import type {
  AuditLogRecord,
  BusinessSettings,
  MaterialType,
  MetalRateRecord,
  UserProfile,
  UserRole,
} from '../../../shared/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

type SettingsTab = 'rates' | 'business' | 'users' | 'audit';

export function AdminRatesPage() {
  const { settings, refreshConfig } = useStore();
  const { hasPermission } = useAuth();
  const sym = settings?.currencySymbol || '₹';

  const [tab, setTab] = useState<SettingsTab>('rates');
  const [rates, setRates] = useState<MetalRateRecord[]>([]);
  const [history, setHistory] = useState<MetalRateRecord[]>([]);
  const [liveApiConfigured, setLiveApiConfigured] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [rateForm, setRateForm] = useState({
    material: 'Gold' as MaterialType,
    purity: '22K',
    ratePerUnit: 7200,
    notes: '',
  });
  const [syncing, setSyncing] = useState(false);

  const [bizForm, setBizForm] = useState<Partial<BusinessSettings>>({});
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'staff' as UserRole });

  const loadRates = useCallback(async () => {
    try {
      const [latestRes, histRes] = await Promise.all([
        api.get<{ rates: MetalRateRecord[]; liveApiConfigured?: boolean }>('/config/rates'),
        api.get<{ rates: MetalRateRecord[] }>('/config/rates/history'),
      ]);
      setRates(latestRes.data.rates);
      setLiveApiConfigured(Boolean(latestRes.data.liveApiConfigured));
      setHistory(histRes.data.rates);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load metal rates.'));
    }
  }, []);

  const loadUsers = useCallback(async () => {
    if (!hasPermission('users.manage')) return;
    try {
      const res = await api.get<{ users: UserProfile[] }>('/auth/users');
      setUsers(res.data.users);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users.'));
    }
  }, [hasPermission]);

  const loadAudit = useCallback(async () => {
    if (!hasPermission('settings.manage')) return;
    try {
      const res = await api.get<{ logs: AuditLogRecord[] }>('/accounting/audit-logs');
      setAuditLogs(res.data.logs);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load audit logs.'));
    }
  }, [hasPermission]);

  useEffect(() => {
    void loadRates();
    if (settings) setBizForm(settings);
  }, [loadRates, settings]);

  useEffect(() => {
    if (tab === 'users') void loadUsers();
    if (tab === 'audit') void loadAudit();
  }, [tab, loadUsers, loadAudit]);

  const handleAddRate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.post('/config/rates', {
        ...rateForm,
        unit: rateForm.material === 'Diamond' ? 'carat' : 'gram',
      });
      setNotice(`Updated ${rateForm.material} ${rateForm.purity} daily rate.`);
      setRateForm((p) => ({ ...p, notes: '' }));
      await loadRates();
      await refreshConfig();
    } catch (err) {
      setError(extractApiError(err, 'Failed to update metal rate.'));
    }
  };

  const handleSyncLiveRates = async () => {
    setSyncing(true);
    setError('');
    setNotice('');
    try {
      await api.post('/config/rates/fetch-live');
      setNotice('Live gold rates synced successfully.');
      await loadRates();
      await refreshConfig();
    } catch (err) {
      setError(extractApiError(err, 'Live Gold Rate API is not configured.'));
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.put('/config/settings', {
        storeName: bizForm.storeName,
        legalName: bizForm.legalName,
        gstin: bizForm.gstin,
        stateName: bizForm.stateName,
        stateCode: bizForm.stateCode,
        taxPercentage: Number(bizForm.taxPercentage),
        makingChargeGstPercentage: Number(bizForm.makingChargeGstPercentage),
        invoicePrefix: bizForm.invoicePrefix,
        invoiceTerms: bizForm.invoiceTerms,
        bankName: bizForm.bankName,
        bankAccountNumber: bizForm.bankAccountNumber,
        bankIfsc: bizForm.bankIfsc,
        upiId: bizForm.upiId,
        contactPhone: bizForm.contactPhone,
        contactEmail: bizForm.contactEmail,
        showroomAddress: bizForm.showroomAddress,
        lowStockThreshold: Number(bizForm.lowStockThreshold),
      });
      setNotice('Business, GST & invoice settings saved.');
      await refreshConfig();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save settings.'));
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.post('/auth/users', newUser);
      setNewUser({ name: '', email: '', password: '', role: 'staff' });
      setNotice('Staff account created successfully.');
      await loadUsers();
    } catch (err) {
      setError(extractApiError(err, 'Failed to create user.'));
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setError('');
    try {
      await api.patch(`/auth/users/${userId}/role`, { role });
      await loadUsers();
    } catch (err) {
      setError(extractApiError(err, 'Failed to update role.'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Rates, GST & Settings</h1>
        <p className="mt-1 text-sm text-[#5F594F]">
          Manage daily gold rates (18K/22K/24K), GST rates, invoice branding, bank/UPI details, roles, and audit logs.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-[#E5DFD3]">
        <button type="button" onClick={() => setTab('rates')} className={`px-4 py-2.5 text-xs font-medium border-b-2 cursor-pointer ${tab === 'rates' ? 'border-[#141311] bg-white text-[#141311]' : 'border-transparent text-[#5F594F]'}`}>Metal Rates</button>
        {hasPermission('settings.manage') && (
          <button type="button" onClick={() => setTab('business')} className={`px-4 py-2.5 text-xs font-medium border-b-2 cursor-pointer ${tab === 'business' ? 'border-[#141311] bg-white text-[#141311]' : 'border-transparent text-[#5F594F]'}`}>GST & Business Info</button>
        )}
        {hasPermission('users.manage') && (
          <button type="button" onClick={() => setTab('users')} className={`px-4 py-2.5 text-xs font-medium border-b-2 cursor-pointer ${tab === 'users' ? 'border-[#141311] bg-white text-[#141311]' : 'border-transparent text-[#5F594F]'}`}>Users & Roles</button>
        )}
        {hasPermission('settings.manage') && (
          <button type="button" onClick={() => setTab('audit')} className={`px-4 py-2.5 text-xs font-medium border-b-2 cursor-pointer ${tab === 'audit' ? 'border-[#141311] bg-white text-[#141311]' : 'border-transparent text-[#5F594F]'}`}>Audit Logs</button>
        )}
      </div>

      {error && <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">{error}</p>}
      {notice && <p className="border border-[#C9DEC9] bg-[#F4F9F4] px-4 py-3 text-xs text-[#2D6242]">{notice}</p>}

      {tab === 'rates' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {rates.map((r) => (
              <div key={r.id} className="border border-[#E5DFD3] bg-white p-4">
                <p className="text-xs text-[#5F594F]">{r.material} · {r.purity}</p>
                <p className="mt-1 font-mono text-lg font-medium tabular-nums text-[#141311]">
                  {formatCurrency(r.ratePerUnit, sym)}/{r.unit === 'carat' ? 'ct' : 'g'}
                </p>
                <p className="mt-1 text-[10px] uppercase text-[#8A8275]">{r.source}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddRate} className="border border-[#E5DFD3] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-semibold">Daily Metal Rate Entry</h2>
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncLiveRates()}
                className="inline-flex items-center gap-1.5 border border-[#7E6028] px-3 py-1.5 text-xs font-medium text-[#7E6028] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                {liveApiConfigured ? 'Sync Live Gold API' : 'Fetch Live API (Not Set)'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <select value={rateForm.material} onChange={(e) => setRateForm({ ...rateForm, material: e.target.value as MaterialType })} className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs">
                <option value="Gold">Gold</option>
                <option value="Silver">Silver</option>
                <option value="Platinum">Platinum</option>
                <option value="Diamond">Diamond</option>
              </select>
              <input type="text" required value={rateForm.purity} onChange={(e) => setRateForm({ ...rateForm, purity: e.target.value })} placeholder="22K / 24K / 18K" className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
              <input type="number" required step="0.01" min={1} value={rateForm.ratePerUnit} onChange={(e) => setRateForm({ ...rateForm, ratePerUnit: Number(e.target.value) })} className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono" />
              <button type="submit" className="bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer">Save Rate</button>
            </div>
          </form>

          <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
                <tr>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Material / Purity</th>
                  <th className="px-4 py-3 text-right font-medium">Rate</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-6 py-3 font-medium">Updated By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {history.slice(0, 15).map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-2.5 text-[#5F594F]">{formatDate(r.effectiveDate)}</td>
                    <td className="px-4 py-2.5 font-medium">{r.material} {r.purity}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatCurrency(r.ratePerUnit, sym)}/{r.unit === 'carat' ? 'ct' : 'g'}</td>
                    <td className="px-4 py-2.5 uppercase text-[11px] text-[#7E6028]">{r.source}</td>
                    <td className="px-6 py-2.5 text-[#5F594F]">{r.updatedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'business' && (
        <form onSubmit={handleSaveSettings} className="border border-[#E5DFD3] bg-white p-6 space-y-4">
          <h2 className="font-editorial text-xl font-semibold border-b border-[#E5DFD3] pb-3">GST, Shop & Invoice Configuration</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
            <div><label className="block font-medium">Store Name</label><input type="text" value={bizForm.storeName || ''} onChange={(e) => setBizForm({ ...bizForm, storeName: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" /></div>
            <div><label className="block font-medium">Legal Entity Name</label><input type="text" value={bizForm.legalName || ''} onChange={(e) => setBizForm({ ...bizForm, legalName: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" /></div>
            <div><label className="block font-medium">GSTIN</label><input type="text" value={bizForm.gstin || ''} onChange={(e) => setBizForm({ ...bizForm, gstin: e.target.value.toUpperCase() })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">Default Jewellery GST (%)</label><input type="number" step="0.1" value={bizForm.taxPercentage ?? 3} onChange={(e) => setBizForm({ ...bizForm, taxPercentage: Number(e.target.value) })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">Making Charge GST (%)</label><input type="number" step="0.1" value={bizForm.makingChargeGstPercentage ?? 5} onChange={(e) => setBizForm({ ...bizForm, makingChargeGstPercentage: Number(e.target.value) })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">Invoice Prefix</label><input type="text" value={bizForm.invoicePrefix || ''} onChange={(e) => setBizForm({ ...bizForm, invoicePrefix: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">State Name</label><input type="text" value={bizForm.stateName || ''} onChange={(e) => setBizForm({ ...bizForm, stateName: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" /></div>
            <div><label className="block font-medium">State Code</label><input type="text" value={bizForm.stateCode || ''} onChange={(e) => setBizForm({ ...bizForm, stateCode: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">Low Stock Alert Threshold</label><input type="number" min={1} value={bizForm.lowStockThreshold ?? 3} onChange={(e) => setBizForm({ ...bizForm, lowStockThreshold: Number(e.target.value) })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">Bank Name</label><input type="text" value={bizForm.bankName || ''} onChange={(e) => setBizForm({ ...bizForm, bankName: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" /></div>
            <div><label className="block font-medium">Account Number</label><input type="text" value={bizForm.bankAccountNumber || ''} onChange={(e) => setBizForm({ ...bizForm, bankAccountNumber: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 font-mono" /></div>
            <div><label className="block font-medium">IFSC / UPI</label><div className="mt-1 flex gap-2"><input type="text" placeholder="IFSC" value={bizForm.bankIfsc || ''} onChange={(e) => setBizForm({ ...bizForm, bankIfsc: e.target.value })} className="w-1/2 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 font-mono" /><input type="text" placeholder="UPI ID" value={bizForm.upiId || ''} onChange={(e) => setBizForm({ ...bizForm, upiId: e.target.value })} className="w-1/2 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 font-mono" /></div></div>
            <div className="sm:col-span-3"><label className="block font-medium">Showroom Address</label><input type="text" value={bizForm.showroomAddress || ''} onChange={(e) => setBizForm({ ...bizForm, showroomAddress: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" /></div>
            <div className="sm:col-span-3"><label className="block font-medium">Invoice Terms & Conditions</label><textarea rows={2} value={bizForm.invoiceTerms || ''} onChange={(e) => setBizForm({ ...bizForm, invoiceTerms: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" /></div>
          </div>
          <div className="flex justify-end"><button type="submit" className="bg-[#141311] px-5 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer">Save Settings</button></div>
        </form>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateUser} className="border border-[#E5DFD3] bg-white p-6 space-y-4">
            <h2 className="font-editorial text-xl font-semibold">Create Staff / Accountant / Manager Login</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-5 text-xs">
              <input required type="text" placeholder="Full Name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" />
              <input required type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" />
              <input required type="password" minLength={8} placeholder="Password (8+ chars)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2" />
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })} className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2">
                <option value="manager">Manager</option>
                <option value="accountant">Accountant</option>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
              <button type="submit" className="bg-[#141311] px-4 py-2 font-medium text-[#FAF9F6] cursor-pointer">Create User</button>
            </div>
          </form>

          <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
                <tr>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3 font-medium">{u.name}</td>
                    <td className="px-4 py-3 text-[#5F594F]">{u.email}</td>
                    <td className="px-4 py-3">
                      <select value={u.role} onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)} className="border border-[#D8D0C0] bg-white px-2 py-1 text-xs">
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="accountant">Accountant</option>
                        <option value="staff">Staff</option>
                        <option value="customer">Customer</option>
                      </select>
                    </td>
                    <td className="px-6 py-3 uppercase text-[11px] font-medium text-[#2D6242]">{u.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
              <tr>
                <th className="px-6 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-6 py-3 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-6 py-2.5 text-[#5F594F] whitespace-nowrap">{formatDate(log.timestamp)}</td>
                  <td className="px-4 py-2.5 font-medium">{log.actorName} <span className="text-[10px] text-[#8A8275]">({log.actorRole})</span></td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#7E6028]">{log.action}</td>
                  <td className="px-6 py-2.5">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
