// =============================================================================
// DASHBOARD DEL PARTICIPANTE (SECCIONES 6, 7, 10 Y 17)
// Incluye:
// - Saludo personalizado con nombre del participante y nombre del evento.
// - Cuenta regresiva para la actividad (zona horaria America/Costa_Rica).
// - Acceso y gestión completa de Mi Lista de Deseos + Papelera de recuperación.
// - Ordenamiento por precio (CRC) y prioridad + indicador de exceso de presupuesto.
// - Configuración de privacidad en tiempo real ("Permitir que todos los participantes vean mi lista de deseos").
// - Tarjeta confidencial de la persona a quien debo regalar (oculta hasta ejecutarse el sorteo) + acceso a su lista.
// - Explorador de listas públicas familiares autorizadas por RLS.
// - Cambio de PIN personal desde el perfil.
// =============================================================================

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Eye,
  EyeOff,
  Gift,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  EventMember,
  GiftItem,
  GiftPriority,
  MyDrawRecipientView,
  RecipientGiftChangeAlert,
} from '../types/database';
import { useAuthPin } from '../contexts/AuthPinContext';
import { useToast } from '../contexts/ToastContext';
import { relationalStore } from '../services/relationalStore';
import { EventCountdownBanner } from '../components/common/EventCountdownBanner';
import { GiftCard, GiftFormModal } from '../components/gifts/GiftCardAndModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  acknowledgeRecipientWishlistChanges,
  detectRecipientWishlistChanges,
  RecipientUpdatesPopupModal,
} from '../components/draw/RecipientUpdatesPopupModal';
import { formatCostaRicaDateTime, formatCRC } from '../utils/formatters';

export type ParticipantTab =
  | 'overview'
  | 'my-wishlist'
  | 'my-recipient'
  | 'family-lists'
  | 'my-security';

interface ParticipantDashboardViewProps {
  activeTab: ParticipantTab;
  onChangeTab: (tab: ParticipantTab) => void;
}

const PRIORITY_WEIGHT: Record<GiftPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export const ParticipantDashboardView: React.FC<
  ParticipantDashboardViewProps
