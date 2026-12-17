import React from 'react';
import { LogOut, Menu, Moon, Plus, Sun } from 'lucide-react';
import { NavSection } from '../types';
import { getCurrentPeriodLabel } from '../utils/formatters';

interface TopBarProps {
  activeSection: NavSection;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onPrimaryAdd: () => void;
  onSignOut: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Ringkasan Eksekutif',
  vendor: 'Keuangan & Pembayaran Vendor',
  'petty-cash': 'Kas Kecil (Petty Cash)',
  tax: 'Kepatuhan Pajak & Coretax',
  'bank-guarantee': 'Monitoring Bank Garansi',
};

const PRIMARY_ACTION_LABELS: Record<NavSection, string> = {
  overview: 'Tambah Tagihan Vendor',
  vendor: 'Tambah Tagihan Vendor',
  'petty-cash': 'Catat Transaksi Kas',
  tax: 'Tambah Jadwal Pajak',
  'bank-guarantee': 'Tambah Bank Garansi',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  isDark,
  onToggleTheme,
  onOpenMobileMenu,
  onPrimaryAdd,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
      {/* Left: Mobile Menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
            UBP Grati
          </span>
          <span
            className="hidden sm:inline text-slate-300 dark:text-slate-700"
            aria-hidden="true"
          >
            /
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
            {SECTION_TITLES[activeSection]}
          </span>
          <span
            className="hidden md:inline text-slate-300 dark:text-slate-700"
            aria-hidden="true"
          >
            ·
          </span>
          <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {getCurrentPeriodLabel()}
          </span>
        </div>
      </div>

      {/* Right: Theme Toggle + Primary CTA + Logout */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0072BC]"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-[#FFD100]" />
              <span className="hidden md:inline">Tema Terang</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[#0072BC]" />
              <span className="hidden md:inline">Tema Gelap</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onPrimaryAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0072BC] hover:bg-[#005A96] text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0072BC]"
        >
          <Plus className="w-4 h-4 text-[#FFD100]" />
          <span className="hidden sm:inline">
            {PRIMARY_ACTION_LABELS[activeSection]}
          </span>
          <span className="sm:hidden">Tambah</span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          aria-label="Logout"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-600"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
