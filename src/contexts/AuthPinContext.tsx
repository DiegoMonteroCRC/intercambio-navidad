// =============================================================================
// CONTEXTO DE AUTENTICACIÓN POR PIN Y SESIÓN PERSISTENTE EN PESTAÑA (REFRESH-SAFE)
// Cumple estrictamente:
// - Cero PIN ni contraseñas en localStorage.
// - Mantiene la sesión activa, el evento y la pantalla exacta al dar Refresh (F5
//   o pull-to-refresh en móvil) usando sessionStorage de la pestaña hasta que
//   expire o el usuario toque "Bloquear PIN".
// =============================================================================

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthenticatedSession, FamilyEvent, PinAuthResponse } from '../types/database';
import { relationalStore } from '../services/relationalStore';
import { setInMemorySessionToken } from '../lib/supabase';
import { resetRouteToBase } from '../utils/urlRouting';

const TAB_SESSION_KEY = 'navidad_familiar_tab_session_v1';
const TAB_ACTIVE_EVENT_KEY = 'navidad_familiar_tab_event_v1';

interface AuthPinContextValue {
  session: AuthenticatedSession | null;
  activeEvent: FamilyEvent | null;
  setActiveEvent: (ev: FamilyEvent | null) => void;
  setupPinFirstTime: (
    memberId: string,
    pin: string,
    confirmPin: string,
    eventObj: FamilyEvent
  ) => Promise<PinAuthResponse>;
  unlockWithPin: (
    memberId: string,
    pin: string,
    eventObj: FamilyEvent
  ) => Promise<PinAuthResponse>;
  logout: () => void;
  refreshActiveEvent: () => Promise<void>;
}

const AuthPinContext = createContext<AuthPinContextValue | undefined>(undefined);

function loadRestoredSession(): {
  session: AuthenticatedSession | null;
  event: FamilyEvent | null;
} {
  try {
    const rawSession = window.sessionStorage.getItem(TAB_SESSION_KEY);
    const rawEvent = window.sessionStorage.getItem(TAB_ACTIVE_EVENT_KEY);

    let event: FamilyEvent | null = null;
    if (rawEvent) {
      event = JSON.parse(rawEvent) as FamilyEvent;
    }

    if (!rawSession) {
      return { session: null, event };
    }

    const parsedSession = JSON.parse(rawSession) as AuthenticatedSession;
    if (
      !parsedSession?.sessionToken ||
      new Date(parsedSession.expiresAt).getTime() <= Date.now()
    ) {
      window.sessionStorage.removeItem(TAB_SESSION_KEY);
      return { session: null, event };
    }

    // Restaurar token en el cliente de Supabase y en el repositorio en memoria
    setInMemorySessionToken(parsedSession.sessionToken, {
      memberId: parsedSession.memberId,
      eventId: parsedSession.eventId,
      displayName: parsedSession.displayName,
      role: parsedSession.role,
    });
    relationalStore.restoreInMemorySession(parsedSession);

    return { session: parsedSession, event };
  } catch {
    return { session: null, event: null };
  }
}

export const AuthPinProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = loadRestoredSession();
  const [session, setSession] = useState<AuthenticatedSession | null>(initial.session);
  const [activeEvent, setActiveEventState] = useState<FamilyEvent | null>(initial.event);

  const setActiveEvent = useCallback((ev: FamilyEvent | null) => {
    setActiveEventState(ev);
    try {
      if (ev) {
        window.sessionStorage.setItem(TAB_ACTIVE_EVENT_KEY, JSON.stringify(ev));
      } else {
        window.sessionStorage.removeItem(TAB_ACTIVE_EVENT_KEY);
      }
    } catch {
      // Ignorar si sessionStorage está restringido
    }
  }, []);

  const persistSessionToTab = useCallback(
    (sess: AuthenticatedSession | null, ev: FamilyEvent | null) => {
      try {
        if (sess) {
          window.sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(sess));
        } else {
          window.sessionStorage.removeItem(TAB_SESSION_KEY);
        }
        if (ev) {
          window.sessionStorage.setItem(TAB_ACTIVE_EVENT_KEY, JSON.stringify(ev));
        }
      } catch {
        // Ignorar
      }
    },
    []
  );

  // Sincronizar datos frescos del evento al recargar la página
  useEffect(() => {
    if (!activeEvent?.id) return;
    void (async () => {
      try {
        const all = await relationalStore.listEvents(session?.sessionToken);
        const fresh = all.find((e) => e.id === activeEvent.id);
        if (fresh) {
          setActiveEvent(fresh);
        }
      } catch {
        // Mantener copia en caché de la pestaña
      }
    })();
  }, [activeEvent?.id, session?.sessionToken, setActiveEvent]);

  const setupPinFirstTime = useCallback(
    async (
      memberId: string,
      pin: string,
      confirmPin: string,
      eventObj: FamilyEvent
    ): Promise<PinAuthResponse> => {
      const res = await relationalStore.setupInitialPin(memberId, pin, confirmPin);
      if (res.success && res.session) {
        setSession(res.session);
        setActiveEvent(eventObj);
        persistSessionToTab(res.session, eventObj);
      }
      return res;
    },
    [persistSessionToTab, setActiveEvent]
  );

  const unlockWithPin = useCallback(
    async (
      memberId: string,
      pin: string,
      eventObj: FamilyEvent
    ): Promise<PinAuthResponse> => {
      const res = await relationalStore.verifyPinLogin(memberId, pin);
      if (res.success && res.session) {
        setSession(res.session);
        setActiveEvent(eventObj);
        persistSessionToTab(res.session, eventObj);
      }
      return res;
    },
    [persistSessionToTab, setActiveEvent]
  );

  const logout = useCallback(() => {
    if (session?.sessionToken) {
      relationalStore.logoutSession(session.sessionToken);
    }
    setSession(null);
    setActiveEventState(null);
    resetRouteToBase();
    try {
      window.sessionStorage.removeItem(TAB_SESSION_KEY);
      window.sessionStorage.removeItem(TAB_ACTIVE_EVENT_KEY);
      window.sessionStorage.removeItem('navidad_familiar_ui_tab_v1');
      window.sessionStorage.removeItem('navidad_familiar_ui_admin_mode_v1');
      window.sessionStorage.removeItem('navidad_familiar_welcome_event_id_v1');
      window.sessionStorage.removeItem('navidad_familiar_welcome_member_id_v1');
    } catch {
      // Ignorar
    }
  }, [session]);

  const refreshActiveEvent = useCallback(async () => {
    if (!activeEvent) return;
    const all = await relationalStore.listEvents(session?.sessionToken);
    const found = all.find((e) => e.id === activeEvent.id);
    if (found) {
      setActiveEvent(found);
    }
  }, [activeEvent, session?.sessionToken, setActiveEvent]);

  return (
    <AuthPinContext.Provider
      value={{
        session,
        activeEvent,
        setActiveEvent,
        setupPinFirstTime,
        unlockWithPin,
        logout,
        refreshActiveEvent,
      }}
    >
      {children}
    </AuthPinContext.Provider>
  );
};

export function useAuthPin(): AuthPinContextValue {
  const ctx = useContext(AuthPinContext);
  if (!ctx) {
    throw new Error('useAuthPin debe usarse dentro de un AuthPinProvider.');
  }
  return ctx;
}
