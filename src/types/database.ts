// =============================================================================
// TIPOS DE DOMINIO — NAVIDAD FAMILIAR
// Correspondencia estricta con el esquema PostgreSQL de Supabase
// =============================================================================

export type EventStatus = 'draft' | 'active' | 'closed' | 'archived';
export type DrawMode = 'automatic' | 'manual';
export type MemberRole = 'admin' | 'participant';
export type GiftPriority = 'low' | 'medium' | 'high';
export type GiftRecordStatus = 'active' | 'deleted';
export type DrawSessionStatus = 'active' | 'invalidated';

export interface Profile {
  id: string;
  full_name: string;
  avatar_url?: string | null;
  phone_whatsapp?: string | null;
  email?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyEvent {
  id: string;
  slug: string;
  name: string;
  description: string;
  cover_image_url?: string | null;
  event_date: string; // YYYY-MM-DD
  gift_deadline: string; // ISO timestamptz
  recommended_budget_crc: number;
  max_gifts_per_member: number;
  status: EventStatus;
  draw_mode: DrawMode;
  visibility_public_lists_default: boolean;
  allow_admin_view_assignments: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface EventMember {
  id: string;
  event_id: string;
  profile_id?: string | null;
  display_name: string;
  avatar_emoji: string;
  role: MemberRole;
  is_active: boolean;
  included_in_draw: boolean;
  joined_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

/**
 * Vista pública segura para la pantalla de selección de participante (sin exponer hash de PIN).
 */
export interface PublicRosterMember {
  member_id: string;
  event_id: string;
  display_name: string;
  avatar_emoji: string;
  role: MemberRole;
  is_active: boolean;
  included_in_draw: boolean;
  has_pin_configured: boolean;
  must_reset_pin: boolean;
  is_locked: boolean;
  locked_until?: string | null;
}

export interface PinCredentialRecord {
  member_id: string;
  pin_hash: string;
  salt_hex: string;
  hash_algorithm: string;
  failed_attempts: number;
  locked_until?: string | null;
  last_failed_at?: string | null;
  last_changed_at: string;
  must_reset_pin: boolean;
}

export interface ListAccessSetting {
  member_id: string;
  event_id: string;
  allow_all_participants_view: boolean;
  updated_at: string;
}

export interface GiftItem {
  id: string;
  event_id: string;
  member_id: string;
  name: string;
  approximate_price_crc: number;
  store_name?: string | null;
  image_url?: string | null;
  image_storage_path?: string | null;
  product_url?: string | null;
  description?: string | null;
  priority: GiftPriority;
  status: GiftRecordStatus;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface DrawExclusion {
  id: string;
  event_id: string;
  giver_member_id: string;
  excluded_receiver_member_id: string;
  reason?: string | null;
  bidirectional: boolean;
  created_at: string;
}

export interface DrawSession {
  id: string;
  event_id: string;
  version_number: number;
  mode: DrawMode;
  status: DrawSessionStatus;
  executed_by_member_id?: string | null;
  executed_by_name: string;
  executed_at: string;
  invalidated_by_member_id?: string | null;
  invalidated_by_name?: string | null;
  invalidated_at?: string | null;
  invalidation_reason?: string | null;
  participant_count: number;
}

export interface DrawAssignment {
  id: string;
  draw_session_id: string;
  event_id: string;
  giver_member_id: string;
  receiver_member_id: string;
  revealed_at?: string | null;
  created_at: string;
}

export interface InvitationRecord {
  id: string;
  event_id: string;
  member_id: string;
  token_code: string;
  expires_at: string;
  used_at?: string | null;
  created_at: string;
}

export type AuditActionType =
  | 'EVENT_CREATED'
  | 'EVENT_UPDATED'
  | 'EVENT_DELETED'
  | 'EVENT_RESTORED'
  | 'MEMBER_REGISTERED'
  | 'MEMBER_UPDATED'
  | 'MEMBER_ROLE_CHANGED'
  | 'MEMBER_STATUS_CHANGED'
  | 'MEMBER_DELETED'
  | 'MEMBER_RESTORED'
  | 'PIN_CREATED'
  | 'PIN_CHANGED'
  | 'PIN_RESET_BY_ADMIN'
  | 'PIN_LOCKOUT'
  | 'GIFT_CREATED'
  | 'GIFT_UPDATED'
  | 'GIFT_DELETED'
  | 'GIFT_RESTORED'
  | 'PRIVACY_UPDATED'
  | 'EXCLUSION_CREATED'
  | 'EXCLUSION_DELETED'
  | 'DRAW_EXECUTED'
  | 'DRAW_RESET'
  | 'MANUAL_DRAW_SAVED'
  | 'BACKUP_EXPORTED'
  | 'BACKUP_IMPORTED';

export interface AuditLogEntry {
  id: string;
  event_id: string;
  actor_member_id?: string | null;
  actor_name: string;
  action_type: AuditActionType;
  entity_type: string;
  entity_id?: string | null;
  summary: string;
  previous_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
  created_at: string;
}

/**
 * Sesión autenticada que vive EXCLUSIVAMENTE en memoria RAM (y cookie HttpOnly en producción).
 * Nunca se persiste el PIN ni tokens maestros en localStorage.
 */
export interface AuthenticatedSession {
  sessionToken: string;
  eventId: string;
  memberId: string;
  displayName: string;
  avatarEmoji: string;
  role: MemberRole;
  expiresAt: string;
}

export interface PinAuthResponse {
  success: boolean;
  session?: AuthenticatedSession;
  locked?: boolean;
  lockedUntil?: string | null;
  remainingSeconds?: number;
  failedAttempts?: number;
  message: string;
}

export interface MyDrawRecipientView {
  drawSession: DrawSession;
  assignment: DrawAssignment;
  recipientMember: EventMember;
  recipientGifts: GiftItem[];
  recipientDeletedGifts?: GiftItem[];
  recipientAllowAllView: boolean;
}

export interface RecipientGiftChangeAlert {
  id: string;
  giftId: string;
  giftName: string;
  approximatePriceCrc: number;
  changeType: 'added' | 'modified' | 'deleted';
  timestamp: string;
}

export interface EventAdminMetrics {
  totalMembers: number;
  activeMembers: number;
  membersWithPin: number;
  membersWithWishlist: number;
  membersWithoutGifts: EventMember[];
  totalActiveGifts: number;
  totalDeletedGifts: number;
  drawStatus: 'pending' | 'executed' | 'invalidated';
  activeDrawSession?: DrawSession | null;
}
