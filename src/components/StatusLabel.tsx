import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSearch,
  ShieldCheck,
} from 'lucide-react';

interface StatusLabelProps {
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  label: string;
  icon?: 'check' | 'clock' | 'search' | 'warning' | 'alert' | 'shield';
}

const TONE_CLASSES: Record<StatusLabelProps['tone'], string> = {
  success: 'text-emerald-700 dark:text-emerald-400',
  warning: 'text-amber-700 dark:text-amber-400',
  danger: 'text-rose-700 dark:text-rose-400',
  info: 'text-[#0072BC] dark:text-sky-400',
  neutral: 'text-slate-600 dark:text-slate-400',
};

export const StatusLabel: React.FC<StatusLabelProps> = ({
  tone,
  label,
  icon = 'check',
}) => {
  const IconComp = {
    check: CheckCircle2,
    clock: Clock,
    search: FileSearch,
    warning: AlertTriangle,
    alert: AlertCircle,
    shield: ShieldCheck,
  }[icon];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      <IconComp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
