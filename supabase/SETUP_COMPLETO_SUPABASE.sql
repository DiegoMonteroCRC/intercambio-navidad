-- =============================================================================
-- 🎄 NAVIDAD FAMILIAR — SCRIPT MAESTRO COMPLETO PARA SUPABASE SQL EDITOR
-- =============================================================================
-- INSTRUCCIONES:
-- 1. Abre tu proyecto en https://supabase.com/dashboard
-- 2. En el menú izquierdo haz clic en "SQL Editor" -> "+ New query"
-- 3. Pega TODO el contenido de este archivo y presiona el botón "Run" (o Ctrl+Enter)
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. TABLAS RELACIONALES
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

CREATE TABLE IF NOT EXISTS public.pin_credentials (
    member_id UUID PRIMARY KEY REFERENCES public.event_members(id) ON DELETE CASCADE,
    pin_hash TEXT NOT NULL,
    hash_algorithm TEXT NOT NULL DEFAULT 'bcrypt-bf10',
    failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
    locked_until TIMESTAMPTZ,
    last_failed_at TIMESTAMPTZ,
    last_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    must_reset_pin BOOLEAN NOT NULL DEFAULT false
);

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

CREATE TABLE IF NOT EXISTS public.list_access_settings (
    member_id UUID PRIMARY KEY REFERENCES public.event_members(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    allow_all_participants_view BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_draw_per_event
    ON public.draw_sessions(event_id)
    WHERE status = 'active';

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

CREATE TABLE IF NOT EXISTS public.invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.event_members(id) ON DELETE CASCADE,
    token_code TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

-- -----------------------------------------------------------------------------
-- 2. FUNCIONES DE IDENTIDAD Y CONTEXTO DE SESIÓN PARA RLS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.app_current_session_member_id()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_member_id UUID;
BEGIN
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

CREATE OR REPLACE FUNCTION public.app_is_event_admin(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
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

CREATE OR REPLACE FUNCTION public.app_is_event_member(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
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

CREATE OR REPLACE FUNCTION public.app_can_view_member_list(p_event_id UUID, p_owner_member_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
    SELECT
        (public.app_current_session_member_id() = p_owner_member_id)
        OR public.app_is_event_admin(p_event_id)
        OR (
            public.app_is_event_member(p_event_id)
            AND EXISTS (
                SELECT 1
                FROM public.list_access_settings las
                WHERE las.member_id = p_owner_member_id
                  AND las.event_id = p_event_id
                  AND las.allow_all_participants_view = true
            )
        )
        OR EXISTS (
            SELECT 1
            FROM public.draw_assignments da
            JOIN public.draw_sessions ds ON ds.id = da.draw_session_id
            WHERE ds.event_id = p_event_id
              AND ds.status = 'active'
              AND da.giver_member_id = public.app_current_session_member_id()
              AND da.receiver_member_id = p_owner_member_id
        );
$$;

-- -----------------------------------------------------------------------------
-- 3. POLÍTICAS ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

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

DROP POLICY IF EXISTS "Deny direct pin_credentials" ON public.pin_credentials;
CREATE POLICY "Deny direct pin_credentials" ON public.pin_credentials FOR ALL USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny direct member_sessions" ON public.member_sessions;
CREATE POLICY "Deny direct member_sessions" ON public.member_sessions FOR ALL USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Allow read active events" ON public.events;
CREATE POLICY "Allow read active events" ON public.events FOR SELECT USING (deleted_at IS NULL OR public.app_is_event_admin(id));

DROP POLICY IF EXISTS "Allow create events" ON public.events;
CREATE POLICY "Allow create events" ON public.events FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin update events" ON public.events;
CREATE POLICY "Allow admin update events" ON public.events FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete events" ON public.events;
CREATE POLICY "Allow delete events" ON public.events FOR DELETE USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO anon, authenticated;

DROP POLICY IF EXISTS "Allow read active event members" ON public.event_members;
CREATE POLICY "Allow read active event members" ON public.event_members FOR SELECT USING (deleted_at IS NULL OR public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Allow admin manage event members" ON public.event_members;
CREATE POLICY "Allow admin manage event members" ON public.event_members FOR ALL USING (public.app_is_event_admin(event_id)) WITH CHECK (public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Allow event members read list access settings" ON public.list_access_settings;
CREATE POLICY "Allow event members read list access settings" ON public.list_access_settings FOR SELECT USING (public.app_is_event_member(event_id));

DROP POLICY IF EXISTS "Allow owner or admin update list access settings" ON public.list_access_settings;
CREATE POLICY "Allow owner or admin update list access settings" ON public.list_access_settings FOR ALL
    USING (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id))
    WITH CHECK (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Strict RLS read gifts" ON public.gifts;
CREATE POLICY "Strict RLS read gifts" ON public.gifts FOR SELECT
    USING (
        public.app_can_view_member_list(event_id, member_id)
        AND (
            status = 'active'
            OR member_id = public.app_current_session_member_id()
            OR public.app_is_event_admin(event_id)
            OR EXISTS (
                SELECT 1
                FROM public.draw_assignments da
                JOIN public.draw_sessions ds ON ds.id = da.draw_session_id
                WHERE ds.event_id = gifts.event_id
                  AND ds.status = 'active'
                  AND da.giver_member_id = public.app_current_session_member_id()
                  AND da.receiver_member_id = gifts.member_id
            )
        )
    );

DROP POLICY IF EXISTS "Owner or admin insert gifts" ON public.gifts;
CREATE POLICY "Owner or admin insert gifts" ON public.gifts FOR INSERT
    WITH CHECK (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Owner or admin update gifts" ON public.gifts;
CREATE POLICY "Owner or admin update gifts" ON public.gifts FOR UPDATE
    USING (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id))
    WITH CHECK (member_id = public.app_current_session_member_id() OR public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Read draw exclusions" ON public.draw_exclusions;
CREATE POLICY "Read draw exclusions" ON public.draw_exclusions FOR SELECT USING (public.app_is_event_member(event_id));

DROP POLICY IF EXISTS "Admin manage draw exclusions" ON public.draw_exclusions;
CREATE POLICY "Admin manage draw exclusions" ON public.draw_exclusions FOR ALL
    USING (public.app_is_event_admin(event_id)) WITH CHECK (public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Read draw sessions" ON public.draw_sessions;
CREATE POLICY "Read draw sessions" ON public.draw_sessions FOR SELECT USING (public.app_is_event_member(event_id));

DROP POLICY IF EXISTS "Strict confidentiality on draw assignments" ON public.draw_assignments;
CREATE POLICY "Strict confidentiality on draw assignments" ON public.draw_assignments FOR SELECT
    USING (
        giver_member_id = public.app_current_session_member_id()
        OR (
            public.app_is_event_admin(event_id)
            AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.allow_admin_view_assignments = true)
        )
    );

DROP POLICY IF EXISTS "Admin read audit logs" ON public.audit_logs;
CREATE POLICY "Admin read audit logs" ON public.audit_logs FOR SELECT USING (public.app_is_event_admin(event_id));

DROP POLICY IF EXISTS "Member insert audit logs" ON public.audit_logs;
CREATE POLICY "Member insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (public.app_is_event_member(event_id));

-- -----------------------------------------------------------------------------
-- 4. FUNCIONES RPC DE SERVIDOR (SECURITY DEFINER)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.app_get_public_event_roster(p_event_id UUID)
RETURNS TABLE (
    member_id UUID,
    event_id UUID,
    display_name TEXT,
    avatar_emoji TEXT,
    role TEXT,
    is_active BOOLEAN,
    included_in_draw BOOLEAN,
    has_pin_configured BOOLEAN,
    must_reset_pin BOOLEAN,
    is_locked BOOLEAN,
    locked_until TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
    SELECT
        em.id AS member_id,
        em.event_id,
        em.display_name,
        em.avatar_emoji,
        em.role,
        em.is_active,
        em.included_in_draw,
        (EXISTS (SELECT 1 FROM public.pin_credentials pc WHERE pc.member_id = em.id AND pc.must_reset_pin = false)) AS has_pin_configured,
        COALESCE((SELECT pc.must_reset_pin FROM public.pin_credentials pc WHERE pc.member_id = em.id), false) AS must_reset_pin,
        COALESCE((SELECT pc.locked_until > now() FROM public.pin_credentials pc WHERE pc.member_id = em.id), false) AS is_locked,
        (SELECT pc.locked_until FROM public.pin_credentials pc WHERE pc.member_id = em.id AND pc.locked_until > now()) AS locked_until
    FROM public.event_members em
    WHERE em.event_id = p_event_id
      AND em.is_active = true
      AND em.deleted_at IS NULL
    ORDER BY em.display_name ASC;
$$;

CREATE OR REPLACE FUNCTION public.app_setup_initial_pin(
    p_member_id UUID,
    p_pin TEXT,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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

    SELECT * INTO v_member FROM public.event_members WHERE id = p_member_id AND is_active = true AND deleted_at IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Participante no encontrado o inactivo.';
    END IF;

    SELECT * INTO v_existing FROM public.pin_credentials WHERE member_id = p_member_id;
    IF FOUND AND v_existing.must_reset_pin = false THEN
        RAISE EXCEPTION 'Este participante ya tiene un PIN configurado.';
    END IF;

    INSERT INTO public.pin_credentials (
        member_id, pin_hash, hash_algorithm, failed_attempts, locked_until, last_changed_at, must_reset_pin
    ) VALUES (
        p_member_id, crypt(p_pin, gen_salt('bf', 10)), 'bcrypt-bf10', 0, NULL, now(), false
    )
    ON CONFLICT (member_id) DO UPDATE SET
        pin_hash = EXCLUDED.pin_hash,
        failed_attempts = 0,
        locked_until = NULL,
        last_changed_at = now(),
        must_reset_pin = false;

    INSERT INTO public.list_access_settings (member_id, event_id, allow_all_participants_view)
    SELECT v_member.id, v_member.event_id, e.visibility_public_lists_default
    FROM public.events e WHERE e.id = v_member.event_id
    ON CONFLICT (member_id) DO NOTHING;

    v_raw_token := encode(gen_random_bytes(32), 'hex');
    v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
    v_expires_at := now() + interval '12 hours';

    INSERT INTO public.member_sessions (event_id, member_id, token_hash, expires_at, user_agent)
    VALUES (v_member.event_id, v_member.id, v_token_hash, v_expires_at, p_user_agent);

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
        'avatar_emoji', v_member.avatar_emoji,
        'role', v_member.role
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.app_verify_pin_login(
    p_member_id UUID,
    p_pin TEXT,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_member public.event_members%ROWTYPE;
    v_cred public.pin_credentials%ROWTYPE;
    v_new_attempts INTEGER;
    v_locked_until TIMESTAMPTZ;
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_expires_at TIMESTAMPTZ;
BEGIN
    SELECT * INTO v_member FROM public.event_members WHERE id = p_member_id AND is_active = true AND deleted_at IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Credenciales inválidas.';
    END IF;

    SELECT * INTO v_cred FROM public.pin_credentials WHERE member_id = p_member_id;
    IF NOT FOUND OR v_cred.must_reset_pin = true THEN
        RAISE EXCEPTION 'PIN_NOT_CONFIGURED';
    END IF;

    IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > now() THEN
        RETURN jsonb_build_object(
            'success', false,
            'locked', true,
            'locked_until', v_cred.locked_until,
            'remaining_seconds', CEIL(EXTRACT(EPOCH FROM (v_cred.locked_until - now()))),
            'message', 'Acceso bloqueado temporalmente por múltiples intentos fallidos.'
        );
    END IF;

    IF v_cred.pin_hash = crypt(p_pin, v_cred.pin_hash) THEN
        UPDATE public.pin_credentials SET failed_attempts = 0, locked_until = NULL, last_failed_at = NULL WHERE member_id = p_member_id;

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
            'avatar_emoji', v_member.avatar_emoji,
            'role', v_member.role
        );
    ELSE
        v_new_attempts := v_cred.failed_attempts + 1;
        v_locked_until := NULL;

        IF v_new_attempts >= 7 THEN
            v_locked_until := now() + interval '15 minutes';
        ELSIF v_new_attempts >= 5 THEN
            v_locked_until := now() + interval '5 minutes';
        ELSIF v_new_attempts >= 3 THEN
            v_locked_until := now() + interval '1 minute';
        END IF;

        UPDATE public.pin_credentials
        SET failed_attempts = v_new_attempts, locked_until = v_locked_until, last_failed_at = now()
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

-- Cambiar el propio PIN desde el perfil del participante
CREATE OR REPLACE FUNCTION public.app_change_own_pin(
    p_current_pin TEXT,
    p_new_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_member_id UUID;
    v_member public.event_members%ROWTYPE;
    v_cred public.pin_credentials%ROWTYPE;
BEGIN
    v_member_id := public.app_current_session_member_id();
    IF v_member_id IS NULL THEN
        RAISE EXCEPTION 'Sesión no válida o expirada.';
    END IF;

    IF p_new_pin IS NULL OR p_new_pin !~ '^[0-9]{6}$' THEN
        RAISE EXCEPTION 'El nuevo PIN debe tener exactamente 6 dígitos numéricos.';
    END IF;

    SELECT * INTO v_member FROM public.event_members WHERE id = v_member_id;
    SELECT * INTO v_cred FROM public.pin_credentials WHERE member_id = v_member_id;

    IF NOT FOUND OR v_cred.pin_hash <> crypt(p_current_pin, v_cred.pin_hash) THEN
        RAISE EXCEPTION 'Tu PIN actual ingresado no es correcto.';
    END IF;

    UPDATE public.pin_credentials
    SET pin_hash = crypt(p_new_pin, gen_salt('bf', 10)),
        failed_attempts = 0,
        locked_until = NULL,
        last_changed_at = now(),
        must_reset_pin = false
    WHERE member_id = v_member_id;

    INSERT INTO public.audit_logs (
        event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
    ) VALUES (
        v_member.event_id, v_member.id, v_member.display_name,
        'PIN_CHANGED', 'pin_credentials', v_member.id,
        format('%s actualizó su PIN personal desde su perfil.', v_member.display_name)
    );

    RETURN jsonb_build_object('success', true, 'message', 'Tu PIN de 6 dígitos fue actualizado en la nube.');
END;
$$;

-- Restablecer PIN de un participante por un Administrador
CREATE OR REPLACE FUNCTION public.app_admin_reset_member_pin(
    p_event_id UUID,
    p_target_member_id UUID,
    p_mode TEXT,
    p_temporary_pin TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_admin_id UUID;
    v_admin public.event_members%ROWTYPE;
    v_target public.event_members%ROWTYPE;
BEGIN
    IF NOT public.app_is_event_admin(p_event_id) THEN
        RAISE EXCEPTION 'Acceso denegado: Se requiere rol de Administrador.';
    END IF;

    v_admin_id := public.app_current_session_member_id();
    SELECT * INTO v_admin FROM public.event_members WHERE id = v_admin_id;
    SELECT * INTO v_target FROM public.event_members WHERE id = p_target_member_id AND event_id = p_event_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Participante no encontrado en este evento.';
    END IF;

    IF p_mode = 'require_new_pin_on_login' THEN
        DELETE FROM public.pin_credentials WHERE member_id = p_target_member_id;
        INSERT INTO public.audit_logs (
            event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
        ) VALUES (
            p_event_id, v_admin.id, v_admin.display_name,
            'PIN_RESET_BY_ADMIN', 'pin_credentials', v_target.id,
            format('%s restableció el PIN de %s para que cree uno nuevo en su próximo ingreso.', v_admin.display_name, v_target.display_name)
        );
    ELSE
        IF p_temporary_pin IS NULL OR p_temporary_pin !~ '^[0-9]{6}$' THEN
            RAISE EXCEPTION 'El PIN asignado debe tener exactamente 6 dígitos numéricos.';
        END IF;

        INSERT INTO public.pin_credentials (
            member_id, pin_hash, hash_algorithm, failed_attempts, locked_until, last_changed_at, must_reset_pin
        ) VALUES (
            p_target_member_id, crypt(p_temporary_pin, gen_salt('bf', 10)), 'bcrypt-bf10', 0, NULL, now(), false
        )
        ON CONFLICT (member_id) DO UPDATE SET
            pin_hash = EXCLUDED.pin_hash,
            failed_attempts = 0,
            locked_until = NULL,
            last_changed_at = now(),
            must_reset_pin = false;

        INSERT INTO public.audit_logs (
            event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
        ) VALUES (
            p_event_id, v_admin.id, v_admin.display_name,
            'PIN_RESET_BY_ADMIN', 'pin_credentials', v_target.id,
            format('%s asignó un nuevo PIN de 6 dígitos a %s.', v_admin.display_name, v_target.display_name)
        );
    END IF;

    UPDATE public.member_sessions SET revoked_at = now() WHERE member_id = p_target_member_id AND revoked_at IS NULL;
END;
$$;

-- Guardar un sorteo (Automático o Manual) en una transacción atómica en la nube
CREATE OR REPLACE FUNCTION public.app_commit_draw_session(
    p_event_id UUID,
    p_mode TEXT,
    p_pairs JSONB
)
RETURNS public.draw_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_admin_id UUID;
    v_admin public.event_members%ROWTYPE;
    v_next_version INTEGER;
    v_session public.draw_sessions%ROWTYPE;
    v_pair JSONB;
    v_count INTEGER;
BEGIN
    IF NOT public.app_is_event_admin(p_event_id) THEN
        RAISE EXCEPTION 'Solo un administrador del evento puede ejecutar el sorteo.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.draw_sessions WHERE event_id = p_event_id AND status = 'active') THEN
        RAISE EXCEPTION 'Ya existe un sorteo activo en este evento. Reinícialo antes de crear uno nuevo.';
    END IF;

    v_admin_id := public.app_current_session_member_id();
    SELECT * INTO v_admin FROM public.event_members WHERE id = v_admin_id;

    v_count := jsonb_array_length(p_pairs);
    IF v_count < 2 THEN
        RAISE EXCEPTION 'Se requieren al menos 2 asignaciones válidas.';
    END IF;

    SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_version
    FROM public.draw_sessions WHERE event_id = p_event_id;

    INSERT INTO public.draw_sessions (
        event_id, version_number, mode, status, executed_by_member_id, executed_by_name, executed_at, participant_count
    ) VALUES (
        p_event_id, v_next_version, p_mode, 'active', v_admin.id, v_admin.display_name, now(), v_count
    ) RETURNING * INTO v_session;

    FOR v_pair IN SELECT * FROM jsonb_array_elements(p_pairs)
    LOOP
        INSERT INTO public.draw_assignments (
            draw_session_id, event_id, giver_member_id, receiver_member_id
        ) VALUES (
            v_session.id,
            p_event_id,
            (v_pair ->> 'giverMemberId')::UUID,
            (v_pair ->> 'receiverMemberId')::UUID
        );
    END LOOP;

    INSERT INTO public.audit_logs (
        event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
    ) VALUES (
        p_event_id, v_admin.id, v_admin.display_name,
        CASE WHEN p_mode = 'automatic' THEN 'DRAW_EXECUTED' ELSE 'MANUAL_DRAW_SAVED' END,
        'draw_sessions', v_session.id,
        format('%s ejecutó el sorteo #%s (%s) con %s participantes.', v_admin.display_name, v_next_version, p_mode, v_count)
    );

    RETURN v_session;
END;
$$;

-- Reiniciar sorteo activo con motivo obligatorio
CREATE OR REPLACE FUNCTION public.app_reset_active_draw(
    p_event_id UUID,
    p_reason TEXT
)
RETURNS public.draw_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_admin_id UUID;
    v_admin public.event_members%ROWTYPE;
    v_session public.draw_sessions%ROWTYPE;
BEGIN
    IF NOT public.app_is_event_admin(p_event_id) THEN
        RAISE EXCEPTION 'Solo un administrador puede reiniciar el sorteo.';
    END IF;

    IF p_reason IS NULL OR char_length(trim(p_reason)) < 5 THEN
        RAISE EXCEPTION 'Debes registrar un motivo válido (mínimo 5 caracteres).';
    END IF;

    v_admin_id := public.app_current_session_member_id();
    SELECT * INTO v_admin FROM public.event_members WHERE id = v_admin_id;

    UPDATE public.draw_sessions
    SET status = 'invalidated',
        invalidated_by_member_id = v_admin.id,
        invalidated_by_name = v_admin.display_name,
        invalidated_at = now(),
        invalidation_reason = trim(p_reason)
    WHERE event_id = p_event_id AND status = 'active'
    RETURNING * INTO v_session;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No hay ningún sorteo activo para reiniciar.';
    END IF;

    INSERT INTO public.audit_logs (
        event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
    ) VALUES (
        p_event_id, v_admin.id, v_admin.display_name,
        'DRAW_RESET', 'draw_sessions', v_session.id,
        format('%s reinició el sorteo #%s. Motivo: "%s".', v_admin.display_name, v_session.version_number, trim(p_reason))
    );

    RETURN v_session;
END;
$$;

-- Marcar tarjeta de amigo secreto como revelada por su propietario
CREATE OR REPLACE FUNCTION public.app_mark_assignment_revealed(p_assignment_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    UPDATE public.draw_assignments
    SET revealed_at = COALESCE(revealed_at, now())
    WHERE id = p_assignment_id
      AND giver_member_id = public.app_current_session_member_id();
END;
$$;

-- Crear un nuevo evento familiar junto con su administrador fundador
CREATE OR REPLACE FUNCTION public.app_create_family_event(
    p_slug TEXT,
    p_name TEXT,
    p_description TEXT,
    p_event_date DATE,
    p_gift_deadline TIMESTAMPTZ,
    p_recommended_budget_crc NUMERIC,
    p_max_gifts_per_member INTEGER,
    p_status TEXT,
    p_draw_mode TEXT,
    p_visibility_public_lists_default BOOLEAN,
    p_allow_admin_view_assignments BOOLEAN,
    p_initial_admin_name TEXT,
    p_copy_from_event_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_event public.events%ROWTYPE;
    v_admin public.event_members%ROWTYPE;
    v_src public.event_members%ROWTYPE;
    v_new_member_id UUID;
BEGIN
    INSERT INTO public.events (
        slug, name, description, event_date, gift_deadline,
        recommended_budget_crc, max_gifts_per_member, status, draw_mode,
        visibility_public_lists_default, allow_admin_view_assignments
    ) VALUES (
        p_slug, trim(p_name), trim(p_description), p_event_date, p_gift_deadline,
        p_recommended_budget_crc, p_max_gifts_per_member, p_status, p_draw_mode,
        p_visibility_public_lists_default, p_allow_admin_view_assignments
    ) RETURNING * INTO v_event;

    INSERT INTO public.event_members (
        event_id, display_name, avatar_emoji, role, is_active, included_in_draw
    ) VALUES (
        v_event.id, COALESCE(NULLIF(trim(p_initial_admin_name), ''), 'Administrador Familiar'), '🦌', 'admin', true, true
    ) RETURNING * INTO v_admin;

    INSERT INTO public.list_access_settings (member_id, event_id, allow_all_participants_view)
    VALUES (v_admin.id, v_event.id, v_event.visibility_public_lists_default);

    IF p_copy_from_event_id IS NOT NULL THEN
        FOR v_src IN
            SELECT * FROM public.event_members
            WHERE event_id = p_copy_from_event_id
              AND deleted_at IS NULL
              AND lower(display_name) <> lower(v_admin.display_name)
        LOOP
            INSERT INTO public.event_members (
                event_id, display_name, avatar_emoji, role, is_active, included_in_draw
            ) VALUES (
                v_event.id, v_src.display_name, v_src.avatar_emoji, v_src.role, true, v_src.included_in_draw
            ) RETURNING id INTO v_new_member_id;

            INSERT INTO public.list_access_settings (member_id, event_id, allow_all_participants_view)
            VALUES (v_new_member_id, v_event.id, v_event.visibility_public_lists_default);
        END LOOP;
    END IF;

    INSERT INTO public.audit_logs (
        event_id, actor_member_id, actor_name, action_type, entity_type, entity_id, summary
    ) VALUES (
        v_event.id, v_admin.id, v_admin.display_name,
        'EVENT_CREATED', 'events', v_event.id,
        format('Se creó el evento "%s" con presupuesto de ₡%s.', v_event.name, v_event.recommended_budget_crc)
    );

    RETURN jsonb_build_object(
        'event', row_to_json(v_event),
        'createdAdminMember', row_to_json(v_admin)
    );
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. BUCKET DE SUPABASE STORAGE PARA FOTOGRAFÍAS
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (
            'navidad-media',
            'navidad-media',
            true,
            5242880,
            ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
        )
        ON CONFLICT (id) DO UPDATE SET
            public = true,
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types;

        DROP POLICY IF EXISTS "Public read navidad-media" ON storage.objects;
        CREATE POLICY "Public read navidad-media"
            ON storage.objects FOR SELECT
            USING (bucket_id = 'navidad-media');

        DROP POLICY IF EXISTS "Allow upload navidad-media" ON storage.objects;
        CREATE POLICY "Allow upload navidad-media"
            ON storage.objects FOR INSERT
            WITH CHECK (bucket_id = 'navidad-media');
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 5.5 PERMISOS DE ROLES API (GRANTS PARA POSTGREST: anon & authenticated)
-- -----------------------------------------------------------------------------
-- El control fino por fila lo realiza Row Level Security (RLS), pero PostgREST
-- requiere permisos de tabla y ejecución de funciones para los roles anon y authenticated.
-- Nota: pin_credentials y member_sessions NO reciben GRANT directo (solo vía funciones SECURITY DEFINER).

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.event_members TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.list_access_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.gifts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.draw_exclusions TO anon, authenticated;
GRANT SELECT ON public.draw_sessions TO anon, authenticated;
GRANT SELECT ON public.draw_assignments TO anon, authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.invitations TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.app_current_session_member_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_is_event_admin(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_is_event_member(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_can_view_member_list(UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_get_public_event_roster(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_setup_initial_pin(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_verify_pin_login(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_change_own_pin(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_admin_reset_member_pin(UUID, UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_commit_draw_session(UUID, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_reset_active_draw(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_mark_assignment_revealed(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_create_family_event(TEXT, TEXT, TEXT, DATE, TIMESTAMPTZ, NUMERIC, INTEGER, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, UUID) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. DATOS INICIALES (EVENTOS Y PARTICIPANTES BASE)
-- -----------------------------------------------------------------------------

INSERT INTO public.events (
    id, slug, name, description, event_date, gift_deadline,
    recommended_budget_crc, max_gifts_per_member, status, draw_mode,
    visibility_public_lists_default, allow_admin_view_assignments
) VALUES
(
    'e1000000-0000-4000-8000-000000002026',
    'navidad-familia-2026',
    'Amigo Secreto Navidad 2026',
    'Intercambio tradicional de Nochebuena en familia. Recuerden registrar al menos 2 o 3 opciones de regalo en su lista de deseos antes del cierre.',
    '2026-12-24',
    '2026-12-20T23:59:59-06:00',
    25000,
    8,
    'active',
    'automatic',
    false,
    false
),
(
    'e1000000-0000-4000-8000-000000002027',
    'intercambio-reyes-2027',
    'Intercambio Familiar de Reyes 2027',
    'Almuerzo familiar de inicio de año con intercambio de libros, juegos de mesa y detalles.',
    '2027-01-06',
    '2027-01-03T23:59:59-06:00',
    15000,
    6,
    'draft',
    'automatic',
    true,
    false
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.event_members (
    id, event_id, display_name, avatar_emoji, role, is_active, included_in_draw
) VALUES
('a1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000002026', 'Abuela Elena', '🤶', 'admin', true, true),
('a1000000-0000-4000-8000-000000000004', 'e1000000-0000-4000-8000-000000002026', 'Diego (Organizador)', '🦌', 'admin', true, true),
('a1000000-0000-4000-8000-000000000003', 'e1000000-0000-4000-8000-000000002026', 'Mariana', '🌟', 'participant', true, true),
('a1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000002026', 'Tío Carlos', '🎅', 'participant', true, true),
('a1000000-0000-4000-8000-000000000005', 'e1000000-0000-4000-8000-000000002026', 'Sofía', '🎁', 'participant', true, true),
('a1000000-0000-4000-8000-000000000006', 'e1000000-0000-4000-8000-000000002026', 'Andrés', '⛄', 'participant', true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.list_access_settings (member_id, event_id, allow_all_participants_view) VALUES
('a1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000002026', true),
('a1000000-0000-4000-8000-000000000004', 'e1000000-0000-4000-8000-000000002026', true),
('a1000000-0000-4000-8000-000000000003', 'e1000000-0000-4000-8000-000000002026', false),
('a1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000002026', false),
('a1000000-0000-4000-8000-000000000005', 'e1000000-0000-4000-8000-000000002026', true),
('a1000000-0000-4000-8000-000000000006', 'e1000000-0000-4000-8000-000000002026', false)
ON CONFLICT (member_id) DO NOTHING;

INSERT INTO public.gifts (
    id, event_id, member_id, name, approximate_price_crc, store_name, image_url, product_url, description, priority, status
) VALUES
(
    'f1000000-0000-4000-8000-000000000001',
    'e1000000-0000-4000-8000-000000002026',
    'a1000000-0000-4000-8000-000000000001',
    'Juego de tazas de cerámica artesanal para café chorreado',
    18500,
    'Cemaco / Mercado Artesanal',
    'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80',
    'https://www.cemaco.co.cr',
    'Color crema o verde pino, aptas para microondas.',
    'high',
    'active'
),
(
    'f1000000-0000-4000-8000-000000000003',
    'e1000000-0000-4000-8000-000000002026',
    'a1000000-0000-4000-8000-000000000004',
    'Prensa Francesa térmica de acero inoxidable 1L',
    24500,
    'Automercado / Britt Shop',
    'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80',
    'https://www.automercado.cr',
    'Ideal para preparar café de Tarrazú en las mañanas.',
    'high',
    'active'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
