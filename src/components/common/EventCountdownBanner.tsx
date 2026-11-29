// =============================================================================
// CUENTA REGRESIVA EN VIVO — ZONA HORARIA AMERICA/COSTA_RICA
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
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0F2D1E]/90 border border-[#D4AF37]/40 text-[#FBF8F3] text-xs font-medium">
        <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
        {countdown.isPast ? (
          <span>¡El evento ya se celebró!</span>
        ) : (
          <span>
            Faltan <strong>{countdown.days}d</strong> <strong>{countdown.hours}h</strong>{' '}
            <strong>{countdown.minutes}m</strong>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#0F2D1E] via-[#173D2B] to-[#0F2D1E] text-[#FBF8F3] p-4 sm:p-5 border border-[#D4AF37]/35 shadow-lg">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-[#D4AF37]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Cuenta regresiva oficial (Hora Costa Rica)</span>
          </div>
          <p className="text-sm sm:text-base text-[#F3EDE2] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span className="capitalize">{formatCostaRicaDate(eventDate)}</span>
          </p>
        </div>

        {countdown.isPast ? (
          <div className="px-4 py-2.5 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-center">
            <span className="text-sm font-bold text-[#FEF08A]">
              🎄 ¡Feliz intercambio familiar! La fecha del evento ha llegado.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
            {[
              { label: 'Días', value: countdown.days },
              { label: 'Horas', value: countdown.hours },
              { label: 'Min', value: countdown.minutes },
              { label: 'Seg', value: countdown.seconds },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-black/25 border border-[#D4AF37]/30 rounded-xl px-2.5 py-2 min-w-[60px]"
              >
                <div className="text-lg sm:text-2xl font-extrabold text-[#D4AF37] tabular-nums leading-none">
                  {String(item.value).padStart(2, '0')}
                </div>
                <div className="text-[10px] sm:text-xs text-[#F3EDE2]/80 uppercase tracking-wider mt-1">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
