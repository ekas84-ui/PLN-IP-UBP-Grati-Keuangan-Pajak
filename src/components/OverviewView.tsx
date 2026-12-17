import React, { useMemo } from 'react';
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
import { ArrowRight, AlertTriangle, AlertCircle } from 'lucide-react';
import {
  BankGuarantee,
  MonthlyBudgetLimit,
  NavSection,
  PettyCashTransaction,
  TaxInvoiceRecord,
  TaxScheduleItem,
  VendorInvoice,
} from '../types';
import { formatDateID, formatIDR, formatIDRCompact } from '../utils/formatters';
import { ExecutiveSummary } from './ExecutiveSummary';
import { getBgAlertTier } from './BankGuaranteeModule';
import { PETTY_CASH_MIN_THRESHOLD } from '../data/mockData';

interface OverviewViewProps {
  invoices: VendorInvoice[];
  budgetLimits: MonthlyBudgetLimit[];
  pettyCash: PettyCashTransaction[];
  taxSchedules: TaxScheduleItem[];
  taxInvoices: TaxInvoiceRecord[];
  bankGuarantees: BankGuarantee[];
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  invoices,
  budgetLimits,
  pettyCash,
  taxSchedules,
  taxInvoices,
  bankGuarantees,
  onNavigate,
}) => {
  const weeklyChartData = useMemo(() => {
    const weeks: VendorInvoice['weekBucket'][] = [
      'Minggu 1',
      'Minggu 2',
      'Minggu 3',
      'Minggu 4',
    ];
    return weeks.map((w) => {
      const list = invoices.filter((i) => i.weekBucket === w);
      return {
        minggu: w,
        Operasi: Math.round(
          list
            .filter((i) => i.category === 'Operasi')
            .reduce((acc, i) => acc + i.amount, 0) / 1_000_000
        ),
        Investasi: Math.round(
          list
            .filter((i) => i.category === 'Investasi')
            .reduce((acc, i) => acc + i.amount, 0) / 1_000_000
        ),
      };
    });
  }, [invoices]);

  const operasiLimit =
    budgetLimits.find((b) => b.category === 'Operasi')?.monthlyLimit ?? 2_800_000_000;
  const investasiLimit =
    budgetLimits.find((b) => b.category === 'Investasi')?.monthlyLimit ?? 1_950_000_000;

  const urgentBGs = useMemo(() => {
    return bankGuarantees
      .map((bg) => ({ bg, alert: getBgAlertTier(bg.expiryDate) }))
      .filter((item) => item.alert.tier !== 'aman')
      .sort((a, b) => a.alert.daysLeft - b.alert.daysLeft);
  }, [bankGuarantees]);

  const pendingTaxes = useMemo(
    () =>
      taxSchedules.filter(
        (t) => t.status === 'Belum Setor' || t.status === 'Terlambat'
      ),
    [taxSchedules]
  );

  const fakturPerluRevisi = useMemo(
    () => taxInvoices.filter((f) => f.coretaxStatus === 'Perlu Revisi'),
    [taxInvoices]
  );

  const pettyCashBalance = pettyCash.reduce(
    (acc, tx) => (tx.type === 'Masuk' ? acc + tx.amount : acc - tx.amount),
    0
  );

  const taxCompliancePct = useMemo(() => {
    const doneSchedules = taxSchedules.filter(
      (s) => s.status === 'Sudah Lapor' || s.status === 'Sudah Setor'
    ).length;
    const doneFaktur = taxInvoices.filter(
      (f) => f.coretaxStatus === 'Sudah Dilaporkan' || f.coretaxStatus === 'Valid'
    ).length;
    const total = taxSchedules.length + taxInvoices.length;
    return total > 0 ? Math.round(((doneSchedules + doneFaktur) / total) * 100) : 100;
  }, [taxSchedules, taxInvoices]);

  return (
    <div className="space-y-6">
      {/* Banner Konteks Unit */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#0072BC] dark:text-[#FFD100]">
            PLN Indonesia Power · Unit Bisnis Pembangkitan Grati
          </div>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Dashboard Monitoring Keuangan &amp; Kepatuhan Pajak
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Pemantauan terpadu pembayaran vendor, realisasi anggaran Operasi &amp; Investasi, kas kecil, rekonsiliasi Coretax, dan bank garansi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Kepatuhan Pajak &amp; Coretax
            </div>
            <div className="text-lg font-bold font-mono-tabular text-[#0072BC] dark:text-[#FFD100]">
              {taxCompliancePct}% Selesai
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Executive Cards */}
      <ExecutiveSummary
        invoices={invoices}
        pettyCash={pettyCash}
        taxSchedules={taxSchedules}
        bankGuarantees={bankGuarantees}
        onNavigate={(sec) => onNavigate(sec)}
      />

      {/* Mid Grid: Realisasi Anggaran + Prioritas Tindakan */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Grafik Realisasi Mingguan */}
        <section className="xl:col-span-2 p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Realisasi Pembayaran Vendor per Minggu
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Limit Bulanan Operasi {formatIDRCompact(operasiLimit)} · Investasi{' '}
                {formatIDRCompact(investasiLimit)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vendor')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0072BC] dark:text-[#FFD100] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Kelola Vendor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.25)"
                  vertical={false}
                />
                <XAxis
                  dataKey="minggu"
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v} Jt`}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `Rp ${Number(value).toLocaleString('id-ID')} Jt`,
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.3)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="Operasi"
                  name="Operasi (Juta IDR)"
                  fill="#0072BC"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Investasi"
                  name="Investasi (Juta IDR)"
                  fill="#FFD100"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Peringatan & Tindak Lanjut Segera */}
        <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Peringatan &amp; Tindak Lanjut Segera
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Item prioritas yang memerlukan perhatian tim Keuangan &amp; Pajak
            </p>
          </div>

          <div className="space-y-2.5 flex-1">
            {pettyCashBalance < PETTY_CASH_MIN_THRESHOLD && (
              <button
                type="button"
                onClick={() => onNavigate('petty-cash')}
                className="w-full text-left p-3 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Saldo Kas Kecil Di Bawah Minimum</span>
                </div>
                <div className="mt-1 text-[11px] font-mono-tabular text-amber-700 dark:text-amber-400">
                  Sisa {formatIDR(pettyCashBalance)} (Min {formatIDR(PETTY_CASH_MIN_THRESHOLD)})
                </div>
              </button>
            )}

            {urgentBGs.slice(0, 2).map(({ bg, alert }) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => onNavigate('bank-guarantee')}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  alert.tier === 'kritis'
                    ? 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-50'
                    : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-50'
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-2 text-xs font-semibold ${
                    alert.tier === 'kritis'
                      ? 'text-rose-800 dark:text-rose-300'
                      : 'text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{bg.vendorName}</span>
                  </span>
                  <span className="font-mono-tabular shrink-0">{alert.label}</span>
                </div>
                <div className="mt-1 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400">
                  {bg.bgNumber} · Jatuh tempo {formatDateID(bg.expiryDate)}
                </div>
              </button>
            ))}

            {pendingTaxes.slice(0, 2).map((tax) => (
              <button
                key={tax.id}
                type="button"
                onClick={() => onNavigate('tax')}
                className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#0072BC]/60 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <span>{tax.taxType} · {tax.status}</span>
                  <span className="font-mono-tabular text-[#0072BC] dark:text-[#FFD100]">
                    {formatIDRCompact(tax.amountDue - tax.amountPaid)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Batas setor {formatDateID(tax.duePaymentDate)}
                </div>
              </button>
            ))}

            {fakturPerluRevisi.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('tax')}
                className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#0072BC]/60 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {fakturPerluRevisi.length} Faktur Pajak Coretax Perlu Revisi
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {fakturPerluRevisi.map((f) => f.vendorName).join(', ')}
                </div>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
