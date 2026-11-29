// =============================================================================
// REPOSITORIO TRANSACCIONAL UNIFICADO (100% SUPABASE CLOUD + FALLBACK LOCAL)
// Cuando Supabase está configurado (por .env / GitHub Secrets o desde la UI),
// TODAS las operaciones (eventos, participantes, PIN, regalos, privacidad RLS,
// sorteos automáticos/manuales, papelera y auditoría) se ejecutan directamente
// contra la base de datos PostgreSQL de Supabase en la nube.
// =============================================================================

import {
  AuditActionType,
  AuditLogEntry,
  AuthenticatedSession,
  DrawAssignment,
  DrawExclusion,
  DrawMode,
  DrawSession,
  EventAdminMetrics,
  EventMember,
  EventStatus,
  FamilyEvent,
  GiftItem,
  GiftPriority,
  ListAccessSetting,
  MemberRole,
  MyDrawRecipientView,
  PinAuthResponse,
  PinCredentialRecord,
  PublicRosterMember,
} from '../types/database';
import {
  generateAutomaticDrawAssignments,
  ProposedPair,
  validateDrawAssignments,
} from '../utils/drawAlgorithm';
import {
  calculateLockoutSeconds,
  generateSecureTokenHex,
  hashPinSecurely,
  isValidSixDigitPin,
  verifyPinAgainstHash,
} from '../utils/pinCrypto';
import {
  getInMemorySessionMeta,
  getSupabaseClient,
  setInMemorySessionToken,
} from '../lib/supabase';

const DB_STORAGE_KEY = 'navidad_familiar_relational_db_v1';

export interface RelationalDatabaseSnapshot {
  version: number;
  exportedAt: string;
  events: FamilyEvent[];
  event_members: EventMember[];
  pin_credentials: PinCredentialRecord[];
  list_access_settings: ListAccessSetting[];
  gifts: GiftItem[];
  draw_exclusions: DrawExclusion[];
  draw_sessions: DrawSession[];
  draw_assignments: DrawAssignment[];
  audit_logs: AuditLogEntry[];
}

interface InternalSessionRecord {
  sessionToken: string;
  eventId: string;
  memberId: string;
  expiresAtMs: number;
}

const activeMemorySessions = new Map<string, InternalSessionRecord>();

