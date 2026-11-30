// =============================================================================
// TUTORIAL GUIADO TIPO POP-UP PARA USUARIOS NUEVOS (GLASSMORPHISM)
// - Se muestra automáticamente la primera vez que un participante ingresa.
// - Explica de forma visual y sencilla qué hace cada botón y sección.
// - Puede volver a abrirse en cualquier momento desde el botón "?" de ayuda.
// =============================================================================

import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Gift,
  HeartHandshake,
  Home,
  Shield,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { MemberRole } from '../../types/database';

const TUTORIAL_SEEN_PREFIX = 'navidad_familiar_tutorial_seen_v1_';

export function hasSeenOnboardingTutorial(memberId: string): boolean {
  try {
    return window.localStorage.getItem(`${TUTORIAL_SEEN_PREFIX}${memberId}`) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingTutorialSeen(memberId: string): void {
  try {
    window.localStorage.setItem(`${TUTORIAL_SEEN_PREFIX}${memberId}`, 'true');
  } catch {
    // Ignorar
  }
}

interface TutorialStep {
  badge: string;
  title: string;
  description: string;
  tip: string;
  icon: React.ComponentType<{ className?: string }>;
  highlightLabel: string;
}

interface OnboardingTutorialModalProps {
  isOpen: boolean;
  displayName: string;
  role: MemberRole;
  onClose: () => void;
}

export const OnboardingTutorialModal: React.FC<
  OnboardingTutorialModalProps
> = ({ isOpen, displayName, role, onClose }) => {
  const [stepIdx, setStepIdx] = useState(0);

  if (!isOpen) return null;

  const steps: TutorialStep[] = [
    {
      badge: 'Bienvenido(a)',
      title: `¡Hola, ${displayName}! Guía rápida de uso`,
      description:
        'En menos de 1 minuto te mostramos para qué sirve cada botón y sección de la plataforma.',
      tip: 'Puedes volver a abrir esta guía cuando quieras tocando el botón de ayuda (?) arriba.',
      icon: Home,
      highlightLabel: 'Inicio & Resumen',
    },
    {
      badge: 'Botón: Mi Lista',
      title: 'Crea y administra tu Lista de Deseos',
      description:
        'Toca "Agregar Regalo" para añadir lo que te gustaría recibir: nombre, precio aproximado en colones (₡), tienda, enlace o foto.',
      tip: 'Si borras un regalo por error, puedes recuperarlo desde el botón "Papelera".',
      icon: Gift,
      highlightLabel: 'Mi Lista de Deseos',
    },
    {
      badge: 'Botón: Privacidad',
      title: 'Tú decides quién ve tu lista',
      description:
        'En Inicio o en Mi Lista verás la casilla "Permitir que todos los participantes vean mi lista".',
      tip: 'Si la dejas desactivada, solo podrá verla la persona a la que le saliste en el sorteo.',
      icon: Eye,
      highlightLabel: 'Privacidad de mi lista',
    },
    {
      badge: 'Botón: Mi Amigo',
      title: 'Descubre a quién te toca regalar',
      description:
        'Cuando se realice el sorteo, entra a "A Quién Regalo" y toca "Revelar nombre" en privado para ver su nombre y su lista de deseos.',
      tip: 'Además, si esa persona cambia o agrega regalos, te avisaremos con un pop-up apenas ingreses.',
      icon: HeartHandshake,
      highlightLabel: 'A Quién Regalo',
    },
    {
      badge: 'Botón: Familia & Música',
      title: 'Listas compartidas y música ambiental',
      description:
        'En "Listas Familiares" ves los deseos de quienes hicieron pública su lista. Abajo a la derecha tienes el botón del parlante para silenciar o activar la música.',
      tip: 'Para salir y volver a la lista de eventos, toca "Cerrar sesión" arriba a la derecha.',
      icon: Users,
      highlightLabel: 'Listas Familiares',
    },
  ];

  if (role === 'admin') {
    steps.push({
      badge: 'Botón: Admin',
      title: 'Panel de Administración del Evento',
      description:
        'Como administrador tienes el botón "Admin" para agregar participantes, restablecer PINs olvidados, configurar exclusiones y ejecutar el sorteo.',
      tip: 'En "1. Eventos" también puedes cambiar el tipo de animación ambiental (nieve, confeti, etc.).',
      icon: Shield,
      highlightLabel: 'Panel Admin',
    });
  }

  const current = steps[Math.min(stepIdx, steps.length - 1)];
  const Icon = current.icon;
  const isLast = stepIdx === steps.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
    >
      <div className="w-full max-w-md rounded-2xl sm:rounded-3xl glass-modal text-[#F4F6F5] overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-white/5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F3D98B]">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>
              Guía Rápida · Paso {stepIdx + 1} de {steps.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido del paso */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6 text-[#F3D98B]" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold text-[#F3D98B] uppercase tracking-wider">
                {current.badge}
              </span>
              <h3
                id="onboarding-title"
                className="text-xl font-bold text-white mt-1 leading-snug"
              >
                {current.title}
              </h3>
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">
            {current.description}
          </p>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-2.5 text-xs text-slate-300">
            <Volume2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5 opacity-80" />
            <span>{current.tip}</span>
          </div>

          {/* Indicadores de progreso */}
          <div className="flex items-center justify-center gap-1.5 pt-1">
            {steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Ir al paso ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === stepIdx
                    ? 'w-6 bg-[#D4AF37]'
                    : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          {/* Botones de navegación */}
          <div className="pt-2 flex items-center justify-between gap-2">
            {stepIdx > 0 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Anterior</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
              >
                Saltar guía
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold shadow-lg cursor-pointer"
              >
                <span>¡Entendido, empezar!</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold shadow-lg cursor-pointer"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
