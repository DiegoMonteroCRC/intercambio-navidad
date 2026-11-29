// =============================================================================
// CLIENTE SUPABASE CLOUD + CONFIGURACIÓN DINÁMICA CON CABECERA DE SESIÓN RLS
// - Soporta configuración por variables de entorno (.env / GitHub Secrets / Vercel)
//   y también conexión directa desde el navegador (URL y Public Anon Key).
// - NUNCA almacena el PIN ni el token de sesión del participante en localStorage.
// =============================================================================

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const PUBLIC_SUPABASE_PROJECT_CFG_KEY = 'navidad_familiar_public_supabase_cfg_v1';

export interface CloudConnectionConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  storageBucket: string;
  isConfigured: boolean;
  source: 'env' | 'runtime' | 'local-engine';
}

function loadSavedPublicProjectConfig(): { url: string; anonKey: string } {
  try {
    const raw = window.localStorage.getItem(PUBLIC_SUPABASE_PROJECT_CFG_KEY);
    if (!raw) return { url: '', anonKey: '' };
    const parsed = JSON.parse(raw) as { url?: string; anonKey?: string };
    return {
      url: parsed.url?.trim() ?? '',
      anonKey: parsed.anonKey?.trim() ?? '',
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

const DEFAULT_CLOUD_SUPABASE_URL = 'https://jqickxlnimaqoupwnxhq.supabase.co';
const DEFAULT_CLOUD_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpxaWNreGxuaW1hcW91cHdueGhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5MTMwODAsImV4cCI6MjExMTQ4OTA4MH0.SWVb7O6urovJXUxHrObVJgA5jZvpuM0K1t7Iv1lhrUo';

const savedCfg = loadSavedPublicProjectConfig();

let runtimeSupabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  savedCfg.url ||
  DEFAULT_CLOUD_SUPABASE_URL;
let runtimeSupabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  savedCfg.anonKey ||
  DEFAULT_CLOUD_SUPABASE_ANON_KEY;
const defaultBucket =
  (import.meta.env.VITE_SUPABASE_STORAGE_BUCKET as string | undefined)?.trim() || 'navidad-media';

// Token de sesión de participante activo mantenido EXCLUSIVAMENTE en memoria RAM
let activeSessionTokenInMemory: string | null = null;
// Identidad del miembro activo en memoria RAM para validaciones de interfaz
let activeSessionMetaInMemory: {
  memberId: string;
  eventId: string;
  displayName: string;
  role: 'admin' | 'participant';
} | null = null;

export function setInMemorySessionToken(
  token: string | null,
  meta?: {
    memberId: string;
    eventId: string;
    displayName: string;
    role: 'admin' | 'participant';
  } | null
): void {
  activeSessionTokenInMemory = token;
  activeSessionMetaInMemory = meta ?? null;
}

export function getInMemorySessionToken(): string | null {
  return activeSessionTokenInMemory;
}

export function getInMemorySessionMeta() {
  return activeSessionMetaInMemory;
}

export function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  if (url.includes('tu-proyecto.supabase.co')) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function getCloudConnectionConfig(): CloudConnectionConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

  if (isValidSupabaseUrl(envUrl) && envKey.length > 20 && !envKey.endsWith('...')) {
    return {
      supabaseUrl: envUrl,
      supabaseAnonKey: envKey,
      storageBucket: defaultBucket,
      isConfigured: true,
      source: 'env',
    };
  }

  if (isValidSupabaseUrl(runtimeSupabaseUrl) && runtimeSupabaseAnonKey.length > 20) {
    return {
      supabaseUrl: runtimeSupabaseUrl,
      supabaseAnonKey: runtimeSupabaseAnonKey,
      storageBucket: defaultBucket,
      isConfigured: true,
      source: 'runtime',
    };
  }

  return {
    supabaseUrl: '',
    supabaseAnonKey: '',
    storageBucket: defaultBucket,
    isConfigured: false,
    source: 'local-engine',
  };
}

export function configureRuntimeSupabase(url: string, anonKey: string): void {
  runtimeSupabaseUrl = url.trim();
  runtimeSupabaseAnonKey = anonKey.trim();
  try {
    if (runtimeSupabaseUrl && runtimeSupabaseAnonKey) {
      window.localStorage.setItem(
        PUBLIC_SUPABASE_PROJECT_CFG_KEY,
        JSON.stringify({ url: runtimeSupabaseUrl, anonKey: runtimeSupabaseAnonKey })
      );
    } else {
      window.localStorage.removeItem(PUBLIC_SUPABASE_PROJECT_CFG_KEY);
    }
  } catch {
    // Ignorar en modo incógnito restringido
  }
}

/**
 * Crea un cliente de Supabase que inyecta la cabecera `x-navidad-session`
 * desde la memoria RAM en cada petición para que PostgreSQL RLS identifique
 * criptográficamente al participante autenticado.
 */
export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getCloudConnectionConfig();
  if (!cfg.isConfigured) {
    return null;
  }

  const headers: Record<string, string> = {};
  if (activeSessionTokenInMemory) {
    headers['x-navidad-session'] = activeSessionTokenInMemory;
  }

  return createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: {
      persistSession: false, // Prohibido guardar tokens de sesión en localStorage
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers,
    },
  });
}
