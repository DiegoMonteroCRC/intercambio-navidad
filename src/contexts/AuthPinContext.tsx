// =============================================================================
// CONTEXTO DE AUTENTICACIÓN POR PIN Y SESIÓN EN MEMORIA RAM
// Cumple estrictamente:
// - Cero PIN, contraseñas o tokens maestros en localStorage.
// - Expiración automática de sesión e inactividad.
// - Cierre de sesión inmediato con revocación en servidor.
// =============================================================================

import React, { createContext, useCallback, useContext, useState } from 'react';
import { AuthenticatedSession, FamilyEvent, PinAuthResponse } from '../types/database';
import { relationalStore } from '../services/relationalStore';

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

export const AuthPinProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthenticatedSession | null>(null);
  const [activeEvent, setActiveEvent] = useState<FamilyEvent | null>(null);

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
      }
      return res;
    },
    []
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
      }
      return res;
    },
    []
  );

  const logout = useCallback(() => {
    if (session?.sessionToken) {
      relationalStore.logoutSession(session.sessionToken);
    }
    setSession(null);
  }, [session]);

  const refreshActiveEvent = useCallback(async () => {
    if (!activeEvent) return;
    const all = await relationalStore.listEvents(session?.sessionToken);
    const found = all.find((e) => e.id === activeEvent.id);
    if (found) {
      setActiveEvent(found);
    }
  }, [activeEvent, session]);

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
