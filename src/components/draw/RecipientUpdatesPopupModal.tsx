// =============================================================================
// POP-UP DE NOTIFICACIÓN PARA EL OBSEQUIADOR (GIVER) AL INGRESAR A LA PLATAFORMA
// - Se muestra EXCLUSIVAMENTE al participante que regala (obsequiador) cuando
//   la persona que le tocó en el sorteo (obsequiado) agrega, modifica o elimina
//   algún regalo de su lista de deseos.
// - Compara la instantánea vista por última vez por ese obsequiador y también
//   detecta cambios recientes (últimas 48h) que aún no haya marcado como vistos.
// =============================================================================

import React from 'react';
import {
  BellRing,
  Edit3,
  Gift,
  PlusCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  EventMember,
  GiftItem,
  RecipientGiftChangeAlert,
} from '../../types/database';
import {
  formatCostaRicaDateTime,
  formatCRC,
} from '../../utils/formatters';

interface StoredGiftSnapshotItem {
  id: string;
  name: string;
  approximate_price_crc: number;
  status: 'active' | 'deleted';
  updated_at: string;
}

interface StoredGiverWatchState {
  lastAckAt: string;
  snapshotById: Record<string, StoredGiftSnapshotItem>;
}

function getStorageKey(eventId: string, giverId: string, receiverId: string) {
  return `navidad_giver_watch_v1_${eventId}_${giverId}_${receiverId}`;
}

/**
 * Calcula qué regalos fueron agregados, modificados o eliminados por la persona
 * asignada (`receiver`) desde la última vez que el obsequiador (`giver`) ingresó
 * y confirmó el pop-up.
 */
