// =============================================================================
// MODAL DE CONFIRMACIÓN PARA OPERACIONES SENSIBLES Y DESTRUCTIVAS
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
    danger: 'bg-[#9E1B1E]/10 text-[#9E1B1E] border-[#9E1B1E]/20',
    warning: 'bg-[#D4AF37]/15 text-[#855800] border-[#D4AF37]/40',
    festive: 'bg-[#0F2D1E]/10 text-[#0F2D1E] border-[#0F2D1E]/20',
  }[variant];

  const buttonStyle = {
    danger: 'bg-[#9E1B1E] hover:bg-[#7F1215] text-white',
    warning: 'bg-[#B38714] hover:bg-[#936E0E] text-white',
    festive: 'bg-[#0F2D1E] hover:bg-[#173D2B] text-[#FBF8F3]',
  }[variant];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#FBF8F3] border border-[#D4AF37]/40 shadow-2xl overflow-hidden">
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
              className="p-1.5 rounded-xl text-gray-500 hover:bg-black/5"
              aria-label="Cerrar diálogo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <h3 className="text-xl font-bold text-[#0F2D1E] mt-4">{title}</h3>
          <p className="text-sm text-[#3B4F41] mt-2 leading-relaxed">{description}</p>

          {children && <div className="mt-4">{children}</div>}

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              disabled={isLoading}
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={onConfirm}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold shadow-md transition-colors disabled:opacity-50 ${buttonStyle}`}
            >
              {isLoading ? 'Procesando...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
