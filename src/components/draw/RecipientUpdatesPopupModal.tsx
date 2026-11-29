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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fadeIn"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#FBF8F3] border-2 border-[#D4AF37] shadow-2xl overflow-hidden">
        {/* Encabezado festivo confidencial */}
        <div className="bg-gradient-to-r from-[#0F2D1E] via-[#173D2B] to-[#0F2D1E] text-white px-5 sm:px-6 py-4 border-b border-[#D4AF37]/40 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#9E1B1E] border border-[#D4AF37] flex items-center justify-center shrink-0 shadow-md">
              <BellRing className="w-5 h-5 text-[#FEF08A] animate-bounce" />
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
            className="p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo del Pop-up */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#F3EDE2] border border-[#D4AF37]/45 flex items-center gap-3">
            <span className="text-3xl shrink-0">
              {recipientMember.avatar_emoji}
            </span>
            <div className="text-xs text-[#1A2E22] leading-relaxed">
              La persona a quien te corresponde regalarle (
              <strong className="text-[#9E1B1E] text-sm">
                {recipientMember.display_name}
              </strong>
              ) realizó movimientos en su lista de deseos:
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {addedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold text-[11px]">
                    +{addedCount} agregado(s)
                  </span>
                )}
                {modifiedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px]">
                    ✎ {modifiedCount} modificado(s)
                  </span>
                )}
                {deletedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-900 font-bold text-[11px]">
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
                    'bg-emerald-50 border-emerald-200 text-emerald-900',
                  pillClasses: 'bg-emerald-700 text-white',
                },
                modified: {
                  label: 'Regalo modificado',
                  icon: Edit3,
                  classes: 'bg-amber-50 border-amber-200 text-amber-950',
                  pillClasses: 'bg-amber-600 text-white',
                },
                deleted: {
                  label: 'Eliminado de su lista',
                  icon: Trash2,
                  classes: 'bg-red-50 border-red-200 text-red-950',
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
                        <span className="text-[11px] opacity-75">
                          {formatCostaRicaDateTime(alert.timestamp)}
                        </span>
                      </div>
                      <p
                        className={`font-bold text-sm mt-1 break-words ${
                          alert.changeType === 'deleted' ? 'line-through' : ''
                        }`}
                      >
                        {alert.giftName}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-extrabold shrink-0 bg-white/80 px-2.5 py-1 rounded-xl border border-black/10">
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
              className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              Entendido, ver después
            </button>
            <button
              type="button"
              onClick={onGoToRecipientWishlist}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2D1E] hover:bg-[#173D2B] text-[#FEF08A] text-xs font-extrabold shadow-md border border-[#D4AF37] transition-colors cursor-pointer"
            >
              <Gift className="w-4 h-4 text-[#D4AF37]" />
              <span>Ver lista de {recipientMember.display_name} ahora</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
