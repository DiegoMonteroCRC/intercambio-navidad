-- =============================================================================
-- PROYECTO: NAVIDAD FAMILIAR
-- DATOS SEMILLA OPCIONALES (SEED.SQL)
-- Eventos familiares de demostración inicial en Costa Rica (CRC)
-- =============================================================================

BEGIN;

-- Evento 1: Amigo Secreto Navidad 2026 (Activo)
INSERT INTO public.events (
    id, slug, name, description, event_date, gift_deadline,
    recommended_budget_crc, max_gifts_per_member, status, draw_mode,
    visibility_public_lists_default, allow_admin_view_assignments
) VALUES (
    'e1000000-0000-4000-8000-000000002026',
    'navidad-familia-2026',
    'Amigo Secreto Navidad 2026',
    'Intercambio tradicional de Nochebuena en casa de los abuelos. Recuerden registrar al menos 3 opciones de regalo dentro del presupuesto recomendado.',
    '2026-12-24',
    '2026-12-20T23:59:59-06:00',
    25000,
    8,
    'active',
    'automatic',
    false,
    false
) ON CONFLICT (id) DO NOTHING;

-- Evento 2: Intercambio Día de Reyes 2027 (Borrador)
INSERT INTO public.events (
    id, slug, name, description, event_date, gift_deadline,
    recommended_budget_crc, max_gifts_per_member, status, draw_mode,
    visibility_public_lists_default, allow_admin_view_assignments
) VALUES (
    'e1000000-0000-4000-8000-000000002027',
    'intercambio-reyes-2027',
    'Intercambio Familiar de Reyes 2027',
    'Almuerzo familiar de inicio de año con intercambio de detalles especiales y juegos.',
    '2027-01-06',
    '2027-01-02T23:59:59-06:00',
    15000,
    6,
    'draft',
    'automatic',
    true,
    false
) ON CONFLICT (id) DO NOTHING;

-- Evento 3: Amigo Secreto Navidad 2025 (Histórico Archivado)
INSERT INTO public.events (
    id, slug, name, description, event_date, gift_deadline,
    recommended_budget_crc, max_gifts_per_member, status, draw_mode,
    visibility_public_lists_default, allow_admin_view_assignments
) VALUES (
    'e1000000-0000-4000-8000-000000002025',
    'navidad-familia-2025',
    'Amigo Secreto Navidad 2025 (Histórico)',
    'Registro histórico de nuestro intercambio navideño del año 2025.',
    '2025-12-24',
    '2025-12-18T23:59:59-06:00',
    20000,
    6,
    'archived',
    'automatic',
    true,
    true
) ON CONFLICT (id) DO NOTHING;

COMMIT;
