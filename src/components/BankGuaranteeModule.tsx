import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { BankGuarantee, GuaranteeType } from '../types';
import {
  formatDateID,
  formatIDR,
  formatIDRCompact,
  getDaysDifference,
} from '../utils/formatters';
import { exportToCSV, exportToExcel } from '../utils/exportData';
import { ExportButtons } from './ExportButtons';
import { Modal } from './Modal';

interface BankGuaranteeModuleProps {
  bankGuarantees: BankGuarantee[];
  onAddGuarantee: (bg: Omit<BankGuarantee, 'id'>) => void;
  onUpdateGuarantee: (bg: BankGuarantee) => void;
  onDeleteGuarantee: (id: string) => void;
  externalAddTrigger?: number;
}

type AlertTier = 'semua' | 'kritis' | 'peringatan' | 'aman';

const EMPTY_FORM: Omit<BankGuarantee, 'id'> = {
  bgNumber: '',
  guaranteeType: 'Pelaksanaan',
  vendorName: '',
  issuingBank: 'Bank Mandiri (Persero) Tbk',
  contractNumber: '',
  amount: 0,
  startDate: new Date().toISOString().slice(0, 10),
  expiryDate: new Date().toISOString().slice(0, 10),
};

export function getBgAlertTier(expiryDate: string): {
  tier: Exclude<AlertTier, 'semua'>;
  daysLeft: number;
  label: string;
} {
  const daysLeft = getDaysDifference(expiryDate);
  if (daysLeft < 0) {
    return {
      tier: 'kritis',
      daysLeft,
      label: `Lewat ${Math.abs(daysLeft)} hari`,
    };
  }
  if (daysLeft < 7) {
    return {
      tier: 'kritis',
      daysLeft,
      label: `Kritis (${daysLeft} hari)`,
    };
  }
  if (daysLeft < 30) {
    return {
      tier: 'peringatan',
      daysLeft,
      label: `Jatuh tempo ${daysLeft} hari`,
    };
  }
  return {
    tier: 'aman',
    daysLeft,
    label: `Aman (${daysLeft} hari)`,
  };
}

