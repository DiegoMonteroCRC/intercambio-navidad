// =============================================================================
// CONTEXTO DE NOTIFICACIONES VISUALES (TOASTS) Y CONFIRMACIONES
// =============================================================================

import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4800);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 sm:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((t) => {
          const styles = {
            success:
              'bg-[#0F2D1E] text-[#FBF8F3] border-[#D4AF37]/60 shadow-xl shadow-black/25',
            error:
              'bg-[#7F1215] text-white border-[#FCA5A5]/40 shadow-xl shadow-[#7F1215]/30',
            warning:
              'bg-[#4A3208] text-[#FEF3C7] border-[#D4AF37] shadow-xl shadow-black/25',
            info: 'bg-[#173D2B] text-white border-[#D4AF37]/40 shadow-xl shadow-black/20',
          }[t.type];

          const Icon = {
            success: CheckCircle2,
            error: XCircle,
            warning: AlertTriangle,
            info: Info,
          }[t.type];

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border backdrop-blur-md transition-all duration-300 ${styles}`}
            >
              <Icon className="w-5 h-5 shrink-0 mt-0.5 text-[#D4AF37]" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold leading-snug">{t.title}</p>
                {t.description && (
                  <p className="text-xs opacity-90 mt-1 leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="p-1 rounded-lg hover:bg-white/10 transition-colors"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe utilizarse dentro de un ToastProvider.');
  }
  return ctx;
}