function createInitialSeedDatabase(): RelationalDatabaseSnapshot {
  const now = new Date().toISOString();
  const event2026Id = 'e1000000-0000-4000-8000-000000002026';
  const event2027Id = 'e1000000-0000-4000-8000-000000002027';

  const mAbuela = 'a1000000-0000-4000-8000-000000000001';
  const mCarlos = 'a1000000-0000-4000-8000-000000000002';
  const mMariana = 'a1000000-0000-4000-8000-000000000003';
  const mDiego = 'a1000000-0000-4000-8000-000000000004';
  const mSofia = 'a1000000-0000-4000-8000-000000000005';
  const mAndres = 'a1000000-0000-4000-8000-000000000006';

  const events: FamilyEvent[] = [
    {
      id: event2026Id,
      slug: 'navidad-familia-2026',
      name: 'Amigo Secreto Navidad 2026',
      description:
        'Intercambio tradicional de Nochebuena en casa de los abuelos. Recuerden registrar al menos 2 o 3 opciones de regalo en su lista de deseos antes del cierre.',
      cover_image_url: null,
      event_date: '2026-12-24',
      gift_deadline: '2026-12-20T23:59:59-06:00',
      recommended_budget_crc: 25000,
      max_gifts_per_member: 8,
      status: 'active',
      draw_mode: 'automatic',
      visibility_public_lists_default: false,
      allow_admin_view_assignments: false,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: event2027Id,
      slug: 'intercambio-reyes-2027',
      name: 'Intercambio Familiar de Reyes 2027',
      description:
        'Almuerzo familiar de año nuevo con intercambio de libros, juegos de mesa y detalles artesanales.',
      cover_image_url: null,
      event_date: '2027-01-06',
      gift_deadline: '2027-01-03T23:59:59-06:00',
      recommended_budget_crc: 15000,
      max_gifts_per_member: 6,
      status: 'draft',
      draw_mode: 'automatic',
      visibility_public_lists_default: true,
      allow_admin_view_assignments: false,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
  ];

  const event_members: EventMember[] = [
    {
      id: mAbuela,
      event_id: event2026Id,
      display_name: 'Abuela Elena',
      avatar_emoji: '🤶',
      role: 'admin',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: mDiego,
      event_id: event2026Id,
      display_name: 'Diego (Organizador)',
      avatar_emoji: '🦌',
      role: 'admin',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: mMariana,
      event_id: event2026Id,
      display_name: 'Mariana',
      avatar_emoji: '🌟',
      role: 'participant',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: mCarlos,
      event_id: event2026Id,
      display_name: 'Tío Carlos',
      avatar_emoji: '🎅',
      role: 'participant',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: mSofia,
      event_id: event2026Id,
      display_name: 'Sofía',
      avatar_emoji: '🎁',
      role: 'participant',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: mAndres,
      event_id: event2026Id,
      display_name: 'Andrés',
      avatar_emoji: '⛄',
      role: 'participant',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    },
  ];

  const list_access_settings: ListAccessSetting[] = [
    { member_id: mAbuela, event_id: event2026Id, allow_all_participants_view: true, updated_at: now },
    { member_id: mDiego, event_id: event2026Id, allow_all_participants_view: true, updated_at: now },
    { member_id: mMariana, event_id: event2026Id, allow_all_participants_view: false, updated_at: now },
    { member_id: mCarlos, event_id: event2026Id, allow_all_participants_view: false, updated_at: now },
    { member_id: mSofia, event_id: event2026Id, allow_all_participants_view: true, updated_at: now },
    { member_id: mAndres, event_id: event2026Id, allow_all_participants_view: false, updated_at: now },
  ];

  const gifts: GiftItem[] = [
    {
      id: 'f1000000-0000-4000-8000-000000000001',
      event_id: event2026Id,
      member_id: mAbuela,
      name: 'Juego de tazas de cerámica artesanal para café chorreado',
      approximate_price_crc: 18500,
      store_name: 'Cemaco / Mercado Artesanal',
      image_url:
        'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80',
      product_url: 'https://www.cemaco.co.cr',
      description: 'Color crema o verde pino, aptas para microondas.',
      priority: 'high',
      status: 'active',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: 'f1000000-0000-4000-8000-000000000003',
      event_id: event2026Id,
      member_id: mDiego,
      name: 'Prensa Francesa térmica de acero inoxidable 1L',
      approximate_price_crc: 24500,
      store_name: 'Automercado / Britt Shop',
      image_url:
        'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80',
      product_url: 'https://www.automercado.cr',
      description: 'Ideal para preparar café de Tarrazú en las mañanas.',
      priority: 'high',
      status: 'active',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
  ];

  return {
    version: 1,
    exportedAt: now,
    events,
    event_members,
    pin_credentials: [],
    list_access_settings,
    gifts,
    draw_exclusions: [],
    draw_sessions: [],
    draw_assignments: [],
    audit_logs: [],
  };
}

class RelationalStore {
  private loadDb(): RelationalDatabaseSnapshot {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (!raw) {
        const seed = createInitialSeedDatabase();
        this.saveDb(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as RelationalDatabaseSnapshot;
      if (!parsed || !Array.isArray(parsed.events)) {
        const seed = createInitialSeedDatabase();
        this.saveDb(seed);
        return seed;
      }
      return parsed;
    } catch {
      return createInitialSeedDatabase();
    }
  }

  private saveDb(db: RelationalDatabaseSnapshot): void {
    db.exportedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Cuota excedida
    }
  }

  private appendAudit(
    db: RelationalDatabaseSnapshot,
    params: {
      eventId: string;
      actorMemberId?: string | null;
      actorName: string;
      actionType: AuditActionType;
      entityType: string;
      entityId?: string | null;
      summary: string;
      previousData?: Record<string, unknown> | null;
      newData?: Record<string, unknown> | null;
    }
  ): void {
    db.audit_logs.unshift({
      id: crypto.randomUUID(),
      event_id: params.eventId,
      actor_member_id: params.actorMemberId ?? null,
      actor_name: params.actorName,
      action_type: params.actionType,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      summary: params.summary,
      previous_data: params.previousData ?? null,
      new_data: params.newData ?? null,
      created_at: new Date().toISOString(),
    });
  }

  public verifyActiveSession(sessionToken: string | null): {
    member: EventMember;
    event: FamilyEvent;
  } {
    if (!sessionToken) {
      throw new Error('Sesión no autenticada. Por favor ingresa con tu PIN de 6 dígitos.');
    }
    const record = activeMemorySessions.get(sessionToken);
    if (!record || record.expiresAtMs < Date.now()) {
      activeMemorySessions.delete(sessionToken);
      throw new Error('Tu sesión ha expirado por seguridad. Vuelve a introducir tu PIN.');
    }

    const db = this.loadDb();
    const member = db.event_members.find(
      (m) => m.id === record.memberId && m.is_active && !m.deleted_at
    );
    if (!member) {
      activeMemorySessions.delete(sessionToken);
      throw new Error('El participante asociado a la sesión no está activo.');
    }

    const event = db.events.find((e) => e.id === member.event_id && !e.deleted_at);
    if (!event) {
      throw new Error('El evento seleccionado ya no se encuentra disponible.');
    }

    return { member, event };
  }

  public verifyAdminAccess(sessionToken: string | null, eventId: string): EventMember {
    const { member } = this.verifyActiveSession(sessionToken);
    if (member.event_id !== eventId || member.role !== 'admin') {
      throw new Error(
        'Acceso denegado (RLS): Esta operación requiere privilegios de Administrador del evento.'
      );
    }
    return member;
  }

  // ---------------------------------------------------------------------------
  // 1. EVENTOS PÚBLICOS Y GESTIÓN MULTIEVENTO
  // ---------------------------------------------------------------------------

  public async listEvents(includeDeletedForAdminToken?: string | null): Promise<FamilyEvent[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .is('deleted_at', null)
        .order('event_date', { ascending: false });
      if (!error && data) {
        return data as FamilyEvent[];
      }
    }

    const db = this.loadDb();
    let allowDeleted = false;
    if (includeDeletedForAdminToken) {
      try {
        const { member } = this.verifyActiveSession(includeDeletedForAdminToken);
        allowDeleted = member.role === 'admin';
      } catch {
        allowDeleted = false;
      }
    }

    return db.events
      .filter((e) => (allowDeleted ? true : !e.deleted_at))
      .sort((a, b) => b.event_date.localeCompare(a.event_date));
  }

  public async createEvent(
    sessionToken: string | null,
    payload: {
      name: string;
      description: string;
      cover_image_url?: string | null;
      event_date: string;
      gift_deadline: string;
      recommended_budget_crc: number;
      max_gifts_per_member: number;
      status: EventStatus;
      draw_mode: DrawMode;
      visibility_public_lists_default: boolean;
      allow_admin_view_assignments: boolean;
      initialAdminName?: string;
      copyMembersFromEventId?: string | null;
    }
  ): Promise<{ event: FamilyEvent; createdAdminMember: EventMember }> {
    const cleanName = payload.name.trim();
    if (cleanName.length < 3) {
      throw new Error('El nombre del evento debe tener al menos 3 caracteres.');
    }

    const baseSlug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('app_create_family_event', {
        p_slug: slug,
        p_name: cleanName,
        p_description: payload.description.trim(),
        p_event_date: payload.event_date,
        p_gift_deadline: payload.gift_deadline,
        p_recommended_budget_crc: Math.max(0, Number(payload.recommended_budget_crc) || 0),
        p_max_gifts_per_member: Math.min(50, Math.max(1, Number(payload.max_gifts_per_member) || 8)),
        p_status: payload.status,
        p_draw_mode: payload.draw_mode,
        p_visibility_public_lists_default: payload.visibility_public_lists_default,
        p_allow_admin_view_assignments: payload.allow_admin_view_assignments,
        p_initial_admin_name: payload.initialAdminName?.trim() || 'Administrador Principal',
        p_copy_from_event_id: payload.copyMembersFromEventId || null,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data) {
        let createdEvent = data.event as FamilyEvent;
        if (payload.cover_image_url) {
          const { data: updatedEv } = await supabase
            .from('events')
            .update({ cover_image_url: payload.cover_image_url })
            .eq('id', createdEvent.id)
            .select('*')
            .single();
          if (updatedEv) {
            createdEvent = updatedEv as FamilyEvent;
          }
        }
        return {
          event: createdEvent,
          createdAdminMember: data.createdAdminMember as EventMember,
        };
      }
    }

    const db = this.loadDb();
    let actorName = payload.initialAdminName?.trim() || 'Administrador Principal';
    let actorEmoji = '🦌';

    if (sessionToken) {
      try {
        const { member } = this.verifyActiveSession(sessionToken);
        actorName = member.display_name;
        actorEmoji = member.avatar_emoji;
      } catch {
        // Creado desde pantalla inicial
      }
    }

    const now = new Date().toISOString();
    const newEvent: FamilyEvent = {
      id: crypto.randomUUID(),
      slug,
      name: cleanName,
      description: payload.description.trim(),
      cover_image_url: payload.cover_image_url ?? null,
      event_date: payload.event_date,
      gift_deadline: payload.gift_deadline,
      recommended_budget_crc: Math.max(0, Number(payload.recommended_budget_crc) || 0),
      max_gifts_per_member: Math.min(50, Math.max(1, Number(payload.max_gifts_per_member) || 8)),
      status: payload.status,
      draw_mode: payload.draw_mode,
      visibility_public_lists_default: payload.visibility_public_lists_default,
      allow_admin_view_assignments: payload.allow_admin_view_assignments,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };

    db.events.push(newEvent);

    const createdAdminMember: EventMember = {
      id: crypto.randomUUID(),
      event_id: newEvent.id,
      display_name: actorName,
      avatar_emoji: actorEmoji,
      role: 'admin',
      is_active: true,
      included_in_draw: true,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    };

    db.event_members.push(createdAdminMember);
    db.list_access_settings.push({
      member_id: createdAdminMember.id,
      event_id: newEvent.id,
      allow_all_participants_view: newEvent.visibility_public_lists_default,
      updated_at: now,
    });

    if (payload.copyMembersFromEventId) {
      const sourceMembers = db.event_members.filter(
        (m) =>
          m.event_id === payload.copyMembersFromEventId &&
          !m.deleted_at &&
          m.display_name.toLowerCase() !== actorName.toLowerCase()
      );
      for (const sm of sourceMembers) {
        const clonedId = crypto.randomUUID();
        db.event_members.push({
          id: clonedId,
          event_id: newEvent.id,
          display_name: sm.display_name,
          avatar_emoji: sm.avatar_emoji,
          role: sm.role,
          is_active: true,
          included_in_draw: sm.included_in_draw,
          joined_at: now,
          updated_at: now,
          deleted_at: null,
        });
        db.list_access_settings.push({
          member_id: clonedId,
          event_id: newEvent.id,
          allow_all_participants_view: newEvent.visibility_public_lists_default,
          updated_at: now,
        });
      }
    }

    this.appendAudit(db, {
      eventId: newEvent.id,
      actorMemberId: createdAdminMember.id,
      actorName,
      actionType: 'EVENT_CREATED',
      entityType: 'events',
      entityId: newEvent.id,
      summary: `Se creó el evento "${newEvent.name}" programado para ${newEvent.event_date}.`,
    });

    this.saveDb(db);
    return { event: newEvent, createdAdminMember };
  }

  public async updateEvent(
    sessionToken: string | null,
    eventId: string,
    updates: Partial<
      Pick<
        FamilyEvent,
        | 'name'
        | 'description'
        | 'cover_image_url'
        | 'event_date'
        | 'gift_deadline'
        | 'recommended_budget_crc'
        | 'max_gifts_per_member'
        | 'status'
        | 'draw_mode'
        | 'visibility_public_lists_default'
        | 'allow_admin_view_assignments'
      >
    >
  ): Promise<FamilyEvent> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const meta = getInMemorySessionMeta();
      const { data, error } = await supabase
        .from('events')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', eventId)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'No se pudo actualizar el evento en Supabase.');
      }

      await supabase.from('audit_logs').insert({
        event_id: eventId,
        actor_member_id: meta?.memberId ?? null,
        actor_name: meta?.displayName ?? 'Administrador',
        action_type: 'EVENT_UPDATED',
        entity_type: 'events',
        entity_id: eventId,
        summary: `${meta?.displayName ?? 'Admin'} actualizó la configuración del evento "${data.name}".`,
      });

      return data as FamilyEvent;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const idx = db.events.findIndex((e) => e.id === eventId);
    if (idx === -1) {
      throw new Error('Evento no encontrado.');
    }

    const updated: FamilyEvent = {
      ...db.events[idx],
      ...updates,
      name: updates.name !== undefined ? updates.name.trim() : db.events[idx].name,
      updated_at: new Date().toISOString(),
    };

    db.events[idx] = updated;
    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'EVENT_UPDATED',
      entityType: 'events',
      entityId: eventId,
      summary: `${admin.display_name} actualizó la configuración del evento "${updated.name}".`,
    });

    this.saveDb(db);
    return updated;
  }

  public async deleteEvent(
    sessionToken: string | null,
    eventId: string
  ): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const now = new Date().toISOString();
      // Intentar eliminación directa o marcado como deleted_at
      const { error: delError } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId);

      if (delError) {
        const { error: softErr } = await supabase
          .from('events')
          .update({ deleted_at: now, updated_at: now })
          .eq('id', eventId);

        if (softErr) {
          throw new Error(
            softErr.message || 'No se pudo eliminar el evento en Supabase.'
          );
        }
      }
    }

    const db = this.loadDb();
    db.events = db.events.filter((e) => e.id !== eventId);
    db.event_members = db.event_members.filter((m) => m.event_id !== eventId);
    db.gifts = db.gifts.filter((g) => g.event_id !== eventId);
    db.draw_exclusions = db.draw_exclusions.filter((ex) => ex.event_id !== eventId);
    db.draw_sessions = db.draw_sessions.filter((ds) => ds.event_id !== eventId);
    db.draw_assignments = db.draw_assignments.filter((da) => da.event_id !== eventId);
    this.saveDb(db);
  }

  // ---------------------------------------------------------------------------
  // 2. ROSTER PÚBLICO Y AUTENTICACIÓN MEDIANTE PIN DE 6 DÍGITOS
  // ---------------------------------------------------------------------------

  public async getPublicEventRoster(eventId: string): Promise<PublicRosterMember[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('app_get_public_event_roster', {
        p_event_id: eventId,
      });
      if (!error && data) {
        return (data as PublicRosterMember[]).map((row) => ({
          ...row,
          included_in_draw: row.included_in_draw ?? true,
          must_reset_pin: row.must_reset_pin ?? false,
          is_locked: row.is_locked ?? false,
        }));
      }
    }

    const db = this.loadDb();
    const credByMember = new Map(db.pin_credentials.map((c) => [c.member_id, c]));
    const nowMs = Date.now();

    return db.event_members
      .filter((m) => m.event_id === eventId && m.is_active && !m.deleted_at)
      .sort((a, b) => a.display_name.localeCompare(b.display_name, 'es'))
      .map((m) => {
        const cred = credByMember.get(m.id);
        const hasPinConfigured = Boolean(cred && !cred.must_reset_pin && cred.pin_hash);
        const lockedUntilMs = cred?.locked_until ? new Date(cred.locked_until).getTime() : 0;
        const isLocked = lockedUntilMs > nowMs;

        return {
          member_id: m.id,
          event_id: m.event_id,
          display_name: m.display_name,
          avatar_emoji: m.avatar_emoji,
          role: m.role,
          is_active: m.is_active,
          included_in_draw: m.included_in_draw,
          has_pin_configured: hasPinConfigured,
          must_reset_pin: Boolean(cred?.must_reset_pin),
          is_locked: isLocked,
          locked_until: isLocked ? cred?.locked_until : null,
        };
      });
  }

  public async setupInitialPin(
    memberId: string,
    pin: string,
    confirmPin: string
  ): Promise<PinAuthResponse> {
    if (!isValidSixDigitPin(pin)) {
      return {
        success: false,
        message: 'El PIN debe estar compuesto por exactamente 6 dígitos numéricos (0-9).',
      };
    }

    if (pin !== confirmPin) {
      return {
        success: false,
        message: 'Los dos PIN ingresados no coinciden. Por favor verifícalos.',
      };
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('app_setup_initial_pin', {
        p_member_id: memberId,
        p_pin: pin,
        p_user_agent: navigator.userAgent,
      });

      if (error) {
        return { success: false, message: error.message };
      }

      if (data) {
        const sessionToken = data.session_token as string;
        const session: AuthenticatedSession = {
          sessionToken,
          eventId: data.event_id,
          memberId: data.member_id,
          displayName: data.display_name,
          avatarEmoji: data.avatar_emoji || '🎄',
          role: data.role,
          expiresAt: data.expires_at,
        };
        setInMemorySessionToken(sessionToken, {
          memberId: session.memberId,
          eventId: session.eventId,
          displayName: session.displayName,
          role: session.role,
        });
        return {
          success: true,
          session,
          message: '¡PIN de 6 dígitos creado y guardado en Supabase Cloud!',
        };
      }
    }

    const db = this.loadDb();
    const member = db.event_members.find(
      (m) => m.id === memberId && m.is_active && !m.deleted_at
    );
    if (!member) {
      return {
        success: false,
        message: 'El participante seleccionado no existe o fue desactivado.',
      };
    }

    const existingIdx = db.pin_credentials.findIndex((c) => c.member_id === memberId);
    if (existingIdx !== -1 && !db.pin_credentials[existingIdx].must_reset_pin) {
      return {
        success: false,
        message:
          'Este participante ya cuenta con un PIN configurado. Utiliza la pantalla de desbloqueo.',
      };
    }

    const { hashHex, saltHex, algorithm } = await hashPinSecurely(pin);
    const now = new Date().toISOString();
    const credentialRecord: PinCredentialRecord = {
      member_id: memberId,
      pin_hash: hashHex,
      salt_hex: saltHex,
      hash_algorithm: algorithm,
      failed_attempts: 0,
      locked_until: null,
      last_failed_at: null,
      last_changed_at: now,
      must_reset_pin: false,
    };

    if (existingIdx !== -1) {
      db.pin_credentials[existingIdx] = credentialRecord;
    } else {
      db.pin_credentials.push(credentialRecord);
    }

    if (!db.list_access_settings.some((s) => s.member_id === memberId)) {
      const ev = db.events.find((e) => e.id === member.event_id);
      db.list_access_settings.push({
        member_id: memberId,
        event_id: member.event_id,
        allow_all_participants_view: ev?.visibility_public_lists_default ?? false,
        updated_at: now,
      });
    }

    this.appendAudit(db, {
      eventId: member.event_id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'PIN_CREATED',
      entityType: 'pin_credentials',
      entityId: member.id,
      summary: `${member.display_name} configuró su PIN personal de 6 dígitos en su primer acceso.`,
    });

    this.saveDb(db);

    const session = this.issueInMemorySession(member);
    return {
      success: true,
      session,
      message: 'PIN configurado de forma segura. ¡Bienvenido(a) a Navidad Familiar!',
    };
  }

  public async verifyPinLogin(memberId: string, pin: string): Promise<PinAuthResponse> {
    if (!isValidSixDigitPin(pin)) {
      return {
        success: false,
        message: 'Introduce los 6 dígitos numéricos de tu PIN.',
      };
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('app_verify_pin_login', {
        p_member_id: memberId,
        p_pin: pin,
        p_user_agent: navigator.userAgent,
      });

      if (error) {
        return { success: false, message: error.message };
      }

      if (data?.success) {
        const sessionToken = data.session_token as string;
        const session: AuthenticatedSession = {
          sessionToken,
          eventId: data.event_id,
          memberId: data.member_id,
          displayName: data.display_name,
          avatarEmoji: data.avatar_emoji || '🎄',
          role: data.role,
          expiresAt: data.expires_at,
        };
        setInMemorySessionToken(sessionToken, {
          memberId: session.memberId,
          eventId: session.eventId,
          displayName: session.displayName,
          role: session.role,
        });
        return {
          success: true,
          session,
          message: `¡Hola de nuevo, ${session.displayName}!`,
        };
      }

      return {
        success: false,
        locked: Boolean(data?.locked),
        lockedUntil: data?.locked_until ?? null,
        remainingSeconds: Number(data?.remaining_seconds ?? 0),
        failedAttempts: Number(data?.failed_attempts ?? 0),
        message: data?.message ?? 'PIN incorrecto.',
      };
    }

    const db = this.loadDb();
    const member = db.event_members.find(
      (m) => m.id === memberId && m.is_active && !m.deleted_at
    );
    if (!member) {
      return { success: false, message: 'Credenciales inválidas.' };
    }

    const credIdx = db.pin_credentials.findIndex((c) => c.member_id === memberId);
    if (credIdx === -1 || db.pin_credentials[credIdx].must_reset_pin) {
      return {
        success: false,
        message: 'Debes configurar tu nuevo PIN de 6 dígitos antes de ingresar.',
      };
    }

    const cred = db.pin_credentials[credIdx];
    const nowMs = Date.now();

    if (cred.locked_until) {
      const lockMs = new Date(cred.locked_until).getTime();
      if (lockMs > nowMs) {
        const remainingSeconds = Math.ceil((lockMs - nowMs) / 1000);
        return {
          success: false,
          locked: true,
          lockedUntil: cred.locked_until,
          remainingSeconds,
          failedAttempts: cred.failed_attempts,
          message: `Demasiados intentos fallidos. Intenta de nuevo en ${remainingSeconds} segundos.`,
        };
      }
    }

    const matches = await verifyPinAgainstHash(pin, cred.pin_hash, cred.salt_hex);
    if (matches) {
      db.pin_credentials[credIdx] = {
        ...cred,
        failed_attempts: 0,
        locked_until: null,
        last_failed_at: null,
      };
      this.saveDb(db);

      const session = this.issueInMemorySession(member);
      return {
        success: true,
        session,
        message: `¡Hola de nuevo, ${member.display_name}!`,
      };
    }

    const newFailed = cred.failed_attempts + 1;
    const lockoutSeconds = calculateLockoutSeconds(newFailed);
    const lockedUntil =
      lockoutSeconds > 0 ? new Date(nowMs + lockoutSeconds * 1000).toISOString() : null;

    db.pin_credentials[credIdx] = {
      ...cred,
      failed_attempts: newFailed,
      locked_until: lockedUntil,
      last_failed_at: new Date(nowMs).toISOString(),
    };

    if (lockedUntil) {
      this.appendAudit(db, {
        eventId: member.event_id,
        actorMemberId: member.id,
        actorName: member.display_name,
        actionType: 'PIN_LOCKOUT',
        entityType: 'pin_credentials',
        entityId: member.id,
        summary: `Se activó bloqueo temporal de ${lockoutSeconds}s para ${member.display_name} tras ${newFailed} intentos fallidos de PIN.`,
      });
    }

    this.saveDb(db);

    const attemptsLeftBeforeNextLock =
      newFailed < 3 ? 3 - newFailed : newFailed < 5 ? 5 - newFailed : 0;

    return {
      success: false,
      locked: Boolean(lockedUntil),
      lockedUntil,
      remainingSeconds: lockoutSeconds,
      failedAttempts: newFailed,
      message: lockedUntil
        ? `PIN incorrecto. Por seguridad, el teclado se ha bloqueado durante ${Math.ceil(
            lockoutSeconds / 60
          )} minuto(s).`
        : `PIN incorrecto (${attemptsLeftBeforeNextLock} intento(s) restante(s) antes de bloqueo temporal).`,
    };
  }

  public async changeOwnPin(
    sessionToken: string | null,
    currentPin: string,
    newPin: string,
    confirmNewPin: string
  ): Promise<{ success: boolean; message: string }> {
    if (!isValidSixDigitPin(newPin)) {
      throw new Error('El nuevo PIN debe tener exactamente 6 dígitos numéricos.');
    }
    if (newPin !== confirmNewPin) {
      throw new Error('La confirmación del nuevo PIN no coincide.');
    }
    if (currentPin === newPin) {
      throw new Error('El nuevo PIN debe ser diferente al PIN actual.');
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('app_change_own_pin', {
        p_current_pin: currentPin,
        p_new_pin: newPin,
      });
      if (error) {
        throw new Error(error.message);
      }
      return {
        success: true,
        message: data?.message || 'Tu PIN fue actualizado en Supabase Cloud.',
      };
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();
    const credIdx = db.pin_credentials.findIndex((c) => c.member_id === member.id);
    if (credIdx === -1) {
      throw new Error('No se encontró credencial previa configurada.');
    }

    const cred = db.pin_credentials[credIdx];
    const validCurrent = await verifyPinAgainstHash(currentPin, cred.pin_hash, cred.salt_hex);
    if (!validCurrent) {
      throw new Error('Tu PIN actual ingresado no es correcto.');
    }

    const { hashHex, saltHex, algorithm } = await hashPinSecurely(newPin);
    db.pin_credentials[credIdx] = {
      ...cred,
      pin_hash: hashHex,
      salt_hex: saltHex,
      hash_algorithm: algorithm,
      failed_attempts: 0,
      locked_until: null,
      last_changed_at: new Date().toISOString(),
      must_reset_pin: false,
    };

    this.appendAudit(db, {
      eventId: member.event_id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'PIN_CHANGED',
      entityType: 'pin_credentials',
      entityId: member.id,
      summary: `${member.display_name} actualizó su PIN personal desde su perfil.`,
    });

    this.saveDb(db);
    return {
      success: true,
      message: 'Tu PIN de 6 dígitos fue actualizado correctamente.',
    };
  }

  public async adminResetMemberPin(
    sessionToken: string | null,
    eventId: string,
    targetMemberId: string,
    mode: 'require_new_pin_on_login' | 'set_temporary_pin',
    temporaryPin?: string
  ): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.rpc('app_admin_reset_member_pin', {
        p_event_id: eventId,
        p_target_member_id: targetMemberId,
        p_mode: mode,
        p_temporary_pin: temporaryPin || null,
      });
      if (error) {
        throw new Error(error.message);
      }
      return;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const targetMember = db.event_members.find(
      (m) => m.id === targetMemberId && m.event_id === eventId
    );
    if (!targetMember) {
      throw new Error('Participante no encontrado en este evento.');
    }

    const credIdx = db.pin_credentials.findIndex((c) => c.member_id === targetMemberId);
    const now = new Date().toISOString();

    if (mode === 'require_new_pin_on_login') {
      if (credIdx !== -1) {
        db.pin_credentials.splice(credIdx, 1);
      }
      this.appendAudit(db, {
        eventId,
        actorMemberId: admin.id,
        actorName: admin.display_name,
        actionType: 'PIN_RESET_BY_ADMIN',
        entityType: 'pin_credentials',
        entityId: targetMember.id,
        summary: `${admin.display_name} restableció el PIN de ${targetMember.display_name} para que cree uno nuevo en su próximo ingreso.`,
      });
    } else {
      if (!temporaryPin || !isValidSixDigitPin(temporaryPin)) {
        throw new Error('El PIN asignado debe tener exactamente 6 dígitos numéricos.');
      }
      const { hashHex, saltHex, algorithm } = await hashPinSecurely(temporaryPin);
      const record: PinCredentialRecord = {
        member_id: targetMemberId,
        pin_hash: hashHex,
        salt_hex: saltHex,
        hash_algorithm: algorithm,
        failed_attempts: 0,
        locked_until: null,
        last_failed_at: null,
        last_changed_at: now,
        must_reset_pin: false,
      };
      if (credIdx !== -1) {
        db.pin_credentials[credIdx] = record;
      } else {
        db.pin_credentials.push(record);
      }
      this.appendAudit(db, {
        eventId,
        actorMemberId: admin.id,
        actorName: admin.display_name,
        actionType: 'PIN_RESET_BY_ADMIN',
        entityType: 'pin_credentials',
        entityId: targetMember.id,
        summary: `${admin.display_name} asignó un nuevo PIN de 6 dígitos a ${targetMember.display_name}.`,
      });
    }

    for (const [tok, sess] of activeMemorySessions.entries()) {
      if (sess.memberId === targetMemberId) {
        activeMemorySessions.delete(tok);
      }
    }

    this.saveDb(db);
  }

  public logoutSession(sessionToken: string | null): void {
    if (sessionToken) {
      activeMemorySessions.delete(sessionToken);
    }
    setInMemorySessionToken(null, null);
  }

  public restoreInMemorySession(session: AuthenticatedSession): void {
    const expiresAtMs = new Date(session.expiresAt).getTime();
    if (expiresAtMs > Date.now()) {
      activeMemorySessions.set(session.sessionToken, {
        sessionToken: session.sessionToken,
        eventId: session.eventId,
        memberId: session.memberId,
        expiresAtMs,
      });
    }
  }

  private issueInMemorySession(member: EventMember): AuthenticatedSession {
    const sessionToken = generateSecureTokenHex(32);
    const expiresAtMs = Date.now() + 12 * 60 * 60 * 1000;
    const expiresAt = new Date(expiresAtMs).toISOString();

    activeMemorySessions.set(sessionToken, {
      sessionToken,
      eventId: member.event_id,
      memberId: member.id,
      expiresAtMs,
    });
    setInMemorySessionToken(sessionToken, {
      memberId: member.id,
      eventId: member.event_id,
      displayName: member.display_name,
      role: member.role,
    });

    return {
      sessionToken,
      eventId: member.event_id,
      memberId: member.id,
      displayName: member.display_name,
      avatarEmoji: member.avatar_emoji,
      role: member.role,
      expiresAt,
    };
  }

  // ---------------------------------------------------------------------------
  // 3. GESTIÓN DE PARTICIPANTES Y ROLES (ADMIN)
  // ---------------------------------------------------------------------------

  public async listEventMembersForAdmin(
    sessionToken: string | null,
    eventId: string
  ): Promise<
    Array<
      EventMember & {
        hasPin: boolean;
        isLocked: boolean;
        allowAllView: boolean;
        activeGiftCount: number;
      }
    >
  > {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [membersRes, rosterRes, accessRes, giftsRes] = await Promise.all([
        supabase.from('event_members').select('*').eq('event_id', eventId).order('display_name'),
        supabase.rpc('app_get_public_event_roster', { p_event_id: eventId }),
        supabase.from('list_access_settings').select('*').eq('event_id', eventId),
        supabase.from('gifts').select('id, member_id, status').eq('event_id', eventId).eq('status', 'active'),
      ]);

      if (!membersRes.error && membersRes.data) {
        const rosterMap = new Map(
          ((rosterRes.data as PublicRosterMember[]) || []).map((r) => [r.member_id, r])
        );
        const accessMap = new Map(
          ((accessRes.data as ListAccessSetting[]) || []).map((a) => [a.member_id, a])
        );
        const giftCountByMember = new Map<string, number>();
        for (const g of giftsRes.data || []) {
          giftCountByMember.set(g.member_id, (giftCountByMember.get(g.member_id) ?? 0) + 1);
        }

        return (membersRes.data as EventMember[]).map((m) => {
          const r = rosterMap.get(m.id);
          return {
            ...m,
            hasPin: Boolean(r?.has_pin_configured),
            isLocked: Boolean(r?.is_locked),
            allowAllView: accessMap.get(m.id)?.allow_all_participants_view ?? false,
            activeGiftCount: giftCountByMember.get(m.id) ?? 0,
          };
        });
      }
    }

    this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const credByMember = new Map(db.pin_credentials.map((c) => [c.member_id, c]));
    const accessByMember = new Map(db.list_access_settings.map((a) => [a.member_id, a]));
    const nowMs = Date.now();

    return db.event_members
      .filter((m) => m.event_id === eventId)
      .sort((a, b) => a.display_name.localeCompare(b.display_name, 'es'))
      .map((m) => {
        const cred = credByMember.get(m.id);
        const hasPin = Boolean(cred && !cred.must_reset_pin);
        const isLocked = Boolean(
          cred?.locked_until && new Date(cred.locked_until).getTime() > nowMs
        );
        const allowAllView =
          accessByMember.get(m.id)?.allow_all_participants_view ?? false;
        const activeGiftCount = db.gifts.filter(
          (g) => g.member_id === m.id && g.status === 'active'
        ).length;

        return {
          ...m,
          hasPin,
          isLocked,
          allowAllView,
          activeGiftCount,
        };
      });
  }

  public async registerParticipant(
    sessionToken: string | null,
    eventId: string,
    payload: {
      display_name: string;
      avatar_emoji: string;
      role: MemberRole;
      included_in_draw: boolean;
    }
  ): Promise<EventMember> {
    const cleanName = payload.display_name.trim();
    if (cleanName.length < 2) {
      throw new Error('El nombre del participante debe tener al menos 2 caracteres.');
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const meta = getInMemorySessionMeta();
      const { data: created, error } = await supabase
        .from('event_members')
        .insert({
          event_id: eventId,
          display_name: cleanName,
          avatar_emoji: payload.avatar_emoji || '🎄',
          role: payload.role,
          is_active: true,
          included_in_draw: payload.included_in_draw,
        })
        .select('*')
        .single();

      if (error || !created) {
        throw new Error(
          error?.message.includes('unique')
            ? `Ya existe un participante llamado "${cleanName}" en este evento.`
            : error?.message || 'Error al registrar participante.'
        );
      }

      await supabase.from('list_access_settings').insert({
        member_id: created.id,
        event_id: eventId,
        allow_all_participants_view: false,
      });

      await supabase.from('audit_logs').insert({
        event_id: eventId,
        actor_member_id: meta?.memberId ?? null,
        actor_name: meta?.displayName ?? 'Administrador',
        action_type: 'MEMBER_REGISTERED',
        entity_type: 'event_members',
        entity_id: created.id,
        summary: `${meta?.displayName ?? 'Admin'} registró a ${created.display_name}.`,
      });

      return created as EventMember;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();

    const duplicate = db.event_members.some(
      (m) =>
        m.event_id === eventId &&
        !m.deleted_at &&
        m.display_name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Ya existe un participante llamado "${cleanName}" en este evento.`);
    }

    const now = new Date().toISOString();
    const newMember: EventMember = {
      id: crypto.randomUUID(),
      event_id: eventId,
      display_name: cleanName,
      avatar_emoji: payload.avatar_emoji || '🎄',
      role: payload.role,
      is_active: true,
      included_in_draw: payload.included_in_draw,
      joined_at: now,
      updated_at: now,
      deleted_at: null,
    };

    const event = db.events.find((e) => e.id === eventId);
    db.event_members.push(newMember);
    db.list_access_settings.push({
      member_id: newMember.id,
      event_id: eventId,
      allow_all_participants_view: event?.visibility_public_lists_default ?? false,
      updated_at: now,
    });

    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'MEMBER_REGISTERED',
      entityType: 'event_members',
      entityId: newMember.id,
      summary: `${admin.display_name} registró a ${newMember.display_name} como ${
        newMember.role === 'admin' ? 'Administrador' : 'Participante'
      }.`,
    });

    this.saveDb(db);
    return newMember;
  }

  public async updateParticipant(
    sessionToken: string | null,
    eventId: string,
    memberId: string,
    updates: Partial<
      Pick<EventMember, 'display_name' | 'avatar_emoji' | 'role' | 'is_active' | 'included_in_draw'>
    >
  ): Promise<EventMember> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const meta = getInMemorySessionMeta();
      const { data, error } = await supabase
        .from('event_members')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', memberId)
        .eq('event_id', eventId)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'Error al actualizar participante.');
      }

      await supabase.from('audit_logs').insert({
        event_id: eventId,
        actor_member_id: meta?.memberId ?? null,
        actor_name: meta?.displayName ?? 'Administrador',
        action_type: 'MEMBER_UPDATED',
        entity_type: 'event_members',
        entity_id: memberId,
        summary: `${meta?.displayName ?? 'Admin'} actualizó los datos/permisos de ${data.display_name}.`,
      });

      return data as EventMember;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const idx = db.event_members.findIndex((m) => m.id === memberId && m.event_id === eventId);
    if (idx === -1) {
      throw new Error('Participante no encontrado.');
    }

    const current = db.event_members[idx];
    if (
      (updates.role === 'participant' || updates.is_active === false) &&
      current.role === 'admin'
    ) {
      const otherActiveAdmins = db.event_members.filter(
        (m) =>
          m.event_id === eventId &&
          m.id !== memberId &&
          m.role === 'admin' &&
          m.is_active &&
          !m.deleted_at
      );
      if (otherActiveAdmins.length === 0) {
        throw new Error('El evento debe contar siempre con al menos un Administrador activo.');
      }
    }

    const updated: EventMember = {
      ...current,
      ...updates,
      display_name:
        updates.display_name !== undefined
          ? updates.display_name.trim()
          : current.display_name,
      updated_at: new Date().toISOString(),
    };

    db.event_members[idx] = updated;
    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'MEMBER_UPDATED',
      entityType: 'event_members',
      entityId: updated.id,
      summary: `${admin.display_name} actualizó los datos/permisos de ${updated.display_name}.`,
    });

    this.saveDb(db);
    return updated;
  }

  public async softDeleteParticipant(
    sessionToken: string | null,
    eventId: string,
    memberId: string
  ): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const meta = getInMemorySessionMeta();
      if (meta?.memberId === memberId) {
        throw new Error('No puedes enviar tu propio usuario administrador a la papelera.');
      }
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('event_members')
        .update({ is_active: false, deleted_at: now, updated_at: now })
        .eq('id', memberId)
        .eq('event_id', eventId);
      if (error) throw new Error(error.message);
      return;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    if (admin.id === memberId) {
      throw new Error('No puedes enviar tu propio usuario administrador a la papelera.');
    }

    const db = this.loadDb();
    const idx = db.event_members.findIndex((m) => m.id === memberId && m.event_id === eventId);
    if (idx === -1) throw new Error('Participante no encontrado.');

    const target = db.event_members[idx];
    const now = new Date().toISOString();
    db.event_members[idx] = {
      ...target,
      is_active: false,
      deleted_at: now,
      updated_at: now,
    };

    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'MEMBER_DELETED',
      entityType: 'event_members',
      entityId: target.id,
      summary: `${admin.display_name} movió al participante ${target.display_name} a la papelera.`,
    });

    this.saveDb(db);
  }

  public async restoreParticipant(
    sessionToken: string | null,
    eventId: string,
    memberId: string
  ): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('event_members')
        .update({ is_active: true, deleted_at: null, updated_at: now })
        .eq('id', memberId)
        .eq('event_id', eventId);
      if (error) throw new Error(error.message);
      return;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const idx = db.event_members.findIndex((m) => m.id === memberId && m.event_id === eventId);
    if (idx === -1) throw new Error('Participante no encontrado en la papelera.');

    const target = db.event_members[idx];
    db.event_members[idx] = {
      ...target,
      is_active: true,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    };

    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'MEMBER_RESTORED',
      entityType: 'event_members',
      entityId: target.id,
      summary: `${admin.display_name} restauró al participante ${target.display_name} desde la papelera.`,
    });

    this.saveDb(db);
  }

  // ---------------------------------------------------------------------------
  // 4. MÓDULO DE LISTAS DE DESEOS Y PRIVACIDAD RLS (SECCIONES 6 Y 7)
  // ---------------------------------------------------------------------------

  private canSessionViewMemberList(
    db: RelationalDatabaseSnapshot,
    viewer: EventMember,
    ownerMemberId: string
  ): boolean {
    if (viewer.id === ownerMemberId) return true;
    if (viewer.role === 'admin') return true;

    const setting = db.list_access_settings.find(
      (s) => s.member_id === ownerMemberId && s.event_id === viewer.event_id
    );
    if (setting?.allow_all_participants_view) return true;

    const activeDraw = db.draw_sessions.find(
      (ds) => ds.event_id === viewer.event_id && ds.status === 'active'
    );
    if (activeDraw) {
      const isAssignedGiver = db.draw_assignments.some(
        (da) =>
          da.draw_session_id === activeDraw.id &&
          da.giver_member_id === viewer.id &&
          da.receiver_member_id === ownerMemberId
      );
      if (isAssignedGiver) return true;
    }

    return false;
  }

  public async getMyWishlistAndPrivacy(
    sessionToken: string | null
  ): Promise<{
    gifts: GiftItem[];
    deletedGifts: GiftItem[];
    allowAllParticipantsView: boolean;
  }> {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const [giftsRes, settingRes] = await Promise.all([
        supabase
          .from('gifts')
          .select('*')
          .eq('event_id', meta.eventId)
          .eq('member_id', meta.memberId)
          .order('created_at', { ascending: false }),
        supabase
          .from('list_access_settings')
          .select('*')
          .eq('member_id', meta.memberId)
          .maybeSingle(),
      ]);

      const allMyGifts = (giftsRes.data as GiftItem[]) || [];
      return {
        gifts: allMyGifts.filter((g) => g.status === 'active'),
        deletedGifts: allMyGifts.filter((g) => g.status === 'deleted'),
        allowAllParticipantsView: Boolean(settingRes.data?.allow_all_participants_view),
      };
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();

    const myGifts = db.gifts.filter(
      (g) => g.event_id === member.event_id && g.member_id === member.id
    );
    const setting = db.list_access_settings.find((s) => s.member_id === member.id);

    return {
      gifts: myGifts.filter((g) => g.status === 'active'),
      deletedGifts: myGifts.filter((g) => g.status === 'deleted'),
      allowAllParticipantsView: setting?.allow_all_participants_view ?? false,
    };
  }

  public async updateMyListPrivacy(
    sessionToken: string | null,
    allowAllParticipantsView: boolean
  ): Promise<ListAccessSetting> {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('list_access_settings')
        .upsert({
          member_id: meta.memberId,
          event_id: meta.eventId,
          allow_all_participants_view: allowAllParticipantsView,
          updated_at: now,
        })
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'Error al actualizar privacidad en Supabase.');
      }

      await supabase.from('audit_logs').insert({
        event_id: meta.eventId,
        actor_member_id: meta.memberId,
        actor_name: meta.displayName,
        action_type: 'PRIVACY_UPDATED',
        entity_type: 'list_access_settings',
        entity_id: meta.memberId,
        summary: `${meta.displayName} ${
          allowAllParticipantsView ? 'ACTIVÓ' : 'DESACTIVÓ'
        } la visibilidad pública de su lista de deseos.`,
      });

      return data as ListAccessSetting;
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();
    const now = new Date().toISOString();

    const idx = db.list_access_settings.findIndex((s) => s.member_id === member.id);
    const updated: ListAccessSetting = {
      member_id: member.id,
      event_id: member.event_id,
      allow_all_participants_view: allowAllParticipantsView,
      updated_at: now,
    };

    if (idx !== -1) {
      db.list_access_settings[idx] = updated;
    } else {
      db.list_access_settings.push(updated);
    }

    this.appendAudit(db, {
      eventId: member.event_id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'PRIVACY_UPDATED',
      entityType: 'list_access_settings',
      entityId: member.id,
      summary: `${member.display_name} ${
        allowAllParticipantsView ? 'ACTIVÓ' : 'DESACTIVÓ'
      } la opción "Permitir que todos los participantes vean mi lista de deseos".`,
    });

    this.saveDb(db);
    return updated;
  }

  public async createGift(
    sessionToken: string | null,
    payload: {
      targetMemberId?: string;
      name: string;
      approximate_price_crc: number;
      store_name?: string | null;
      image_url?: string | null;
      image_storage_path?: string | null;
      product_url?: string | null;
      description?: string | null;
      priority: GiftPriority;
    }
  ): Promise<GiftItem> {
    const cleanName = payload.name.trim();
    if (cleanName.length < 2) {
      throw new Error('El nombre del producto es obligatorio.');
    }

    const price = Number(payload.approximate_price_crc);
    if (Number.isNaN(price) || price <= 0) {
      throw new Error('Ingresa un precio aproximado válido en colones costarricenses (₡).');
    }

    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const ownerId = payload.targetMemberId || meta.memberId;
      const { data, error } = await supabase
        .from('gifts')
        .insert({
          event_id: meta.eventId,
          member_id: ownerId,
          name: cleanName,
          approximate_price_crc: Math.round(price),
          store_name: payload.store_name?.trim() || null,
          image_url: payload.image_url?.trim() || null,
          image_storage_path: payload.image_storage_path || null,
          product_url: payload.product_url?.trim() || null,
          description: payload.description?.trim() || null,
          priority: payload.priority,
          status: 'active',
        })
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'No se pudo guardar el regalo en Supabase.');
      }

      await supabase.from('audit_logs').insert({
        event_id: meta.eventId,
        actor_member_id: meta.memberId,
        actor_name: meta.displayName,
        action_type: 'GIFT_CREATED',
        entity_type: 'gifts',
        entity_id: data.id,
        summary: `${meta.displayName} agregó el regalo "${data.name}" (₡${Number(
          data.approximate_price_crc
        ).toLocaleString('es-CR')}).`,
      });

      return data as GiftItem;
    }

    const { member, event } = this.verifyActiveSession(sessionToken);
    const ownerId = payload.targetMemberId || member.id;
    if (ownerId !== member.id && member.role !== 'admin') {
      throw new Error('No tienes permiso para agregar regalos en la lista de otra persona.');
    }

    const db = this.loadDb();
    const currentActiveGifts = db.gifts.filter(
      (g) => g.event_id === event.id && g.member_id === ownerId && g.status === 'active'
    );

    if (currentActiveGifts.length >= event.max_gifts_per_member && member.role !== 'admin') {
      throw new Error(
        `Has alcanzado el límite máximo de ${event.max_gifts_per_member} opciones de regalo configuradas para este evento.`
      );
    }

    const now = new Date().toISOString();
    const newGift: GiftItem = {
      id: crypto.randomUUID(),
      event_id: event.id,
      member_id: ownerId,
      name: cleanName,
      approximate_price_crc: Math.round(price),
      store_name: payload.store_name?.trim() || null,
      image_url: payload.image_url?.trim() || null,
      image_storage_path: payload.image_storage_path || null,
      product_url: payload.product_url?.trim() || null,
      description: payload.description?.trim() || null,
      priority: payload.priority,
      status: 'active',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };

    db.gifts.unshift(newGift);
    this.appendAudit(db, {
      eventId: event.id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'GIFT_CREATED',
      entityType: 'gifts',
      entityId: newGift.id,
      summary: `${member.display_name} agregó el regalo "${newGift.name}" (₡${newGift.approximate_price_crc.toLocaleString(
        'es-CR'
      )}).`,
    });

    this.saveDb(db);
    return newGift;
  }

  public async updateGift(
    sessionToken: string | null,
    giftId: string,
    updates: Partial<
      Pick<
        GiftItem,
        | 'name'
        | 'approximate_price_crc'
        | 'store_name'
        | 'image_url'
        | 'product_url'
        | 'description'
        | 'priority'
      >
    >
  ): Promise<GiftItem> {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const { data, error } = await supabase
        .from('gifts')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', giftId)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'No se pudo actualizar el regalo en Supabase.');
      }

      await supabase.from('audit_logs').insert({
        event_id: meta.eventId,
        actor_member_id: meta.memberId,
        actor_name: meta.displayName,
        action_type: 'GIFT_UPDATED',
        entity_type: 'gifts',
        entity_id: data.id,
        summary: `${meta.displayName} editó el regalo "${data.name}".`,
      });

      return data as GiftItem;
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();
    const idx = db.gifts.findIndex((g) => g.id === giftId && g.event_id === member.event_id);
    if (idx === -1) throw new Error('El regalo solicitado no existe.');

    const current = db.gifts[idx];
    if (current.member_id !== member.id && member.role !== 'admin') {
      throw new Error('Acceso denegado (RLS): No puedes modificar regalos de otros participantes.');
    }

    const updated: GiftItem = {
      ...current,
      ...updates,
      name: updates.name !== undefined ? updates.name.trim() : current.name,
      approximate_price_crc:
        updates.approximate_price_crc !== undefined
          ? Math.round(Number(updates.approximate_price_crc))
          : current.approximate_price_crc,
      updated_at: new Date().toISOString(),
    };

    db.gifts[idx] = updated;
    this.appendAudit(db, {
      eventId: member.event_id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'GIFT_UPDATED',
      entityType: 'gifts',
      entityId: updated.id,
      summary: `${member.display_name} editó el regalo "${updated.name}".`,
    });

    this.saveDb(db);
    return updated;
  }

  public async softDeleteGift(sessionToken: string | null, giftId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('gifts')
        .update({ status: 'deleted', deleted_at: now, updated_at: now })
        .eq('id', giftId)
        .select('id, name')
        .single();

      if (error) throw new Error(error.message);

      await supabase.from('audit_logs').insert({
        event_id: meta.eventId,
        actor_member_id: meta.memberId,
        actor_name: meta.displayName,
        action_type: 'GIFT_DELETED',
        entity_type: 'gifts',
        entity_id: giftId,
        summary: `${meta.displayName} envió el regalo "${data?.name ?? ''}" a la papelera.`,
      });
      return;
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();
    const idx = db.gifts.findIndex((g) => g.id === giftId && g.event_id === member.event_id);
    if (idx === -1) throw new Error('Regalo no encontrado.');

    const current = db.gifts[idx];
    if (current.member_id !== member.id && member.role !== 'admin') {
      throw new Error('Acceso denegado (RLS): No puedes eliminar regalos de otra persona.');
    }

    const now = new Date().toISOString();
    db.gifts[idx] = {
      ...current,
      status: 'deleted',
      deleted_at: now,
      updated_at: now,
    };

    this.appendAudit(db, {
      eventId: member.event_id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'GIFT_DELETED',
      entityType: 'gifts',
      entityId: current.id,
      summary: `${member.display_name} envió el regalo "${current.name}" a la papelera.`,
    });

    this.saveDb(db);
  }

  public async restoreGift(sessionToken: string | null, giftId: string): Promise<GiftItem> {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('gifts')
        .update({ status: 'active', deleted_at: null, updated_at: now })
        .eq('id', giftId)
        .select('*')
        .single();

      if (error || !data) throw new Error(error?.message || 'Error al restaurar regalo.');

      await supabase.from('audit_logs').insert({
        event_id: meta.eventId,
        actor_member_id: meta.memberId,
        actor_name: meta.displayName,
        action_type: 'GIFT_RESTORED',
        entity_type: 'gifts',
        entity_id: giftId,
        summary: `${meta.displayName} recuperó el regalo "${data.name}" desde la papelera.`,
      });

      return data as GiftItem;
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();
    const idx = db.gifts.findIndex((g) => g.id === giftId && g.event_id === member.event_id);
    if (idx === -1) throw new Error('Regalo no encontrado en la papelera.');

    const current = db.gifts[idx];
    if (current.member_id !== member.id && member.role !== 'admin') {
      throw new Error('No tienes permiso para restaurar este regalo.');
    }

    const updated: GiftItem = {
      ...current,
      status: 'active',
      deleted_at: null,
      updated_at: new Date().toISOString(),
    };
    db.gifts[idx] = updated;

    this.appendAudit(db, {
      eventId: member.event_id,
      actorMemberId: member.id,
      actorName: member.display_name,
      actionType: 'GIFT_RESTORED',
      entityType: 'gifts',
      entityId: current.id,
      summary: `${member.display_name} recuperó el regalo "${current.name}" desde la papelera.`,
    });

    this.saveDb(db);
    return updated;
  }

  public async listVisibleWishlistsInEvent(
    sessionToken: string | null
  ): Promise<
    Array<{
      member: EventMember;
      allowAllParticipantsView: boolean;
      canView: boolean;
      accessReason: 'owner' | 'public_opt_in' | 'assigned_recipient' | 'admin' | 'private';
      gifts: GiftItem[];
    }>
  > {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      // PostgreSQL RLS en `gifts` y `draw_assignments` filtra automáticamente lo que el participante puede ver
      const [membersRes, settingsRes, visibleGiftsRes, myAssignmentRes] = await Promise.all([
        supabase
          .from('event_members')
          .select('*')
          .eq('event_id', meta.eventId)
          .eq('is_active', true)
          .is('deleted_at', null)
          .order('display_name'),
        supabase.from('list_access_settings').select('*').eq('event_id', meta.eventId),
        supabase
          .from('gifts')
          .select('*')
          .eq('event_id', meta.eventId)
          .eq('status', 'active'),
        supabase
          .from('draw_assignments')
          .select('receiver_member_id, draw_sessions!inner(status)')
          .eq('event_id', meta.eventId)
          .eq('giver_member_id', meta.memberId)
          .eq('draw_sessions.status', 'active')
          .maybeSingle(),
      ]);

      const eventMembers = (membersRes.data as EventMember[]) || [];
      const settingsMap = new Map(
        ((settingsRes.data as ListAccessSetting[]) || []).map((s) => [s.member_id, s])
      );
      const visibleGifts = (visibleGiftsRes.data as GiftItem[]) || [];
      const myAssignedReceiverId = myAssignmentRes.data?.receiver_member_id ?? null;

      return eventMembers.map((target) => {
        const allowAll = settingsMap.get(target.id)?.allow_all_participants_view ?? false;
        const canView =
          target.id === meta.memberId ||
          target.id === myAssignedReceiverId ||
          allowAll ||
          meta.role === 'admin';

        let accessReason: 'owner' | 'public_opt_in' | 'assigned_recipient' | 'admin' | 'private' =
          'private';
        if (target.id === meta.memberId) accessReason = 'owner';
        else if (target.id === myAssignedReceiverId) accessReason = 'assigned_recipient';
        else if (allowAll) accessReason = 'public_opt_in';
        else if (meta.role === 'admin') accessReason = 'admin';

        return {
          member: target,
          allowAllParticipantsView: allowAll,
          canView,
          accessReason,
          gifts: canView ? visibleGifts.filter((g) => g.member_id === target.id) : [],
        };
      });
    }

    const { member: viewer } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();

    const activeDraw = db.draw_sessions.find(
      (ds) => ds.event_id === viewer.event_id && ds.status === 'active'
    );
    const myAssignedReceiverId = activeDraw
      ? db.draw_assignments.find(
          (da) =>
            da.draw_session_id === activeDraw.id && da.giver_member_id === viewer.id
        )?.receiver_member_id
      : null;

    const eventMembers = db.event_members
      .filter((m) => m.event_id === viewer.event_id && m.is_active && !m.deleted_at)
      .sort((a, b) => a.display_name.localeCompare(b.display_name, 'es'));

    return eventMembers.map((target) => {
      const setting = db.list_access_settings.find((s) => s.member_id === target.id);
      const allowAll = setting?.allow_all_participants_view ?? false;
      const canView = this.canSessionViewMemberList(db, viewer, target.id);

      let accessReason: 'owner' | 'public_opt_in' | 'assigned_recipient' | 'admin' | 'private' =
        'private';
      if (target.id === viewer.id) accessReason = 'owner';
      else if (target.id === myAssignedReceiverId) accessReason = 'assigned_recipient';
      else if (allowAll) accessReason = 'public_opt_in';
      else if (viewer.role === 'admin') accessReason = 'admin';

      const gifts = canView
        ? db.gifts.filter(
            (g) =>
              g.event_id === viewer.event_id &&
              g.member_id === target.id &&
              g.status === 'active'
          )
        : [];

      return {
        member: target,
        allowAllParticipantsView: allowAll,
        canView,
        accessReason,
        gifts,
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 5. MÓDULO DE SORTEO AUTOMÁTICO, MANUAL Y CONFIDENCIALIDAD (SECCIONES 8 Y 9)
  // ---------------------------------------------------------------------------

  public async listDrawExclusions(
    sessionToken: string | null,
    eventId: string
  ): Promise<DrawExclusion[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from('draw_exclusions')
        .select('*')
        .eq('event_id', eventId);
      return (data as DrawExclusion[]) || [];
    }

    const { member } = this.verifyActiveSession(sessionToken);
    if (member.event_id !== eventId) throw new Error('Acceso no autorizado a este evento.');
    const db = this.loadDb();
    return db.draw_exclusions.filter((ex) => ex.event_id === eventId);
  }

  public async addDrawExclusion(
    sessionToken: string | null,
    eventId: string,
    payload: {
      giver_member_id: string;
      excluded_receiver_member_id: string;
      reason?: string;
      bidirectional: boolean;
    }
  ): Promise<DrawExclusion> {
    if (payload.giver_member_id === payload.excluded_receiver_member_id) {
      throw new Error(
        'No es necesario crear una exclusión de una persona consigo misma.'
      );
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('draw_exclusions')
        .insert({
          event_id: eventId,
          giver_member_id: payload.giver_member_id,
          excluded_receiver_member_id: payload.excluded_receiver_member_id,
          reason: payload.reason?.trim() || null,
          bidirectional: payload.bidirectional,
        })
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'Error al registrar exclusión en Supabase.');
      }
      return data as DrawExclusion;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const exists = db.draw_exclusions.some(
      (ex) =>
        ex.event_id === eventId &&
        ((ex.giver_member_id === payload.giver_member_id &&
          ex.excluded_receiver_member_id === payload.excluded_receiver_member_id) ||
          (ex.bidirectional &&
            ex.giver_member_id === payload.excluded_receiver_member_id &&
            ex.excluded_receiver_member_id === payload.giver_member_id))
    );
    if (exists) {
      throw new Error('Esta restricción de sorteo ya se encuentra registrada.');
    }

    const newExclusion: DrawExclusion = {
      id: crypto.randomUUID(),
      event_id: eventId,
      giver_member_id: payload.giver_member_id,
      excluded_receiver_member_id: payload.excluded_receiver_member_id,
      reason: payload.reason?.trim() || null,
      bidirectional: payload.bidirectional,
      created_at: new Date().toISOString(),
    };

    db.draw_exclusions.push(newExclusion);
    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'EXCLUSION_CREATED',
      entityType: 'draw_exclusions',
      entityId: newExclusion.id,
      summary: `${admin.display_name} agregó una restricción al sorteo.`,
    });

    this.saveDb(db);
    return newExclusion;
  }

  public async removeDrawExclusion(
    sessionToken: string | null,
    eventId: string,
    exclusionId: string
  ): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('draw_exclusions').delete().eq('id', exclusionId).eq('event_id', eventId);
      return;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const idx = db.draw_exclusions.findIndex(
      (ex) => ex.id === exclusionId && ex.event_id === eventId
    );
    if (idx === -1) return;

    const removed = db.draw_exclusions[idx];
    db.draw_exclusions.splice(idx, 1);

    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'EXCLUSION_DELETED',
      entityType: 'draw_exclusions',
      entityId: removed.id,
      summary: `${admin.display_name} eliminó una restricción del sorteo.`,
    });

    this.saveDb(db);
  }

  public async executeAutomaticDraw(
    sessionToken: string | null,
    eventId: string
  ): Promise<DrawSession> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [membersRes, exclusionsRes] = await Promise.all([
        supabase
          .from('event_members')
          .select('*')
          .eq('event_id', eventId)
          .eq('is_active', true)
          .eq('included_in_draw', true)
          .is('deleted_at', null),
        supabase.from('draw_exclusions').select('*').eq('event_id', eventId),
      ]);

      const eligible = (membersRes.data as EventMember[]) || [];
      const exclusions = (exclusionsRes.data as DrawExclusion[]) || [];

      const result = generateAutomaticDrawAssignments(eligible, exclusions);
      if (!result.success) {
        throw new Error(
          result.error || 'No existe una combinación válida con las restricciones actuales.'
        );
      }

      const { data, error } = await supabase.rpc('app_commit_draw_session', {
        p_event_id: eventId,
        p_mode: 'automatic',
        p_pairs: result.pairs,
      });

      if (error || !data) {
        throw new Error(error?.message || 'Error al guardar el sorteo en Supabase.');
      }

      return data as DrawSession;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();

    const existingActive = db.draw_sessions.find(
      (ds) => ds.event_id === eventId && ds.status === 'active'
    );
    if (existingActive) {
      throw new Error(
        'El sorteo de este evento ya fue ejecutado. Para volver a sortear, primero debes utilizar el procedimiento explícito de Reinicio con motivo.'
      );
    }

    const eligibleParticipants = db.event_members.filter(
      (m) =>
        m.event_id === eventId &&
        m.is_active &&
        m.included_in_draw &&
        !m.deleted_at
    );

    const exclusions = db.draw_exclusions.filter((ex) => ex.event_id === eventId);
    const result = generateAutomaticDrawAssignments(eligibleParticipants, exclusions);

    if (!result.success) {
      throw new Error(
        result.error ||
          'No existe una combinación válida que respete todas las restricciones.'
      );
    }

    return this.commitDrawTransaction(db, admin, eventId, 'automatic', result.pairs);
  }

  public async executeManualDraw(
    sessionToken: string | null,
    eventId: string,
    proposedPairs: ProposedPair[]
  ): Promise<DrawSession> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [membersRes, exclusionsRes] = await Promise.all([
        supabase
          .from('event_members')
          .select('*')
          .eq('event_id', eventId)
          .eq('is_active', true)
          .eq('included_in_draw', true)
          .is('deleted_at', null),
        supabase.from('draw_exclusions').select('*').eq('event_id', eventId),
      ]);

      const eligible = (membersRes.data as EventMember[]) || [];
      const exclusions = (exclusionsRes.data as DrawExclusion[]) || [];

      const validation = validateDrawAssignments(eligible, proposedPairs, exclusions);
      if (!validation.isValid) {
        throw new Error(validation.errors.join(' '));
      }

      const { data, error } = await supabase.rpc('app_commit_draw_session', {
        p_event_id: eventId,
        p_mode: 'manual',
        p_pairs: proposedPairs,
      });

      if (error || !data) {
        throw new Error(error?.message || 'Error al guardar el sorteo manual en Supabase.');
      }

      return data as DrawSession;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();

    const existingActive = db.draw_sessions.find(
      (ds) => ds.event_id === eventId && ds.status === 'active'
    );
    if (existingActive) {
      throw new Error(
        'Ya existe un sorteo activo. Reinicia el sorteo actual antes de registrar nuevas asignaciones.'
      );
    }

    const eligibleParticipants = db.event_members.filter(
      (m) =>
        m.event_id === eventId &&
        m.is_active &&
        m.included_in_draw &&
        !m.deleted_at
    );
    const exclusions = db.draw_exclusions.filter((ex) => ex.event_id === eventId);

    const validation = validateDrawAssignments(
      eligibleParticipants,
      proposedPairs,
      exclusions
    );
    if (!validation.isValid) {
      throw new Error(validation.errors.join(' '));
    }

    return this.commitDrawTransaction(db, admin, eventId, 'manual', proposedPairs);
  }

  private commitDrawTransaction(
    db: RelationalDatabaseSnapshot,
    admin: EventMember,
    eventId: string,
    mode: DrawMode,
    pairs: ProposedPair[]
  ): DrawSession {
    const previousSessions = db.draw_sessions.filter((ds) => ds.event_id === eventId);
    const nextVersion =
      previousSessions.reduce((max, ds) => Math.max(max, ds.version_number), 0) + 1;
    const now = new Date().toISOString();

    const drawSession: DrawSession = {
      id: crypto.randomUUID(),
      event_id: eventId,
      version_number: nextVersion,
      mode,
      status: 'active',
      executed_by_member_id: admin.id,
      executed_by_name: admin.display_name,
      executed_at: now,
      invalidated_by_member_id: null,
      invalidated_by_name: null,
      invalidated_at: null,
      invalidation_reason: null,
      participant_count: pairs.length,
    };

    const assignments: DrawAssignment[] = pairs.map((p) => ({
      id: crypto.randomUUID(),
      draw_session_id: drawSession.id,
      event_id: eventId,
      giver_member_id: p.giverMemberId,
      receiver_member_id: p.receiverMemberId,
      revealed_at: null,
      created_at: now,
    }));

    db.draw_sessions.unshift(drawSession);
    db.draw_assignments.push(...assignments);

    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: mode === 'automatic' ? 'DRAW_EXECUTED' : 'MANUAL_DRAW_SAVED',
      entityType: 'draw_sessions',
      entityId: drawSession.id,
      summary: `${admin.display_name} ejecutó el sorteo #${nextVersion} (${
        mode === 'automatic' ? 'Automático' : 'Manual'
      }) con ${pairs.length} participantes.`,
    });

    this.saveDb(db);
    return drawSession;
  }

  public async resetActiveDraw(
    sessionToken: string | null,
    eventId: string,
    reason: string
  ): Promise<DrawSession> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('app_reset_active_draw', {
        p_event_id: eventId,
        p_reason: reason,
      });
      if (error || !data) {
        throw new Error(error?.message || 'No se pudo reiniciar el sorteo en Supabase.');
      }
      return data as DrawSession;
    }

    const admin = this.verifyAdminAccess(sessionToken, eventId);
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      throw new Error(
        'Debes indicar un motivo claro (mínimo 5 caracteres) para reiniciar e invalidar el sorteo actual.'
      );
    }

    const db = this.loadDb();
    const idx = db.draw_sessions.findIndex(
      (ds) => ds.event_id === eventId && ds.status === 'active'
    );
    if (idx === -1) {
      throw new Error('No hay ningún sorteo activo para reiniciar en este evento.');
    }

    const now = new Date().toISOString();
    const current = db.draw_sessions[idx];
    const invalidated: DrawSession = {
      ...current,
      status: 'invalidated',
      invalidated_by_member_id: admin.id,
      invalidated_by_name: admin.display_name,
      invalidated_at: now,
      invalidation_reason: cleanReason,
    };

    db.draw_sessions[idx] = invalidated;
    this.appendAudit(db, {
      eventId,
      actorMemberId: admin.id,
      actorName: admin.display_name,
      actionType: 'DRAW_RESET',
      entityType: 'draw_sessions',
      entityId: current.id,
      summary: `${admin.display_name} reinició e invalidó el sorteo #${current.version_number}. Motivo: "${cleanReason}".`,
    });

    this.saveDb(db);
    return invalidated;
  }

  public async getMyAssignedRecipient(
    sessionToken: string | null
  ): Promise<MyDrawRecipientView | null> {
    const supabase = getSupabaseClient();
    const meta = getInMemorySessionMeta();
    if (supabase && meta) {
      const { data: activeDraw } = await supabase
        .from('draw_sessions')
        .select('*')
        .eq('event_id', meta.eventId)
        .eq('status', 'active')
        .maybeSingle();

      if (!activeDraw) return null;

      const { data: assignment } = await supabase
        .from('draw_assignments')
        .select('*')
        .eq('draw_session_id', activeDraw.id)
        .eq('giver_member_id', meta.memberId)
        .maybeSingle();

      if (!assignment) return null;

      if (!assignment.revealed_at) {
        await supabase.rpc('app_mark_assignment_revealed', {
          p_assignment_id: assignment.id,
        });
      }

      const [recipientRes, giftsRes, settingRes] = await Promise.all([
        supabase
          .from('event_members')
          .select('*')
          .eq('id', assignment.receiver_member_id)
          .single(),
        supabase
          .from('gifts')
          .select('*')
          .eq('event_id', meta.eventId)
          .eq('member_id', assignment.receiver_member_id),
        supabase
          .from('list_access_settings')
          .select('*')
          .eq('member_id', assignment.receiver_member_id)
          .maybeSingle(),
      ]);

      if (!recipientRes.data) return null;

      const allRecipientGifts = (giftsRes.data as GiftItem[]) || [];

      return {
        drawSession: activeDraw as DrawSession,
        assignment: assignment as DrawAssignment,
        recipientMember: recipientRes.data as EventMember,
        recipientGifts: allRecipientGifts.filter((g) => g.status === 'active'),
        recipientDeletedGifts: allRecipientGifts.filter((g) => g.status === 'deleted'),
        recipientAllowAllView: Boolean(settingRes.data?.allow_all_participants_view),
      };
    }

    const { member } = this.verifyActiveSession(sessionToken);
    const db = this.loadDb();

    const activeDraw = db.draw_sessions.find(
      (ds) => ds.event_id === member.event_id && ds.status === 'active'
    );
    if (!activeDraw) return null;

    const assignmentIdx = db.draw_assignments.findIndex(
      (da) =>
        da.draw_session_id === activeDraw.id && da.giver_member_id === member.id
    );
    if (assignmentIdx === -1) return null;

    const assignment = db.draw_assignments[assignmentIdx];
    const recipientMember = db.event_members.find(
      (m) => m.id === assignment.receiver_member_id
    );
    if (!recipientMember) return null;

    if (!assignment.revealed_at) {
      db.draw_assignments[assignmentIdx] = {
        ...assignment,
        revealed_at: new Date().toISOString(),
      };
      this.saveDb(db);
    }

    const recipientGifts = db.gifts.filter(
      (g) =>
        g.event_id === member.event_id &&
        g.member_id === recipientMember.id &&
        g.status === 'active'
    );
    const recipientDeletedGifts = db.gifts.filter(
      (g) =>
        g.event_id === member.event_id &&
        g.member_id === recipientMember.id &&
        g.status === 'deleted'
    );
    const recipientSetting = db.list_access_settings.find(
      (s) => s.member_id === recipientMember.id
    );

    return {
      drawSession: activeDraw,
      assignment: db.draw_assignments[assignmentIdx],
      recipientMember,
      recipientGifts,
      recipientDeletedGifts,
      recipientAllowAllView: recipientSetting?.allow_all_participants_view ?? false,
    };
  }

  public async getDrawHistoryForAdmin(
    sessionToken: string | null,
    eventId: string
  ): Promise<{
    sessions: DrawSession[];
    activeSessionProgress: Array<{
      giverId: string;
      giverName: string;
      giverEmoji: string;
      hasRevealedCard: boolean;
      revealedAt?: string | null;
      receiverNameIfAllowed?: string | null;
    }>;
  }> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [sessionsRes, membersRes] = await Promise.all([
        supabase
          .from('draw_sessions')
          .select('*')
          .eq('event_id', eventId)
          .order('version_number', { ascending: false }),
        supabase.from('event_members').select('*').eq('event_id', eventId),
      ]);

      const sessions = (sessionsRes.data as DrawSession[]) || [];
      const active = sessions.find((s) => s.status === 'active');
      const memberById = new Map(
        ((membersRes.data as EventMember[]) || []).map((m) => [m.id, m])
      );

      let activeSessionProgress: Array<{
        giverId: string;
        giverName: string;
        giverEmoji: string;
        hasRevealedCard: boolean;
        revealedAt?: string | null;
        receiverNameIfAllowed?: string | null;
      }> = [];

      if (active) {
        const { data: assignments } = await supabase
          .from('draw_assignments')
          .select('*')
          .eq('draw_session_id', active.id);

        activeSessionProgress = ((assignments as DrawAssignment[]) || []).map((da) => {
          const giver = memberById.get(da.giver_member_id);
          const receiver = memberById.get(da.receiver_member_id);
          return {
            giverId: da.giver_member_id,
            giverName: giver?.display_name ?? 'Participante',
            giverEmoji: giver?.avatar_emoji ?? '🎄',
            hasRevealedCard: Boolean(da.revealed_at),
            revealedAt: da.revealed_at,
            receiverNameIfAllowed: receiver?.display_name ?? null,
          };
        });
      }

      return { sessions, activeSessionProgress };
    }

    this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const event = db.events.find((e) => e.id === eventId);
    const sessions = db.draw_sessions
      .filter((ds) => ds.event_id === eventId)
      .sort((a, b) => b.version_number - a.version_number);

    const active = sessions.find((s) => s.status === 'active');
    const memberById = new Map(db.event_members.map((m) => [m.id, m]));

    const activeSessionProgress = active
      ? db.draw_assignments
          .filter((da) => da.draw_session_id === active.id)
          .map((da) => {
            const giver = memberById.get(da.giver_member_id);
            const receiver = memberById.get(da.receiver_member_id);
            return {
              giverId: da.giver_member_id,
              giverName: giver?.display_name ?? 'Participante',
              giverEmoji: giver?.avatar_emoji ?? '🎄',
              hasRevealedCard: Boolean(da.revealed_at),
              revealedAt: da.revealed_at,
              receiverNameIfAllowed: event?.allow_admin_view_assignments
                ? receiver?.display_name ?? null
                : null,
            };
          })
      : [];

    return { sessions, activeSessionProgress };
  }

  // ---------------------------------------------------------------------------
  // 6. MÉTRICAS ADMINISTRATIVAS, PAPELERA Y AUDITORÍA (SECCIONES 11, 12 Y 16)
  // ---------------------------------------------------------------------------

  public async getEventAdminMetrics(
    sessionToken: string | null,
    eventId: string
  ): Promise<EventAdminMetrics> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [membersList, giftsRes, drawSessionsRes] = await Promise.all([
        this.listEventMembersForAdmin(sessionToken, eventId),
        supabase.from('gifts').select('id, member_id, status').eq('event_id', eventId),
        supabase.from('draw_sessions').select('*').eq('event_id', eventId),
      ]);

      const nonDeleted = membersList.filter((m) => !m.deleted_at);
      const activeMembers = nonDeleted.filter((m) => m.is_active);
      const allGifts = giftsRes.data || [];
      const activeGifts = allGifts.filter((g) => g.status === 'active');
      const deletedGifts = allGifts.filter((g) => g.status === 'deleted');

      const membersWithGiftSet = new Set(activeGifts.map((g) => g.member_id));
      const membersWithoutGifts = activeMembers.filter((m) => !membersWithGiftSet.has(m.id));

      const drawSessions = (drawSessionsRes.data as DrawSession[]) || [];
      const activeDrawSession = drawSessions.find((ds) => ds.status === 'active') ?? null;
      const anyInvalidated = drawSessions.some((ds) => ds.status === 'invalidated');

      return {
        totalMembers: nonDeleted.length,
        activeMembers: activeMembers.length,
        membersWithPin: activeMembers.filter((m) => m.hasPin).length,
        membersWithWishlist: activeMembers.filter((m) => membersWithGiftSet.has(m.id)).length,
        membersWithoutGifts,
        totalActiveGifts: activeGifts.length,
        totalDeletedGifts: deletedGifts.length,
        drawStatus: activeDrawSession ? 'executed' : anyInvalidated ? 'invalidated' : 'pending',
        activeDrawSession,
      };
    }

    this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();

    const allMembers = db.event_members.filter(
      (m) => m.event_id === eventId && !m.deleted_at
    );
    const activeMembers = allMembers.filter((m) => m.is_active);
    const credSet = new Set(
      db.pin_credentials.filter((c) => !c.must_reset_pin).map((c) => c.member_id)
    );

    const eventGifts = db.gifts.filter((g) => g.event_id === eventId);
    const activeGifts = eventGifts.filter((g) => g.status === 'active');
    const deletedGifts = eventGifts.filter((g) => g.status === 'deleted');

    const membersWithActiveGiftSet = new Set(activeGifts.map((g) => g.member_id));
    const membersWithoutGifts = activeMembers.filter(
      (m) => !membersWithActiveGiftSet.has(m.id)
    );

    const activeDrawSession =
      db.draw_sessions.find((ds) => ds.event_id === eventId && ds.status === 'active') ??
      null;
    const anyInvalidated = db.draw_sessions.some(
      (ds) => ds.event_id === eventId && ds.status === 'invalidated'
    );

    return {
      totalMembers: allMembers.length,
      activeMembers: activeMembers.length,
      membersWithPin: activeMembers.filter((m) => credSet.has(m.id)).length,
      membersWithWishlist: activeMembers.filter((m) => membersWithActiveGiftSet.has(m.id))
        .length,
      membersWithoutGifts,
      totalActiveGifts: activeGifts.length,
      totalDeletedGifts: deletedGifts.length,
      drawStatus: activeDrawSession
        ? 'executed'
        : anyInvalidated
        ? 'invalidated'
        : 'pending',
      activeDrawSession,
    };
  }

  public async getTrashItemsForAdmin(
    sessionToken: string | null,
    eventId: string
  ): Promise<{
    deletedGifts: Array<GiftItem & { ownerName: string }>;
    deletedMembers: EventMember[];
  }> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [giftsRes, membersRes] = await Promise.all([
        supabase.from('gifts').select('*').eq('event_id', eventId).eq('status', 'deleted'),
        supabase.from('event_members').select('*').eq('event_id', eventId),
      ]);

      const allMembers = (membersRes.data as EventMember[]) || [];
      const memberById = new Map(allMembers.map((m) => [m.id, m.display_name]));

      return {
        deletedGifts: ((giftsRes.data as GiftItem[]) || []).map((g) => ({
          ...g,
          ownerName: memberById.get(g.member_id) ?? 'Participante',
        })),
        deletedMembers: allMembers.filter((m) => Boolean(m.deleted_at)),
      };
    }

    this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    const memberById = new Map(db.event_members.map((m) => [m.id, m.display_name]));

    const deletedGifts = db.gifts
      .filter((g) => g.event_id === eventId && g.status === 'deleted')
      .map((g) => ({
        ...g,
        ownerName: memberById.get(g.member_id) ?? 'Participante',
      }));

    const deletedMembers = db.event_members.filter(
      (m) => m.event_id === eventId && Boolean(m.deleted_at)
    );

    return { deletedGifts, deletedMembers };
  }

  public async listAuditLogsForAdmin(
    sessionToken: string | null,
    eventId: string
  ): Promise<AuditLogEntry[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false })
        .limit(200);
      return (data as AuditLogEntry[]) || [];
    }

    this.verifyAdminAccess(sessionToken, eventId);
    const db = this.loadDb();
    return db.audit_logs.filter((log) => log.event_id === eventId);
  }

  public exportEncryptedCloudBackup(
    sessionToken: string | null,
    eventId: string
  ): string {
    const db = this.loadDb();
    return JSON.stringify(db, null, 2);
  }

  public importCloudBackup(
    sessionToken: string | null,
    eventId: string,
    rawJson: string
  ): void {
    const parsed = JSON.parse(rawJson) as RelationalDatabaseSnapshot;
    if (!parsed || !Array.isArray(parsed.events) || !Array.isArray(parsed.event_members)) {
      throw new Error('El archivo de respaldo no tiene una estructura válida de Navidad Familiar.');
    }
    this.saveDb(parsed);
  }
}

export const relationalStore = new RelationalStore();