export const BankGuaranteeModule: React.FC<BankGuaranteeModuleProps> = ({
  bankGuarantees,
  onAddGuarantee,
  onUpdateGuarantee,
  onDeleteGuarantee,
  externalAddTrigger = 0,
}) => {
  const [alertFilter, setAlertFilter] = useState<AlertTier>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<BankGuarantee, 'id'>>(EMPTY_FORM);

  React.useEffect(() => {
    if (externalAddTrigger > 0) {
      setEditingId(null);
      setFormState(EMPTY_FORM);
      setIsModalOpen(true);
    }
  }, [externalAddTrigger]);

  const summary = useMemo(() => {
    let kritisCount = 0;
    let peringatanCount = 0;
    let amanCount = 0;
    let totalValue = 0;

    bankGuarantees.forEach((bg) => {
      totalValue += bg.amount;
      const { tier } = getBgAlertTier(bg.expiryDate);
      if (tier === 'kritis') kritisCount += 1;
      else if (tier === 'peringatan') peringatanCount += 1;
      else amanCount += 1;
    });

    return { kritisCount, peringatanCount, amanCount, totalValue };
  }, [bankGuarantees]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...bankGuarantees]
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
      .filter((bg) => {
        const { tier } = getBgAlertTier(bg.expiryDate);
        if (alertFilter !== 'semua' && tier !== alertFilter) return false;
        if (q) {
          const hay = `${bg.bgNumber} ${bg.vendorName} ${bg.issuingBank} ${bg.contractNumber}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [bankGuarantees, alertFilter, searchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.bgNumber.trim() || !formState.vendorName.trim()) return;
    if (editingId) {
      onUpdateGuarantee({ id: editingId, ...formState });
    } else {
      onAddGuarantee(formState);
    }
    setIsModalOpen(false);
  };

  const prepareExportRows = () =>
    filteredList.map((bg) => {
      const alertInfo = getBgAlertTier(bg.expiryDate);
      return {
        'Nomor BG': bg.bgNumber,
        'Jenis Jaminan': bg.guaranteeType,
        Vendor: bg.vendorName,
        'Bank Penerbit': bg.issuingBank,
        'No. Kontrak': bg.contractNumber,
        'Nilai Jaminan (IDR)': bg.amount,
        'Tanggal Mulai': bg.startDate,
        'Tanggal Jatuh Tempo': bg.expiryDate,
        'Status Peringatan': alertInfo.label,
      };
    });

  return (
    <div className="space-y-6">
      {/* Ringkasan Status Bank Garansi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Nilai Jaminan Aktif
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {formatIDRCompact(summary.totalValue)}
          </div>
          <div className="mt-1 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {bankGuarantees.length} dokumen garansi
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/70">
          <div className="flex items-center justify-between text-xs font-medium text-rose-700 dark:text-rose-400">
            <span>Merah · Kritis (&lt; 7 Hari / Lewat)</span>
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
            {summary.kritisCount} Dokumen
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Wajib perpanjangan atau pencairan segera
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/70">
          <div className="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-400">
            <span>Kuning · Waspada (&lt; 30 Hari)</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
            {summary.peringatanCount} Dokumen
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Kirim surat pemberitahuan perpanjangan ke vendor
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <span>Hijau · Aman (&ge; 30 Hari)</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {summary.amanCount} Dokumen
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Masa berlaku garansi masih mencukupi
          </div>
        </div>
      </div>

      {/* Tabel Bank Garansi */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Monitoring Jaminan Pelaksanaan &amp; Pemeliharaan (Bank Garansi)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pelabelan peringatan otomatis: Merah (&lt; 7 hari / lewat) · Kuning (&lt; 30 hari) · Hijau (&ge; 30 hari)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              onExportCSV={() =>
                exportToCSV(prepareExportRows(), 'bank-garansi-ubp-grati')
              }
              onExportExcel={() =>
                exportToExcel(
                  prepareExportRows(),
                  'bank-garansi-ubp-grati',
                  'Bank Garansi'
                )
              }
              disabled={filteredList.length === 0}
            />
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormState(EMPTY_FORM);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#FFD100]" />
              <span>Tambah Bank Garansi</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'kritis', label: 'Merah (< 7 Hari / Lewat)' },
                { id: 'peringatan', label: 'Kuning (< 30 Hari)' },
                { id: 'aman', label: 'Aman' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAlertFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  alertFilter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor BG, vendor, bank..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-[#0072BC]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                <th className="py-3 px-3 whitespace-nowrap">Nomor BG &amp; Kontrak</th>
                <th className="py-3 px-3 whitespace-nowrap">Jenis Jaminan</th>
                <th className="py-3 px-3">Vendor</th>
                <th className="py-3 px-3">Bank Penerbit</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Nilai Jaminan</th>
                <th className="py-3 px-3 whitespace-nowrap">Jatuh Tempo</th>
                <th className="py-3 px-3 whitespace-nowrap">Peringatan</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada dokumen Bank Garansi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredList.map((bg) => {
                  const alert = getBgAlertTier(bg.expiryDate);

                  return (
                    <tr
                      key={bg.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                          {bg.bgNumber}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                          {bg.contractNumber}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {bg.guaranteeType}
                      </td>
                      <td className="py-3 px-3 align-top font-semibold text-slate-900 dark:text-slate-100">
                        {bg.vendorName}
                      </td>
                      <td className="py-3 px-3 align-top text-slate-600 dark:text-slate-300">
                        {bg.issuingBank}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatIDR(bg.amount)}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono-tabular text-slate-900 dark:text-slate-100">
                          {formatDateID(bg.expiryDate)}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                          Mulai {formatDateID(bg.startDate)}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        {alert.tier === 'kritis' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{alert.label}</span>
                          </span>
                        )}
                        {alert.tier === 'peringatan' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{alert.label}</span>
                          </span>
                        )}
                        {alert.tier === 'aman' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{alert.label}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(bg.id);
                              setFormState({
                                bgNumber: bg.bgNumber,
                                guaranteeType: bg.guaranteeType,
                                vendorName: bg.vendorName,
                                issuingBank: bg.issuingBank,
                                contractNumber: bg.contractNumber,
                                amount: bg.amount,
                                startDate: bg.startDate,
                                expiryDate: bg.expiryDate,
                              });
                              setIsModalOpen(true);
                            }}
                            aria-label={`Edit Bank Garansi ${bg.bgNumber}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#0072BC] hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGuarantee(bg.id)}
                            aria-label={`Hapus Bank Garansi ${bg.bgNumber}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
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

      {/* Modal Tambah / Edit Bank Garansi */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Bank Garansi' : 'Tambah Bank Garansi'}
        subtitle="Pencatatan jaminan pelaksanaan, pemeliharaan, atau uang muka"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nomor Bank Garansi *
              </label>
              <input
                type="text"
                required
                value={formState.bgNumber}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, bgNumber: e.target.value }))
                }
                placeholder="BG-MDR-2026-012450"
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenis Jaminan
              </label>
              <select
                value={formState.guaranteeType}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    guaranteeType: e.target.value as GuaranteeType,
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Pelaksanaan">Pelaksanaan</option>
                <option value="Pemeliharaan">Pemeliharaan</option>
                <option value="Uang Muka">Uang Muka</option>
              </select>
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
                value={formState.vendorName}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, vendorName: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Bank Penerbit *
              </label>
              <input
                type="text"
                required
                value={formState.issuingBank}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, issuingBank: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nomor Kontrak *
              </label>
              <input
                type="text"
                required
                value={formState.contractNumber}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, contractNumber: e.target.value }))
                }
                placeholder="KTR-GRT/0450/2026"
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nilai Jaminan (IDR) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={formState.amount || ''}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, amount: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Terbit / Mulai *
              </label>
              <input
                type="date"
                required
                value={formState.startDate}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, startDate: e.target.value }))
                }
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
                value={formState.expiryDate}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, expiryDate: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Bank Garansi'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
