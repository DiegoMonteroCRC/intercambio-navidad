// =============================================================================
// DECORACIÓN NAVIDEÑA ELEGANTE (LUCES CÁLIDAS, COPOS DE NIEVE Y RAMAS DE PINO)
// Sutil, desactivable para accesibilidad y optimizada para rendimiento móvil.
// =============================================================================

import React from 'react';

const SNOWFLAKES = [
  { left: '6%', size: 6, duration: '14s', delay: '0s' },
  { left: '15%', size: 4, duration: '18s', delay: '2s' },
  { left: '26%', size: 7, duration: '16s', delay: '4s' },
  { left: '38%', size: 5, duration: '20s', delay: '1s' },
  { left: '50%', size: 6, duration: '15s', delay: '5s' },
  { left: '63%', size: 4, duration: '19s', delay: '3s' },
  { left: '74%', size: 7, duration: '17s', delay: '2.5s' },
  { left: '85%', size: 5, duration: '21s', delay: '0.8s' },
  { left: '93%', size: 6, duration: '16s', delay: '4.2s' },
];

export const FestiveDecorations: React.FC<{ showSnow?: boolean }> = ({ showSnow = true }) => {
  return (
    <>
      {/* Guirnalda superior sutil con luces navideñas cálidas */}
      <div
        aria-hidden="true"
        className="w-full h-2.5 bg-gradient-to-r from-[#0F2D1E] via-[#9E1B1E] to-[#0F2D1E] relative overflow-hidden"
      >
        <div className="max-w-7xl mx-auto flex justify-around items-center h-full px-4">
          {Array.from({ length: 16 }).map((_, idx) => (
            <span
              key={idx}
              style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
              className={`w-2 h-2 rounded-full animate-twinkle ${
                idx % 3 === 0
                  ? 'bg-[#D4AF37] shadow-[0_0_8px_#D4AF37]'
                  : idx % 3 === 1
                  ? 'bg-[#FCA5A5] shadow-[0_0_8px_#EF4444]'
                  : 'bg-[#FEF08A] shadow-[0_0_8px_#FACC15]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Copos de nieve discretos */}
      {showSnow && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden z-10"
        >
          {SNOWFLAKES.map((flake, idx) => (
            <span
              key={idx}
              style={{
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                animationDuration: flake.duration,
                animationDelay: flake.delay,
              }}
              className="absolute top-0 rounded-full bg-[#D4AF37]/25 animate-snowfall"
            />
          ))}
        </div>
      )}
    </>
  );
};
