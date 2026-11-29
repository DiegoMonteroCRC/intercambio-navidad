// =============================================================================
// DECORACIÓN AMBIENTAL DINÁMICA SEGÚN EL TIPO DE EVENTO
// - Eventos navideños ("Navidad", "Amigo Secreto", "Reyes", "Nochebuena"):
//   Pequeños copos de nieve blancos/dorados cayendo suavemente + luces cálidas.
// - Cumpleaños / Aniversarios ("Cumple", "Birthday", "Fiesta"):
//   Confeti elegante dorado y esmeralda cayendo suavemente.
// - San Valentín / Amor ("Valentin", "Amor", "Amistad", "Boda"):
//   Destellos y corazones sutiles flotando.
// - Halloween / Otoño ("Halloween", "Otoño", "Calabaza"):
//   Hojas y destellos ámbar.
// - Otros eventos generales:
//   Polvo de estrellas / bokeh dorado elegante flotando suavemente.
// =============================================================================

import React from 'react';
import { FamilyEvent } from '../../types/database';

export type EventVisualTheme =
  | 'christmas'
  | 'birthday'
  | 'love'
  | 'autumn'
  | 'elegance';

export const EVENT_THEME_OPTIONS: Array<{
  value: EventVisualTheme | 'auto';
  label: string;
}> = [
  { value: 'auto', label: 'Automático (según el nombre del evento)' },
  { value: 'christmas', label: '❄️ Navidad (Copos de nieve y luces cálidas)' },
  { value: 'birthday', label: '🎉 Cumpleaños / Fiesta (Confeti festivo)' },
  { value: 'love', label: '♥ Amor / Amistad (Corazones y destellos)' },
  { value: 'autumn', label: '🍂 Otoño / Halloween (Hojas y brillos)' },
  { value: 'elegance', label: '✨ Elegante / General (Destellos dorados)' },
];

export function getExplicitEventTheme(
  event?: FamilyEvent | null
): EventVisualTheme | null {
  const raw = event?.cover_image_url?.trim();
  if (!raw || !raw.startsWith('theme:')) return null;
  const val = raw.slice('theme:'.length) as EventVisualTheme;
  if (['christmas', 'birthday', 'love', 'autumn', 'elegance'].includes(val)) {
    return val;
  }
  return null;
}

