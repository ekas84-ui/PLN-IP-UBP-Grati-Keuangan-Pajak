import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Receipt,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import {
  BankGuarantee,
  PettyCashTransaction,
  TaxScheduleItem,
  VendorInvoice,
} from '../types';
import {
  formatIDR,
  formatIDRCompact,
  getDaysDifference,
  isWithinCurrentWeek,
} from '../utils/formatters';
import { PETTY_CASH_MIN_THRESHOLD } from '../data/mockData';

interface ExecutiveSummaryProps {
  invoices: VendorInvoice[];
  pettyCash: PettyCashTransaction[];
  taxSchedules: TaxScheduleItem[];
  bankGuarantees: BankGuarantee[];
  onNavigate?: (section: 'vendor' | 'petty-cash' | 'tax' | 'bank-guarantee') => void;
}

export const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({
  invoices,
  pettyCash,
  taxSchedules,
  bankGuarantees,
  onNavigate,
}) => {
  // 1. Tagihan Vendor Minggu Ini
  const weeklyInvoices = invoices.filter((inv) =>
    isWithinCurrentWeek(inv.dueDate)
  );
  const weeklyTotal = weeklyInvoices.reduce((acc, inv) => acc + inv.amount, 0);
  const paidCount = weeklyInvoices.filter((i) => i.status === 'Paid').length;
  const pendingCount = weeklyInvoices.filter((i) => i.status === 'Pending').length;
  const verifikasiCount = weeklyInvoices.filter(
    (i) => i.status === 'Verifikasi'
  ).length;

  // 2. Pajak Terutang & Sudah Disetor (PPh, PPN, PNBP, PDRD)
  const relevantTaxes = taxSchedules.filter((t) =>
    ['PPh 21', 'PPh 22', 'PPh 23', 'PPh 4(2)', 'PPN', 'PNBP', 'PDRD'].includes(
      t.taxType
    )
  );
  const totalTaxDue = relevantTaxes.reduce((acc, t) => acc + t.amountDue, 0);
  const totalTaxPaid = relevantTaxes.reduce((acc, t) => acc + t.amountPaid, 0);
  const outstandingTax = Math.max(0, totalTaxDue - totalTaxPaid);
  const taxPayRatio =
    totalTaxDue > 0 ? Math.round((totalTaxPaid / totalTaxDue) * 100) : 100;

  // 3. Sisa Saldo Kas Kecil
  const pettyCashBalance = pettyCash.reduce(
    (acc, tx) => (tx.type === 'Masuk' ? acc + tx.amount : acc - tx.amount),
    0
  );
  const isPettyCashLow = pettyCashBalance < PETTY_CASH_MIN_THRESHOLD;

  // 4. Bank Garansi Jatuh Tempo <= 30 hari (termasuk yang lewat)
  const expiringSoonBGs = bankGuarantees.filter((bg) => {
    const diff = getDaysDifference(bg.expiryDate);
    return diff <= 30;
  });
  const criticalBGs = expiringSoonBGs.filter(
    (bg) => getDaysDifference(bg.expiryDate) < 7
  );
  const expiringBgValue = expiringSoonBGs.reduce(
    (acc, bg) => acc + bg.amount,
    0
  );

  return (
    <section aria-label="Ringkasan Eksekutif KPI">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Tagihan Vendor Minggu Ini */}
        <button
          type="button"
          onClick={() => onNavigate?.('vendor')}
          className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0072BC]/60 dark:hover:border-[#0072BC]/70 transition-colors focus-visible:outline-2 focus-visible:outline-[#0072BC]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tagihan Vendor Minggu Ini
            </span>
            <span className="p-2 rounded-lg bg-[#0072BC]/10 dark:bg-[#0072BC]/20 text-[#0072BC] dark:text-[#60A5FA]">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold font-mono-tabular tracking-tight text-slate-900 dark:text-slate-100">
            {formatIDRCompact(weeklyTotal)}
          </div>
          <div className="mt-1 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {formatIDR(weeklyTotal)} · {weeklyInvoices.length} tagihan
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-medium text-emerald-700 dark:text-emerald-400">
              Paid: {paidCount}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-medium text-amber-700 dark:text-amber-400">
              Pending: {pendingCount}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-medium text-[#0072BC] dark:text-sky-400">
              Verif: {verifikasiCount}
            </span>
          </div>
        </button>

        {/* KPI 2: Pajak Terutang & Disetor */}
        <button
          type="button"
          onClick={() => onNavigate?.('tax')}
          className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0072BC]/60 dark:hover:border-[#0072BC]/70 transition-colors focus-visible:outline-2 focus-visible:outline-[#0072BC]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pajak Disetor vs Terutang
            </span>
            <span className="p-2 rounded-lg bg-[#0072BC]/10 dark:bg-[#0072BC]/20 text-[#0072BC] dark:text-[#60A5FA]">
              <FileCheck2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold font-mono-tabular tracking-tight text-slate-900 dark:text-slate-100">
            {formatIDRCompact(totalTaxPaid)}
          </div>
          <div className="mt-1 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            Dari total {formatIDRCompact(totalTaxDue)} ({taxPayRatio}%)
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Sisa terutang (PPh/PPN/PNBP/PDRD)
            </span>
            <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-400">
              {formatIDRCompact(outstandingTax)}
            </span>
          </div>
        </button>

        {/* KPI 3: Sisa Saldo Kas Kecil */}
        <button
          type="button"
          onClick={() => onNavigate?.('petty-cash')}
          className={`text-left p-5 rounded-xl bg-white dark:bg-slate-900 border transition-colors focus-visible:outline-2 focus-visible:outline-[#0072BC] ${
            isPettyCashLow
              ? 'border-amber-300 dark:border-amber-700/80 hover:border-amber-400'
              : 'border-slate-200 dark:border-slate-800 hover:border-[#0072BC]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sisa Saldo Kas Kecil
            </span>
            <span
              className={`p-2 rounded-lg ${
                isPettyCashLow
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
              }`}
            >
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold font-mono-tabular tracking-tight text-slate-900 dark:text-slate-100">
            {formatIDR(pettyCashBalance)}
          </div>
          <div className="mt-1 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            Batas min: {formatIDR(PETTY_CASH_MIN_THRESHOLD)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 text-xs font-medium">
            {isPettyCashLow ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Saldo di bawah batas minimum</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Saldo kas kecil mencukupi</span>
              </span>
            )}
          </div>
        </button>

        {/* KPI 4: Bank Garansi Jatuh Tempo < 30 Hari */}
        <button
          type="button"
          onClick={() => onNavigate?.('bank-guarantee')}
          className={`text-left p-5 rounded-xl bg-white dark:bg-slate-900 border transition-colors focus-visible:outline-2 focus-visible:outline-[#0072BC] ${
            criticalBGs.length > 0
              ? 'border-rose-300 dark:border-rose-800/80 hover:border-rose-400'
              : 'border-slate-200 dark:border-slate-800 hover:border-[#0072BC]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Bank Garansi (&le; 30 Hari)
            </span>
            <span
              className={`p-2 rounded-lg ${
                criticalBGs.length > 0
                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                  : 'bg-[#FFD100]/25 text-amber-800 dark:text-[#FFD100]'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold font-mono-tabular tracking-tight text-slate-900 dark:text-slate-100">
            {expiringSoonBGs.length} Dokumen
          </div>
          <div className="mt-1 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            Nilai jaminan {formatIDRCompact(expiringBgValue)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs">
            <span className="font-semibold text-rose-700 dark:text-rose-400">
              {criticalBGs.length} kritis (&lt; 7 hari / lewat)
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-amber-700 dark:text-amber-400">
              {Math.max(0, expiringSoonBGs.length - criticalBGs.length)} waspada
            </span>
          </div>
        </button>
      </div>
    </section>
  );
};
