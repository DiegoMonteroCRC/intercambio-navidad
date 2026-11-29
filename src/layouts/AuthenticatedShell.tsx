// =============================================================================
// LAYOUT RESPONSIVE MOBILE-FIRST (SECCIÓN 13.1)
// - Conserva la pestaña activa y el modo Admin al dar Refresh (F5 / pull-to-refresh).
// - Optimizado para pantallas móviles desde 320px sin cortes ni desbordes.
// =============================================================================

import React, { useEffect, useState } from 'react';
import {
  Gift,
  HeartHandshake,
  Home,
  KeyRound,
  LogOut,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuthPin } from '../contexts/AuthPinContext';
import {
  ParticipantDashboardView,
  ParticipantTab,
} from '../pages/ParticipantDashboardView';
import { AdminDashboardView } from '../pages/AdminDashboardView';
import { EventCountdownBanner } from '../components/common/EventCountdownBanner';
import { getCurrentRouteKey, navigateToRoute } from '../utils/urlRouting';

const TAB_UI_STATE_KEY = 'navidad_familiar_ui_tab_v1';
const ADMIN_MODE_STATE_KEY = 'navidad_familiar_ui_admin_mode_v1';
const VALID_TABS: ParticipantTab[] = [
  'overview',
  'my-wishlist',
  'my-recipient',
  'family-lists',
  'my-security',
];

