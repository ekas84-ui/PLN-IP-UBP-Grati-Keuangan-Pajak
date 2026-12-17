import React, { useMemo, useState } from 'react';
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
import { Pencil, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  AccountCategory,
  InvoiceStatus,
  MonthlyBudgetLimit,
  VendorInvoice,
} from '../types';
import {
  formatDateID,
  formatIDR,
  formatIDRCompact,
  getDaysDifference,
  isWithinCurrentWeek,
} from '../utils/formatters';
import { exportToCSV, exportToExcel } from '../utils/exportData';
import { ExportButtons } from './ExportButtons';
import { Modal } from './Modal';
import { StatusLabel } from './StatusLabel';

interface VendorPaymentsModuleProps {
  invoices: VendorInvoice[];
  budgetLimits: MonthlyBudgetLimit[];
  onAddInvoice: (invoice: Omit<VendorInvoice, 'id'>) => void;
  onUpdateInvoice: (invoice: VendorInvoice) => void;
  onDeleteInvoice: (id: string) => void;
  onUpdateBudgetLimits: (limits: MonthlyBudgetLimit[]) => void;
  externalAddTrigger?: number;
}

const WEEK_BUCKETS: VendorInvoice['weekBucket'][] = [
  'Minggu 1',
  'Minggu 2',
  'Minggu 3',
  'Minggu 4',
];

const EMPTY_FORM: Omit<VendorInvoice, 'id'> = {
  invoiceNo: '',
  vendorName: '',
  description: '',
  category: 'Operasi',
  weekBucket: 'Minggu 3',
  amount: 0,
  dueDate: new Date().toISOString().slice(0, 10),
  status: 'Verifikasi',
  poNumber: '',
};

