// =============================================================================
// CUENTA REGRESIVA EN VIVO — ZONA HORARIA AMERICA/COSTA_RICA (GLASSMORPHISM)
// =============================================================================

import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Sparkles } from 'lucide-react';
import {
  formatCostaRicaDate,
  getCountdownToCostaRicaDate,
} from '../../utils/formatters';

interface EventCountdownBannerProps {
  eventName: string;
  eventDate: string;
  giftDeadline: string;
  compact?: boolean;
}

export const EventCountdownBanner: React.FC<EventCountdownBannerProps> = ({
  eventDate,
  compact = false,
}) => {
  const [countdown, setCountdown] = useState(() =>
    getCountdownToCostaRicaDate(eventDate)
  );

  useEffect(() => {
    setCountdown(getCountdownToCostaRicaDate(eventDate));
    const timer = window.setInterval(() => {
      setCountdown(getCountdownToCostaRicaDate(eventDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [eventDate]);

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-panel border-[#D4AF37]/30 text-[#F4F6F5] text-xs font-medium">
        <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
        {countdown.isPast ? (
          <span>¡El evento ya se celebró!</span>
        ) : (
          <span>
            Faltan <strong className="text-[#F3D98B]">{countdown.days}d</strong>{' '}
            <strong className="text-[#F3D98B]">{countdown.hours}h</strong>{' '}
            <strong className="text-[#F3D98B]">{countdown.minutes}m</strong>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-3xl glass-panel-gold text-[#F4F6F5] p-5 h-full flex flex-col justify-between gap-4">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest font-bold text-[#D4AF37]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Cuenta regresiva · Costa Rica</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span className="capitalize">{formatCostaRicaDate(eventDate)}</span>
        </p>
      </div>

      {countdown.isPast ? (
        <div className="px-4 py-3 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-center">
          <span className="text-xs sm:text-sm font-bold text-[#F3D98B]">
            ✨ ¡La fecha del intercambio ha llegado!
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            { label: 'Días', value: countdown.days },
            { label: 'Horas', value: countdown.hours },
            { label: 'Min', value: countdown.minutes },
            { label: 'Seg', value: countdown.seconds },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-black/35 backdrop-blur-md border border-white/10 rounded-2xl px-2 py-2.5"
            >
              <div className="text-lg sm:text-2xl font-extrabold text-[#F3D98B] tabular-nums leading-none">
                {String(item.value).padStart(2, '0')}
              </div>
              <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-1">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
