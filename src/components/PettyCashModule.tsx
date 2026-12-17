import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { PettyCashTransaction, PettyCashType } from '../types';
import { PETTY_CASH_MIN_THRESHOLD } from '../data/mockData';
import { formatDateID, formatIDR } from '../utils/formatters';
import { exportToCSV, exportToExcel } from '../utils/exportData';
import { ExportButtons } from './ExportButtons';
import { Modal } from './Modal';

interface PettyCashModuleProps {
  transactions: PettyCashTransaction[];
  onAddTransaction: (tx: Omit<PettyCashTransaction, 'id'>) => void;
  onUpdateTransaction: (tx: PettyCashTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  externalAddTrigger?: number;
}

const EMPTY_FORM: Omit<PettyCashTransaction, 'id'> = {
  date: new Date().toISOString().slice(0, 10),
  receiptNo: '',
  description: '',
  pic: '',
  type: 'Keluar',
  amount: 0,
  attachmentName: '',
  notes: '',
};

export const PettyCashModule: React.FC<PettyCashModuleProps> = ({
  transactions,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  externalAddTrigger = 0,
}) => {
  const [typeFilter, setTypeFilter] = useState<'Semua' | PettyCashType>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<PettyCashTransaction, 'id'>>(EMPTY_FORM);

  React.useEffect(() => {
    if (externalAddTrigger > 0) {
      setEditingId(null);
      setFormState(EMPTY_FORM);
      setIsModalOpen(true);
    }
  }, [externalAddTrigger]);

  // Sort chronologically to compute running balance accurately
  const ledgerWithBalance = useMemo(() => {
    const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    return sorted.map((tx) => {
      running = tx.type === 'Masuk' ? running + tx.amount : running - tx.amount;
      return { ...tx, runningBalance: running };
    });
  }, [transactions]);

  const totalMasuk = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'Masuk')
        .reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );

  const totalKeluar = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'Keluar')
        .reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );

  const currentBalance = totalMasuk - totalKeluar;
  const isBelowMinimum = currentBalance < PETTY_CASH_MIN_THRESHOLD;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...ledgerWithBalance]
      .reverse() // newest first for display
      .filter((tx) => {
        if (typeFilter !== 'Semua' && tx.type !== typeFilter) return false;
        if (q) {
          const hay = `${tx.receiptNo} ${tx.description} ${tx.pic} ${tx.notes ?? ''} ${tx.attachmentName ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [ledgerWithBalance, typeFilter, searchQuery]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormState(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tx: PettyCashTransaction) => {
    setEditingId(tx.id);
    setFormState({
      date: tx.date,
      receiptNo: tx.receiptNo,
      description: tx.description,
      pic: tx.pic,
      type: tx.type,
      amount: tx.amount,
      attachmentName: tx.attachmentName ?? '',
      notes: tx.notes ?? '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.receiptNo.trim() || !formState.description.trim()) return;
    if (editingId) {
      onUpdateTransaction({ id: editingId, ...formState });
    } else {
      onAddTransaction(formState);
    }
    setIsModalOpen(false);
  };

  const prepareExportRows = () =>
    filteredRows.map((row) => ({
      Tanggal: row.date,
      'No. Kuitansi': row.receiptNo,
      Uraian: row.description,
      PIC: row.pic,
      'Jenis Transaksi': row.type,
      'Nominal (IDR)': row.amount,
      'Sisa Saldo (IDR)': row.runningBalance,
      'Bukti Kuitansi': row.attachmentName || '-',
      Catatan: row.notes || '-',
    }));

  return (
    <div className="space-y-6">
      {/* Peringatan Batas Minimum Saldo Kas Kecil */}
      {isBelowMinimum ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <div className="font-semibold text-sm">
                Peringatan: Saldo Kas Kecil Di Bawah Batas Minimum ({formatIDR(PETTY_CASH_MIN_THRESHOLD)})
              </div>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                Sisa saldo saat ini sebesar <span className="font-mono-tabular font-semibold">{formatIDR(currentBalance)}</span>. Segera ajukan pengisian kembali dana imprest kas kecil ke rekening operasional UBP Grati.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setFormState({
                ...EMPTY_FORM,
                type: 'Masuk',
                receiptNo: `KK-GRT-${new Date().getFullYear()}-REFILL`,
                description: 'Pengisian Kembali Dana Imprest Kas Kecil UBP Grati',
                pic: 'Rina Kusumawati (Keuangan)',
                amount: 20_000_000,
              });
              setIsModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white whitespace-nowrap shrink-0"
          >
            Ajukan Top-Up Kas
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Saldo Kas Kecil saat ini (<span className="font-mono-tabular font-semibold">{formatIDR(currentBalance)}</span>) berada di atas batas minimum aman ({formatIDR(PETTY_CASH_MIN_THRESHOLD)}).
          </span>
        </div>
      )}

      {/* Ringkasan Saldo Rekonsiliasi */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Kas Masuk (Imprest)
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatIDR(totalMasuk)}
          </div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Kas Keluar (Operasional)
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
            {formatIDR(totalKeluar)}
          </div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sisa Saldo Kas Kecil Terkini
          </div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {formatIDR(currentBalance)}
          </div>
        </div>
      </div>

      {/* Tabel Rekonsiliasi Kas Kecil */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Buku Kas Kecil &amp; Rekonsiliasi Kuitansi
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pencatatan mutasi masuk/keluar kas kecil beserta lampiran bukti kuitansi
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons
              onExportCSV={() =>
                exportToCSV(prepareExportRows(), 'kas-kecil-ubp-grati')
              }
              onExportExcel={() =>
                exportToExcel(prepareExportRows(), 'kas-kecil-ubp-grati', 'Kas Kecil')
              }
              disabled={filteredRows.length === 0}
            />
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#FFD100]" />
              <span>Catat Transaksi</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(['Semua', 'Masuk', 'Keluar'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kuitansi, uraian, atau PIC..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-[#0072BC]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                <th className="py-3 px-3 whitespace-nowrap">Tanggal &amp; Kuitansi</th>
                <th className="py-3 px-3">Uraian Transaksi &amp; PIC</th>
                <th className="py-3 px-3 whitespace-nowrap">Jenis</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Nominal</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Sisa Saldo</th>
                <th className="py-3 px-3">Bukti &amp; Catatan</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Belum ada transaksi kas kecil yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <div className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                        {formatDateID(tx.date)}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx.receiptNo}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top max-w-xs">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {tx.description}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        PIC: {tx.pic}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      {tx.type === 'Masuk' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          <span>Masuk</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-400">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Keluar</span>
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-3 align-top text-right font-mono-tabular font-semibold whitespace-nowrap ${
                        tx.type === 'Masuk'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'Masuk' ? '+' : '-'} {formatIDR(tx.amount)}
                    </td>
                    <td className="py-3 px-3 align-top text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatIDR(tx.runningBalance)}
                    </td>
                    <td className="py-3 px-3 align-top max-w-xs">
                      {tx.attachmentName ? (
                        <div className="inline-flex items-center gap-1 text-[#0072BC] dark:text-sky-400 font-medium">
                          <Paperclip className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[180px]">{tx.attachmentName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Tidak ada file</span>
                      )}
                      {tx.notes && (
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(tx)}
                          aria-label={`Edit transaksi ${tx.receiptNo}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#0072BC] hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Hapus transaksi ${tx.receiptNo}`}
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

      {/* Modal Tambah / Edit Transaksi Kas Kecil */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Transaksi Kas Kecil' : 'Catat Transaksi Kas Kecil'}
        subtitle="Pencatatan mutasi kas kecil & unggah bukti kuitansi"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Transaksi *
              </label>
              <input
                type="date"
                required
                value={formState.date}
                onChange={(e) => setFormState((s) => ({ ...s, date: e.target.value }))}
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nomor Kuitansi / Bukti *
              </label>
              <input
                type="text"
                required
                value={formState.receiptNo}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, receiptNo: e.target.value }))
                }
                placeholder="KK-GRT-2026-1207"
                className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Uraian Pengeluaran / Penerimaan *
            </label>
            <input
              type="text"
              required
              value={formState.description}
              onChange={(e) =>
                setFormState((s) => ({ ...s, description: e.target.value }))
              }
              placeholder="Pembelian ATK / Perjalanan dinas / Pengisian dana imprest"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenis Mutasi
              </label>
              <select
                value={formState.type}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, type: e.target.value as PettyCashType }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Keluar">Keluar</option>
                <option value="Masuk">Masuk</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nominal (IDR) *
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
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                PIC / Pemohon *
              </label>
              <input
                type="text"
                required
                value={formState.pic}
                onChange={(e) => setFormState((s) => ({ ...s, pic: e.target.value }))}
                placeholder="Nama & Bidang"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Unggah / Lampirkan Bukti Kuitansi (PDF/JPG/PNG)
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0072BC] cursor-pointer text-slate-700 dark:text-slate-200">
                <Upload className="w-3.5 h-3.5 text-[#0072BC]" />
                <span>Pilih File Kuitansi</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setFormState((s) => ({ ...s, attachmentName: file.name }));
                    }
                  }}
                />
              </label>
              <input
                type="text"
                value={formState.attachmentName ?? ''}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, attachmentName: e.target.value }))
                }
                placeholder="Atau ketik nama dokumen bukti..."
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Catatan Rekonsiliasi
            </label>
            <textarea
              rows={2}
              value={formState.notes ?? ''}
              onChange={(e) => setFormState((s) => ({ ...s, notes: e.target.value }))}
              placeholder="Keterangan tambahan untuk verifikasi keuangan"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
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
              {editingId ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
