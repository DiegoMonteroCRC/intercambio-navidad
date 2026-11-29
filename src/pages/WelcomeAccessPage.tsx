// =============================================================================
// PANTALLA INICIAL Y DESBLOQUEO MEDIANTE PIN (SECCIÓN 3)
// 1. Muestra la identidad visual de Navidad Familiar.
// 2. Muestra los eventos disponibles (multievento: Navidad 2026, 2027, histórico).
// 3. El usuario selecciona el evento al que desea ingresar.
// 4. Muestra la lista de participantes registrados en ese evento.
// 5. El usuario selecciona su nombre y el sistema verifica si ya tiene PIN.
// 6. Permite crear un nuevo evento familiar directamente desde la portada.
// =============================================================================

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Cloud,
  Gift,
  KeyRound,
  Lock,
  PlusCircle,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DrawMode,
  EventStatus,
  FamilyEvent,
  PublicRosterMember,
} from '../types/database';
import { relationalStore } from '../services/relationalStore';
import { formatCostaRicaDate, formatCRC } from '../utils/formatters';
import { SmartphonePinPad } from '../components/auth/SmartphonePinPad';
import { EventCountdownBanner } from '../components/common/EventCountdownBanner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuthPin } from '../contexts/AuthPinContext';
import { useToast } from '../contexts/ToastContext';
import {
  configureRuntimeSupabase,
  getCloudConnectionConfig,
} from '../lib/supabase';

const STATUS_BADGE: Record<
  EventStatus,
  { label: string; classes: string }
> = {
  active: {
    label: 'Evento Activo',
    classes: 'bg-[#173D2B] text-[#FEF08A] border-[#D4AF37]/50',
  },
  draft: {
    label: 'En Preparación',
    classes: 'bg-[#D4AF37]/20 text-[#5E4300] border-[#D4AF37]',
  },
  closed: {
    label: 'Cerrado',
    classes: 'bg-[#9E1B1E]/15 text-[#9E1B1E] border-[#9E1B1E]/30',
  },
  archived: {
    label: 'Histórico Archivado',
    classes: 'bg-gray-200 text-gray-700 border-gray-300',
  },
};

const WELCOME_SELECTED_EVENT_ID_KEY = 'navidad_familiar_welcome_event_id_v1';
const WELCOME_SELECTED_MEMBER_ID_KEY = 'navidad_familiar_welcome_member_id_v1';

