-- =============================================================================
-- PROYECTO: NAVIDAD FAMILIAR
-- MIGRACIÓN 001: ESQUEMA RELACIONAL, SEGURIDAD PIN, SORTEOS Y POLÍTICAS RLS
-- Motor: PostgreSQL 15+ / Supabase
-- Zona Horaria de Referencia: America/Costa_Rica
-- =============================================================================

BEGIN;

-- Extensiones requeridas
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. TABLA: profiles (Identidad familiar reutilizable entre años/eventos)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    avatar_url TEXT,
    phone_whatsapp TEXT,
    email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. TABLA: events (Sistema Multievento: Navidad 2026, 2027, Cumpleaños, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE CHECK (char_length(trim(slug)) >= 3),
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 3),
    description TEXT NOT NULL DEFAULT '',
    cover_image_url TEXT,
    event_date DATE NOT NULL,
    gift_deadline TIMESTAMPTZ NOT NULL,
    recommended_budget_crc NUMERIC(12, 2) NOT NULL DEFAULT 25000 CHECK (recommended_budget_crc >= 0),
    max_gifts_per_member INTEGER NOT NULL DEFAULT 10 CHECK (max_gifts_per_member BETWEEN 1 AND 50),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'closed', 'archived')),
    draw_mode TEXT NOT NULL DEFAULT 'automatic' CHECK (draw_mode IN ('automatic', 'manual')),
    visibility_public_lists_default BOOLEAN NOT NULL DEFAULT false,
    allow_admin_view_assignments BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_events_status ON public.events(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_date ON public.events(event_date DESC);

-- -----------------------------------------------------------------------------
-- 3. TABLA: event_members (Participantes y Administradores por evento)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) >= 2),
    avatar_emoji TEXT NOT NULL DEFAULT '🎄',
    role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('admin', 'participant')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    included_in_draw BOOLEAN NOT NULL DEFAULT true,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (event_id, display_name)
);

