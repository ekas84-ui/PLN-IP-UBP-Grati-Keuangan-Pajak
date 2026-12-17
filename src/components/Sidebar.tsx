import React from 'react';
import {
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Receipt,
  RotateCcw,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { NavSection } from '../types';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onResetDemoData: () => void;
  onSignOut: () => void;
  userName?: string | null;
  userEmail?: string | null;
  urgentBgCount: number;
  pettyCashLow: boolean;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Ringkasan Eksekutif', icon: LayoutDashboard },
  { id: 'vendor', label: 'Pembayaran Vendor', icon: Receipt },
  { id: 'petty-cash', label: 'Kas Kecil', icon: Wallet },
  { id: 'tax', label: 'Pajak & Coretax', icon: FileCheck2 },
  { id: 'bank-guarantee', label: 'Bank Garansi', icon: ShieldAlert },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  isMobileOpen,
  onCloseMobile,
  onResetDemoData,
  onSignOut,
  userName,
  userEmail,
  urgentBgCount,
  pettyCashLow,
}) => {
  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-[#0072BC]"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M13.5 2L5 13.5H11.5L10.5 22L19 10.5H12.5L13.5 2Z"
                fill="#FFD100"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              PLN Indonesia Power
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              UBP Grati · Keuangan &amp; Pajak
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const showAlertCount =
            (item.id === 'bank-guarantee' && urgentBgCount > 0) ||
            (item.id === 'petty-cash' && pettyCashLow);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap ${
                isActive
                  ? 'bg-[#0072BC] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[#FFD100]'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {showAlertCount && (
                <span
                  className={`text-[11px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-[#FFD100] text-slate-950'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {item.id === 'bank-guarantee' ? urgentBgCount : 'Min'}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom User Identity, Reset Demo & Sign Out */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed min-w-0">
          <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
            {userName || 'Unit Bisnis Pembangkitan Grati'}
          </div>
          <div className="truncate">{userEmail || 'Pasuruan, Jawa Timur'}</div>
        </div>
        <div className="space-y-2">
          <button
            type="button"
            onClick={onResetDemoData}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data Awal</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
