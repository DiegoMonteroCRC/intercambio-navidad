// =============================================================================
// DASHBOARD ADMINISTRATIVO COMPLETO (SECCIÓN 11)
// Indicadores en vivo y las 10 secciones administrativas obligatorias:
// 1. Gestión de eventos
// 2. Gestión de participantes (y restablecimiento de PIN)
// 3. Gestión de administradores
// 4. Gestión de listas de deseos
// 5. Configuración del sorteo (exclusiones y participantes incluidos)
// 6. Ejecución del sorteo (Automático con algoritmo MRV y Manual validado)
// 7. Historial de asignaciones y sorteos
// 8. Papelera (recuperación de regalos y participantes eliminados)
// 9. Auditoría inmutable
// 10. Configuración general y respaldos Cloud JSON
// =============================================================================

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Gift,
  History,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Shuffle,
  Sliders,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AuditLogEntry,
  DrawExclusion,
  DrawMode,
  DrawSession,
  EventAdminMetrics,
  EventMember,
  EventStatus,
  GiftItem,
  GiftPriority,
  MemberRole,
} from '../types/database';
import { useAuthPin } from '../contexts/AuthPinContext';
import { useToast } from '../contexts/ToastContext';
import { relationalStore } from '../services/relationalStore';
import {
  formatCostaRicaDate,
  formatCostaRicaDateTime,
  formatCRC,
} from '../utils/formatters';
import { GiftCard, GiftFormModal } from '../components/gifts/GiftCardAndModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  EVENT_THEME_OPTIONS,
  EventVisualTheme,
  getExplicitEventTheme,
} from '../components/common/FestiveDecorations';
import {
  ProposedPair,
  validateDrawAssignments,
} from '../utils/drawAlgorithm';

export type AdminSectionId =
  | 'events'
  | 'participants'
  | 'admins'
  | 'wishlists'
  | 'draw-config'
  | 'draw-execute'
  | 'draw-history'
  | 'trash'
  | 'audit'
  | 'settings';

const EMOJI_CHOICES = [
  '🎄',
  '🎅',
  '🤶',
  '🦌',
  '🌟',
  '🎁',
  '⛄',
  '🔔',
  '🕯️',
  '🍪',
  '🧦',
  '👑',
];

