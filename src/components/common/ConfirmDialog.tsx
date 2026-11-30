// =============================================================================
// MODAL DE CONFIRMACIÓN GLASSMORPHISM PARA OPERACIONES SENSIBLES
// =============================================================================

import React from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'festive';
  children?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  children,
  onConfirm,
  onCancel,
  isLoading = false,
}) => {
  if (!isOpen) return null;

  const badgeStyle = {
    danger: 'bg-[#9E1B1E]/25 text-[#FCA5A5] border-[#FCA5A5]/30',
    warning: 'bg-[#D4AF37]/20 text-[#F3D98B] border-[#D4AF37]/40',
    festive: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  }[variant];

  const buttonStyle = {
    danger: 'bg-[#9E1B1E] hover:bg-[#B91C1C] text-white border border-red-400/30',
    warning: 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B]',
    festive: 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/30',
  }[variant];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
    >
      <div className="w-full max-w-md rounded-2xl sm:rounded-3xl glass-modal text-[#F4F6F5] overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className={`p-3 rounded-2xl border ${badgeStyle}`}>
              {variant === 'danger' ? (
                <ShieldAlert className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Cerrar diálogo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <h3 className="text-xl font-bold text-white mt-4">{title}</h3>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">{description}</p>

          {children && <div className="mt-4">{children}</div>}

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              disabled={isLoading}
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={onConfirm}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg transition-colors disabled:opacity-50 cursor-pointer ${buttonStyle}`}
            >
              {isLoading ? 'Procesando...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