export const WelcomeAccessPage: React.FC = () => {
  const { setupPinFirstTime, unlockWithPin } = useAuthPin();
  const { notify } = useToast();

  const [events, setEvents] = useState<FamilyEvent[]>([]);
  const [selectedEvent, setSelectedEventState] = useState<FamilyEvent | null>(null);
  const [roster, setRoster] = useState<PublicRosterMember[]>([]);
  const [selectedMember, setSelectedMemberState] =
    useState<PublicRosterMember | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const setSelectedEvent = useCallback((ev: FamilyEvent | null) => {
    setSelectedEventState(ev);
    try {
      if (ev) {
        window.sessionStorage.setItem(WELCOME_SELECTED_EVENT_ID_KEY, ev.id);
      } else {
        window.sessionStorage.removeItem(WELCOME_SELECTED_EVENT_ID_KEY);
        window.sessionStorage.removeItem(WELCOME_SELECTED_MEMBER_ID_KEY);
      }
    } catch {
      // Ignorar
    }
  }, []);

  const setSelectedMember = useCallback((mem: PublicRosterMember | null) => {
    setSelectedMemberState(mem);
    try {
      if (mem) {
        window.sessionStorage.setItem(WELCOME_SELECTED_MEMBER_ID_KEY, mem.member_id);
      } else {
        window.sessionStorage.removeItem(WELCOME_SELECTED_MEMBER_ID_KEY);
      }
    } catch {
      // Ignorar
    }
  }, []);

  // Modal para crear un nuevo evento desde la pantalla inicial
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [newEventDesc, setNewEventDesc] = useState('');
  const [newEventDate, setNewEventDate] = useState('2026-12-24');
  const [newEventDeadline, setNewEventDeadline] = useState('2026-12-20');
  const [newEventBudget, setNewEventBudget] = useState('25000');
  const [newEventMaxGifts, setNewEventMaxGifts] = useState('8');
  const [newEventMode, setNewEventMode] = useState<DrawMode>('automatic');
  const [newEventAdminName, setNewEventAdminName] = useState('');
  const [copyFromEventId, setCopyFromEventId] = useState<string>('');

  // Modal de diagnóstico y conexión a Supabase Cloud
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [cloudCfg, setCloudCfg] = useState(() => getCloudConnectionConfig());
  const [supaUrlInput, setSupaUrlInput] = useState(cloudCfg.supabaseUrl);
  const [supaKeyInput, setSupaKeyInput] = useState(cloudCfg.supabaseAnonKey);

  // Confirmación para eliminar un evento desde la portada
  const [eventToDelete, setEventToDelete] = useState<FamilyEvent | null>(null);
  const [isDeletingEvent, setIsDeletingEvent] = useState(false);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await relationalStore.listEvents();
      setEvents(list);

      // Si el usuario dio Refresh (F5) mientras veía un evento o teclado PIN, restaurar dónde estaba
      try {
        const savedEventId = window.sessionStorage.getItem(WELCOME_SELECTED_EVENT_ID_KEY);
        if (savedEventId) {
          const foundEvent = list.find((e) => e.id === savedEventId);
          if (foundEvent) {
            setSelectedEventState(foundEvent);
            const members = await relationalStore.getPublicEventRoster(foundEvent.id);
            setRoster(members);
            const savedMemberId = window.sessionStorage.getItem(
              WELCOME_SELECTED_MEMBER_ID_KEY
            );
            if (savedMemberId) {
              const foundMember = members.find((m) => m.member_id === savedMemberId);
              if (foundMember) {
                setSelectedMemberState(foundMember);
              }
            }
          }
        }
      } catch {
        // Ignorar
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleSelectEvent = useCallback(async (ev: FamilyEvent) => {
    setSelectedEvent(ev);
    setSelectedMember(null);
    const members = await relationalStore.getPublicEventRoster(ev.id);
    setRoster(members);
  }, []);

  const handleCreateNewEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { event } = await relationalStore.createEvent(null, {
        name: newEventName,
        description:
          newEventDesc ||
          'Intercambio familiar de regalos y listas de deseos.',
        event_date: newEventDate,
        gift_deadline: `${newEventDeadline}T23:59:59-06:00`,
        recommended_budget_crc: Number(newEventBudget) || 25000,
        max_gifts_per_member: Number(newEventMaxGifts) || 8,
        status: 'active',
        draw_mode: newEventMode,
        visibility_public_lists_default: false,
        allow_admin_view_assignments: false,
        initialAdminName: newEventAdminName || 'Administrador Familiar',
        copyMembersFromEventId: copyFromEventId || null,
      });

      notify({
        type: 'success',
        title: 'Nuevo evento familiar creado',
        description: `Selecciona tu nombre en "${event.name}" para configurar tu PIN de 6 dígitos.`,
      });
      setShowCreateEventModal(false);
      setNewEventName('');
      setNewEventDesc('');
      await loadEvents();
      await handleSelectEvent(event);
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo crear el evento',
        description:
          err instanceof Error ? err.message : 'Verifica los datos ingresados.',
      });
    }
  };

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-hidden flex flex-col justify-between bg-[#FBF8F3] text-[#1A2E22]">
      {/* Encabezado de Identidad Visual Navidad Familiar */}
      <header className="relative bg-gradient-to-b from-[#0F2D1E] via-[#143826] to-[#0F2D1E] text-[#FBF8F3] border-b-2 border-[#D4AF37]/45 overflow-hidden">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-9 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-[#9E1B1E] border-2 border-[#D4AF37] flex items-center justify-center shadow-lg shrink-0">
                <Gift className="w-6 h-6 sm:w-7 sm:h-7 text-[#FEF08A]" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">Plataforma Familiar · Costa Rica</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                  Navidad Familiar
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setShowCloudModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-[#D4AF37]/35 text-[11px] sm:text-xs font-semibold text-[#F3EDE2] transition-colors cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>
                  {cloudCfg.isConfigured
                    ? 'Nube Conectada'
                    : 'Base de Datos'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowCreateEventModal(true)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C148] text-[#0F2D1E] text-[11px] sm:text-xs font-extrabold shadow-md transition-colors cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>Nuevo Evento</span>
              </button>
            </div>
          </div>

          <p className="mt-2.5 text-xs sm:text-sm text-[#F3EDE2]/85 max-w-2xl leading-relaxed">
            Selecciona el evento familiar, toca tu nombre y desbloquea tu panel
            personal con tu <strong>PIN de 6 dígitos</strong>.
          </p>
        </div>
      </header>

      {/* Contenido Principal: Paso 1 (Eventos) -> Paso 2 (Participantes) -> Paso 3 (Teclado PIN) */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8">
        {/* PASO 3: TECLADO NUMÉRICO TIPO SMARTPHONE */}
        {selectedEvent && selectedMember ? (
          <div className="py-2">
            <SmartphonePinPad
              member={selectedMember}
              eventName={selectedEvent.name}
              onBack={() => setSelectedMember(null)}
              onSetupPin={async (pin, confirmPin) => {
                const res = await setupPinFirstTime(
                  selectedMember.member_id,
                  pin,
                  confirmPin,
                  selectedEvent
                );
                if (res.success) {
                  notify({
                    type: 'success',
                    title: '¡PIN creado con éxito!',
                    description: res.message,
                  });
                }
                return res;
              }}
              onUnlockPin={async (pin) => {
                const res = await unlockWithPin(
                  selectedMember.member_id,
                  pin,
                  selectedEvent
                );
                if (res.success) {
                  notify({
                    type: 'success',
                    title: 'Sesión verificada',
                    description: res.message,
                  });
                }
                return res;
              }}
            />
          </div>
        ) : selectedEvent ? (
          /* PASO 2: SELECCIÓN DEL PARTICIPANTE EN EL EVENTO */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEvent(null);
                    setSelectedMember(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E1B1E] hover:text-[#0F2D1E] mb-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Volver a todos los eventos</span>
                </button>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2D1E]">
                  {selectedEvent.name}
                </h2>
                <p className="text-sm text-gray-600 mt-0.5">
                  {selectedEvent.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3.5 py-1.5 rounded-xl bg-[#0F2D1E] text-[#D4AF37] text-xs font-bold">
                  Presupuesto sugerido:{' '}
                  {formatCRC(selectedEvent.recommended_budget_crc)}
                </span>
              </div>
            </div>

            <EventCountdownBanner
              eventName={selectedEvent.name}
              eventDate={selectedEvent.event_date}
              giftDeadline={selectedEvent.gift_deadline}
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-lg font-bold text-[#0F2D1E] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#9E1B1E]" />
                  <span>¿Quién eres? Selecciona tu nombre para ingresar</span>
                </h3>
                <span className="text-xs text-gray-500">
                  {roster.length} participantes activos en este evento
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {roster.map((member) => (
                  <button
                    key={member.member_id}
                    type="button"
                    onClick={() => setSelectedMember(member)}
                    className="group text-left p-4 rounded-2xl bg-white hover:bg-[#0F2D1E] border border-[#D4AF37]/45 hover:border-[#D4AF37] shadow-xs hover:shadow-xl transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-[#F3EDE2] group-hover:bg-white/15 border border-[#D4AF37]/40 flex items-center justify-center text-2xl shrink-0">
                        {member.avatar_emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-base text-[#0F2D1E] group-hover:text-white truncate">
                            {member.display_name}
                          </span>
                          {member.role === 'admin' && (
                            <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/25 text-[#5E4300] group-hover:bg-[#D4AF37] group-hover:text-[#0F2D1E] text-[10px] font-extrabold uppercase">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 group-hover:text-[#F3EDE2]/80 mt-0.5 flex items-center gap-1">
                          {member.has_pin_configured ? (
                            <>
                              <Lock className="w-3 h-3 text-[#0F2D1E] group-hover:text-[#D4AF37]" />
                              <span>Desbloquear con PIN de 6 dígitos</span>
                            </>
                          ) : (
                            <>
                              <KeyRound className="w-3 h-3 text-[#9E1B1E] group-hover:text-[#FEF08A]" />
                              <span className="font-semibold text-[#9E1B1E] group-hover:text-[#FEF08A]">
                                Primer acceso: Configurar PIN
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <span className="px-2.5 py-1.5 rounded-xl bg-[#F3EDE2] group-hover:bg-[#D4AF37] text-[#0F2D1E] text-xs font-bold shrink-0">
                      Entrar
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* PASO 1: SELECCIÓN DE EVENTO FAMILIAR */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#9E1B1E]">
                  Paso 1 de 2 · Sistema Multievento
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2D1E]">
                  Eventos Familiares Disponibles
                </h2>
              </div>
              <p className="text-xs text-gray-600">
                Cada evento conserva sus propios participantes, listas de deseos y
                sorteos independientes.
              </p>
            </div>

            {isLoading ? (
              <div className="p-12 text-center text-sm text-gray-500">
                Cargando eventos familiares...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {events.map((ev) => {
                  const badge = STATUS_BADGE[ev.status];
                  return (
                    <div
                      key={ev.id}
                      className="rounded-3xl bg-white border border-[#D4AF37]/45 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between overflow-hidden"
                    >
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold border ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-xs font-bold text-[#0F2D1E] bg-[#F3EDE2] px-2.5 py-1 rounded-lg">
                            {formatCRC(ev.recommended_budget_crc)}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-2xl font-bold text-[#0F2D1E] leading-snug">
                            {ev.name}
                          </h3>
                          <p className="text-xs text-gray-600 mt-2 leading-relaxed line-clamp-3">
                            {ev.description}
                          </p>
                        </div>

                        <div className="pt-2 space-y-1.5 text-xs text-[#2E4738]">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-[#9E1B1E] shrink-0" />
                            <span className="capitalize">
                              {formatCostaRicaDate(ev.event_date)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-[#0F2D1E] shrink-0" />
                            <span>
                              Modalidad de sorteo:{' '}
                              <strong>
                                {ev.draw_mode === 'automatic'
                                  ? 'Automático confidencial'
                                  : 'Manual supervisado'}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 bg-[#F3EDE2]/70 border-t border-[#D4AF37]/25 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSelectEvent(ev)}
                          className="flex-1 py-3 px-4 rounded-2xl bg-[#0F2D1E] hover:bg-[#9E1B1E] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                        >
                          <span>Seleccionar este evento</span>
                          <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setEventToDelete(ev)}
                          title={`Eliminar evento "${ev.name}"`}
                          aria-label={`Eliminar evento ${ev.name}`}
                          className="p-3 rounded-2xl bg-white hover:bg-[#FEE2E2] text-[#9E1B1E] border border-[#9E1B1E]/25 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Pie de página informativo de seguridad */}
      <footer className="border-t border-[#D4AF37]/30 bg-[#F3EDE2] py-5 px-4 text-center text-xs text-[#2E4738]">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-semibold">
            🎄 Navidad Familiar · Intercambios, Listas de Deseos y Sorteos
          </span>
          <span>
            Seguridad: Cifrado de PIN 6 dígitos · Políticas RLS · Zona horaria
            America/Costa_Rica (CRC ₡)
          </span>
        </div>
      </footer>

      {/* Diálogo de confirmación para eliminar un evento */}
      <ConfirmDialog
        isOpen={Boolean(eventToDelete)}
        title={`¿Eliminar el evento "${eventToDelete?.name ?? ''}"?`}
        description="Esta acción eliminará el evento junto con sus participantes, listas de deseos y sorteos asociados. ¿Confirmas que deseas eliminarlo?"
        confirmLabel="Sí, eliminar evento"
        variant="danger"
        isLoading={isDeletingEvent}
        onCancel={() => setEventToDelete(null)}
        onConfirm={async () => {
          if (!eventToDelete) return;
          setIsDeletingEvent(true);
          try {
            await relationalStore.deleteEvent(null, eventToDelete.id);
            notify({
              type: 'info',
              title: 'Evento eliminado',
              description: `"${eventToDelete.name}" fue eliminado de la plataforma.`,
            });
            setEventToDelete(null);
            await loadEvents();
          } catch (err) {
            notify({
              type: 'error',
              title: 'No se pudo eliminar el evento',
              description:
                err instanceof Error ? err.message : 'Error al eliminar.',
            });
          } finally {
            setIsDeletingEvent(false);
          }
        }}
      />

      {/* Modal para Crear un Nuevo Evento Familiar */}
      {showCreateEventModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#FBF8F3] border border-[#D4AF37]/50 shadow-2xl overflow-hidden my-8">
            <div className="bg-[#0F2D1E] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold">Crear Nuevo Evento Familiar</h3>
                <p className="text-xs text-[#D4AF37]">
                  Independiente de los eventos de años anteriores
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateEventModal(false)}
                className="text-xs font-semibold text-white/80 hover:text-white"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleCreateNewEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                  Nombre del evento *
                </label>
                <input
                  type="text"
                  required
                  value={newEventName}
                  onChange={(e) => setNewEventName(e.target.value)}
                  placeholder="Ej: Amigo Secreto Navidad 2027 o Cumpleaños Abuela"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                  Tu nombre (Administrador fundador del evento) *
                </label>
                <input
                  type="text"
                  required
                  value={newEventAdminName}
                  onChange={(e) => setNewEventAdminName(e.target.value)}
                  placeholder="Ej: Diego"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                    Fecha de realización *
                  </label>
                  <input
                    type="date"
                    required
                    value={newEventDate}
                    onChange={(e) => setNewEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                    Cierre para agregar regalos *
                  </label>
                  <input
                    type="date"
                    required
                    value={newEventDeadline}
                    onChange={(e) => setNewEventDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                    Presupuesto recomendado (₡ CRC) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={newEventBudget}
                    onChange={(e) => setNewEventBudget(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Ej: 15000 o cualquier monto"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                    Máx. regalos por persona *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={50}
                    value={newEventMaxGifts}
                    onChange={(e) => setNewEventMaxGifts(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                    Modalidad de sorteo
                  </label>
                  <select
                    value={newEventMode}
                    onChange={(e) => setNewEventMode(e.target.value as DrawMode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                  >
                    <option value="automatic">Sorteo Automático</option>
                    <option value="manual">Sorteo Manual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                    Importar familia de otro evento
                  </label>
                  <select
                    value={copyFromEventId}
                    onChange={(e) => setCopyFromEventId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                  >
                    <option value="">Empezar lista desde cero</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        Copiar miembros de: {ev.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#0F2D1E] mb-1">
                  Descripción y reglas familiares
                </label>
                <textarea
                  rows={2}
                  value={newEventDesc}
                  onChange={(e) => setNewEventDesc(e.target.value)}
                  placeholder="Lugar de la cena, temática o instrucciones especiales..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateEventModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#9E1B1E] hover:bg-[#7F1215] text-white text-xs font-bold shadow-md"
                >
                  Crear Evento Familiar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Estado de Base de Datos y Conexión Supabase Cloud */}
      {showCloudModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#FBF8F3] border border-[#D4AF37]/50 shadow-2xl overflow-hidden">
            <div className="bg-[#0F2D1E] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-[#D4AF37]" />
                <h3 className="text-lg font-bold">
                  Conexión a Supabase Cloud y Persistencia
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCloudModal(false)}
                className="text-xs font-semibold text-white/80 hover:text-white"
              >
                Cerrar
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-gray-700">
              <div className="p-3.5 rounded-2xl bg-[#F3EDE2] border border-[#D4AF37]/40 space-y-1">
                <p className="font-bold text-[#0F2D1E]">
                  Estado actual:{' '}
                  {cloudCfg.isConfigured
                    ? 'Conectado a Supabase PostgreSQL Cloud'
                    : 'Motor Relacional Persistente Activo (Listo para vincular .env de Supabase)'}
                </p>
                <p className="leading-relaxed">
                  Las migraciones SQL versionadas se encuentran en{' '}
                  <code>supabase/migrations/20261128000001_navidad_familiar_schema_and_rls.sql</code>{' '}
                  junto con las Edge Functions en <code>supabase/functions/</code>.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-[#0F2D1E] mb-1">
                    VITE_SUPABASE_URL
                  </label>
                  <input
                    type="url"
                    value={supaUrlInput}
                    onChange={(e) => setSupaUrlInput(e.target.value)}
                    placeholder="https://xxxx.supabase.co"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F2D1E] mb-1">
                    VITE_SUPABASE_ANON_KEY (Public Anon Key)
                  </label>
                  <input
                    type="password"
                    value={supaKeyInput}
                    onChange={(e) => setSupaKeyInput(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCloudModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-300 font-bold"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    configureRuntimeSupabase(supaUrlInput, supaKeyInput);
                    const updated = getCloudConnectionConfig();
                    setCloudCfg(updated);
                    setShowCloudModal(false);
                    notify({
                      type: 'info',
                      title: updated.isConfigured
                        ? 'Credenciales Supabase aplicadas en sesión'
                        : 'Usando motor relacional local integrado',
                    });
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0F2D1E] text-white font-bold"
                >
                  Guardar conexión
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