export const VendorPaymentsModule: React.FC<VendorPaymentsModuleProps> = ({
  invoices,
  budgetLimits,
  onAddInvoice,
  onUpdateInvoice,
  onDeleteInvoice,
  onUpdateBudgetLimits,
  externalAddTrigger = 0,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | InvoiceStatus>('Semua');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | AccountCategory>('Semua');
  const [dueDatePreset, setDueDatePreset] = useState<
    'semua' | 'minggu-ini' | 'lewat' | 'rentang'
  >('semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<VendorInvoice, 'id'>>(EMPTY_FORM);

  // Budget limit modal
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [operasiLimitInput, setOperasiLimitInput] = useState(0);
  const [investasiLimitInput, setInvestasiLimitInput] = useState(0);

  // Sync external add trigger from TopBar
  React.useEffect(() => {
    if (externalAddTrigger > 0) {
      setEditingId(null);
      setFormState(EMPTY_FORM);
      setIsModalOpen(true);
    }
  }, [externalAddTrigger]);

  const operasiLimit =
    budgetLimits.find((b) => b.category === 'Operasi')?.monthlyLimit ?? 2_800_000_000;
  const investasiLimit =
    budgetLimits.find((b) => b.category === 'Investasi')?.monthlyLimit ?? 1_950_000_000;

  // Weekly realization chart data
  const weeklyChartData = useMemo(() => {
    return WEEK_BUCKETS.map((week) => {
      const weekInvs = invoices.filter((i) => i.weekBucket === week);
      const operasiRealisasi = weekInvs
        .filter((i) => i.category === 'Operasi')
        .reduce((acc, i) => acc + i.amount, 0);
      const investasiRealisasi = weekInvs
        .filter((i) => i.category === 'Investasi')
        .reduce((acc, i) => acc + i.amount, 0);
      return {
        minggu: week,
        Operasi: Math.round(operasiRealisasi / 1_000_000),
        Investasi: Math.round(investasiRealisasi / 1_000_000),
        'Limit Mingguan Operasi': Math.round(operasiLimit / 4 / 1_000_000),
        'Limit Mingguan Investasi': Math.round(investasiLimit / 4 / 1_000_000),
      };
    });
  }, [invoices, operasiLimit, investasiLimit]);

  const totalOperasi = useMemo(
    () =>
      invoices
        .filter((i) => i.category === 'Operasi')
        .reduce((acc, i) => acc + i.amount, 0),
    [invoices]
  );

  const totalInvestasi = useMemo(
    () =>
      invoices
        .filter((i) => i.category === 'Investasi')
        .reduce((acc, i) => acc + i.amount, 0),
    [invoices]
  );

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'Semua' && inv.status !== statusFilter) return false;
      if (categoryFilter !== 'Semua' && inv.category !== categoryFilter) return false;
      if (dueDatePreset === 'minggu-ini' && !isWithinCurrentWeek(inv.dueDate)) {
        return false;
      }
      if (
        dueDatePreset === 'lewat' &&
        (getDaysDifference(inv.dueDate) >= 0 || inv.status === 'Paid')
      ) {
        return false;
      }
      if (dueDatePreset === 'rentang') {
        if (dateFrom && inv.dueDate < dateFrom) return false;
        if (dateTo && inv.dueDate > dateTo) return false;
      }
      if (q) {
        const hay = `${inv.vendorName} ${inv.invoiceNo} ${inv.poNumber} ${inv.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, searchQuery, statusFilter, categoryFilter, dueDatePreset, dateFrom, dateTo]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormState(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (inv: VendorInvoice) => {
    setEditingId(inv.id);
    setFormState({
      invoiceNo: inv.invoiceNo,
      vendorName: inv.vendorName,
      description: inv.description,
      category: inv.category,
      weekBucket: inv.weekBucket,
      amount: inv.amount,
      dueDate: inv.dueDate,
      status: inv.status,
      poNumber: inv.poNumber,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.vendorName.trim() || !formState.invoiceNo.trim()) return;
    if (editingId) {
      onUpdateInvoice({ id: editingId, ...formState });
    } else {
      onAddInvoice(formState);
    }
    setIsModalOpen(false);
  };

  const prepareExportRows = () =>
    filteredInvoices.map((inv) => ({
      'No. Tagihan': inv.invoiceNo,
      'No. PO / Kontrak': inv.poNumber,
      'Nama Vendor': inv.vendorName,
      'Uraian Pekerjaan': inv.description,
      'Kategori Rekening': inv.category,
      'Periode Realisasi': inv.weekBucket,
      'Nilai Tagihan (IDR)': inv.amount,
      'Tanggal Jatuh Tempo': inv.dueDate,
      Status: inv.status,
    }));

  const operasiPct = Math.min(100, Math.round((totalOperasi / operasiLimit) * 100));
  const investasiPct = Math.min(100, Math.round((totalInvestasi / investasiLimit) * 100));

  return (
    <div className="space-y-6">
      {/* Realisasi Mingguan vs Limit Anggaran */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Realisasi Mingguan vs Limit Anggaran Bulanan
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Perbandingan realisasi pembayaran mingguan rekening Operasi &amp; Investasi terhadap batas limit mingguan (dalam Juta IDR)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOperasiLimitInput(operasiLimit);
                setInvestasiLimitInput(investasiLimit);
                setIsLimitModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#0072BC]" />
              <span>Atur Limit Anggaran</span>
            </button>
          </div>

          <div className="h-72 w-full">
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
                  name="Realisasi Operasi"
                  fill="#0072BC"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Limit Mingguan Operasi"
                  name="Limit Operasi / Minggu"
                  fill="#93C5FD"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Investasi"
                  name="Realisasi Investasi"
                  fill="#EAB308"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Limit Mingguan Investasi"
                  name="Limit Investasi / Minggu"
                  fill="#FDE68A"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Penyerapan Kategori Rekening */}
        <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Penyerapan Anggaran Bulanan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Akumulasi tagihan masuk per pos anggaran UBP Grati
            </p>
          </div>

          <div className="space-y-5">
            {/* Pos Operasi */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Rekening Operasi (O&amp;M)
                </span>
                <span className="font-mono-tabular font-semibold text-[#0072BC] dark:text-sky-400">
                  {operasiPct}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#0072BC] rounded-full transition-all duration-300"
                  style={{ width: `${operasiPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                <span>Realisasi: {formatIDRCompact(totalOperasi)}</span>
                <span>Limit: {formatIDRCompact(operasiLimit)}</span>
              </div>
            </div>

            {/* Pos Investasi */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Rekening Investasi (Capex)
                </span>
                <span className="font-mono-tabular font-semibold text-amber-600 dark:text-[#FFD100]">
                  {investasiPct}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#FFD100] rounded-full transition-all duration-300"
                  style={{ width: `${investasiPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                <span>Realisasi: {formatIDRCompact(totalInvestasi)}</span>
                <span>Limit: {formatIDRCompact(investasiLimit)}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Total Sisa Pagu Gabungan
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {formatIDR(Math.max(0, operasiLimit + investasiLimit - totalOperasi - totalInvestasi))}
            </span>
          </div>
        </div>
      </section>

      {/* Tabel Daftar Tagihan Vendor */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Daftar Tagihan Vendor
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Menampilkan {filteredInvoices.length} dari {invoices.length} dokumen tagihan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              onExportCSV={() =>
                exportToCSV(prepareExportRows(), 'tagihan-vendor-ubp-grati')
              }
              onExportExcel={() =>
                exportToExcel(
                  prepareExportRows(),
                  'tagihan-vendor-ubp-grati',
                  'Tagihan Vendor'
                )
              }
              disabled={filteredInvoices.length === 0}
            />
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#FFD100]" />
              <span>Tambah Tagihan</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Status Filter */}
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['Semua', 'Paid', 'Pending', 'Verifikasi'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {/* Category Select */}
            <select
              aria-label="Filter kategori rekening"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'Semua' | AccountCategory)
              }
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-2 focus:outline-[#0072BC]"
            >
              <option value="Semua">Semua Rekening</option>
              <option value="Operasi">Operasi</option>
              <option value="Investasi">Investasi</option>
            </select>

            {/* Due Date Filter */}
            <select
              aria-label="Filter tanggal jatuh tempo"
              value={dueDatePreset}
              onChange={(e) =>
                setDueDatePreset(
                  e.target.value as 'semua' | 'minggu-ini' | 'lewat' | 'rentang'
                )
              }
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-2 focus:outline-[#0072BC]"
            >
              <option value="semua">Semua Jatuh Tempo</option>
              <option value="minggu-ini">Jatuh Tempo Minggu Ini</option>
              <option value="lewat">Lewat Jatuh Tempo</option>
              <option value="rentang">Rentang Tanggal</option>
            </select>

            {dueDatePreset === 'rentang' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  aria-label="Dari tanggal"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                />
                <span className="text-xs text-slate-400">s/d</span>
                <input
                  type="date"
                  aria-label="Sampai tanggal"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                />
              </div>
            )}
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari vendor, no. invoice, PO..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-[#0072BC]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                <th className="py-3 px-3 whitespace-nowrap">No. Tagihan &amp; PO</th>
                <th className="py-3 px-3">Vendor &amp; Uraian</th>
                <th className="py-3 px-3 whitespace-nowrap">Rekening</th>
                <th className="py-3 px-3 whitespace-nowrap">Jatuh Tempo</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Nilai Tagihan</th>
                <th className="py-3 px-3 whitespace-nowrap">Status</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada data tagihan vendor yang sesuai filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const daysLeft = getDaysDifference(inv.dueDate);
                  const isOverdue = daysLeft < 0 && inv.status !== 'Paid';

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                          {inv.invoiceNo}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                          {inv.poNumber} · {inv.weekBucket}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top max-w-xs">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {inv.vendorName}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {inv.description}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            inv.category === 'Operasi'
                              ? 'text-[#0072BC] dark:text-sky-400'
                              : 'text-amber-700 dark:text-[#FFD100]'
                          }`}
                        >
                          {inv.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono-tabular text-slate-800 dark:text-slate-200">
                          {formatDateID(inv.dueDate)}
                        </div>
                        {isOverdue && (
                          <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">
                            Lewat {Math.abs(daysLeft)} hari
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatIDR(inv.amount)}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        {inv.status === 'Paid' && (
                          <StatusLabel tone="success" label="Paid" icon="check" />
                        )}
                        {inv.status === 'Pending' && (
                          <StatusLabel tone="warning" label="Pending" icon="clock" />
                        )}
                        {inv.status === 'Verifikasi' && (
                          <StatusLabel tone="info" label="Verifikasi" icon="search" />
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(inv)}
                            aria-label={`Edit tagihan ${inv.invoiceNo}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#0072BC] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteInvoice(inv.id)}
                            aria-label={`Hapus tagihan ${inv.invoiceNo}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Tagihan Vendor */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Tagihan Vendor' : 'Tambah Tagihan Vendor'}
        subtitle="Input dokumen tagihan vendor PLN Indonesia Power UBP Grati"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                No. Tagihan / Invoice *
              </label>
              <input
                type="text"
                required
                value={formState.invoiceNo}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, invoiceNo: e.target.value }))
                }
                placeholder="INV/VND/2026/12-001"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#0072BC]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                No. PO / Kontrak *
              </label>
              <input
                type="text"
                required
                value={formState.poNumber}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, poNumber: e.target.value }))
                }
                placeholder="PO-GRT-45002050"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#0072BC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Vendor *
            </label>
            <input
              type="text"
              required
              value={formState.vendorName}
              onChange={(e) =>
                setFormState((s) => ({ ...s, vendorName: e.target.value }))
              }
              placeholder="PT Nusantara Turbin dan Propulsi"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#0072BC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Uraian Pekerjaan / Pengadaan *
            </label>
            <input
              type="text"
              required
              value={formState.description}
              onChange={(e) =>
                setFormState((s) => ({ ...s, description: e.target.value }))
              }
              placeholder="Jasa pemeliharaan atau pengadaan material"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#0072BC]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kategori Rekening
              </label>
              <select
                value={formState.category}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    category: e.target.value as AccountCategory,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Operasi">Operasi</option>
                <option value="Investasi">Investasi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Periode Mingguan
              </label>
              <select
                value={formState.weekBucket}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    weekBucket: e.target.value as VendorInvoice['weekBucket'],
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {WEEK_BUCKETS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status Pembayaran
              </label>
              <select
                value={formState.status}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    status: e.target.value as InvoiceStatus,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Verifikasi">Verifikasi</option>
                <option value="Pending">Pending</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nilai Tagihan (IDR) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={formState.amount || ''}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, amount: Number(e.target.value) }))
                }
                placeholder="150000000"
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Jatuh Tempo *
              </label>
              <input
                type="date"
                required
                value={formState.dueDate}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, dueDate: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Tagihan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Atur Limit Anggaran */}
      <Modal
        isOpen={isLimitModalOpen}
        onClose={() => setIsLimitModalOpen(false)}
        title="Atur Limit Anggaran Bulanan"
        subtitle="Sesuaikan pagu anggaran bulanan Operasi & Investasi UBP Grati"
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateBudgetLimits([
              { category: 'Operasi', monthlyLimit: Math.max(1, operasiLimitInput) },
              { category: 'Investasi', monthlyLimit: Math.max(1, investasiLimitInput) },
            ]);
            setIsLimitModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Limit Bulanan Operasi (IDR)
            </label>
            <input
              type="number"
              min={1}
              required
              value={operasiLimitInput}
              onChange={(e) => setOperasiLimitInput(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Limit Bulanan Investasi (IDR)
            </label>
            <input
              type="number"
              min={1}
              required
              value={investasiLimitInput}
              onChange={(e) => setInvestasiLimitInput(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsLimitModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white"
            >
              Simpan Limit
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
