// =============================================================================
// LAYOUT RESPONSIVE MOBILE-FIRST (SECCIÓN 13.1)
// - En teléfonos: Barra superior compacta + Barra de navegación inferior táctil.
// - En tablets y escritorio: Sidebar lateral elegante + encabezado con cambio de evento.
// =============================================================================

import React, { useState } from 'react';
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

export const AuthenticatedShell: React.FC = () => {
  const { session, activeEvent, logout } = useAuthPin();
  const [activeTab, setActiveTab] = useState<ParticipantTab>('overview');
  const [isAdminPanelMode, setIsAdminPanelMode] = useState(false);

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
    <div className="min-h-screen flex flex-col bg-[#FBF8F3] text-[#1A2E22] pb-20 lg:pb-6">
      {/* Encabezado Superior */}
      <header className="sticky top-0 z-30 bg-[#0F2D1E]/95 backdrop-blur-md text-[#FBF8F3] border-b border-[#D4AF37]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#9E1B1E] border border-[#D4AF37] flex items-center justify-center text-lg shrink-0">
              🎄
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-base sm:text-lg text-white truncate">
                  {activeEvent.name}
                </span>
              </div>
              <p className="text-[11px] text-[#D4AF37] truncate">
                Sesión activa: {session.avatarEmoji} {session.displayName} (
                {session.role === 'admin' ? 'Administrador' : 'Participante'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                  isAdminPanelMode
                    ? 'bg-[#D4AF37] text-[#0F2D1E]'
                    : 'bg-white/10 hover:bg-white/20 text-[#FEF08A] border border-[#D4AF37]/40'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>
                  {isAdminPanelMode
                    ? 'Ver Mi Panel Participante'
                    : 'Panel Admin'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#9E1B1E] hover:bg-[#7F1215] text-white text-xs font-bold transition-colors cursor-pointer"
              title="Bloquear y cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Bloquear PIN</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenedor Principal con Sidebar en Escritorio */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
        {/* Sidebar de Escritorio (Oculto en teléfonos donde se usa BottomNav) */}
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
              Tu PIN y sesión no se almacenan en texto plano. Al tocar
              &ldquo;Bloquear PIN&rdquo; se revoca el acceso de inmediato.
            </p>
          </div>
        </aside>

        {/* Área de Contenido Dinámico */}
        <main className="flex-1 min-w-0">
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
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F2D1E] border-t border-[#D4AF37]/40 px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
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
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[#D4AF37] text-[#0F2D1E] font-extrabold'
                    : 'text-[#F3EDE2]/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] mt-0.5 truncate">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