> = ({ activeTab, onChangeTab }) => {
  const { session, activeEvent } = useAuthPin();
  const { notify } = useToast();

  const [myGifts, setMyGifts] = useState<GiftItem[]>([]);
  const [myDeletedGifts, setMyDeletedGifts] = useState<GiftItem[]>([]);
  const [allowAllParticipantsView, setAllowAllParticipantsView] =
    useState(false);
  const [myRecipientView, setMyRecipientView] =
    useState<MyDrawRecipientView | null>(null);
  const [isRecipientCardRevealed, setIsRecipientCardRevealed] = useState(false);

  // Pop-up de notificación para el Obsequiador cuando su Amigo Secreto asignado agrega/modifica/elimina regalos
  const [recipientChangeAlerts, setRecipientChangeAlerts] = useState<
    RecipientGiftChangeAlert[]
  >([]);
  const [isRecipientPopupOpen, setIsRecipientPopupOpen] = useState(false);

  const [familyLists, setFamilyLists] = useState<
    Array<{
      member: EventMember;
      allowAllParticipantsView: boolean;
      canView: boolean;
      accessReason:
        | 'owner'
        | 'public_opt_in'
        | 'assigned_recipient'
        | 'admin'
        | 'private';
      gifts: GiftItem[];
    }>
  >([]);

  const [sortBy, setSortBy] = useState<
    'priority-desc' | 'price-asc' | 'price-desc' | 'recent'
  >('priority-desc');
  const [showTrashSubtab, setShowTrashSubtab] = useState(false);

  // Modal de creación/edición de regalo
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [editingGift, setEditingGift] = useState<GiftItem | null>(null);
  const [giftToDelete, setGiftToDelete] = useState<GiftItem | null>(null);

  // Cambio de PIN desde el perfil
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmNewPinInput, setConfirmNewPinInput] = useState('');
  const [isChangingPin, setIsChangingPin] = useState(false);

  const loadParticipantData = useCallback(async () => {
    if (!session?.sessionToken) return;
    try {
      const [wishlistData, recipientData, visibleLists] = await Promise.all([
        relationalStore.getMyWishlistAndPrivacy(session.sessionToken),
        relationalStore.getMyAssignedRecipient(session.sessionToken),
        relationalStore.listVisibleWishlistsInEvent(session.sessionToken),
      ]);

      setMyGifts(wishlistData.gifts);
      setMyDeletedGifts(wishlistData.deletedGifts);
      setAllowAllParticipantsView(wishlistData.allowAllParticipantsView);
      setMyRecipientView(recipientData);
      setFamilyLists(visibleLists);

      // Si el usuario tiene una persona asignada (él es el obsequiador), verificar si hay regalos nuevos/modificados/eliminados
      if (recipientData && activeEvent) {
        const changes = detectRecipientWishlistChanges({
          eventId: activeEvent.id,
          giverMemberId: session.memberId,
          receiverMemberId: recipientData.recipientMember.id,
          activeGifts: recipientData.recipientGifts,
          deletedGifts: recipientData.recipientDeletedGifts ?? [],
        });

        if (changes.length > 0) {
          setRecipientChangeAlerts(changes);
          setIsRecipientPopupOpen(true);
          // Registrar inmediatamente como notificado para que sea un aviso de una sola vez
          // y no vuelva a salir en próximos inicios de sesión si no hay cambios nuevos.
          acknowledgeRecipientWishlistChanges({
            eventId: activeEvent.id,
            giverMemberId: session.memberId,
            receiverMemberId: recipientData.recipientMember.id,
            activeGifts: recipientData.recipientGifts,
            deletedGifts: recipientData.recipientDeletedGifts ?? [],
          });
        }
      }
    } catch (err) {
      notify({
        type: 'error',
        title: 'Error al sincronizar tus datos',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  }, [activeEvent, notify, session?.memberId, session?.sessionToken]);

  useEffect(() => {
    void loadParticipantData();
  }, [loadParticipantData]);

  const sortedMyGifts = useMemo(() => {
    const copy = [...myGifts];
    if (sortBy === 'priority-desc') {
      return copy.sort(
        (a, b) =>
          PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
          a.approximate_price_crc - b.approximate_price_crc
      );
    }
    if (sortBy === 'price-asc') {
      return copy.sort(
        (a, b) => a.approximate_price_crc - b.approximate_price_crc
      );
    }
    if (sortBy === 'price-desc') {
      return copy.sort(
        (a, b) => b.approximate_price_crc - a.approximate_price_crc
      );
    }
    return copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [myGifts, sortBy]);

  const sortedRecipientGifts = useMemo(() => {
    if (!myRecipientView) return [];
    const copy = [...myRecipientView.recipientGifts];
    if (sortBy === 'priority-desc') {
      return copy.sort(
        (a, b) =>
          PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
          a.approximate_price_crc - b.approximate_price_crc
      );
    }
    if (sortBy === 'price-asc') {
      return copy.sort(
        (a, b) => a.approximate_price_crc - b.approximate_price_crc
      );
    }
    if (sortBy === 'price-desc') {
      return copy.sort(
        (a, b) => b.approximate_price_crc - a.approximate_price_crc
      );
    }
    return copy;
  }, [myRecipientView, sortBy]);

  if (!session || !activeEvent) return null;

  const handleTogglePrivacy = async (nextChecked: boolean) => {
    try {
      await relationalStore.updateMyListPrivacy(
        session.sessionToken,
        nextChecked
      );
      setAllowAllParticipantsView(nextChecked);
      await loadParticipantData();
      notify({
        type: 'success',
        title: nextChecked
          ? 'Tu lista ahora es visible para todos los participantes del evento'
          : 'Tu lista ahora es privada (solo visible para quien te regala y administradores)',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo actualizar tu privacidad',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  };

  const handleSaveGift = async (payload: {
    name: string;
    approximate_price_crc: number;
    store_name?: string | null;
    image_url?: string | null;
    image_storage_path?: string | null;
    product_url?: string | null;
    description?: string | null;
    priority: GiftPriority;
  }) => {
    if (editingGift) {
      await relationalStore.updateGift(
        session.sessionToken,
        editingGift.id,
        payload
      );
      notify({
        type: 'success',
        title: 'Regalo actualizado',
        description: `"${payload.name}" se actualizó en tu lista de deseos.`,
      });
    } else {
      await relationalStore.createGift(session.sessionToken, payload);
      notify({
        type: 'success',
        title: '¡Deseo agregado a tu lista!',
        description: `"${payload.name}" ya está disponible en tu lista.`,
      });
    }
    setEditingGift(null);
    await loadParticipantData();
  };

  const handleConfirmDeleteGift = async () => {
    if (!giftToDelete) return;
    try {
      await relationalStore.softDeleteGift(
        session.sessionToken,
        giftToDelete.id
      );
      notify({
        type: 'info',
        title: 'Regalo movido a la papelera',
        description: `Puedes recuperar "${giftToDelete.name}" desde la papelera cuando lo necesites.`,
      });
      setGiftToDelete(null);
      await loadParticipantData();
    } catch (err) {
      notify({
        type: 'error',
        title: 'Error al eliminar regalo',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  };

  const handleRestoreGift = async (gift: GiftItem) => {
    try {
      await relationalStore.restoreGift(session.sessionToken, gift.id);
      notify({
        type: 'success',
        title: 'Regalo recuperado',
        description: `"${gift.name}" volvió a tu lista activa.`,
      });
      await loadParticipantData();
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo recuperar el regalo',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  };

  const handleShareViaWhatsApp = () => {
    const lines = myGifts.map(
      (g, idx) =>
        `${idx + 1}. ${g.name} (${formatCRC(g.approximate_price_crc)})${
          g.store_name ? ` - ${g.store_name}` : ''
        }`
    );
    const text = `🎄 *Mi Lista de Deseos - ${activeEvent.name}*\nParticipante: ${
      session.displayName
    }\nPresupuesto sugerido: ${formatCRC(
      activeEvent.recommended_budget_crc
    )}\n\n${
      lines.length > 0
        ? lines.join('\n')
        : 'Aún estoy preparando mis opciones.'
    }`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleChangeOwnPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsChangingPin(true);
    try {
      const res = await relationalStore.changeOwnPin(
        session.sessionToken,
        currentPinInput,
        newPinInput,
        confirmNewPinInput
      );
      notify({
        type: 'success',
        title: 'PIN actualizado',
        description: res.message,
      });
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmNewPinInput('');
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo cambiar el PIN',
        description:
          err instanceof Error ? err.message : 'Verifica tu PIN actual.',
      });
    } finally {
      setIsChangingPin(false);
    }
  };

  const wishlistStatusLabel =
    myGifts.length === 0
      ? 'Sin regalos aún'
      : myGifts.length < 3
      ? 'En progreso (te sugerimos al menos 3 opciones)'
      : 'Lista completa y lista para el intercambio';

  return (
    <div className="space-y-6">
      {/* 1. VISTA RESUMEN BENTO GRID DEL PARTICIPANTE */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Bento Tile 1 (Ancho): Saludo y Acciones Rápidas */}
          <div className="md:col-span-6 lg:col-span-7 rounded-3xl glass-panel p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#173D2B] to-[#0B1F16] text-3xl flex items-center justify-center border border-[#D4AF37]/50 shadow-lg shrink-0">
                {session.avatarEmoji}
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="truncate">Panel Personal · {activeEvent.name}</span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
                  ¡Hola, {session.displayName}!
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Presupuesto sugerido:{' '}
                  <strong className="text-[#F3D98B]">
                    {formatCRC(activeEvent.recommended_budget_crc)}
                  </strong>{' '}
                  · Máximo {activeEvent.max_gifts_per_member} opciones por lista.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingGift(null);
                  setIsGiftModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#9E1B1E] hover:bg-[#B91C1C] border border-red-400/30 text-white text-xs sm:text-sm font-bold shadow-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar Regalo</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('my-wishlist')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>Ver Mi Lista ({myGifts.length})</span>
              </button>
            </div>
          </div>

          {/* Bento Tile 2: Cuenta Regresiva */}
          <div className="md:col-span-6 lg:col-span-5">
            <EventCountdownBanner
              eventName={activeEvent.name}
              eventDate={activeEvent.event_date}
              giftDeadline={activeEvent.gift_deadline}
            />
          </div>

          {/* Bento Tile 3: Estado de mi lista */}
          <div className="md:col-span-3 lg:col-span-4 rounded-3xl glass-panel p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                  Mi Lista de Deseos
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#F3D98B] text-xs font-extrabold">
                  {myGifts.length} / {activeEvent.max_gifts_per_member}
                </span>
              </div>
              <div className="text-3xl font-extrabold text-white">
                {myGifts.length}{' '}
                <span className="text-sm font-semibold text-slate-400">
                  {myGifts.length === 1 ? 'regalo registrado' : 'regalos registrados'}
                </span>
              </div>
              {/* Barra de progreso visual */}
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-emerald-400 transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((myGifts.length / Math.max(1, activeEvent.max_gifts_per_member)) * 100)
                    )}%`,
                  }}
                />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Estado: <strong className="text-slate-200">{wishlistStatusLabel}</strong>
              </p>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onChangeTab('my-wishlist')}
                className="text-xs font-bold text-[#F3D98B] hover:underline cursor-pointer"
              >
                Administrar mis deseos →
              </button>
              {myDeletedGifts.length > 0 && (
                <span className="text-[11px] text-slate-400">
                  {myDeletedGifts.length} en papelera
                </span>
              )}
            </div>
          </div>

          {/* Bento Tile 4: Interruptor de Privacidad de la Lista */}
          <div className="md:col-span-3 lg:col-span-4 rounded-3xl glass-panel p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                  Privacidad de Mi Lista
                </span>
                {allowAllParticipantsView ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold">
                    <Globe className="w-3 h-3" />
                    Visible al grupo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-slate-200 text-[11px] font-bold">
                    <Lock className="w-3 h-3 text-[#D4AF37]" />
                    Privada
                  </span>
                )}
              </div>

              <label className="flex items-start gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 hover:border-[#D4AF37]/40 cursor-pointer select-none transition-colors">
                <input
                  type="checkbox"
                  checked={allowAllParticipantsView}
                  onChange={(e) => void handleTogglePrivacy(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
                />
                <span className="text-xs font-bold text-white leading-snug">
                  Permitir que todos los participantes vean mi lista de deseos
                </span>
              </label>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                {allowAllParticipantsView
                  ? 'ACTIVADO: Todos los participantes pueden consultar tus opciones.'
                  : 'DESACTIVADO: Solo tú y la persona que te regala en el sorteo la ven.'}
              </p>
            </div>

            <div className="pt-2 border-t border-white/10 text-[11px] text-emerald-300/80 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Solo tú puedes editar o borrar tus regalos</span>
            </div>
          </div>

          {/* Bento Tile 5: Persona a quien debo regalar */}
          {myRecipientView ? (
            <div className="md:col-span-6 lg:col-span-4 rounded-3xl bg-gradient-to-br from-[#6B1012]/90 via-[#420A0B]/95 to-[#160809]/95 backdrop-blur-xl text-white border border-[#D4AF37]/60 p-5 sm:p-6 shadow-xl flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#F3D98B]">
                    🎁 Sorteo Realizado
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsRecipientCardRevealed((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/40 hover:bg-black/60 border border-white/15 text-xs font-bold text-[#F3D98B] cursor-pointer"
                  >
                    {isRecipientCardRevealed ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Ocultar</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Revelar nombre</span>
                      </>
                    )}
                  </button>
                </div>

                {isRecipientCardRevealed ? (
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-[#D4AF37]/50 flex items-center gap-3">
                    <span className="text-3xl">
                      {myRecipientView.recipientMember.avatar_emoji}
                    </span>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#F3D98B]">
                        Te corresponde regalarle a:
                      </p>
                      <p className="text-xl font-extrabold text-white">
                        {myRecipientView.recipientMember.display_name}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 text-center py-5">
                    <p className="text-xs font-semibold text-[#F3D98B]">
                      Asignación confidencial lista
                    </p>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Cuida que nadie mire tu pantalla y toca &ldquo;Revelar nombre&rdquo;.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsRecipientCardRevealed(true);
                  onChangeTab('my-recipient');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold transition-colors shadow-lg cursor-pointer"
              >
                Ver su lista ({myRecipientView.recipientGifts.length} opciones) →
              </button>
            </div>
          ) : (
            <div className="md:col-span-6 lg:col-span-4 rounded-3xl glass-panel p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D4AF37]">
                  Sorteo de Amigo Secreto
                </span>
                <h3 className="text-lg font-bold text-white">
                  Sorteo pendiente de ejecución
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Tu asignación secreta permanecerá oculta hasta que el administrador
                  ejecute el sorteo del evento.
                </p>
              </div>
              <div className="text-[11px] font-semibold text-[#F3D98B] pt-2 border-t border-white/10">
                Completa tu lista mientras inicia el sorteo.
              </div>
            </div>
          )}

          {/* Bento Tile 6 (Ancho completo): Vista previa de Mis Regalos */}
          <div className="md:col-span-6 lg:col-span-12 rounded-3xl glass-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-white">
                  Mis Opciones de Regalo Registradas
                </h3>
                <p className="text-xs text-slate-400">
                  Agrega detalles claros, precios aproximados en colones y tiendas donde se consiguen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingGift(null);
                  setIsGiftModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[#F3D98B] text-xs font-bold self-start sm:self-auto cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo regalo</span>
              </button>
            </div>

            {sortedMyGifts.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white/5 border border-dashed border-[#D4AF37]/40 text-center space-y-3">
                <div className="text-4xl">🎁</div>
                <h4 className="text-base font-bold text-white">
                  Todavía no has registrado opciones en tu lista de deseos
                </h4>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Registra tus ideas de regalo dentro del presupuesto sugerido
                  de {formatCRC(activeEvent.recommended_budget_crc)}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGift(null);
                    setIsGiftModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#070D0B] text-xs font-extrabold shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registrar mi primer regalo</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedMyGifts.map((gift) => (
                  <GiftCard
                    key={gift.id}
                    gift={gift}
                    recommendedBudgetCrc={activeEvent.recommended_budget_crc}
                    canManage
                    onEdit={(g) => {
                      setEditingGift(g);
                      setIsGiftModalOpen(true);
                    }}
                    onDelete={(g) => setGiftToDelete(g)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. PESTAÑA: MI LISTA DE DESEOS COMPLETA Y PAPELERA */}
      {activeTab === 'my-wishlist' && (
        <div className="space-y-5">
          <div className="rounded-3xl glass-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-white">
                  Mi Lista de Deseos ({myGifts.length} /{' '}
                  {activeEvent.max_gifts_per_member})
                </h2>
                <p className="text-xs text-slate-300">
                  Presupuesto recomendado:{' '}
                  <strong className="text-[#F3D98B]">{formatCRC(activeEvent.recommended_budget_crc)}</strong>{' '}
                  · Los artículos que superen este monto mostrarán un indicador
                  preventivo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleShareViaWhatsApp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[#F3D98B] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartir por WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTrashSubtab((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    showTrashSubtab
                      ? 'bg-[#D4AF37] text-[#070D0B] border-[#D4AF37]'
                      : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Papelera ({myDeletedGifts.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingGift(null);
                    setIsGiftModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9E1B1E] hover:bg-[#B91C1C] border border-red-400/30 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar Regalo</span>
                </button>
              </div>
            </div>

            {/* Barra de privacidad y ordenamiento */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAllParticipantsView}
                  onChange={(e) => void handleTogglePrivacy(e.target.checked)}
                  className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
                />
                <span>
                  Permitir que todos los participantes vean mi lista de deseos
                </span>
              </label>

              <div className="flex items-center gap-2">
                <ArrowUpDown className="w-4 h-4 text-[#D4AF37]" />
                <label className="text-xs font-semibold text-slate-400">
                  Ordenar por:
                </label>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | 'priority-desc'
                        | 'price-asc'
                        | 'price-desc'
                        | 'recent'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs font-bold text-[#F3D98B]"
                >
                  <option value="priority-desc">Mayor Prioridad</option>
                  <option value="price-asc">Precio: Menor a Mayor (₡)</option>
                  <option value="price-desc">Precio: Mayor a Menor (₡)</option>
                  <option value="recent">Más recientes</option>
                </select>
              </div>
            </div>
          </div>

          {showTrashSubtab ? (
            <div className="rounded-3xl glass-panel p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Papelera de Mi Lista de Deseos
                  </h3>
                  <p className="text-xs text-slate-400">
                    Recupera cualquier regalo que hayas eliminado por error.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTrashSubtab(false)}
                  className="text-xs font-bold text-[#F3D98B] hover:underline cursor-pointer"
                >
                  Volver a mis regalos activos
                </button>
              </div>

              {myDeletedGifts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Tu papelera de regalos está vacía.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myDeletedGifts.map((gift) => (
                    <GiftCard
                      key={gift.id}
                      gift={gift}
                      recommendedBudgetCrc={activeEvent.recommended_budget_crc}
                      canManage
                      isTrashView
                      onRestore={(g) => void handleRestoreGift(g)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : sortedMyGifts.length === 0 ? (
            <div className="rounded-3xl glass-panel p-10 text-center space-y-3">
              <div className="text-4xl">🎄</div>
              <h3 className="text-lg font-bold text-white">
                Tu lista de deseos está vacía
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Haz clic en &ldquo;Agregar Regalo&rdquo; para registrar tus
                opciones con fotografía, precio en colones, prioridad y tienda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedMyGifts.map((gift) => (
                <GiftCard
                  key={gift.id}
                  gift={gift}
                  recommendedBudgetCrc={activeEvent.recommended_budget_crc}
                  canManage
                  onEdit={(g) => {
                    setEditingGift(g);
                    setIsGiftModalOpen(true);
                  }}
                  onDelete={(g) => setGiftToDelete(g)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. PESTAÑA: A QUIÉN DEBO REGALAR */}
      {activeTab === 'my-recipient' && (
        <div className="space-y-5">
          {!myRecipientView ? (
            <div className="rounded-3xl glass-panel p-10 text-center space-y-3">
              <div className="text-4xl">🔒</div>
              <h2 className="text-xl font-bold text-white">
                El sorteo aún no ha sido ejecutado
              </h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                En cuanto el administrador realice el sorteo del evento, podrás
                revelar aquí mismo a quién te corresponde regalar y consultar su
                lista de deseos.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-3xl glass-panel-gold text-white p-6 shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-black/40 border border-[#D4AF37] flex items-center justify-center text-3xl">
                      {myRecipientView.recipientMember.avatar_emoji}
                    </div>
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#D4AF37]">
                        Asignación Confidencial · Sorteo #
                        {myRecipientView.drawSession.version_number}
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-bold text-white">
                        Te toca regalarle a:{' '}
                        <span className="text-[#F3D98B]">
                          {myRecipientView.recipientMember.display_name}
                        </span>
                      </h2>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Sorteo ejecutado el{' '}
                        {formatCostaRicaDateTime(
                          myRecipientView.drawSession.executed_at
                        )}{' '}
                        · Presupuesto sugerido:{' '}
                        {formatCRC(activeEvent.recommended_budget_crc)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(
                          e.target.value as
                            | 'priority-desc'
                            | 'price-asc'
                            | 'price-desc'
                            | 'recent'
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-black/45 border border-[#D4AF37]/50 text-xs font-bold text-[#F3D98B]"
                    >
                      <option value="priority-desc">
                        Ordenar por Prioridad
                      </option>
                      <option value="price-asc">
                        Ordenar por Precio: Menor a Mayor
                      </option>
                      <option value="price-desc">
                        Ordenar por Precio: Mayor a Menor
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              {sortedRecipientGifts.length === 0 ? (
                <div className="rounded-3xl glass-panel p-10 text-center space-y-2">
                  <div className="text-4xl">🕯️</div>
                  <h3 className="text-lg font-bold text-white">
                    {myRecipientView.recipientMember.display_name} todavía no ha
                    agregado regalos a su lista
                  </h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Vuelve a revisar pronto; en cuanto registre sus deseos
                    aparecerán automáticamente aquí.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sortedRecipientGifts.map((gift) => (
                    <GiftCard
                      key={gift.id}
                      gift={gift}
                      recommendedBudgetCrc={activeEvent.recommended_budget_crc}
                      ownerDisplayName={
                        myRecipientView.recipientMember.display_name
                      }
                      canManage={false}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 4. PESTAÑA: LISTAS DE DESEOS DE LA FAMILIA */}
      {activeTab === 'family-lists' && (
        <div className="space-y-5">
          <div className="rounded-3xl glass-panel p-5 sm:p-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Users className="w-6 h-6 text-[#D4AF37]" />
              <span>Listas de Deseos del Evento</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Aquí puedes consultar las listas de los participantes que
              activaron{' '}
              <strong className="text-[#F3D98B]">
                &ldquo;Permitir que todos los participantes vean mi lista de
                deseos&rdquo;
              </strong>{' '}
              y la lista de la persona que te corresponde en el sorteo. Las
              demás listas se mantienen privadas.
            </p>
          </div>

          <div className="space-y-5">
            {familyLists.map((entry) => (
              <div
                key={entry.member.id}
                className="rounded-3xl glass-panel p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-2xl">
                      {entry.member.avatar_emoji}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-white">
                        {entry.member.display_name}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {entry.accessReason === 'owner' && 'Tu propia lista'}
                        {entry.accessReason === 'assigned_recipient' &&
                          '🎁 Persona asignada a ti en el sorteo'}
                        {entry.accessReason === 'public_opt_in' &&
                          '🌐 Lista compartida públicamente con el evento'}
                        {entry.accessReason === 'admin' &&
                          '🛡️ Visible por tu rol de Administrador'}
                        {entry.accessReason === 'private' &&
                          '🔒 Lista privada (solo visible para su amigo secreto)'}
                      </p>
                    </div>
                  </div>

                  {entry.canView ? (
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-xs font-bold self-start sm:self-auto">
                      {entry.gifts.length} opciones visibles
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-slate-300 text-xs font-bold self-start sm:self-auto flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Privada
                    </span>
                  )}
                </div>

                {!entry.canView ? (
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-300 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span>
                      {entry.member.display_name} mantiene su lista configurada
                      como privada únicamente para la persona que le regala.
                    </span>
                  </div>
                ) : entry.gifts.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-white/5 border border-dashed border-white/20 text-xs text-slate-400">
                    Todavía no ha registrado artículos en su lista de deseos.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {entry.gifts.map((gift) => (
                      <GiftCard
                        key={gift.id}
                        gift={gift}
                        recommendedBudgetCrc={
                          activeEvent.recommended_budget_crc
                        }
                        canManage={false}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. PESTAÑA: MI PERFIL Y SEGURIDAD DEL PIN */}
      {activeTab === 'my-security' && (
        <div className="max-w-xl mx-auto rounded-3xl glass-panel p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3D98B]">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                Mi Perfil y Cambio de PIN
              </h2>
              <p className="text-xs text-slate-400">
                Actualiza tu PIN personal de 6 dígitos cuando lo necesites.
              </p>
            </div>
          </div>

          <form onSubmit={handleChangeOwnPin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                PIN actual (6 dígitos) *
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                pattern="[0-9]{6}"
                required
                value={currentPinInput}
                onChange={(e) =>
                  setCurrentPinInput(e.target.value.replace(/\D/g, ''))
                }
                placeholder="••••••"
                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-base tracking-widest font-bold text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                  Nuevo PIN (6 dígitos) *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                  value={newPinInput}
                  onChange={(e) =>
                    setNewPinInput(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="••••••"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-base tracking-widest font-bold text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                  Confirmar nuevo PIN *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                  value={confirmNewPinInput}
                  onChange={(e) =>
                    setConfirmNewPinInput(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="••••••"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-base tracking-widest font-bold text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isChangingPin}
              className="px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold shadow-lg disabled:opacity-50 cursor-pointer"
            >
              {isChangingPin ? 'Actualizando PIN...' : 'Actualizar mi PIN'}
            </button>
          </form>
        </div>
      )}

      {/* Modal para Agregar / Editar Regalo */}
      <GiftFormModal
        isOpen={isGiftModalOpen}
        eventId={activeEvent.id}
        recommendedBudgetCrc={activeEvent.recommended_budget_crc}
        initialGift={editingGift}
        onClose={() => {
          setIsGiftModalOpen(false);
          setEditingGift(null);
        }}
        onSave={handleSaveGift}
      />

      {/* Diálogo de confirmación antes de enviar un regalo a la papelera */}
      <ConfirmDialog
        isOpen={Boolean(giftToDelete)}
        title="¿Mover regalo a la papelera?"
        description={`El artículo "${
          giftToDelete?.name ?? ''
        }" dejará de mostrarse en tu lista activa, pero podrás recuperarlo en cualquier momento desde la Papelera.`}
        confirmLabel="Mover a la papelera"
        variant="danger"
        onCancel={() => setGiftToDelete(null)}
        onConfirm={() => void handleConfirmDeleteGift()}
      />

      {/* Pop-up automático de notificación para el Obsequiador sobre cambios en la lista de su persona asignada */}
      {myRecipientView && (
        <RecipientUpdatesPopupModal
          isOpen={isRecipientPopupOpen}
          recipientMember={myRecipientView.recipientMember}
          alerts={recipientChangeAlerts}
          onDismissOnly={() => {
            acknowledgeRecipientWishlistChanges({
              eventId: activeEvent.id,
              giverMemberId: session.memberId,
              receiverMemberId: myRecipientView.recipientMember.id,
              activeGifts: myRecipientView.recipientGifts,
              deletedGifts: myRecipientView.recipientDeletedGifts ?? [],
            });
            setIsRecipientPopupOpen(false);
          }}
          onGoToRecipientWishlist={() => {
            acknowledgeRecipientWishlistChanges({
              eventId: activeEvent.id,
              giverMemberId: session.memberId,
              receiverMemberId: myRecipientView.recipientMember.id,
              activeGifts: myRecipientView.recipientGifts,
              deletedGifts: myRecipientView.recipientDeletedGifts ?? [],
            });
            setIsRecipientPopupOpen(false);
            setIsRecipientCardRevealed(true);
            onChangeTab('my-recipient');
          }}
        />
      )}
    </div>
  );
};
