import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Coins, Info, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardAnalytics, MetalRateRecord } from '../../../shared/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency } from '../../utils/format.ts';

export function AdminDashboardPage() {
  const { settings } = useStore();
  const { hasPermission } = useAuth();
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [rates, setRates] = useState<MetalRateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [dashRes, rateRes] = await Promise.all([
          api.get<DashboardAnalytics>('/analytics/dashboard'),
          api.get<{ rates: MetalRateRecord[] }>('/config/rates'),
        ]);
        if (active) {
          setAnalytics(dashRes.data);
          setRates(rateRes.data.rates || []);
        }
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load dashboard overview.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const sym = settings?.currencySymbol || '₹';

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse border border-[#E5DFD3] bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse border border-[#E5DFD3] bg-white" />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="border border-[#E6C5BE] bg-[#FDF5F3] p-6 text-sm text-[#8C3B2B]">
        {error || 'Dashboard analytics could not be loaded.'}
      </div>
    );
  }

  const s = analytics.summary;
  const goldRates = rates.filter((r) => r.material === 'Gold').sort((a, b) => a.purity.localeCompare(b.purity));

  const financialKpis = [
    { label: "Today's Sales", value: formatCurrency(s.todaysSales, sym), note: 'GST invoice total (IST)' },
    { label: "Today's Profit", value: formatCurrency(s.todaysProfit, sym), note: 'Gross margin less expenses' },
    { label: 'Monthly Revenue', value: formatCurrency(s.monthlyRevenue, sym), note: `${s.invoiceCount} total invoices` },
    { label: 'Inventory Value', value: formatCurrency(s.estimatedInventoryValue, sym), note: `${s.totalAvailableStock} units ready` },
    { label: 'Total Purchases', value: formatCurrency(s.totalPurchases, sym), note: 'Bullion & stock inward' },
    { label: 'Total Expenses', value: formatCurrency(s.totalExpenses, sym), note: 'Operating overheads' },
    { label: 'Customer Due', value: formatCurrency(s.customerOutstanding, sym), note: 'Accounts receivable' },
    { label: 'Supplier Due', value: formatCurrency(s.supplierOutstanding, sym), note: 'Accounts payable' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Executive Dashboard</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Live Indian GST billing, inventory valuation, double-entry dues, and daily bullion rates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('billing.create') && (
            <Link
              to="/admin/billing?new=1"
              className="bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2722]"
            >
              Create GST Invoice
            </Link>
          )}
          {hasPermission('accounting.view') && (
            <Link
              to="/admin/accounting"
              className="border border-[#D8D0C0] bg-white px-4 py-2 text-xs font-medium text-[#141311] hover:border-[#141311]"
            >
              Trial Balance & Books
            </Link>
          )}
        </div>
      </div>

      {/* Latest Gold Rates Strip */}
      <section className="border border-[#E5DFD3] bg-[#141311] px-6 py-4 text-[#FAF9F6]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Coins className="h-4 w-4 text-[#C8A860]" aria-hidden="true" />
            <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#C8A860]">
              Active Daily Gold Rates
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            {goldRates.map((rate) => (
              <div key={rate.id} className="flex items-baseline gap-2">
                <span className="text-xs text-[#A39C90]">{rate.purity}</span>
                <span className="font-mono text-base font-medium tabular-nums text-white">
                  {formatCurrency(rate.ratePerUnit, sym)}/g
                </span>
              </div>
            ))}
            {hasPermission('rates.manage') && (
              <Link to="/admin/rates" className="text-xs text-[#C8A860] underline underline-offset-4 hover:text-white">
                Update Rates
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {financialKpis.map((kpi) => (
          <div key={kpi.label} className="border border-[#E5DFD3] bg-white p-5">
            <p className="text-xs font-medium text-[#5F594F]">{kpi.label}</p>
            <p className="mt-2 font-mono text-xl font-medium tabular-nums text-[#141311]">{kpi.value}</p>
            <p className="mt-1 text-[11px] text-[#8A8275]">{kpi.note}</p>
          </div>
        ))}
      </section>

      {/* Sales vs Purchases vs Expenses Chart + Automated Alerts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#E5DFD3] bg-white p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#141311]">Cashflow Trend</h2>
              <p className="text-xs text-[#5F594F]">Monthly sales revenue, bullion purchases, and operating expenses</p>
            </div>
            <Link to="/admin/analytics" className="inline-flex items-center gap-1 text-xs font-medium text-[#7E6028] hover:underline">
              Full Analytics <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.salesSeries} barGap={8}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5F594F' }} axisLine={{ stroke: '#E5DFD3' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#5F594F' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${Math.round(v / 1000)}k`} />
                <Tooltip
                  cursor={{ fill: 'rgba(200, 168, 96, 0.12)' }}
                  formatter={(value: any) => formatCurrency(Number(value), sym)}
                  contentStyle={{ background: '#FFFFFF', border: '1px solid #E5DFD3', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="sales" name="Sales" fill="#141311" barSize={32} radius={[2, 2, 0, 0]} />
                <Bar dataKey="purchases" name="Purchases" fill="#B08D44" barSize={32} radius={[2, 2, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#8C3B2B" barSize={32} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-[#E5DFD3] bg-white p-6 lg:col-span-4">
          <h2 className="font-editorial text-xl font-semibold text-[#141311]">Operational Alerts</h2>
          <p className="text-xs text-[#5F594F]">Automated reminders for stock, dues & filings</p>
          <div className="mt-4 space-y-3">
            {analytics.alerts.length === 0 ? (
              <p className="border border-[#E5DFD3] bg-[#FAF9F6] p-4 text-xs text-[#5F594F]">
                All stock levels and party accounts are currently healthy.
              </p>
            ) : (
              analytics.alerts.map((alert) => {
                const Icon = alert.severity === 'critical' ? ShieldAlert : alert.severity === 'warning' ? AlertTriangle : Info;
                const colorClass =
                  alert.severity === 'critical'
                    ? 'text-[#8C3B2B] bg-[#FDF5F3] border-[#E6C5BE]'
                    : alert.severity === 'warning'
                      ? 'text-[#7E6028] bg-[#FCF9F1] border-[#E5D7B7]'
                      : 'text-[#314A5E] bg-[#F4F7FA] border-[#CBD8E3]';
                return (
                  <Link
                    key={alert.id}
                    to={alert.link}
                    className={`block border p-3.5 transition-colors hover:border-[#141311] ${colorClass}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#141311]">{alert.title}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#5F594F]">{alert.detail}</p>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Low Stock Watchlist & Recent Inventory Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-[#E5DFD3] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
            <h2 className="font-editorial text-xl font-semibold text-[#141311]">Low Stock Watchlist</h2>
            <Link to="/admin/inventory" className="text-xs font-medium text-[#7E6028] hover:underline">
              Manage Stock
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
                <tr>
                  <th className="px-6 py-2.5 font-medium">Design</th>
                  <th className="px-4 py-2.5 font-medium">Purity</th>
                  <th className="px-6 py-2.5 text-right font-medium">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {analytics.lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-6 text-center text-[#5F594F]">
                      No items below threshold ({settings?.lowStockThreshold ?? 3}).
                    </td>
                  </tr>
                ) : (
                  analytics.lowStockItems.slice(0, 6).map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-3">
                        <p className="font-medium text-[#141311]">{item.name}</p>
                        <p className="font-mono text-[11px] text-[#8A8275]">{item.designId}</p>
                      </td>
                      <td className="px-4 py-3 text-[#5F594F]">
                        {item.material} · {item.purity}
                      </td>
                      <td className={`px-6 py-3 text-right font-mono font-medium tabular-nums ${item.quantity === 0 ? 'text-[#8C3B2B]' : 'text-[#7E6028]'}`}>
                        {item.quantity}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-[#E5DFD3] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
            <h2 className="font-editorial text-xl font-semibold text-[#141311]">Recent Stock Movements</h2>
            <span className="text-[11px] text-[#8A8275]">Latest 6 events</span>
          </div>
          <div className="divide-y divide-[#EFEAE0]">
            {analytics.recentHistory.slice(0, 6).map((h) => (
              <div key={h.id} className="flex items-start justify-between gap-4 px-6 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#141311]">{h.jewelleryName}</p>
                  <p className="mt-0.5 text-[11px] text-[#5F594F]">{h.note}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] uppercase text-[#7E6028]">{h.action.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