export function detectRecipientWishlistChanges(params: {
  eventId: string;
  giverMemberId: string;
  receiverMemberId: string;
  activeGifts: GiftItem[];
  deletedGifts: GiftItem[];
}): RecipientGiftChangeAlert[] {
  const {
    eventId,
    giverMemberId,
    receiverMemberId,
    activeGifts,
    deletedGifts,
  } = params;

  const key = getStorageKey(eventId, giverMemberId, receiverMemberId);
  const allCurrent = [...activeGifts, ...deletedGifts];

  let savedState: StoredGiverWatchState | null = null;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      savedState = JSON.parse(raw) as StoredGiverWatchState;
    }
  } catch {
    savedState = null;
  }

  const alerts: RecipientGiftChangeAlert[] = [];

  if (!savedState) {
    // Primera vez que el obsequiador entra en este dispositivo tras el sorteo:
    // Notificar si la persona asignada ya tiene regalos registrados o movimientos recientes
    for (const g of activeGifts) {
      const createdMs = new Date(g.created_at).getTime();
      const updatedMs = new Date(g.updated_at).getTime();
      const isModified = updatedMs - createdMs > 5000;

      alerts.push({
        id: `${g.id}_${g.updated_at}`,
        giftId: g.id,
        giftName: g.name,
        approximatePriceCrc: g.approximate_price_crc,
        changeType: isModified ? 'modified' : 'added',
        timestamp: g.updated_at || g.created_at,
      });
    }

    for (const dg of deletedGifts) {
      alerts.push({
        id: `${dg.id}_deleted_${dg.deleted_at || dg.updated_at}`,
        giftId: dg.id,
        giftName: dg.name,
        approximatePriceCrc: dg.approximate_price_crc,
        changeType: 'deleted',
        timestamp: dg.deleted_at || dg.updated_at,
      });
    }
  } else {
    const prevMap = savedState.snapshotById || {};
    const lastAckMs = new Date(savedState.lastAckAt).getTime();

    for (const g of allCurrent) {
      const prev = prevMap[g.id];
      const updatedMs = new Date(
        g.deleted_at || g.updated_at || g.created_at
      ).getTime();

      if (!prev) {
        if (g.status === 'deleted') {
          alerts.push({
            id: `${g.id}_deleted_${g.updated_at}`,
            giftId: g.id,
            giftName: g.name,
            approximatePriceCrc: g.approximate_price_crc,
            changeType: 'deleted',
            timestamp: g.deleted_at || g.updated_at,
          });
        } else {
          alerts.push({
            id: `${g.id}_added_${g.created_at}`,
            giftId: g.id,
            giftName: g.name,
            approximatePriceCrc: g.approximate_price_crc,
            changeType: 'added',
            timestamp: g.created_at,
          });
        }
      } else {
        // Existía antes en la instantánea del obsequiador: verificar si cambió estado, nombre, precio o updated_at
        if (prev.status === 'active' && g.status === 'deleted') {
          alerts.push({
            id: `${g.id}_deleted_${g.updated_at}`,
            giftId: g.id,
            giftName: g.name,
            approximatePriceCrc: g.approximate_price_crc,
            changeType: 'deleted',
            timestamp: g.deleted_at || g.updated_at,
          });
        } else if (
          g.status === 'active' &&
          (prev.updated_at !== g.updated_at ||
            prev.name !== g.name ||
            prev.approximate_price_crc !== g.approximate_price_crc ||
            prev.status === 'deleted') &&
          updatedMs > lastAckMs
        ) {
          alerts.push({
            id: `${g.id}_modified_${g.updated_at}`,
            giftId: g.id,
            giftName: g.name,
            approximatePriceCrc: g.approximate_price_crc,
            changeType: prev.status === 'deleted' ? 'added' : 'modified',
            timestamp: g.updated_at,
          });
        }
      }
    }

    // Si algún regalo que antes estaba activo desapareció por completo
    const currentIdSet = new Set(allCurrent.map((item) => item.id));
    for (const prevItem of Object.values(prevMap)) {
      if (prevItem.status === 'active' && !currentIdSet.has(prevItem.id)) {
        alerts.push({
          id: `${prevItem.id}_removed`,
          giftId: prevItem.id,
          giftName: prevItem.name,
          approximatePriceCrc: prevItem.approximate_price_crc,
          changeType: 'deleted',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  return alerts.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/**
 * Guarda la instantánea actual como "Ya vista" por el obsequiador para que el
 * pop-up no vuelva a repetirse hasta que su persona asignada haga otro cambio.
 */
export function acknowledgeRecipientWishlistChanges(params: {
  eventId: string;
  giverMemberId: string;
  receiverMemberId: string;
  activeGifts: GiftItem[];
  deletedGifts: GiftItem[];
}): void {
  const {
    eventId,
    giverMemberId,
    receiverMemberId,
    activeGifts,
    deletedGifts,
  } = params;

  const key = getStorageKey(eventId, giverMemberId, receiverMemberId);
  const snapshotById: Record<string, StoredGiftSnapshotItem> = {};

  for (const g of [...activeGifts, ...deletedGifts]) {
    snapshotById[g.id] = {
      id: g.id,
      name: g.name,
      approximate_price_crc: g.approximate_price_crc,
      status: g.status,
      updated_at: g.updated_at,
    };
  }

  const state: StoredGiverWatchState = {
    lastAckAt: new Date().toISOString(),
    snapshotById,
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignorar
  }
}

interface RecipientUpdatesPopupModalProps {
  isOpen: boolean;
  recipientMember: EventMember;
  alerts: RecipientGiftChangeAlert[];
  onDismissOnly: () => void;
  onGoToRecipientWishlist: () => void;
}

export const RecipientUpdatesPopupModal: React.FC<
  RecipientUpdatesPopupModalProps
> = ({
  isOpen,
  recipientMember,
  alerts,
  onDismissOnly,
  onGoToRecipientWishlist,
}) => {
  if (!isOpen || alerts.length === 0) return null;

  const addedCount = alerts.filter((a) => a.changeType === 'added').length;
  const modifiedCount = alerts.filter((a) => a.changeType === 'modified').length;
  const deletedCount = alerts.filter((a) => a.changeType === 'deleted').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipient-popup-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl sm:rounded-3xl glass-modal text-[#F4F6F5] overflow-hidden my-auto max-h-[calc(100dvh-1.25rem)] flex flex-col">
        {/* Encabezado festivo confidencial */}
        <div className="bg-gradient-to-r from-emerald-950/80 via-[#0D1E18]/90 to-[#2B0E11]/80 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#9E1B1E]/80 border border-[#D4AF37]/60 flex items-center justify-center shrink-0 shadow-lg">
              <BellRing className="w-5 h-5 text-[#F3D98B] animate-bounce" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#D4AF37]">
                <Sparkles className="w-3 h-3" />
                <span>Aviso Confidencial para Ti (Obsequiador)</span>
              </div>
              <h3
                id="recipient-popup-title"
                className="text-lg sm:text-xl font-bold text-white leading-snug"
              >
                ¡Novedades en la lista de tu Amigo Secreto!
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismissOnly}
            aria-label="Cerrar notificación"
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo del Pop-up */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
            <span className="text-3xl shrink-0">
              {recipientMember.avatar_emoji}
            </span>
            <div className="text-xs text-slate-200 leading-relaxed">
              La persona a quien te corresponde regalarle (
              <strong className="text-[#F3D98B] text-sm">
                {recipientMember.display_name}
              </strong>
              ) realizó movimientos en su lista de deseos:
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {addedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-bold text-[11px]">
                    +{addedCount} agregado(s)
                  </span>
                )}
                {modifiedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 font-bold text-[11px]">
                    ✎ {modifiedCount} modificado(s)
                  </span>
                )}
                {deletedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-400/30 text-red-300 font-bold text-[11px]">
                    −{deletedCount} eliminado(s)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Detalle de los regalos agregados, modificados o eliminados */}
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {alerts.map((alert) => {
              const badge = {
                added: {
                  label: 'Nuevo regalo agregado',
                  icon: PlusCircle,
                  classes:
                    'bg-emerald-500/10 border-emerald-400/25 text-emerald-100',
                  pillClasses: 'bg-emerald-600 text-white',
                },
                modified: {
                  label: 'Regalo modificado',
                  icon: Edit3,
                  classes: 'bg-amber-500/10 border-amber-400/25 text-amber-100',
                  pillClasses: 'bg-amber-600 text-white',
                },
                deleted: {
                  label: 'Eliminado de su lista',
                  icon: Trash2,
                  classes: 'bg-red-500/10 border-red-400/25 text-red-100',
                  pillClasses: 'bg-[#9E1B1E] text-white',
                },
              }[alert.changeType];

              const Icon = badge.icon;

              return (
                <div
                  key={alert.id}
                  className={`p-3 rounded-2xl border flex items-start justify-between gap-3 ${badge.classes}`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${badge.pillClasses}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatCostaRicaDateTime(alert.timestamp)}
                        </span>
                      </div>
                      <p
                        className={`font-bold text-sm mt-1 break-words text-white ${
                          alert.changeType === 'deleted' ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {alert.giftName}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-extrabold shrink-0 bg-black/35 text-[#F3D98B] px-2.5 py-1 rounded-xl border border-white/10">
                    {formatCRC(alert.approximatePriceCrc)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Botones de acción del Pop-up */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onDismissOnly}
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Entendido, ver después
            </button>
            <button
              type="button"
              onClick={onGoToRecipientWishlist}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold shadow-lg transition-colors cursor-pointer"
            >
              <Gift className="w-4 h-4" />
              <span>Ver lista de {recipientMember.display_name} ahora</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