export function detectEventVisualTheme(event?: FamilyEvent | null): EventVisualTheme {
  const explicit = getExplicitEventTheme(event);
  if (explicit) return explicit;
  if (!event) return 'christmas';
  const text = `${event.name} ${event.description} ${event.slug}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    /(navidad|noel|nochebuena|santa|reyes|posada|christmas|amigo secreto|diciembre)/.test(
      text
    )
  ) {
    return 'christmas';
  }
  if (/(cumple|birthday|aniversario|fiesta|graduacion)/.test(text)) {
    return 'birthday';
  }
  if (/(valentin|amor|amistad|boda|pareja|novios)/.test(text)) {
    return 'love';
  }
  if (/(halloween|otono|calabaza|brujas|spooky)/.test(text)) {
    return 'autumn';
  }
  return 'elegance';
}

const PARTICLES = [
  { left: '5%', size: 11, duration: '13s', delay: '0s' },
  { left: '12%', size: 8, duration: '17s', delay: '2.2s' },
  { left: '20%', size: 13, duration: '15s', delay: '4.1s' },
  { left: '29%', size: 9, duration: '19s', delay: '1.1s' },
  { left: '38%', size: 12, duration: '14s', delay: '5.3s' },
  { left: '47%', size: 8, duration: '18s', delay: '3.0s' },
  { left: '56%', size: 13, duration: '16s', delay: '0.6s' },
  { left: '65%', size: 9, duration: '20s', delay: '2.8s' },
  { left: '74%', size: 12, duration: '15.5s', delay: '4.7s' },
  { left: '83%', size: 8, duration: '18.5s', delay: '1.7s' },
  { left: '91%', size: 11, duration: '14.5s', delay: '3.6s' },
  { left: '96%', size: 9, duration: '16.5s', delay: '5.8s' },
];

export const FestiveDecorations: React.FC<{
  showAnimations?: boolean;
  activeEvent?: FamilyEvent | null;
}> = ({ showAnimations = true, activeEvent = null }) => {
  const theme = detectEventVisualTheme(activeEvent);

  const garlandColors =
    theme === 'birthday'
      ? ['bg-[#F3D98B] shadow-[0_0_8px_#D4AF37]', 'bg-[#34D399] shadow-[0_0_8px_#10B981]', 'bg-[#F472B6] shadow-[0_0_8px_#EC4899]']
      : theme === 'love'
      ? ['bg-[#FDA4AF] shadow-[0_0_8px_#F43F5E]', 'bg-[#F3D98B] shadow-[0_0_8px_#D4AF37]', 'bg-[#FB7185] shadow-[0_0_8px_#E11D48]']
      : theme === 'autumn'
      ? ['bg-[#F59E0B] shadow-[0_0_8px_#D97706]', 'bg-[#EA580C] shadow-[0_0_8px_#C2410C]', 'bg-[#FDE68A] shadow-[0_0_8px_#F59E0B]']
      : ['bg-[#F3D98B] shadow-[0_0_8px_#D4AF37]', 'bg-[#F87171] shadow-[0_0_8px_#DC2626]', 'bg-[#6EE7B7] shadow-[0_0_8px_#10B981]'];

  return (
    <>
      {/* Línea superior sutil con destellos según el tipo de evento */}
      <div
        aria-hidden="true"
        className="w-full h-2 bg-gradient-to-r from-[#070D0B] via-[#173D2B]/80 to-[#070D0B] border-b border-white/10 relative overflow-hidden"
      >
        <div className="max-w-7xl mx-auto flex justify-around items-center h-full px-4">
          {Array.from({ length: 16 }).map((_, idx) => (
            <span
              key={idx}
              style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
              className={`w-1.5 h-1.5 rounded-full animate-twinkle ${garlandColors[idx % 3]}`}
            />
          ))}
        </div>
      </div>

      {/* Partículas ambientales sutiles adaptadas al tipo de evento */}
      {showAnimations && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden z-10"
        >
          {PARTICLES.map((p, idx) => {
            if (theme === 'christmas') {
              const glyph = idx % 3 === 0 ? '❄' : idx % 3 === 1 ? '❅' : '•';
              return (
                <span
                  key={idx}
                  style={{
                    left: p.left,
                    fontSize: `${p.size}px`,
                    animationDuration: p.duration,
                    animationDelay: p.delay,
                  }}
                  className={`absolute top-0 select-none animate-snowfall ${
                    idx % 4 === 0 ? 'text-[#F3D98B]/50' : 'text-white/45'
                  }`}
                >
                  {glyph}
                </span>
              );
            }

            if (theme === 'birthday') {
              const colors = [
                'bg-[#F3D98B]/60',
                'bg-[#34D399]/55',
                'bg-[#F472B6]/55',
                'bg-[#60A5FA]/55',
              ];
              return (
                <span
                  key={idx}
                  style={{
                    left: p.left,
                    width: `${Math.max(5, p.size - 3)}px`,
                    height: `${Math.max(8, p.size)}px`,
                    animationDuration: p.duration,
                    animationDelay: p.delay,
                  }}
                  className={`absolute top-0 rounded-xs animate-confetti ${colors[idx % colors.length]}`}
                />
              );
            }

            if (theme === 'love') {
              return (
                <span
                  key={idx}
                  style={{
                    left: p.left,
                    fontSize: `${p.size}px`,
                    animationDuration: p.duration,
                    animationDelay: p.delay,
                  }}
                  className={`absolute bottom-0 select-none animate-float-up ${
                    idx % 2 === 0 ? 'text-[#FB7185]/45' : 'text-[#F3D98B]/45'
                  }`}
                >
                  {idx % 2 === 0 ? '♥' : '✦'}
                </span>
              );
            }

            if (theme === 'autumn') {
              return (
                <span
                  key={idx}
                  style={{
                    left: p.left,
                    fontSize: `${p.size + 1}px`,
                    animationDuration: p.duration,
                    animationDelay: p.delay,
                  }}
                  className="absolute top-0 select-none animate-confetti text-[#F59E0B]/50"
                >
                  {idx % 2 === 0 ? '🍂' : '✦'}
                </span>
              );
            }

            // Tema 'elegance' (general)
            return (
              <span
                key={idx}
                style={{
                  left: p.left,
                  width: `${Math.max(4, p.size - 5)}px`,
                  height: `${Math.max(4, p.size - 5)}px`,
                  animationDuration: p.duration,
                  animationDelay: p.delay,
                }}
                className="absolute bottom-0 rounded-full bg-[#F3D98B]/35 shadow-[0_0_8px_rgba(212,175,55,0.4)] animate-float-up"
              />
            );
          })}
        </div>
      )}
    </>
  );
};
