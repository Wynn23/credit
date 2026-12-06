import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-5"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="animate-fade fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div className="glass-strong animate-pop relative z-10 w-full max-w-sm rounded-[28px] p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              destructive
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#F3F6FB]">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{description}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="android-press min-h-12 rounded-2xl border border-white/8 bg-white/[0.04] px-4 text-sm font-semibold text-[#F3F6FB]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`android-press min-h-12 rounded-2xl px-4 text-sm font-bold text-white ${
              destructive
                ? 'bg-gradient-to-br from-rose-500 to-rose-600 shadow-[0_10px_24px_-12px_rgba(244,63,94,0.9)]'
                : 'gradient-primary'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