export const AdminDashboardView: React.FC = () => {
  const { session, activeEvent, refreshActiveEvent, logout } = useAuthPin();
  const { notify } = useToast();
  const [showConfirmDeleteEvent, setShowConfirmDeleteEvent] = useState(false);

  const [activeSection, setActiveSection] =
    useState<AdminSectionId>('participants');
  const [metrics, setMetrics] = useState<EventAdminMetrics | null>(null);
  const [members, setMembers] = useState<
    Array<
      EventMember & {
        hasPin: boolean;
        isLocked: boolean;
        allowAllView: boolean;
        activeGiftCount: number;
      }
    >
  >([]);
  const [exclusions, setExclusions] = useState<DrawExclusion[]>([]);
  const [drawHistory, setDrawHistory] = useState<{
    sessions: DrawSession[];
    activeSessionProgress: Array<{
      giverId: string;
      giverName: string;
      giverEmoji: string;
      hasRevealedCard: boolean;
      revealedAt?: string | null;
      receiverNameIfAllowed?: string | null;
    }>;
  }>({ sessions: [], activeSessionProgress: [] });
  const [allWishlists, setAllWishlists] = useState<
    Array<{
      member: EventMember;
      allowAllParticipantsView: boolean;
      canView: boolean;
      gifts: GiftItem[];
    }>
  >([]);
  const [trashData, setTrashData] = useState<{
    deletedGifts: Array<GiftItem & { ownerName: string }>;
    deletedMembers: EventMember[];
  }>({ deletedGifts: [], deletedMembers: [] });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Formulario de Nuevo Participante
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmoji, setNewMemberEmoji] = useState('🎄');
  const [newMemberRole, setNewMemberRole] = useState<MemberRole>('participant');
  const [newMemberInDraw, setNewMemberInDraw] = useState(true);

  // Modal de restablecimiento de PIN
  const [pinResetTarget, setPinResetTarget] = useState<EventMember | null>(
    null
  );
  const [pinResetMode, setPinResetMode] = useState<
    'require_new_pin_on_login' | 'set_temporary_pin'
  >('require_new_pin_on_login');
  const [tempPinValue, setTempPinValue] = useState('');

  // Formulario de Edición del Evento
  const [evName, setEvName] = useState(activeEvent?.name ?? '');
  const [evDesc, setEvDesc] = useState(activeEvent?.description ?? '');
  const [evDate, setEvDate] = useState(activeEvent?.event_date ?? '');
  const [evDeadline, setEvDeadline] = useState(
    activeEvent?.gift_deadline.slice(0, 10) ?? ''
  );
  const [evBudget, setEvBudget] = useState(
    String(activeEvent?.recommended_budget_crc ?? 25000)
  );
  const [evMaxGifts, setEvMaxGifts] = useState(
    String(activeEvent?.max_gifts_per_member ?? 8)
  );
  const [evStatus, setEvStatus] = useState<EventStatus>(
    activeEvent?.status ?? 'active'
  );
  const [evDrawMode, setEvDrawMode] = useState<DrawMode>(
    activeEvent?.draw_mode ?? 'automatic'
  );
  const [evPublicDefault, setEvPublicDefault] = useState(
    activeEvent?.visibility_public_lists_default ?? false
  );
  const [evAdminViewAssignments, setEvAdminViewAssignments] = useState(
    activeEvent?.allow_admin_view_assignments ?? false
  );
  const [evTheme, setEvTheme] = useState<EventVisualTheme | 'auto'>(
    () => getExplicitEventTheme(activeEvent) ?? 'auto'
  );

  // Formulario de Nueva Exclusión del Sorteo
  const [exGiverId, setExGiverId] = useState('');
  const [exReceiverId, setExReceiverId] = useState('');
  const [exReason, setExReason] = useState('');
  const [exBidirectional, setExBidirectional] = useState(true);

  // Ejecución y Reinicio del Sorteo
  const [showConfirmAutoDrawModal, setShowConfirmAutoDrawModal] =
    useState(false);
  const [showResetDrawModal, setShowResetDrawModal] = useState(false);
  const [resetReasonInput, setResetReasonInput] = useState('');
  const [manualAssignmentsMap, setManualAssignmentsMap] = useState<
    Record<string, string>
  >({});

  // Administración de regalos por un administrador
  const [adminTargetMemberForGift, setAdminTargetMemberForGift] =
    useState<string>('');
  const [isAdminGiftModalOpen, setIsAdminGiftModalOpen] = useState(false);
  const [adminEditingGift, setAdminEditingGift] = useState<GiftItem | null>(
    null
  );

  const loadAdminSuite = useCallback(async () => {
    if (!session?.sessionToken || !activeEvent) return;
    try {
      const [
        metricsRes,
        membersRes,
        exclusionsRes,
        historyRes,
        listsRes,
        trashRes,
        logsRes,
      ] = await Promise.all([
        relationalStore.getEventAdminMetrics(
          session.sessionToken,
          activeEvent.id
        ),
        relationalStore.listEventMembersForAdmin(
          session.sessionToken,
          activeEvent.id
        ),
        relationalStore.listDrawExclusions(
          session.sessionToken,
          activeEvent.id
        ),
        relationalStore.getDrawHistoryForAdmin(
          session.sessionToken,
          activeEvent.id
        ),
        relationalStore.listVisibleWishlistsInEvent(session.sessionToken),
        relationalStore.getTrashItemsForAdmin(
          session.sessionToken,
          activeEvent.id
        ),
        relationalStore.listAuditLogsForAdmin(
          session.sessionToken,
          activeEvent.id
        ),
      ]);

      setMetrics(metricsRes);
      setMembers(membersRes);
      setExclusions(exclusionsRes);
      setDrawHistory(historyRes);
      setAllWishlists(listsRes);
      setTrashData(trashRes);
      setAuditLogs(logsRes);
    } catch (err) {
      notify({
        type: 'error',
        title: 'Error al cargar panel administrativo',
        description:
          err instanceof Error ? err.message : 'Verifica tus permisos.',
      });
    }
  }, [activeEvent, notify, session?.sessionToken]);

  useEffect(() => {
    void loadAdminSuite();
  }, [loadAdminSuite]);

  useEffect(() => {
    if (activeEvent) {
      setEvName(activeEvent.name);
      setEvDesc(activeEvent.description);
      setEvDate(activeEvent.event_date);
      setEvDeadline(activeEvent.gift_deadline.slice(0, 10));
      setEvBudget(String(activeEvent.recommended_budget_crc));
      setEvMaxGifts(String(activeEvent.max_gifts_per_member));
      setEvStatus(activeEvent.status);
      setEvDrawMode(activeEvent.draw_mode);
      setEvPublicDefault(activeEvent.visibility_public_lists_default);
      setEvAdminViewAssignments(activeEvent.allow_admin_view_assignments);
      setEvTheme(getExplicitEventTheme(activeEvent) ?? 'auto');
    }
  }, [activeEvent]);

  if (!session || !activeEvent || session.role !== 'admin') {
    return (
      <div className="p-10 rounded-3xl glass-panel border-[#9E1B1E]/40 text-center space-y-2">
        <Lock className="w-8 h-8 text-red-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">
          Acceso Administrativo Restringido
        </h2>
        <p className="text-xs text-slate-300">
          Esta sección está protegida por políticas de rol para administradores
          del evento.
        </p>
      </div>
    );
  }

  const activeNonDeletedMembers = members.filter((m) => !m.deleted_at);
  const drawIncludedMembers = activeNonDeletedMembers.filter(
    (m) => m.is_active && m.included_in_draw
  );

  // 1. Guardar cambios del evento
  const handleSaveEventConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await relationalStore.updateEvent(session.sessionToken, activeEvent.id, {
        name: evName,
        description: evDesc,
        event_date: evDate,
        gift_deadline: `${evDeadline}T23:59:59-06:00`,
        recommended_budget_crc: Number(evBudget) || 0,
        max_gifts_per_member: Number(evMaxGifts) || 8,
        status: evStatus,
        draw_mode: evDrawMode,
        cover_image_url: evTheme === 'auto' ? null : `theme:${evTheme}`,
        visibility_public_lists_default: evPublicDefault,
        allow_admin_view_assignments: evAdminViewAssignments,
      });
      await refreshActiveEvent();
      await loadAdminSuite();
      notify({
        type: 'success',
        title: 'Evento actualizado',
        description: 'Los cambios se guardaron y registraron en auditoría.',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'Error al actualizar el evento',
        description:
          err instanceof Error ? err.message : 'Verifica los campos.',
      });
    }
  };

  // 2. Registrar nuevo participante
  const handleRegisterParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await relationalStore.registerParticipant(
        session.sessionToken,
        activeEvent.id,
        {
          display_name: newMemberName,
          avatar_emoji: newMemberEmoji,
          role: newMemberRole,
          included_in_draw: newMemberInDraw,
        }
      );
      setNewMemberName('');
      await loadAdminSuite();
      notify({
        type: 'success',
        title: 'Participante registrado',
        description: `${created.display_name} ya puede seleccionar su nombre y crear su PIN de 6 dígitos.`,
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo registrar al participante',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  };

  // 3. Restablecer PIN de un participante
  const handleConfirmPinReset = async () => {
    if (!pinResetTarget) return;
    try {
      await relationalStore.adminResetMemberPin(
        session.sessionToken,
        activeEvent.id,
        pinResetTarget.id,
        pinResetMode,
        tempPinValue
      );
      notify({
        type: 'success',
        title: 'PIN restablecido correctamente',
        description:
          pinResetMode === 'require_new_pin_on_login'
            ? `${pinResetTarget.display_name} creará un nuevo PIN en su próximo ingreso.`
            : `Se configuró el nuevo PIN para ${pinResetTarget.display_name}.`,
      });
      setPinResetTarget(null);
      setTempPinValue('');
      await loadAdminSuite();
    } catch (err) {
      notify({
        type: 'error',
        title: 'Error al restablecer PIN',
        description:
          err instanceof Error ? err.message : 'Verifica los datos.',
      });
    }
  };

  // 4. Agregar restricción / exclusión al sorteo
  const handleAddExclusion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exGiverId || !exReceiverId) return;
    try {
      await relationalStore.addDrawExclusion(
        session.sessionToken,
        activeEvent.id,
        {
          giver_member_id: exGiverId,
          excluded_receiver_member_id: exReceiverId,
          reason: exReason,
          bidirectional: exBidirectional,
        }
      );
      setExReason('');
      await loadAdminSuite();
      notify({
        type: 'success',
        title: 'Restricción agregada al sorteo',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo agregar la restricción',
        description:
          err instanceof Error ? err.message : 'Verifica la selección.',
      });
    }
  };

  // 5. Ejecutar sorteo automático
  const handleExecuteAutomaticDraw = async () => {
    try {
      const ds = await relationalStore.executeAutomaticDraw(
        session.sessionToken,
        activeEvent.id
      );
      setShowConfirmAutoDrawModal(false);
      await loadAdminSuite();
      notify({
        type: 'success',
        title: `¡Sorteo #${ds.version_number} ejecutado con éxito!`,
        description: `Se generaron las asignaciones confidenciales para ${ds.participant_count} participantes.`,
      });
    } catch (err) {
      setShowConfirmAutoDrawModal(false);
      notify({
        type: 'error',
        title: 'El sorteo no pudo completarse',
        description:
          err instanceof Error
            ? err.message
            : 'Revisa las restricciones configuradas.',
      });
    }
  };

  // 6. Ejecutar sorteo manual
  const handleExecuteManualDraw = async () => {
    const pairs: ProposedPair[] = drawIncludedMembers
      .filter((m) => Boolean(manualAssignmentsMap[m.id]))
      .map((m) => ({
        giverMemberId: m.id,
        receiverMemberId: manualAssignmentsMap[m.id],
      }));

    try {
      const ds = await relationalStore.executeManualDraw(
        session.sessionToken,
        activeEvent.id,
        pairs
      );
      setManualAssignmentsMap({});
      await loadAdminSuite();
      notify({
        type: 'success',
        title: `¡Sorteo Manual #${ds.version_number} guardado!`,
        description: `Se validaron y registraron todas las asignaciones de forma confidencial.`,
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'Asignación manual inválida',
        description:
          err instanceof Error
            ? err.message
            : 'Verifica que todos den y reciban exactamente un regalo.',
      });
    }
  };

  // 7. Reiniciar sorteo con motivo explícito
  const handleConfirmResetDraw = async () => {
    try {
      await relationalStore.resetActiveDraw(
        session.sessionToken,
        activeEvent.id,
        resetReasonInput
      );
      setShowResetDrawModal(false);
      setResetReasonInput('');
      await loadAdminSuite();
      notify({
        type: 'warning',
        title: 'Sorteo reiniciado e invalidado',
        description:
          'El sorteo anterior quedó archivado en el historial y ya puedes ejecutar uno nuevo.',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'No se pudo reiniciar el sorteo',
        description:
          err instanceof Error
            ? err.message
            : 'Debes escribir un motivo válido.',
      });
    }
  };

  // 8. Exportar respaldo JSON
  const handleDownloadBackup = () => {
    const json = relationalStore.exportEncryptedCloudBackup(
      session.sessionToken,
      activeEvent.id
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-navidad-familiar-${activeEvent.slug}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify({
      type: 'success',
      title: 'Respaldo descargado',
      description:
        'Contiene eventos, participantes, hashes de PIN, regalos, sorteos y auditoría.',
    });
  };

  const navSections: Array<{
    id: AdminSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'events', label: '1. Eventos', icon: Calendar },
    { id: 'participants', label: '2. Participantes', icon: Users },
    { id: 'admins', label: '3. Administradores', icon: Shield },
    { id: 'wishlists', label: '4. Listas de deseos', icon: Gift },
    { id: 'draw-config', label: '5. Config. Sorteo', icon: Sliders },
    { id: 'draw-execute', label: '6. Ejecutar Sorteo', icon: Shuffle },
    { id: 'draw-history', label: '7. Historial Sorteos', icon: History },
    { id: 'trash', label: '8. Papelera', icon: Trash2 },
    { id: 'audit', label: '9. Auditoría', icon: FileSpreadsheet },
    { id: 'settings', label: '10. Config. & Respaldos', icon: Settings },
  ];

  // Validación en vivo del sorteo manual
  const manualProposedPairs: ProposedPair[] = drawIncludedMembers
    .filter((m) => Boolean(manualAssignmentsMap[m.id]))
    .map((m) => ({
      giverMemberId: m.id,
      receiverMemberId: manualAssignmentsMap[m.id],
    }));
  const manualValidation = validateDrawAssignments(
    drawIncludedMembers,
    manualProposedPairs,
    exclusions
  );

  return (
    <div className="space-y-6 text-[#F4F6F5]">
      {/* BENTO GRID DE INDICADORES ADMINISTRATIVOS (SECCIÓN 11) */}
      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-2 rounded-2xl glass-panel p-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Miembros
            </span>
            <p className="text-2xl font-extrabold text-white mt-1">
              {metrics.totalMembers}
            </p>
          </div>

          <div className="lg:col-span-2 rounded-2xl glass-panel p-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Activos
            </span>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">
              {metrics.activeMembers}
            </p>
          </div>

          <div className="lg:col-span-2 rounded-2xl glass-panel p-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Con PIN Creado
            </span>
            <p className="text-2xl font-extrabold text-[#F3D98B] mt-1">
              {metrics.membersWithPin} / {metrics.activeMembers}
            </p>
          </div>

          <div className="lg:col-span-2 rounded-2xl glass-panel p-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Con Lista Creada
            </span>
            <p className="text-2xl font-extrabold text-white mt-1">
              {metrics.membersWithWishlist}
            </p>
          </div>

          <div className="lg:col-span-2 rounded-2xl glass-panel p-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Regalos
            </span>
            <p className="text-2xl font-extrabold text-red-400 mt-1">
              {metrics.totalActiveGifts}
            </p>
          </div>

          <div className="lg:col-span-2 rounded-2xl glass-panel p-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Sin Opciones Aún
            </span>
            <p className="text-2xl font-extrabold text-amber-300 mt-1">
              {metrics.membersWithoutGifts.length}
            </p>
          </div>

          <div className="col-span-1 sm:col-span-2 lg:col-span-6 rounded-2xl glass-panel-gold p-4 flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold text-[#F3D98B] uppercase tracking-wider">
              Estado del Sorteo
            </span>
            <p className="text-sm font-extrabold text-white">
              {metrics.drawStatus === 'executed'
                ? '✅ Ejecutado'
                : metrics.drawStatus === 'invalidated'
                ? '⚠️ Reiniciado'
                : '⏳ Pendiente'}
            </p>
          </div>

          <div className="col-span-1 sm:col-span-2 lg:col-span-6 rounded-2xl glass-panel p-4 flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Fecha del Evento
            </span>
            <p className="text-sm font-extrabold text-[#F3D98B]">
              {activeEvent.event_date}
            </p>
          </div>
        </div>
      )}

      {/* Alerta de participantes que todavía no tienen opciones de regalo */}
      {metrics && metrics.membersWithoutGifts.length > 0 && (
        <div className="rounded-2xl bg-amber-500/15 backdrop-blur-md border border-[#D4AF37]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F3D98B] shrink-0" />
            <span>
              <strong className="text-[#F3D98B]">Participantes sin opciones de regalo:</strong>{' '}
              {metrics.membersWithoutGifts
                .map((m) => `${m.avatar_emoji} ${m.display_name}`)
                .join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('wishlists')}
            className="font-extrabold text-[#F3D98B] underline cursor-pointer"
          >
            Ayudarles a registrar un regalo →
          </button>
        </div>
      )}

      {/* NAVEGACIÓN DE LAS 10 SECCIONES ADMINISTRATIVAS */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {navSections.map((sec) => {
          const Icon = sec.icon;
          const isSelected = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#D4AF37] text-[#070D0B] shadow-lg'
                  : 'glass-panel text-slate-200 hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECCIÓN 1: GESTIÓN DE EVENTOS */}
      {activeSection === 'events' && (
        <form
          onSubmit={handleSaveEventConfig}
          className="rounded-3xl glass-panel p-6 space-y-4"
        >
          <div>
            <h3 className="text-xl font-bold text-white">
              1. Gestión y Configuración del Evento Actual
            </h3>
            <p className="text-xs text-slate-300">
              Modifica fechas, presupuesto recomendado en colones (CRC), estado y
              reglas de visibilidad del evento.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Nombre del Evento *
              </label>
              <input
                type="text"
                required
                value={evName}
                onChange={(e) => setEvName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Estado del Evento *
              </label>
              <select
                value={evStatus}
                onChange={(e) => setEvStatus(e.target.value as EventStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              >
                <option value="draft">Borrador (En preparación)</option>
                <option value="active">Activo (Abierto a participantes)</option>
                <option value="closed">Cerrado (Recepción finalizada)</option>
                <option value="archived">Archivado (Histórico)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Fecha de Realización *
              </label>
              <input
                type="date"
                required
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Fecha Límite para Agregar Regalos *
              </label>
              <input
                type="date"
                required
                value={evDeadline}
                onChange={(e) => setEvDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Presupuesto Recomendado (₡ Colones) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={evBudget}
                onChange={(e) => setEvBudget(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Ej: 20000 o cualquier monto"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Máximo de Regalos por Participante *
              </label>
              <input
                type="number"
                required
                min={1}
                max={50}
                value={evMaxGifts}
                onChange={(e) => setEvMaxGifts(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-white mb-1">
                Animación y temática ambiental del evento
              </label>
              <select
                value={evTheme}
                onChange={(e) =>
                  setEvTheme(e.target.value as EventVisualTheme | 'auto')
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
              >
                {EVENT_THEME_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-white mb-1">
              Descripción e instrucciones familiares
            </label>
            <textarea
              rows={3}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-bold shadow-md cursor-pointer"
            >
              Guardar configuración del evento
            </button>

            <button
              type="button"
              onClick={() => setShowConfirmDeleteEvent(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#9E1B1E]/25 hover:bg-[#9E1B1E]/40 border border-red-400/30 text-red-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar este evento</span>
            </button>
          </div>
        </form>
      )}

      {/* SECCIÓN 2: GESTIÓN DE PARTICIPANTES Y CREDENCIALES PIN */}
      {activeSection === 'participants' && (
        <div className="space-y-5">
          {/* Formulario para registrar nuevo participante */}
          <form
            onSubmit={handleRegisterParticipant}
            className="rounded-3xl glass-panel p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#9E1B1E]" />
              <h3 className="text-lg font-bold text-white">
                Registrar Nuevo Participante en {activeEvent.name}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-white mb-1">
                  Nombre visible *
                </label>
                <input
                  type="text"
                  required
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="Ej: Tía Laura"
                  className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-white mb-1">
                  Avatar navideño
                </label>
                <select
                  value={newMemberEmoji}
                  onChange={(e) => setNewMemberEmoji(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
                >
                  {EMOJI_CHOICES.map((em) => (
                    <option key={em} value={em}>
                      {em} Icono festivo
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-white mb-1">
                  Rol inicial
                </label>
                <select
                  value={newMemberRole}
                  onChange={(e) =>
                    setNewMemberRole(e.target.value as MemberRole)
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-white text-sm"
                >
                  <option value="participant">Participante</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#9E1B1E] hover:bg-[#7F1215] text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  + Registrar Participante
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-white">
              <input
                type="checkbox"
                checked={newMemberInDraw}
                onChange={(e) => setNewMemberInDraw(e.target.checked)}
                className="w-4 h-4 accent-[#0F2D1E] rounded"
              />
              <span>Incluir a esta persona en el sorteo de regalos</span>
            </label>
          </form>

          {/* Tabla / Tarjetas de participantes registrados */}
          <div className="rounded-3xl glass-panel p-5 sm:p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">
              Participantes Registrados ({activeNonDeletedMembers.length})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Participante</th>
                    <th className="py-2.5 px-3">Estado</th>
                    <th className="py-2.5 px-3">PIN 6 Dígitos</th>
                    <th className="py-2.5 px-3">Sorteo</th>
                    <th className="py-2.5 px-3">Regalos</th>
                    <th className="py-2.5 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {activeNonDeletedMembers.map((m) => (
                    <tr key={m.id} className="hover:bg-white/5">
                      <td className="py-3 px-3 font-bold text-white">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{m.avatar_emoji}</span>
                          <div>
                            <div>{m.display_name}</div>
                            <span className="text-[10px] text-slate-400 uppercase">
                              {m.role === 'admin'
                                ? '🛡️ Administrador'
                                : 'Participante'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await relationalStore.updateParticipant(
                                session.sessionToken,
                                activeEvent.id,
                                m.id,
                                { is_active: !m.is_active }
                              );
                              await loadAdminSuite();
                            } catch (err) {
                              notify({
                                type: 'error',
                                title: 'Acción no permitida',
                                description:
                                  err instanceof Error ? err.message : '',
                              });
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full font-bold cursor-pointer border ${
                            m.is_active
                              ? 'bg-emerald-500/20 border-emerald-400/35 text-emerald-300'
                              : 'bg-white/10 border-white/15 text-slate-300'
                          }`}
                        >
                          {m.is_active ? 'Activo' : 'Inactivo'}
                        </button>
                      </td>

                      <td className="py-3 px-3">
                        {m.isLocked ? (
                          <span className="text-[#9E1B1E] font-bold">
                            🔒 Bloqueado temp.
                          </span>
                        ) : m.hasPin ? (
                          <span className="text-emerald-800 font-semibold">
                            ✅ PIN Configurado
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            ⏳ Primer acceso pendiente
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          checked={m.included_in_draw}
                          onChange={async (e) => {
                            await relationalStore.updateParticipant(
                              session.sessionToken,
                              activeEvent.id,
                              m.id,
                              { included_in_draw: e.target.checked }
                            );
                            await loadAdminSuite();
                          }}
                          className="w-4 h-4 accent-[#0F2D1E] cursor-pointer"
                          aria-label={`Incluir a ${m.display_name} en el sorteo`}
                        />
                      </td>

                      <td className="py-3 px-3 font-bold">
                        {m.activeGiftCount} opciones
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPinResetTarget(m);
                              setPinResetMode('require_new_pin_on_login');
                              setTempPinValue('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-[#D4AF37]/25 text-[#F3D98B] border border-white/10 font-bold cursor-pointer"
                            title="Configurar o restablecer PIN"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>PIN</span>
                          </button>

                          {m.id !== session.memberId && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await relationalStore.softDeleteParticipant(
                                    session.sessionToken,
                                    activeEvent.id,
                                    m.id
                                  );
                                  await loadAdminSuite();
                                  notify({
                                    type: 'info',
                                    title: `${m.display_name} fue enviado a la papelera`,
                                  });
                                } catch (err) {
                                  notify({
                                    type: 'error',
                                    title: 'Error',
                                    description:
                                      err instanceof Error ? err.message : '',
                                  });
                                }
                              }}
                              className="p-1.5 rounded-xl bg-[#9E1B1E]/25 text-red-300 hover:bg-[#9E1B1E]/45 border border-red-400/25 cursor-pointer"
                              title="Enviar a la papelera"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 3: GESTIÓN DE MÚLTIPLES ADMINISTRADORES POR EVENTO */}
      {activeSection === 'admins' && (
        <div className="rounded-3xl glass-panel p-6 space-y-4">
          <div>
            <h3 className="text-xl font-bold text-white">
              3. Gestión de Administradores del Evento
            </h3>
            <p className="text-xs text-slate-300">
              Puedes asignar varios administradores por evento. Siempre debe
              existir al menos un administrador activo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeNonDeletedMembers.map((m) => (
              <div
                key={m.id}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                  m.role === 'admin'
                    ? 'glass-panel-gold border-[#D4AF37]/45'
                    : 'bg-white/5 border-white/15 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-xl shrink-0">
                    {m.avatar_emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">
                      {m.display_name}
                    </p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {m.role === 'admin'
                        ? '🛡️ Administrador actual'
                        : 'Participante'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const nextRole: MemberRole =
                        m.role === 'admin' ? 'participant' : 'admin';
                      await relationalStore.updateParticipant(
                        session.sessionToken,
                        activeEvent.id,
                        m.id,
                        { role: nextRole }
                      );
                      await loadAdminSuite();
                      notify({
                        type: 'success',
                        title: `Rol de ${m.display_name} actualizado a ${
                          nextRole === 'admin'
                            ? 'Administrador'
                            : 'Participante'
                        }`,
                      });
                    } catch (err) {
                      notify({
                        type: 'error',
                        title: 'No se pudo cambiar el rol',
                        description:
                          err instanceof Error ? err.message : 'Error',
                      });
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                    m.role === 'admin'
                      ? 'bg-[#9E1B1E]/30 border border-red-400/35 text-red-200 hover:bg-[#9E1B1E]/50'
                      : 'bg-[#D4AF37] text-[#070D0B] hover:bg-[#E5C158]'
                  }`}
                >
                  {m.role === 'admin' ? 'Quitar Admin' : 'Hacer Admin'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECCIÓN 4: GESTIÓN ADMINISTRATIVA DE TODAS LAS LISTAS DE DESEOS */}
      {activeSection === 'wishlists' && (
        <div className="space-y-5">
          <div className="rounded-3xl glass-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-white">
                4. Supervisión y Gestión de Listas de Deseos
              </h3>
              <p className="text-xs text-slate-300">
                Como administrador puedes consultar todas las listas y ayudar a
                cualquier familiar a registrar o editar sus opciones de regalo.
              </p>
            </div>
          </div>

          {allWishlists.map((item) => (
            <div
              key={item.member.id}
              className="rounded-3xl glass-panel p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{item.member.avatar_emoji}</span>
                  <div>
                    <h4 className="font-bold text-base text-white">
                      {item.member.display_name} ({item.gifts.length} regalos)
                    </h4>
                    <p className="text-xs text-slate-400">
                      Privacidad elegida:{' '}
                      {item.allowAllParticipantsView
                        ? '🌐 Visible para todo el evento'
                        : '🔒 Privada para su amigo secreto y administradores'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAdminTargetMemberForGift(item.member.id);
                    setAdminEditingGift(null);
                    setIsAdminGiftModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#070D0B] text-xs font-bold self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Agregar regalo a {item.member.display_name}</span>
                </button>
              </div>

              {item.gifts.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  Sin opciones de regalo registradas todavía.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {item.gifts.map((g) => (
                    <GiftCard
                      key={g.id}
                      gift={g}
                      recommendedBudgetCrc={activeEvent.recommended_budget_crc}
                      canManage
                      onEdit={(giftToEdit) => {
                        setAdminTargetMemberForGift(item.member.id);
                        setAdminEditingGift(giftToEdit);
                        setIsAdminGiftModalOpen(true);
                      }}
                      onDelete={async (giftToDel) => {
                        await relationalStore.softDeleteGift(
                          session.sessionToken,
                          giftToDel.id
                        );
                        await loadAdminSuite();
                        notify({
                          type: 'info',
                          title: `"${giftToDel.name}" movido a la papelera`,
                        });
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* SECCIÓN 5: CONFIGURACIÓN DEL SORTEO Y EXCLUSIONES (SECCIÓN 8.1) */}
      {activeSection === 'draw-config' && (
        <div className="space-y-5">
          <div className="rounded-3xl glass-panel p-6 space-y-4">
            <h3 className="text-xl font-bold text-white">
              5. Configuración Previa y Restricciones del Sorteo
            </h3>
            <p className="text-xs text-slate-300">
              Define qué relaciones o parejas no deben asignarse entre sí
              durante el sorteo automático o manual. El algoritmo garantiza que
              todas las exclusiones se respeten estrictamente.
            </p>

            <form
              onSubmit={handleAddExclusion}
              className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-white mb-1">
                    Participante A *
                  </label>
                  <select
                    required
                    value={exGiverId}
                    onChange={(e) => setExGiverId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1A15] border border-white/15 text-white text-xs"
                  >
                    <option value="">Seleccionar...</option>
                    {drawIncludedMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.avatar_emoji} {m.display_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-white mb-1">
                    No puede regalarle a (Participante B) *
                  </label>
                  <select
                    required
                    value={exReceiverId}
                    onChange={(e) => setExReceiverId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1A15] border border-white/15 text-white text-xs"
                  >
                    <option value="">Seleccionar...</option>
                    {drawIncludedMembers
                      .filter((m) => m.id !== exGiverId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.avatar_emoji} {m.display_name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-white mb-1">
                    Motivo familiar (Opcional)
                  </label>
                  <input
                    type="text"
                    value={exReason}
                    onChange={(e) => setExReason(e.target.value)}
                    placeholder="Ej: Esposos / Se regalaron el año pasado"
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1A15] border border-white/15 text-white text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exBidirectional}
                    onChange={(e) => setExBidirectional(e.target.checked)}
                    className="w-4 h-4 accent-[#0F2D1E]"
                  />
                  <span>
                    Exclusión mutua bidireccional (A ↔ B no se regalan entre sí)
                  </span>
                </label>

                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#070D0B] text-xs font-bold cursor-pointer"
                >
                  + Agregar Restricción
                </button>
              </div>
            </form>

            {/* Lista de exclusiones activas */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase text-white">
                Exclusiones Configuradas ({exclusions.length})
              </h4>
              {exclusions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No hay restricciones adicionales (solo aplica la regla base de
                  no regalarse a sí mismo).
                </p>
              ) : (
                <div className="space-y-2">
                  {exclusions.map((ex) => {
                    const giver = members.find(
                      (m) => m.id === ex.giver_member_id
                    );
                    const receiver = members.find(
                      (m) => m.id === ex.excluded_receiver_member_id
                    );
                    return (
                      <div
                        key={ex.id}
                        className="p-3 rounded-xl bg-white/5 border border-[#D4AF37]/30 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <strong>{giver?.display_name}</strong>{' '}
                          <span className="text-[#9E1B1E] font-extrabold">
                            {ex.bidirectional
                              ? '↔ no se regalan mutuamente con ↔'
                              : '→ no le regala a →'}
                          </span>{' '}
                          <strong>{receiver?.display_name}</strong>
                          {ex.reason && (
                            <span className="text-slate-300">
                              {' '}
                              · ({ex.reason})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await relationalStore.removeDrawExclusion(
                              session.sessionToken,
                              activeEvent.id,
                              ex.id
                            );
                            await loadAdminSuite();
                          }}
                          className="text-[#9E1B1E] font-bold hover:underline cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 6: EJECUCIÓN DEL SORTEO (AUTOMÁTICO Y MANUAL - SECCIONES 8 Y 9) */}
      {activeSection === 'draw-execute' && (
        <div className="space-y-5">
          {metrics?.activeDrawSession ? (
            <div className="rounded-3xl glass-panel-gold p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-xs font-extrabold">
                    ✅ Sorteo Activo #{metrics.activeDrawSession.version_number}
                  </span>
                  <h3 className="text-2xl font-bold text-white mt-2">
                    El sorteo ya fue ejecutado
                  </h3>
                  <p className="text-xs text-slate-300">
                    Ejecutado por{' '}
                    <strong>{metrics.activeDrawSession.executed_by_name}</strong>{' '}
                    el{' '}
                    {formatCostaRicaDateTime(
                      metrics.activeDrawSession.executed_at
                    )}{' '}
                    con {metrics.activeDrawSession.participant_count}{' '}
                    participantes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowResetDrawModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#9E1B1E] hover:bg-[#7F1215] text-white text-xs font-bold shadow-md self-start sm:self-auto cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Reiniciar Sorteo (Con Motivo Auditado)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Modalidad Automática */}
              <div className="rounded-3xl bg-gradient-to-b from-[#0F2D1E] to-[#173D2B] text-white border-2 border-[#D4AF37] p-6 flex flex-col justify-between gap-5 shadow-lg">
                <div className="space-y-3">
                  <span className="px-3 py-1 rounded-full bg-[#D4AF37]/25 text-[#FEF08A] text-xs font-extrabold uppercase">
                    Modalidad Automática Recomendada
                  </span>
                  <h3 className="text-2xl font-bold">
                    Sorteo Automático Criptográfico
                  </h3>
                  <p className="text-xs text-[#F3EDE2]/85 leading-relaxed">
                    El sistema resolverá una permutación biyectiva sin
                    autoasignaciones ni duplicados, respetando las{' '}
                    <strong>{exclusions.length} restricciones</strong>{' '}
                    configuradas para los{' '}
                    <strong>{drawIncludedMembers.length} participantes</strong>{' '}
                    incluidos.
                  </p>

                  <ul className="text-xs space-y-1.5 text-[#FEF08A]">
                    <li>✓ Nadie se regala a sí mismo</li>
                    <li>✓ Todos regalan exactamente a 1 persona</li>
                    <li>✓ Todos reciben exactamente 1 regalo</li>
                    <li>
                      ✓ Resultado estrictamente confidencial en transacción
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={drawIncludedMembers.length < 2}
                  onClick={() => setShowConfirmAutoDrawModal(true)}
                  className="w-full py-4 px-6 rounded-2xl bg-[#9E1B1E] hover:bg-[#C41E24] text-white font-extrabold text-base tracking-wide shadow-xl border border-[#D4AF37] transition-all cursor-pointer disabled:opacity-40"
                >
                  🎄 REALIZAR SORTEO
                </button>
              </div>

              {/* Modalidad Manual Supervisada (Sección 9) */}
              <div className="rounded-3xl glass-panel p-6 space-y-4">
                <div>
                  <span className="px-3 py-1 rounded-full bg-white/10 text-[#F3D98B] border border-white/15 text-xs font-extrabold uppercase">
                    Modalidad Manual (Sección 9)
                  </span>
                  <h3 className="text-xl font-bold text-white mt-2">
                    Asignación Manual Validada
                  </h3>
                  <p className="text-xs text-slate-300">
                    Si realizaron el sorteo con papelitos físicos, registra aquí
                    las parejas. El sistema validará que nadie se regale a sí
                    mismo ni reciba más de una asignación.
                  </p>
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {drawIncludedMembers.map((giver) => (
                    <div
                      key={giver.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs"
                    >
                      <span className="font-bold text-white">
                        {giver.avatar_emoji} {giver.display_name} regala a:
                      </span>
                      <select
                        value={manualAssignmentsMap[giver.id] ?? ''}
                        onChange={(e) =>
                          setManualAssignmentsMap((prev) => ({
                            ...prev,
                            [giver.id]: e.target.value,
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#0D1A15] border border-white/15 text-white font-semibold text-white"
                      >
                        <option value="">Seleccionar destinatario...</option>
                        {drawIncludedMembers
                          .filter((r) => r.id !== giver.id)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.avatar_emoji} {r.display_name}
                            </option>
                          ))}
                      </select>
                    </div>
                  ))}
                </div>

                {!manualValidation.isValid &&
                  Object.keys(manualAssignmentsMap).length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-[11px] text-amber-200 space-y-1">
                      <p className="font-bold">
                        Validaciones pendientes para completar el sorteo manual:
                      </p>
                      <ul className="list-disc pl-4">
                        {manualValidation.errors.slice(0, 3).map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                <button
                  type="button"
                  disabled={!manualValidation.isValid}
                  onClick={() => void handleExecuteManualDraw()}
                  className="w-full py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                >
                  Guardar Sorteo Manual Validado
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECCIÓN 7: HISTORIAL DE ASIGNACIONES Y SORTEOS */}
      {activeSection === 'draw-history' && (
        <div className="space-y-5">
          <div className="rounded-3xl glass-panel p-6 space-y-4">
            <h3 className="text-xl font-bold text-white">
              7. Estado de Revelación e Historial de Sorteos
            </h3>
            <p className="text-xs text-slate-300">
              Por confidencialidad (Sección 8.4), las parejas asignadas están
              protegidas. Aquí puedes verificar quiénes ya abrieron su tarjeta
              secreta y consultar el historial de sorteos anteriores.
            </p>

            {drawHistory.activeSessionProgress.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {drawHistory.activeSessionProgress.map((item) => (
                  <div
                    key={item.giverId}
                    className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{item.giverEmoji}</span>
                      <div>
                        <p className="font-bold text-white">
                          {item.giverName}
                        </p>
                        {item.receiverNameIfAllowed && (
                          <p className="text-[11px] text-[#9E1B1E] font-semibold">
                            → Regala a: {item.receiverNameIfAllowed}
                          </p>
                        )}
                      </div>
                    </div>

                    {item.hasRevealedCard ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 font-bold text-[11px]">
                        ✅ Ya vio su tarjeta
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-200 font-bold text-[11px]">
                        ⏳ Sin abrir aún
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-3">
              <h4 className="text-xs font-extrabold uppercase text-white">
                Historial Completo de Ejecuciones ({drawHistory.sessions.length})
              </h4>
              {drawHistory.sessions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Aún no se ha ejecutado ningún sorteo en este evento.
                </p>
              ) : (
                drawHistory.sessions.map((ds) => (
                  <div
                    key={ds.id}
                    className="p-4 rounded-2xl border border-white/10 bg-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-200"
                  >
                    <div>
                      <span className="font-extrabold text-[#F3D98B]">
                        Sorteo #{ds.version_number} ({ds.mode.toUpperCase()})
                      </span>{' '}
                      · Ejecutado por <strong className="text-white">{ds.executed_by_name}</strong> el{' '}
                      {formatCostaRicaDateTime(ds.executed_at)} (
                      {ds.participant_count} participantes)
                      {ds.status === 'invalidated' && (
                        <p className="text-red-300 mt-1">
                          Reiniciado por {ds.invalidated_by_name} · Motivo: &ldquo;
                          {ds.invalidation_reason}&rdquo;
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-bold self-start sm:self-auto border ${
                        ds.status === 'active'
                          ? 'bg-emerald-500/20 border-emerald-400/35 text-emerald-300'
                          : 'bg-white/10 border-white/15 text-slate-300'
                      }`}
                    >
                      {ds.status === 'active' ? 'Vigente' : 'Invalidado'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 8: PAPELERA GENERAL (RECUPERACIÓN DE REGISTROS ELIMINADOS) */}
      {activeSection === 'trash' && (
        <div className="rounded-3xl glass-panel p-6 space-y-6">
          <div>
            <h3 className="text-xl font-bold text-white">
              8. Papelera de Recuperación del Evento
            </h3>
            <p className="text-xs text-slate-300">
              Recupera participantes o regalos eliminados lógicamente.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white">
              Participantes en Papelera ({trashData.deletedMembers.length})
            </h4>
            {trashData.deletedMembers.length === 0 ? (
              <p className="text-xs text-slate-400">
                No hay participantes en la papelera.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {trashData.deletedMembers.map((dm) => (
                  <div
                    key={dm.id}
                    className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between"
                  >
                    <span className="text-xs font-bold">
                      {dm.avatar_emoji} {dm.display_name}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await relationalStore.restoreParticipant(
                          session.sessionToken,
                          activeEvent.id,
                          dm.id
                        );
                        await loadAdminSuite();
                        notify({
                          type: 'success',
                          title: `${dm.display_name} fue restaurado`,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#070D0B] text-xs font-bold cursor-pointer"
                    >
                      <ArchiveRestore className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white">
              Regalos en Papelera ({trashData.deletedGifts.length})
            </h4>
            {trashData.deletedGifts.length === 0 ? (
              <p className="text-xs text-slate-400">
                No hay regalos eliminados en la papelera.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {trashData.deletedGifts.map((dg) => (
                  <GiftCard
                    key={dg.id}
                    gift={dg}
                    recommendedBudgetCrc={activeEvent.recommended_budget_crc}
                    ownerDisplayName={dg.ownerName}
                    canManage
                    isTrashView
                    onRestore={async (g) => {
                      await relationalStore.restoreGift(
                        session.sessionToken,
                        g.id
                      );
                      await loadAdminSuite();
                      notify({
                        type: 'success',
                        title: `Regalo "${g.name}" recuperado`,
                      });
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECCIÓN 9: AUDITORÍA INMUTABLE (SECCIÓN 12) */}
      {activeSection === 'audit' && (
        <div className="rounded-3xl glass-panel p-6 space-y-4">
          <div>
            <h3 className="text-xl font-bold text-white">
              9. Registro Inmutable de Auditoría ({auditLogs.length} eventos)
            </h3>
            <p className="text-xs text-slate-300">
              Bitácora cronológica de operaciones sensibles (creación/edición de
              eventos, participantes, regalos, cambios de PIN y sorteos).
            </p>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/20 text-[#F3D98B] border border-[#D4AF37]/40 font-mono text-[10px] font-bold">
                      {log.action_type}
                    </span>
                    <span className="font-bold text-white">
                      {log.actor_name}
                    </span>
                  </div>
                  <p className="text-slate-200">{log.summary}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatCostaRicaDateTime(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECCIÓN 10: CONFIGURACIÓN GENERAL Y RESPALDOS CLOUD (SECCIÓN 16) */}
      {activeSection === 'settings' && (
        <div className="rounded-3xl glass-panel p-6 space-y-6">
          <div>
            <h3 className="text-xl font-bold text-white">
              10. Configuración General, Privacidad y Respaldos en la Nube
            </h3>
            <p className="text-xs text-slate-300">
              Exporta copias de respaldo completas o configura permisos
              especiales del evento.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={evAdminViewAssignments}
                onChange={async (e) => {
                  const val = e.target.checked;
                  setEvAdminViewAssignments(val);
                  await relationalStore.updateEvent(
                    session.sessionToken,
                    activeEvent.id,
                    { allow_admin_view_assignments: val }
                  );
                  await refreshActiveEvent();
                  await loadAdminSuite();
                }}
                className="mt-1 w-4 h-4 accent-[#0F2D1E]"
              />
              <div>
                <span className="block text-xs font-bold text-white">
                  Permitir que los administradores consulten la tabla de
                  asignaciones en caso de emergencia
                </span>
                <span className="text-[11px] text-slate-300">
                  Por defecto está DESACTIVADO para que el sorteo también sea
                  secreto para los administradores que participan.
                </span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-white/5 border border-[#D4AF37]/30 space-y-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-white" />
                <span>Exportar Respaldo Completo (JSON Cloud)</span>
              </h4>
              <p className="text-xs text-slate-300">
                Descarga una copia íntegra con todos los eventos, participantes,
                listas de deseos, sorteos e historial de auditoría.
              </p>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#070D0B] text-xs font-bold cursor-pointer"
              >
                Descargar respaldo ahora
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-white/5 border border-[#D4AF37]/30 space-y-3">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#9E1B1E]" />
                <span>Restaurar desde Copia de Respaldo</span>
              </h4>
              <p className="text-xs text-slate-300">
                Importa un archivo JSON previamente exportado por Navidad
                Familiar.
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9E1B1E] text-white text-xs font-bold cursor-pointer">
                <span>Seleccionar archivo .json</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      relationalStore.importCloudBackup(
                        session.sessionToken,
                        activeEvent.id,
                        text
                      );
                      await refreshActiveEvent();
                      await loadAdminSuite();
                      notify({
                        type: 'success',
                        title: 'Respaldo restaurado correctamente',
                      });
                    } catch (err) {
                      notify({
                        type: 'error',
                        title: 'Archivo inválido',
                        description:
                          err instanceof Error ? err.message : 'Error',
                      });
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN PREVIA AL SORTEO AUTOMÁTICO (SECCIÓN 8.3) */}
      <ConfirmDialog
        isOpen={showConfirmDeleteEvent}
        title={`¿Eliminar el evento "${activeEvent.name}"?`}
        description="Se eliminará el evento actual y regresarás a la pantalla principal de selección de eventos."
        confirmLabel="Sí, eliminar evento"
        variant="danger"
        onCancel={() => setShowConfirmDeleteEvent(false)}
        onConfirm={async () => {
          try {
            await relationalStore.deleteEvent(
              session.sessionToken,
              activeEvent.id
            );
            setShowConfirmDeleteEvent(false);
            notify({
              type: 'info',
              title: 'Evento eliminado correctamente',
            });
            logout();
          } catch (err) {
            notify({
              type: 'error',
              title: 'No se pudo eliminar el evento',
              description: err instanceof Error ? err.message : 'Error',
            });
          }
        }}
      />

      <ConfirmDialog
        isOpen={showConfirmAutoDrawModal}
        title="Confirmación Final para Realizar el Sorteo"
        description={`Se incluirán ${drawIncludedMembers.length} participantes activos y se aplicarán ${exclusions.length} restricciones configuradas. El resultado será estrictamente confidencial y cada participante solo podrá ver a quién le corresponde regalar.`}
        confirmLabel="Confirmar y Realizar Sorteo"
        variant="festive"
        onCancel={() => setShowConfirmAutoDrawModal(false)}
        onConfirm={() => void handleExecuteAutomaticDraw()}
      >
        <div className="p-3.5 rounded-2xl bg-white/5 border border-[#D4AF37]/40 text-xs space-y-1">
          <p className="font-bold text-white">
            Participantes incluidos ({drawIncludedMembers.length}):
          </p>
          <p className="text-slate-200">
            {drawIncludedMembers
              .map((m) => `${m.avatar_emoji} ${m.display_name}`)
              .join(' · ')}
          </p>
        </div>
      </ConfirmDialog>

      {/* MODAL PARA REINICIAR EL SORTEO CON MOTIVO OBLIGATORIO (SECCIÓN 8.5) */}
      <ConfirmDialog
        isOpen={showResetDrawModal}
        title="Reiniciar e Invalidar el Sorteo Actual"
        description="Esta operación invalidará todas las asignaciones actuales y quedará registrada en el historial de auditoría. Ingresa el motivo del reinicio:"
        confirmLabel="Invalidar Sorteo Actual"
        variant="danger"
        onCancel={() => setShowResetDrawModal(false)}
        onConfirm={() => void handleConfirmResetDraw()}
      >
        <input
          type="text"
          required
          value={resetReasonInput}
          onChange={(e) => setResetReasonInput(e.target.value)}
          placeholder="Ej: Se incorporó un familiar más antes de entregar regalos"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1A15] border border-white/15 text-white text-xs"
        />
      </ConfirmDialog>

      {/* MODAL PARA RESTABLECER EL PIN DE UN PARTICIPANTE (SECCIÓN 3.4) */}
      <ConfirmDialog
        isOpen={Boolean(pinResetTarget)}
        title={`Restablecer PIN de ${pinResetTarget?.display_name ?? ''}`}
        description="Selecciona cómo deseas restablecer el acceso de este participante. La operación quedará registrada en la auditoría del evento."
        confirmLabel="Aplicar Restablecimiento"
        variant="warning"
        onCancel={() => setPinResetTarget(null)}
        onConfirm={() => void handleConfirmPinReset()}
      >
        <div className="space-y-3 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={pinResetMode === 'require_new_pin_on_login'}
              onChange={() => setPinResetMode('require_new_pin_on_login')}
            />
            <span className="font-semibold">
              Solicitar que cree un nuevo PIN de 6 dígitos en su próximo ingreso
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={pinResetMode === 'set_temporary_pin'}
              onChange={() => setPinResetMode('set_temporary_pin')}
            />
            <span className="font-semibold">
              Asignarle directamente un nuevo PIN de 6 dígitos
            </span>
          </label>

          {pinResetMode === 'set_temporary_pin' && (
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={tempPinValue}
              onChange={(e) =>
                setTempPinValue(e.target.value.replace(/\D/g, ''))
              }
              placeholder="Escribe los 6 dígitos numéricos"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0D1A15] border border-white/15 text-white text-sm tracking-widest font-bold"
            />
          )}
        </div>
      </ConfirmDialog>

      {/* MODAL PARA QUE UN ADMIN AGREGUE O EDITE UN REGALO */}
      <GiftFormModal
        isOpen={isAdminGiftModalOpen}
        eventId={activeEvent.id}
        recommendedBudgetCrc={activeEvent.recommended_budget_crc}
        initialGift={adminEditingGift}
        onClose={() => {
          setIsAdminGiftModalOpen(false);
          setAdminEditingGift(null);
        }}
        onSave={async (payload) => {
          if (adminEditingGift) {
            await relationalStore.updateGift(
              session.sessionToken,
              adminEditingGift.id,
              payload
            );
          } else {
            await relationalStore.createGift(session.sessionToken, {
              ...payload,
              targetMemberId: adminTargetMemberForGift,
            });
          }
          await loadAdminSuite();
          notify({
            type: 'success',
            title: 'Lista de deseos actualizada por administrador',
          });
        }}
      />
    </div>
  );
};
