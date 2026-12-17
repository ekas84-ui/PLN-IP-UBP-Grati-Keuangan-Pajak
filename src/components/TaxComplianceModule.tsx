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
import {
  Calendar,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CoretaxStatus,
  TaxInvoiceRecord,
  TaxScheduleItem,
  TaxScheduleStatus,
  TaxType,
} from '../types';
import {
  formatDateID,
  formatIDR,
  formatIDRCompact,
  getCurrentPeriodLabel,
  getDaysDifference,
} from '../utils/formatters';
import { exportToCSV, exportToExcel } from '../utils/exportData';
import { ExportButtons } from './ExportButtons';
import { Modal } from './Modal';
import { StatusLabel } from './StatusLabel';

interface TaxComplianceModuleProps {
  taxSchedules: TaxScheduleItem[];
  taxInvoices: TaxInvoiceRecord[];
  onAddSchedule: (item: Omit<TaxScheduleItem, 'id'>) => void;
  onUpdateSchedule: (item: TaxScheduleItem) => void;
  onDeleteSchedule: (id: string) => void;
  onAddFaktur: (item: Omit<TaxInvoiceRecord, 'id'>) => void;
  onUpdateFaktur: (item: TaxInvoiceRecord) => void;
  onDeleteFaktur: (id: string) => void;
  externalAddTrigger?: number;
}

const TAX_TYPES: TaxType[] = [
  'PPh 21',
  'PPh 22',
  'PPh 23',
  'PPh 4(2)',
  'PPN',
  'PNBP',
  'PDRD',
  'Bea Meterai',
];

const EMPTY_SCHEDULE_FORM: Omit<TaxScheduleItem, 'id'> = {
  taxType: 'PPh 23',
  period: getCurrentPeriodLabel(),
  description: '',
  duePaymentDate: new Date().toISOString().slice(0, 10),
  dueFilingDate: new Date().toISOString().slice(0, 10),
  amountDue: 0,
  amountPaid: 0,
  status: 'Belum Setor',
  billingCode: '',
};

const EMPTY_FAKTUR_FORM: Omit<TaxInvoiceRecord, 'id'> = {
  fakturNumber: '',
  vendorName: '',
  npwp: '',
  invoiceDate: new Date().toISOString().slice(0, 10),
  dpp: 0,
  ppn: 0,
  coretaxStatus: 'Valid',
  notes: '',
};