export const AuthenticatedShell: React.FC = () => {
  const { session, activeEvent, logout } = useAuthPin();

  const [activeTab, setActiveTabState] = useState<ParticipantTab>(() => {
    // 1. Prioridad: la pantalla indicada en la URL (ej. /listadeseos)
    const routeKey = getCurrentRouteKey();
    if (routeKey && routeKey !== 'admin') return routeKey;
    // 2. Respaldo: última pestaña usada en esta sesión del navegador
    try {
      const saved = window.sessionStorage.getItem(
        TAB_UI_STATE_KEY
      ) as ParticipantTab | null;
      if (saved && VALID_TABS.includes(saved)) return saved;
    } catch {
      // Ignorar
    }
    return 'overview';
  });

  const [isAdminPanelMode, setIsAdminPanelModeState] = useState<boolean>(() => {
    const routeKey = getCurrentRouteKey();
    if (routeKey === 'admin') return true;
    if (routeKey) return false;
    try {
      return window.sessionStorage.getItem(ADMIN_MODE_STATE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const persistUiState = (tab: ParticipantTab, adminMode: boolean) => {
    try {
      window.sessionStorage.setItem(TAB_UI_STATE_KEY, tab);
      window.sessionStorage.setItem(ADMIN_MODE_STATE_KEY, String(adminMode));
    } catch {
      // Ignorar
    }
  };

  const setActiveTab = (tab: ParticipantTab) => {
    setActiveTabState(tab);
    setIsAdminPanelModeState(false);
    persistUiState(tab, false);
    navigateToRoute(tab);
  };

  const setIsAdminPanelMode = (val: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof val === 'function' ? val(isAdminPanelMode) : val;
    setIsAdminPanelModeState(next);
    persistUiState(activeTab, next);
    navigateToRoute(next ? 'admin' : activeTab);
  };

  // Al entrar: dejar la URL acorde con la pantalla visible
  useEffect(() => {
    const showAdmin = isAdminPanelMode && session?.role === 'admin';
    navigateToRoute(showAdmin ? 'admin' : activeTab, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Botones Atrás / Adelante del navegador o del celular
  useEffect(() => {
    const onPopState = () => {
      const routeKey = getCurrentRouteKey() ?? 'overview';
      if (routeKey === 'admin') {
        if (session?.role === 'admin') {
          setIsAdminPanelModeState(true);
        } else {
          navigateToRoute('overview', true);
          setIsAdminPanelModeState(false);
          setActiveTabState('overview');
        }
        return;
      }
      setIsAdminPanelModeState(false);
      setActiveTabState(routeKey);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [session?.role]);

  useEffect(() => {
    if (session?.role !== 'admin' && isAdminPanelMode) {
      setIsAdminPanelModeState(false);
      navigateToRoute(activeTab, true);
    }
  }, [activeTab, isAdminPanelMode, session?.role]);

  if (!session || !activeEvent) return null;

  const navItems: Array<{
    id: ParticipantTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'overview',
      label: 'Inicio & Resumen',
      shortLabel: 'Inicio',
      icon: Home,
    },
    {
      id: 'my-wishlist',
      label: 'Mi Lista de Deseos',
      shortLabel: 'Mi Lista',
      icon: Gift,
    },
    {
      id: 'my-recipient',
      label: 'A Quién Regalo',
      shortLabel: 'Mi Amigo',
      icon: HeartHandshake,
    },
    {
      id: 'family-lists',
      label: 'Listas Familiares',
      shortLabel: 'Familia',
      icon: Users,
    },
    {
      id: 'my-security',
      label: 'Mi PIN & Perfil',
      shortLabel: 'Mi PIN',
      icon: KeyRound,
    },
  ];

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-hidden flex flex-col bg-[#FBF8F3] text-[#1A2E22] pb-24 lg:pb-8">
      {/* Encabezado Superior Responsive sin cortes en móvil */}
      <header className="sticky top-0 z-30 bg-[#0F2D1E]/95 backdrop-blur-md text-[#FBF8F3] border-b border-[#D4AF37]/40">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 min-h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#9E1B1E] border border-[#D4AF37] flex items-center justify-center text-base sm:text-lg shrink-0">
              🎄
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-sm sm:text-lg text-white truncate leading-tight">
                {activeEvent.name}
              </p>
              <p className="text-[11px] text-[#D4AF37] truncate leading-tight mt-0.5">
                {session.avatarEmoji} {session.displayName} ·{' '}
                {session.role === 'admin' ? 'Admin' : 'Participante'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden md:block">
              <EventCountdownBanner
                eventName={activeEvent.name}
                eventDate={activeEvent.event_date}
                giftDeadline={activeEvent.gift_deadline}
                compact
              />
            </div>

            {session.role === 'admin' && (
              <button
                type="button"
                onClick={() => setIsAdminPanelMode((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer ${
                  isAdminPanelMode
                    ? 'bg-[#D4AF37] text-[#0F2D1E]'
                    : 'bg-white/10 hover:bg-white/20 text-[#FEF08A] border border-[#D4AF37]/40'
                }`}
              >
                <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden xs:inline sm:inline">
                  {isAdminPanelMode ? 'Mi Panel' : 'Admin'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-[#9E1B1E] hover:bg-[#7F1215] text-white text-[11px] sm:text-xs font-bold transition-colors cursor-pointer"
              title="Bloquear y cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">Bloquear PIN</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenedor Principal con Sidebar en Escritorio */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row gap-5">
        {/* Sidebar de Escritorio */}
        <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col gap-3">
          <div className="rounded-3xl bg-white border border-[#D4AF37]/45 p-4 space-y-1.5 shadow-2xs">
            <div className="px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
              Menú del Participante
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const isCurrent = !isAdminPanelMode && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setIsAdminPanelMode(false);
                    setActiveTab(item.id);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0F2D1E] text-[#FEF08A] shadow-sm'
                      : 'text-[#0F2D1E] hover:bg-[#F3EDE2]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {session.role === 'admin' && (
              <>
                <div className="pt-3 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#9E1B1E]">
                  Administración
                </div>
                <button
                  type="button"
                  onClick={() => setIsAdminPanelMode(true)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                    isAdminPanelMode
                      ? 'bg-[#9E1B1E] text-white shadow-sm'
                      : 'text-[#9E1B1E] hover:bg-[#FEE2E2]/60'
                  }`}
                >
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Dashboard Administrativo</span>
                </button>
              </>
            )}
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-[#0F2D1E] to-[#173D2B] text-[#F3EDE2] p-4 border border-[#D4AF37]/40 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sesión Protegida</span>
            </div>
            <p className="text-[11px] text-white/80 leading-relaxed">
              Puedes recargar la página sin perder tu vista actual. Al tocar
              &ldquo;Bloquear PIN&rdquo; se cierra tu sesión de inmediato.
            </p>
          </div>
        </aside>

        {/* Área de Contenido Dinámico */}
        <main className="flex-1 min-w-0 max-w-full">
          {isAdminPanelMode && session.role === 'admin' ? (
            <AdminDashboardView />
          ) : (
            <ParticipantDashboardView
              activeTab={activeTab}
              onChangeTab={(tab) => setActiveTab(tab)}
            />
          )}
        </main>
      </div>

      {/* Barra de Navegación Táctil Inferior (Mobile-First en Smartphones y Tablets) */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F2D1E] border-t border-[#D4AF37]/40 px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div
          className={`grid ${
            session.role === 'admin' ? 'grid-cols-6' : 'grid-cols-5'
          } gap-1 max-w-lg mx-auto`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isCurrent = !isAdminPanelMode && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setIsAdminPanelMode(false);
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl transition-colors cursor-pointer min-w-0 ${
                  isCurrent
                    ? 'bg-[#D4AF37] text-[#0F2D1E] font-extrabold'
                    : 'text-[#F3EDE2]/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] mt-0.5 truncate w-full text-center">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          {session.role === 'admin' && (
            <button
              type="button"
              onClick={() => setIsAdminPanelMode(true)}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl transition-colors cursor-pointer min-w-0 ${
                isAdminPanelMode
                  ? 'bg-[#9E1B1E] text-white font-extrabold border border-[#D4AF37]'
                  : 'text-[#FEF08A] hover:text-white'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span className="text-[10px] mt-0.5 truncate w-full text-center">
                Admin
              </span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
};
