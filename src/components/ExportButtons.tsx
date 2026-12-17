import React from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';

interface ExportButtonsProps {
  onExportCSV: () => void;
  onExportExcel: () => void;
  disabled?: boolean;
}

export const ExportButtons: React.FC<ExportButtonsProps> = ({
  onExportCSV,
  onExportExcel,
  disabled = false,
}) => {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onExportCSV}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0072BC]"
      >
        <Download className="w-3.5 h-3.5 text-[#0072BC] dark:text-[#FFD100]" />
        <span>Ekspor CSV</span>
      </button>
      <button
        type="button"
        onClick={onExportExcel}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0072BC]"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Ekspor Excel</span>
      </button>
    </div>
  );
};