export const TaxComplianceModule: React.FC<TaxComplianceModuleProps> = ({
  taxSchedules,
  taxInvoices,
  onAddSchedule,
  onUpdateSchedule,
  onDeleteSchedule,
  onAddFaktur,
  onUpdateFaktur,
  onDeleteFaktur,
  externalAddTrigger = 0,
}) => {
  const [scheduleView, setScheduleView] = useState<'timeline' | 'table'>('timeline');
  const [scheduleTypeFilter, setScheduleTypeFilter] = useState<'Semua' | TaxType>('Semua');

  // Faktur Pajak filters
  const [fakturSearch, setFakturSearch] = useState('');
  const [coretaxFilter, setCoretaxFilter] = useState<'Semua' | CoretaxStatus>('Semua');

  // Modals
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [scheduleForm, setScheduleForm] =
    useState<Omit<TaxScheduleItem, 'id'>>(EMPTY_SCHEDULE_FORM);

  const [isFakturModalOpen, setIsFakturModalOpen] = useState(false);
  const [editingFakturId, setEditingFakturId] = useState<string | null>(null);
  const [fakturForm, setFakturForm] =
    useState<Omit<TaxInvoiceRecord, 'id'>>(EMPTY_FAKTUR_FORM);

  React.useEffect(() => {
    if (externalAddTrigger > 0) {
      setEditingScheduleId(null);
      setScheduleForm(EMPTY_SCHEDULE_FORM);
      setIsScheduleModalOpen(true);
    }
  }, [externalAddTrigger]);

  // Compliance Progress Calculations
  const complianceStats = useMemo(() => {
    const completedSchedules = taxSchedules.filter(
      (s) => s.status === 'Sudah Lapor' || s.status === 'Sudah Setor'
    ).length;
    const schedulePct =
      taxSchedules.length > 0
        ? Math.round((completedSchedules / taxSchedules.length) * 100)
        : 100;

    const reportedFakturs = taxInvoices.filter(
      (f) => f.coretaxStatus === 'Sudah Dilaporkan' || f.coretaxStatus === 'Valid'
    ).length;
    const fakturPct =
      taxInvoices.length > 0
        ? Math.round((reportedFakturs / taxInvoices.length) * 100)
        : 100;

    const totalItems = taxSchedules.length + taxInvoices.length;
    const completedItems = completedSchedules + reportedFakturs;
    const overallPct =
      totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 100;

    const totalDue = taxSchedules.reduce((acc, s) => acc + s.amountDue, 0);
    const totalPaid = taxSchedules.reduce((acc, s) => acc + s.amountPaid, 0);

    return {
      completedSchedules,
      totalSchedules: taxSchedules.length,
      schedulePct,
      reportedFakturs,
      totalFakturs: taxInvoices.length,
      fakturPct,
      overallPct,
      totalDue,
      totalPaid,
    };
  }, [taxSchedules, taxInvoices]);

  // Chart data per tax type
  const taxChartData = useMemo(() => {
    return TAX_TYPES.map((type) => {
      const items = taxSchedules.filter((s) => s.taxType === type);
      const terutang = items.reduce((acc, s) => acc + s.amountDue, 0);
      const disetor = items.reduce((acc, s) => acc + s.amountPaid, 0);
      return {
        jenis: type,
        Terutang: Math.round(terutang / 1_000_000),
        Disetor: Math.round(disetor / 1_000_000),
      };
    });
  }, [taxSchedules]);

  const sortedSchedules = useMemo(() => {
    return [...taxSchedules]
      .filter(
        (s) => scheduleTypeFilter === 'Semua' || s.taxType === scheduleTypeFilter
      )
      .sort((a, b) => a.duePaymentDate.localeCompare(b.duePaymentDate));
  }, [taxSchedules, scheduleTypeFilter]);

  const filteredFakturs = useMemo(() => {
    const q = fakturSearch.trim().toLowerCase();
    return taxInvoices.filter((f) => {
      if (coretaxFilter !== 'Semua' && f.coretaxStatus !== coretaxFilter) {
        return false;
      }
      if (q) {
        const hay = `${f.fakturNumber} ${f.vendorName} ${f.npwp} ${f.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [taxInvoices, fakturSearch, coretaxFilter]);

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleForm.description.trim()) return;
    if (editingScheduleId) {
      onUpdateSchedule({ id: editingScheduleId, ...scheduleForm });
    } else {
      onAddSchedule(scheduleForm);
    }
    setIsScheduleModalOpen(false);
  };

  const handleSaveFaktur = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fakturForm.fakturNumber.trim() || !fakturForm.vendorName.trim()) return;
    if (editingFakturId) {
      onUpdateFaktur({ id: editingFakturId, ...fakturForm });
    } else {
      onAddFaktur(fakturForm);
    }
    setIsFakturModalOpen(false);
  };

  const prepareScheduleExport = () =>
    sortedSchedules.map((s) => ({
      'Jenis Pajak': s.taxType,
      'Masa Pajak': s.period,
      Uraian: s.description,
      'Batas Setor': s.duePaymentDate,
      'Batas Lapor': s.dueFilingDate,
      'Terutang (IDR)': s.amountDue,
      'Sudah Disetor (IDR)': s.amountPaid,
      Status: s.status,
      'Kode Billing': s.billingCode || '-',
    }));

  const prepareFakturExport = () =>
    filteredFakturs.map((f) => ({
      'Nomor Faktur Pajak': f.fakturNumber,
      'Nama Vendor': f.vendorName,
      'NPWP Vendor': f.npwp,
      'Tanggal Faktur': f.invoiceDate,
      'DPP (IDR)': f.dpp,
      'PPN (IDR)': f.ppn,
      'Status Coretax': f.coretaxStatus,
      Catatan: f.notes || '-',
    }));

  return (
    <div className="space-y-6">
      {/* Progres Kepatuhan Pajak Bulanan & Grafik */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Progress Panel */}
        <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Progres Kepatuhan Pajak Bulanan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Rekapitulasi penyetoran, pelaporan SPT &amp; validasi Coretax {getCurrentPeriodLabel()}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold font-mono-tabular text-[#0072BC] dark:text-[#FFD100]">
                {complianceStats.overallPct}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Tingkat kepatuhan keseluruhan
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#0072BC] dark:bg-[#FFD100] rounded-full transition-all duration-300"
                style={{ width: `${complianceStats.overallPct}%` }}
              />
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">
                    Jadwal Setor &amp; Lapor (PPh, PPN, PNBP, PDRD, Meterai)
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {complianceStats.completedSchedules}/{complianceStats.totalSchedules} ({complianceStats.schedulePct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{ width: `${complianceStats.schedulePct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">
                    Faktur Pajak Tervalidasi Coretax
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {complianceStats.reportedFakturs}/{complianceStats.totalFakturs} ({complianceStats.fakturPct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#0072BC] rounded-full"
                    style={{ width: `${complianceStats.fakturPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Total Disetor / Terutang
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {formatIDRCompact(complianceStats.totalPaid)} /{' '}
              {formatIDRCompact(complianceStats.totalDue)}
            </span>
          </div>
        </div>

        {/* Bar Chart Pajak Terutang vs Disetor */}
        <div className="xl:col-span-2 p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Komposisi Pajak Terutang &amp; Disetor per Jenis (Juta IDR)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Monitoring realisasi setoran PPh, PPN, PNBP, PDRD, dan Bea Meterai bulan berjalan
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={taxChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.25)"
                  vertical={false}
                />
                <XAxis
                  dataKey="jenis"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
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
                  dataKey="Terutang"
                  name="Pajak Terutang"
                  fill="#94A3B8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Disetor"
                  name="Sudah Disetor"
                  fill="#0072BC"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Kalender / Timeline Batas Waktu Pelaporan & Penyetoran Pajak */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Jadwal &amp; Timeline Batas Waktu Pajak Bulanan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Mencakup PPh 21/22/23/4(2), PPN, PNBP, PDRD, dan Bea Meterai
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              onExportCSV={() =>
                exportToCSV(prepareScheduleExport(), 'jadwal-pajak-ubp-grati')
              }
              onExportExcel={() =>
                exportToExcel(
                  prepareScheduleExport(),
                  'jadwal-pajak-ubp-grati',
                  'Jadwal Pajak'
                )
              }
              disabled={sortedSchedules.length === 0}
            />
            <button
              type="button"
              onClick={() => {
                setEditingScheduleId(null);
                setScheduleForm(EMPTY_SCHEDULE_FORM);
                setIsScheduleModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#FFD100]" />
              <span>Tambah Jadwal</span>
            </button>
          </div>
        </div>

        {/* View Toggle & Filter */}
        <div className="py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setScheduleView('timeline')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  scheduleView === 'timeline'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Tampilan Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => setScheduleView('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  scheduleView === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>Tampilan Tabel</span>
              </button>
            </div>
          </div>

          <select
            aria-label="Filter jenis pajak"
            value={scheduleTypeFilter}
            onChange={(e) =>
              setScheduleTypeFilter(e.target.value as 'Semua' | TaxType)
            }
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="Semua">Semua Jenis Pajak</option>
            {TAX_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {scheduleView === 'timeline' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {sortedSchedules.map((item) => {
              const daysToFiling = getDaysDifference(item.dueFilingDate);
              const isCompleted =
                item.status === 'Sudah Lapor' || item.status === 'Sudah Setor';

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0072BC] dark:text-[#FFD100]">
                        {item.taxType}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingScheduleId(item.id);
                            setScheduleForm({
                              taxType: item.taxType,
                              period: item.period,
                              description: item.description,
                              duePaymentDate: item.duePaymentDate,
                              dueFilingDate: item.dueFilingDate,
                              amountDue: item.amountDue,
                              amountPaid: item.amountPaid,
                              status: item.status,
                              billingCode: item.billingCode ?? '',
                            });
                            setIsScheduleModalOpen(true);
                          }}
                          aria-label={`Edit jadwal ${item.taxType}`}
                          className="p-1 text-slate-400 hover:text-[#0072BC]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSchedule(item.id)}
                          aria-label={`Hapus jadwal ${item.taxType}`}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                      {item.description}
                    </div>

                    <div className="mt-3 space-y-1 text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                      <div className="flex justify-between">
                        <span>Batas Setor:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {formatDateID(item.duePaymentDate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Batas Lapor:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {formatDateID(item.dueFilingDate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Terutang:</span>
                        <span className="text-slate-900 dark:text-slate-100 font-semibold">
                          {formatIDR(item.amountDue)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                    {item.status === 'Sudah Lapor' && (
                      <StatusLabel tone="success" label="Sudah Lapor" icon="check" />
                    )}
                    {item.status === 'Sudah Setor' && (
                      <StatusLabel tone="info" label="Sudah Setor" icon="shield" />
                    )}
                    {item.status === 'Belum Setor' && (
                      <StatusLabel tone="warning" label="Belum Setor" icon="clock" />
                    )}
                    {item.status === 'Terlambat' && (
                      <StatusLabel tone="danger" label="Terlambat" icon="alert" />
                    )}

                    {!isCompleted && (
                      <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        {daysToFiling >= 0
                          ? `H-${daysToFiling}`
                          : `Lewat ${Math.abs(daysToFiling)}h`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-3 whitespace-nowrap">Jenis Pajak</th>
                  <th className="py-3 px-3">Uraian &amp; Kode Billing</th>
                  <th className="py-3 px-3 whitespace-nowrap">Batas Setor</th>
                  <th className="py-3 px-3 whitespace-nowrap">Batas Lapor</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Terutang</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Disetor</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {sortedSchedules.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-semibold text-[#0072BC] dark:text-[#FFD100] whitespace-nowrap">
                      {item.taxType}
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <div className="text-slate-900 dark:text-slate-100 font-medium">
                        {item.description}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                        Billing: {item.billingCode || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap">
                      {formatDateID(item.duePaymentDate)}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap">
                      {formatDateID(item.dueFilingDate)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-medium whitespace-nowrap">
                      {formatIDR(item.amountDue)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-semibold whitespace-nowrap">
                      {formatIDR(item.amountPaid)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {item.status === 'Sudah Lapor' && (
                        <StatusLabel tone="success" label="Sudah Lapor" icon="check" />
                      )}
                      {item.status === 'Sudah Setor' && (
                        <StatusLabel tone="info" label="Sudah Setor" icon="shield" />
                      )}
                      {item.status === 'Belum Setor' && (
                        <StatusLabel tone="warning" label="Belum Setor" icon="clock" />
                      )}
                      {item.status === 'Terlambat' && (
                        <StatusLabel tone="danger" label="Terlambat" icon="alert" />
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingScheduleId(item.id);
                            setScheduleForm({
                              taxType: item.taxType,
                              period: item.period,
                              description: item.description,
                              duePaymentDate: item.duePaymentDate,
                              dueFilingDate: item.dueFilingDate,
                              amountDue: item.amountDue,
                              amountPaid: item.amountPaid,
                              status: item.status,
                              billingCode: item.billingCode ?? '',
                            });
                            setIsScheduleModalOpen(true);
                          }}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#0072BC] hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSchedule(item.id)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tabel Rekonsiliasi Faktur Pajak & Coretax */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Rekonsiliasi Faktur Pajak &amp; Status Coretax
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Validasi e-Faktur Masukan dan pemadanan NPWP Vendor terhadap portal Coretax DJP
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              onExportCSV={() =>
                exportToCSV(prepareFakturExport(), 'faktur-pajak-coretax-ubp-grati')
              }
              onExportExcel={() =>
                exportToExcel(
                  prepareFakturExport(),
                  'faktur-pajak-coretax-ubp-grati',
                  'Faktur Pajak Coretax'
                )
              }
              disabled={filteredFakturs.length === 0}
            />
            <button
              type="button"
              onClick={() => {
                setEditingFakturId(null);
                setFakturForm(EMPTY_FAKTUR_FORM);
                setIsFakturModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#FFD100]" />
              <span>Tambah Faktur Pajak</span>
            </button>
          </div>
        </div>

        {/* Filter Bar Faktur */}
        <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(['Semua', 'Sudah Dilaporkan', 'Valid', 'Perlu Revisi'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setCoretaxFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    coretaxFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={fakturSearch}
              onChange={(e) => setFakturSearch(e.target.value)}
              placeholder="Cari no. faktur, NPWP, vendor..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-[#0072BC]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                <th className="py-3 px-3 whitespace-nowrap">Nomor Faktur</th>
                <th className="py-3 px-3">Vendor &amp; NPWP</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">DPP</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">PPN (11%)</th>
                <th className="py-3 px-3 whitespace-nowrap">Status Coretax</th>
                <th className="py-3 px-3">Catatan Rekonsiliasi</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredFakturs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada faktur pajak yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredFakturs.map((f) => (
                  <tr
                    key={f.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <div className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                        {f.fakturNumber}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                        {formatDateID(f.invoiceDate)}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {f.vendorName}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                        NPWP: {f.npwp}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top text-right font-mono-tabular whitespace-nowrap">
                      {formatIDR(f.dpp)}
                    </td>
                    <td className="py-3 px-3 align-top text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatIDR(f.ppn)}
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      {f.coretaxStatus === 'Sudah Dilaporkan' && (
                        <StatusLabel
                          tone="success"
                          label="Sudah Dilaporkan"
                          icon="check"
                        />
                      )}
                      {f.coretaxStatus === 'Valid' && (
                        <StatusLabel tone="info" label="Valid" icon="shield" />
                      )}
                      {f.coretaxStatus === 'Perlu Revisi' && (
                        <StatusLabel
                          tone="danger"
                          label="Perlu Revisi"
                          icon="warning"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 align-top max-w-xs text-slate-500 dark:text-slate-400">
                      {f.notes || '-'}
                    </td>
                    <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFakturId(f.id);
                            setFakturForm({
                              fakturNumber: f.fakturNumber,
                              vendorName: f.vendorName,
                              npwp: f.npwp,
                              invoiceDate: f.invoiceDate,
                              dpp: f.dpp,
                              ppn: f.ppn,
                              coretaxStatus: f.coretaxStatus,
                              notes: f.notes ?? '',
                            });
                            setIsFakturModalOpen(true);
                          }}
                          aria-label={`Edit faktur ${f.fakturNumber}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#0072BC] hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFaktur(f.id)}
                          aria-label={`Hapus faktur ${f.fakturNumber}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Jadwal Pajak */}
      <Modal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        title={
          editingScheduleId
            ? 'Edit Jadwal Kewajiban Pajak'
            : 'Tambah Jadwal Kewajiban Pajak'
        }
        subtitle="Penjadwalan batas setor & lapor PPh, PPN, PNBP, PDRD, dan Bea Meterai"
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenis Pajak
              </label>
              <select
                value={scheduleForm.taxType}
                onChange={(e) =>
                  setScheduleForm((s) => ({
                    ...s,
                    taxType: e.target.value as TaxType,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {TAX_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status Kewajiban
              </label>
              <select
                value={scheduleForm.status}
                onChange={(e) =>
                  setScheduleForm((s) => ({
                    ...s,
                    status: e.target.value as TaxScheduleStatus,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Belum Setor">Belum Setor</option>
                <option value="Sudah Setor">Sudah Setor</option>
                <option value="Sudah Lapor">Sudah Lapor</option>
                <option value="Terlambat">Terlambat</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Uraian Pajak *
            </label>
            <input
              type="text"
              required
              value={scheduleForm.description}
              onChange={(e) =>
                setScheduleForm((s) => ({ ...s, description: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Batas Tanggal Setor *
              </label>
              <input
                type="date"
                required
                value={scheduleForm.duePaymentDate}
                onChange={(e) =>
                  setScheduleForm((s) => ({
                    ...s,
                    duePaymentDate: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Batas Tanggal Lapor *
              </label>
              <input
                type="date"
                required
                value={scheduleForm.dueFilingDate}
                onChange={(e) =>
                  setScheduleForm((s) => ({
                    ...s,
                    dueFilingDate: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nominal Terutang (IDR) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={scheduleForm.amountDue || ''}
                onChange={(e) =>
                  setScheduleForm((s) => ({
                    ...s,
                    amountDue: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Sudah Disetor (IDR) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={scheduleForm.amountPaid || ''}
                onChange={(e) =>
                  setScheduleForm((s) => ({
                    ...s,
                    amountPaid: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kode Billing
              </label>
              <input
                type="text"
                value={scheduleForm.billingCode ?? ''}
                onChange={(e) =>
                  setScheduleForm((s) => ({ ...s, billingCode: e.target.value }))
                }
                placeholder="0294810023..."
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsScheduleModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white"
            >
              {editingScheduleId ? 'Simpan Perubahan' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah / Edit Faktur Pajak */}
      <Modal
        isOpen={isFakturModalOpen}
        onClose={() => setIsFakturModalOpen(false)}
        title={editingFakturId ? 'Edit Faktur Pajak' : 'Tambah Faktur Pajak Coretax'}
        subtitle="Input rekonsiliasi e-Faktur Masukan vendor"
      >
        <form onSubmit={handleSaveFaktur} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nomor Faktur Pajak *
              </label>
              <input
                type="text"
                required
                value={fakturForm.fakturNumber}
                onChange={(e) =>
                  setFakturForm((s) => ({ ...s, fakturNumber: e.target.value }))
                }
                placeholder="030.008-26.48192400"
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Faktur *
              </label>
              <input
                type="date"
                required
                value={fakturForm.invoiceDate}
                onChange={(e) =>
                  setFakturForm((s) => ({ ...s, invoiceDate: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Vendor *
              </label>
              <input
                type="text"
                required
                value={fakturForm.vendorName}
                onChange={(e) =>
                  setFakturForm((s) => ({ ...s, vendorName: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                NPWP Vendor *
              </label>
              <input
                type="text"
                required
                value={fakturForm.npwp}
                onChange={(e) =>
                  setFakturForm((s) => ({ ...s, npwp: e.target.value }))
                }
                placeholder="01.308.442.1-428.000"
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                DPP (IDR) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={fakturForm.dpp || ''}
                onChange={(e) => {
                  const dppVal = Number(e.target.value);
                  setFakturForm((s) => ({
                    ...s,
                    dpp: dppVal,
                    ppn: Math.round(dppVal * 0.11),
                  }));
                }}
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                PPN (IDR) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={fakturForm.ppn || ''}
                onChange={(e) =>
                  setFakturForm((s) => ({ ...s, ppn: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status Coretax
              </label>
              <select
                value={fakturForm.coretaxStatus}
                onChange={(e) =>
                  setFakturForm((s) => ({
                    ...s,
                    coretaxStatus: e.target.value as CoretaxStatus,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Valid">Valid</option>
                <option value="Perlu Revisi">Perlu Revisi</option>
                <option value="Sudah Dilaporkan">Sudah Dilaporkan</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Catatan Rekonsiliasi
            </label>
            <input
              type="text"
              value={fakturForm.notes ?? ''}
              onChange={(e) =>
                setFakturForm((s) => ({ ...s, notes: e.target.value }))
              }
              placeholder="Catatan verifikasi Coretax DJP"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsFakturModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white"
            >
              {editingFakturId ? 'Simpan Perubahan' : 'Simpan Faktur'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