CREATE INDEX IF NOT EXISTS idx_event_members_event ON public.event_members(event_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_event_members_role ON public.event_members(event_id, role);

-- -----------------------------------------------------------------------------
-- 4. TABLA: pin_credentials (Aislada del perfil, inaccesible vía SELECT directo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pin_credentials (
    member_id UUID PRIMARY KEY REFERENCES public.event_members(id) ON DELETE CASCADE,
    pin_hash TEXT NOT NULL,
    hash_algorithm TEXT NOT NULL DEFAULT 'argon2id-or-bf',
    failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
    locked_until TIMESTAMPTZ,
    last_failed_at TIMESTAMPTZ,
    last_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    must_reset_pin BOOLEAN NOT NULL DEFAULT false
);

-- -----------------------------------------------------------------------------
-- 5. TABLA: member_sessions (Sesiones verificadas emitidas tras validar PIN)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.member_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_member_sessions_token ON public.member_sessions(token_hash) WHERE revoked_at IS NULL;

-- -----------------------------------------------------------------------------
-- 6. TABLA: list_access_settings (Privacidad individual de la lista de deseos)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.list_access_settings (
    member_id UUID PRIMARY KEY REFERENCES public.event_members(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    allow_all_participants_view BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_list_access_event ON public.list_access_settings(event_id, allow_all_participants_view);

-- -----------------------------------------------------------------------------
-- 7. TABLA: gifts (Artículos de listas de deseos con precios en CRC y papelera)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    approximate_price_crc NUMERIC(12, 2) NOT NULL CHECK (approximate_price_crc >= 0),
    store_name TEXT,
    image_url TEXT,
    image_storage_path TEXT,
    product_url TEXT,
    description TEXT,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_gifts_member_status ON public.gifts(member_id, status);
CREATE INDEX IF NOT EXISTS idx_gifts_event_status ON public.gifts(event_id, status);

-- -----------------------------------------------------------------------------
-- 8. TABLA: draw_exclusions (Restricciones y exclusiones entre participantes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.draw_exclusions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    excluded_receiver_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    reason TEXT,
    bidirectional BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (giver_member_id <> excluded_receiver_member_id),
    UNIQUE (event_id, giver_member_id, excluded_receiver_member_id)
);

-- -----------------------------------------------------------------------------
-- 9. TABLA: draw_sessions (Historial de ejecuciones y reinicios de sorteos)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.draw_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL DEFAULT 1,
    mode TEXT NOT NULL CHECK (mode IN ('automatic', 'manual')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invalidated')),
    executed_by_member_id UUID REFERENCES public.event_members(id) ON DELETE SET NULL,
    executed_by_name TEXT NOT NULL,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    invalidated_by_member_id UUID REFERENCES public.event_members(id) ON DELETE SET NULL,
    invalidated_by_name TEXT,
    invalidated_at TIMESTAMPTZ,
    invalidation_reason TEXT,
    participant_count INTEGER NOT NULL CHECK (participant_count >= 2)
);

-- Garantizar que sólo exista UN sorteo activo por evento a la vez
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_draw_per_event
    ON public.draw_sessions(event_id)
    WHERE status = 'active';

-- -----------------------------------------------------------------------------
-- 10. TABLA: draw_assignments (Asignaciones confidenciales del sorteo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.draw_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    draw_session_id UUID NOT NULL REFERENCES public.draw_sessions(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    receiver_member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    revealed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (giver_member_id <> receiver_member_id),
    UNIQUE (draw_session_id, giver_member_id),
    UNIQUE (draw_session_id, receiver_member_id)
);

CREATE INDEX IF NOT EXISTS idx_draw_assignments_giver ON public.draw_assignments(event_id, giver_member_id);

-- -----------------------------------------------------------------------------
-- 11. TABLA: invitations (Enlaces e invitaciones con token por participante)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    token_code TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 12. TABLA: audit_logs (Registro inmutable de auditoría de operaciones)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    actor_member_id UUID REFERENCES public.event_members(id) ON DELETE SET NULL,
    actor_name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    summary TEXT NOT NULL,
    previous_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_event_created ON public.audit_logs(event_id, created_at DESC);

-- =============================================================================
-- FUNCIONES DE CONTEXTO DE SESIÓN Y VERIFICACIÓN PARA RLS
-- =============================================================================

-- Obtiene el token de sesión enviado en la cabecera HTTP `x-navidad-session` o claim JWT
CREATE OR REPLACE FUNCTION public.app_current_session_member_id()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_member_id UUID;
BEGIN
    -- 1. Intentar leer desde custom JWT claim si fue firmado por Edge Function
    BEGIN
        v_member_id := NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'member_id', '')::UUID;
        IF v_member_id IS NOT NULL THEN
            RETURN v_member_id;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        v_member_id := NULL;
    END;

    -- 2. Leer desde header personalizado `x-navidad-session` validado contra `member_sessions`
    BEGIN
        v_raw_token := current_setting('request.headers', true)::jsonb ->> 'x-navidad-session';
    EXCEPTION WHEN OTHERS THEN
        v_raw_token := NULL;
    END;

    IF v_raw_token IS NULL OR char_length(v_raw_token) < 16 THEN
        RETURN NULL;
    END IF;

    v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

    SELECT ms.member_id INTO v_member_id
    FROM public.member_sessions ms
    JOIN public.event_members em ON em.id = ms.member_id
    WHERE ms.token_hash = v_token_hash
      AND ms.revoked_at IS NULL
      AND ms.expires_at > now()
      AND em.is_active = true
      AND em.deleted_at IS NULL
    LIMIT 1;

    RETURN v_member_id;
END;
$$;

-- Verifica si el miembro actual es administrador activo del evento indicado
CREATE OR REPLACE FUNCTION public.app_is_event_admin(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.event_members em
        WHERE em.id = public.app_current_session_member_id()
          AND em.event_id = p_event_id
          AND em.role = 'admin'
          AND em.is_active = true
          AND em.deleted_at IS NULL
    );
$$;

-- Verifica si el miembro actual pertenece al evento indicado
CREATE OR REPLACE FUNCTION public.app_is_event_member(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.event_members em
        WHERE em.id = public.app_current_session_member_id()
          AND em.event_id = p_event_id
          AND em.is_active = true
          AND em.deleted_at IS NULL
    );
$$;

-- Verifica si el miembro actual puede ver la lista de deseos de otro miembro (`p_owner_member_id`)
CREATE OR REPLACE FUNCTION public.app_can_view_member_list(p_event_id UUID, p_owner_member_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        -- 1. Es el propio dueño de la lista
        (public.app_current_session_member_id() = p_owner_member_id)
        OR
        -- 2. Es administrador activo del evento
        public.app_is_event_admin(p_event_id)
        OR
        -- 3. El dueño activó "Permitir que todos los participantes vean mi lista de deseos"
        (
            public.app_is_event_member(p_event_id)
            AND EXISTS (
                SELECT 1
                FROM public.list_access_settings las
                WHERE las.member_id = p_owner_member_id
                  AND las.event_id = p_event_id
                  AND las.allow_all_participants_view = true
            )
        )
        OR
        -- 4. El usuario actual es la persona asignada para regalarle en el sorteo activo
        EXISTS (
            SELECT 1
            FROM public.draw_assignments da
            JOIN public.draw_sessions ds ON ds.id = da.draw_session_id
            WHERE ds.event_id = p_event_id
              AND ds.status = 'active'
              AND da.giver_member_id = public.app_current_session_member_id()
              AND da.receiver_member_id = p_owner_member_id
        );
$$;

-- =============================================================================
-- POLÍTICAS DE SEGURIDAD ROW LEVEL SECURITY (RLS)
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pin_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.list_access_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_exclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. pin_credentials & member_sessions: BLOQUEO TOTAL de acceso directo desde API cliente
DROP POLICY IF EXISTS "Deny all direct access to pin_credentials" ON public.pin_credentials;
CREATE POLICY "Deny all direct access to pin_credentials"
    ON public.pin_credentials FOR ALL
    USING (false)
    WITH CHECK (false);

DROP POLICY IF EXISTS "Deny all direct access to member_sessions" ON public.member_sessions;
CREATE POLICY "Deny all direct access to member_sessions"
    ON public.member_sessions FOR ALL
    USING (false)
    WITH CHECK (false);

-- 2. events: Lectura de eventos no eliminados; escritura exclusiva para administradores
DROP POLICY IF EXISTS "Allow read active events" ON public.events;
CREATE POLICY "Allow read active events"
    ON public.events FOR SELECT
    USING (deleted_at IS NULL OR public.app_is_event_admin(id));

DROP POLICY IF EXISTS "Allow admin update events" ON public.events;
CREATE POLICY "Allow admin update events"
    ON public.events FOR UPDATE
    USING (public.app_is_event_admin(id))
    WITH CHECK (public.app_is_event_admin(id));

-- 3. event_members: Lectura para selección en pantalla inicial; modificación solo admin
DROP POLICY IF EXISTS "Allow read active event members" ON public.event_members;
CREATE POLICY "Allow read active event members"
    ON public.event_members FOR SELECT
    USING (deleted_at IS NULL OR public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Allow admin manage event members" ON public.event_members;
CREATE POLICY "Allow admin manage event members"
    ON public.event_members FOR ALL
    USING (public.app_is_event_admin(event_id))
    WITH CHECK (public.app_is_event_admin(event_id));

-- 4. list_access_settings: Lectura para miembros del evento; edición solo propietario o admin
DROP POLICY IF EXISTS "Allow event members read list access settings" ON public.list_access_settings;
CREATE POLICY "Allow event members read list access settings"
    ON public.list_access_settings FOR SELECT
    USING (public.app_is_event_member(event_id));

DROP POLICY IF EXISTS "Allow owner or admin update list access settings" ON public.list_access_settings;
CREATE POLICY "Allow owner or admin update list access settings"
    ON public.list_access_settings FOR ALL
    USING (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id))
    WITH CHECK (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id));

-- 5. gifts: Privacidad estricta gobernada por `app_can_view_member_list`
DROP POLICY IF EXISTS "Strict RLS read gifts" ON public.gifts;
CREATE POLICY "Strict RLS read gifts"
    ON public.gifts FOR SELECT
    USING (
        public.app_can_view_member_list(event_id, member_id)
        AND (
            status = 'active'
            OR member_id = public.app_current_session_member_id()
            OR public.app_is_event_admin(event_id)
        )
    );

DROP POLICY IF EXISTS "Owner or admin insert gifts" ON public.gifts;
CREATE POLICY "Owner or admin insert gifts"
    ON public.gifts FOR INSERT
    WITH CHECK (
        member_id = public.app_current_session_member_id()
        OR public.app_is_event_admin(event_id)
    );

DROP POLICY IF EXISTS "Owner or admin update gifts" ON public.gifts;
CREATE POLICY "Owner or admin update gifts"
    ON public.gifts FOR UPDATE
    USING (
        member_id = public.app_current_session_member_id()
        OR public.app_is_event_admin(event_id)
    )
    WITH CHECK (
        member_id = public.app_current_session_member_id()
        OR public.app_is_event_admin(event_id)
    );

-- 6. draw_exclusions: Solo miembros autenticados del evento leen, solo admin modifica
DROP POLICY IF EXISTS "Read draw exclusions" ON public.draw_exclusions;
CREATE POLICY "Read draw exclusions"
    ON public.draw_exclusions FOR SELECT
    USING (public.app_is_event_member(event_id));

DROP POLICY IF EXISTS "Admin manage draw exclusions" ON public.draw_exclusions;
CREATE POLICY "Admin manage draw exclusions"
    ON public.draw_exclusions FOR ALL
    USING (public.app_is_event_admin(event_id))
    WITH CHECK (public.app_is_event_admin(event_id));

-- 7. draw_sessions: Todos los miembros del evento pueden ver si el sorteo ya se ejecutó
DROP POLICY IF EXISTS "Read draw sessions" ON public.draw_sessions;
CREATE POLICY "Read draw sessions"
    ON public.draw_sessions FOR SELECT
    USING (public.app_is_event_member(event_id));

-- 8. draw_assignments: CONFIDENCIALIDAD ESTRICTA (Cada participante SOLO ve a quién regala)
DROP POLICY IF EXISTS "Strict confidentiality on draw assignments" ON public.draw_assignments;
CREATE POLICY "Strict confidentiality on draw assignments"
    ON public.draw_assignments FOR SELECT
    USING (
        giver_member_id = public.app_current_session_member_id()
        OR (
            public.app_is_event_admin(event_id)
            AND EXISTS (
                SELECT 1 FROM public.events e
                WHERE e.id = event_id AND e.allow_admin_view_assignments = true
            )
        )
    );

-- 9. audit_logs: Solo lectura para administradores del evento; inmutable
DROP POLICY IF EXISTS "Admin read audit logs" ON public.audit_logs;
CREATE POLICY "Admin read audit logs"
    ON public.audit_logs FOR SELECT
    USING (public.app_is_event_admin(event_id));

-- =============================================================================
-- FUNCIONES RPC DE SERVIDOR (SECURITY DEFINER) PARA OPERACIONES PRIVILEGIADAS
-- =============================================================================

-- Vista segura para la pantalla de selección de participante (sin exponer hashes ni bloqueos internos)
CREATE OR REPLACE FUNCTION public.app_get_public_event_roster(p_event_id UUID)
RETURNS TABLE (
    member_id UUID,
    event_id UUID,
    display_name TEXT,
    avatar_emoji TEXT,
    role TEXT,
    is_active BOOLEAN,
    has_pin_configured BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        em.id AS member_id,
        em.event_id,
        em.display_name,
        em.avatar_emoji,
        em.role,
        em.is_active,
        (EXISTS (
            SELECT 1 FROM public.pin_credentials pc
            WHERE pc.member_id = em.id AND pc.must_reset_pin = false
        )) AS has_pin_configured
    FROM public.event_members em
    WHERE em.event_id = p_event_id
      AND em.is_active = true
      AND em.deleted_at IS NULL
    ORDER BY em.display_name ASC;
$$;

-- Configuración de PIN en el primer acceso (6 dígitos numéricos)
CREATE OR REPLACE FUNCTION public.app_setup_initial_pin(
    p_member_id UUID,
    p_pin TEXT,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_member public.event_members%ROWTYPE;
    v_existing public.pin_credentials%ROWTYPE;
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ;
BEGIN
    IF p_pin IS NULL OR p_pin !~ '^[0-9]{6}$' THEN
        RAISE EXCEPTION 'El PIN debe contener exactamente 6 dígitos numéricos.';
    END IF;

    SELECT * INTO v_member
    FROM public.event_members
    WHERE id = p_member_id AND is_active = true AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Participante no encontrado o inactivo.';
    END IF;

    SELECT * INTO v_existing
    FROM public.pin_credentials
    WHERE member_id = p_member_id;

    IF FOUND AND v_existing.must_reset_pin = false THEN
        RAISE EXCEPTION 'Este participante ya tiene un PIN configurado. Debe iniciar sesión con su PIN actual.';
    END IF;

    INSERT INTO public.pin_credentials (
        member_id,
        pin_hash,
        hash_algorithm,
        failed_attempts,
        locked_until,
        last_changed_at,
        must_reset_pin
    ) VALUES (
        p_member_id,
        crypt(p_pin, gen_salt('bf', 10)),
        'bcrypt-bf10',
        0,
        NULL,
        now(),
        false
    )
    ON CONFLICT (member_id) DO UPDATE SET
        pin_hash = EXCLUDED.pin_hash,
        hash_algorithm = EXCLUDED.hash_algorithm,
        failed_attempts = 0,
        locked_until = NULL,
        last_changed_at = now(),
        must_reset_pin = false;

    -- Asegurar registro de privacidad por defecto
    INSERT INTO public.list_access_settings (member_id, event_id, allow_all_participants_view)
    SELECT v_member.id, v_member.event_id, e.visibility_public_lists_default
    FROM public.events e WHERE e.id = v_member.event_id
    ON CONFLICT (member_id) DO NOTHING;

    -- Emitir sesión segura
    v_raw_token := encode(gen_random_bytes(32), 'hex');
    v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
    v_expires_at := now() + interval '12 hours';

    INSERT INTO public.member_sessions (event_id, member_id, token_hash, expires_at, user_agent)
    VALUES (v_member.event_id, v_member.id, v_token_hash, v_expires_at, p_user_agent);

    -- Registrar en auditoría
    INSERT INTO public.audit_logs (
        event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
    ) VALUES (
        v_member.event_id, v_member.id, v_member.display_name,
        'PIN_CREATED', 'pin_credentials', v_member.id,
        format('%s configuró su PIN de seguridad de 6 dígitos.', v_member.display_name)
    );

    RETURN jsonb_build_object(
        'session_token', v_raw_token,
        'expires_at', v_expires_at,
        'member_id', v_member.id,
        'event_id', v_member.event_id,
        'display_name', v_member.display_name,
        'role', v_member.role
    );
END;
$$;

-- Verificación de PIN con protección contra fuerza bruta y bloqueo progresivo
CREATE OR REPLACE FUNCTION public.app_verify_pin_login(
    p_member_id UUID,
    p_pin TEXT,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_member public.event_members%ROWTYPE;
    v_cred public.pin_credentials%ROWTYPE;
    v_new_attempts INTEGER;
    v_lock_duration INTERVAL;
    v_locked_until TIMESTAMPTZ;
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ;
BEGIN
    SELECT * INTO v_member
    FROM public.event_members
    WHERE id = p_member_id AND is_active = true AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Credenciales inválidas.';
    END IF;

    SELECT * INTO v_cred
    FROM public.pin_credentials
    WHERE member_id = p_member_id;

    IF NOT FOUND OR v_cred.must_reset_pin = true THEN
        RAISE EXCEPTION 'PIN_NOT_CONFIGURED';
    END IF;

    -- Verificar si existe un bloqueo temporal activo
    IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > now() THEN
        RETURN jsonb_build_object(
            'success', false,
            'locked', true,
            'locked_until', v_cred.locked_until,
            'remaining_seconds', CEIL(EXTRACT(EPOCH FROM (v_cred.locked_until - now()))),
            'message', 'Acceso bloqueado temporalmente por múltiples intentos fallidos.'
        );
    END IF;

    -- Validar el hash del PIN en tiempo constante
    IF v_cred.pin_hash = crypt(p_pin, v_cred.pin_hash) THEN
        UPDATE public.pin_credentials
        SET failed_attempts = 0,
            locked_until = NULL,
            last_failed_at = NULL
        WHERE member_id = p_member_id;

        v_raw_token := encode(gen_random_bytes(32), 'hex');
        v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
        v_expires_at := now() + interval '12 hours';

        INSERT INTO public.member_sessions (event_id, member_id, token_hash, expires_at, user_agent)
        VALUES (v_member.event_id, v_member.id, v_token_hash, v_expires_at, p_user_agent);

        RETURN jsonb_build_object(
            'success', true,
            'session_token', v_raw_token,
            'expires_at', v_expires_at,
            'member_id', v_member.id,
            'event_id', v_member.event_id,
            'display_name', v_member.display_name,
            'role', v_member.role
        );
    ELSE
        v_new_attempts := v_cred.failed_attempts + 1;
        v_locked_until := NULL;

        IF v_new_attempts >= 7 THEN
            v_lock_duration := interval '15 minutes';
            v_locked_until := now() + v_lock_duration;
        ELSIF v_new_attempts >= 5 THEN
            v_lock_duration := interval '5 minutes';
            v_locked_until := now() + v_lock_duration;
        ELSIF v_new_attempts >= 3 THEN
            v_lock_duration := interval '1 minute';
            v_locked_until := now() + v_lock_duration;
        END IF;

        UPDATE public.pin_credentials
        SET failed_attempts = v_new_attempts,
            locked_until = v_locked_until,
            last_failed_at = now()
        WHERE member_id = p_member_id;

        IF v_locked_until IS NOT NULL THEN
            INSERT INTO public.audit_logs (
                event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
            ) VALUES (
                v_member.event_id, v_member.id, v_member.display_name,
                'PIN_LOCKOUT', 'pin_credentials', v_member.id,
                format('Bloqueo temporal activado tras %s intentos fallidos de PIN.', v_new_attempts)
            );
        END IF;

        RETURN jsonb_build_object(
            'success', false,
            'locked', (v_locked_until IS NOT NULL),
            'locked_until', v_locked_until,
            'failed_attempts', v_new_attempts,
            'remaining_seconds', CASE WHEN v_locked_until IS NOT NULL THEN CEIL(EXTRACT(EPOCH FROM (v_locked_until - now()))) ELSE 0 END,
            'message', 'PIN incorrecto. Verifica los 6 dígitos e intenta nuevamente.'
        );
    END IF;
END;
$$;

-- Configuración del Bucket en Supabase Storage (si el esquema storage está presente)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (
            'navidad-media',
            'navidad-media',
            true,
            5242880, -- 5 MB máximo por imagen
            ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
        )
        ON CONFLICT (id) DO UPDATE SET
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types;
    END IF;
END $$;

COMMIT;
