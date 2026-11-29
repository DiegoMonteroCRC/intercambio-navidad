// =============================================================================
// UTILIDADES DE FORMATO Y ZONA HORARIA — COSTA RICA (CRC / America/Costa_Rica)
// =============================================================================

export const COSTA_RICA_TIMEZONE = 'America/Costa_Rica';

const crcFormatter = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Formatea un monto numérico en Colones Costarricenses (ej: ₡25 000).
 */
export function formatCRC(amount: number): string {
  if (Number.isNaN(amount) || !Number.isFinite(amount)) {
    return '₡0';
  }
  return crcFormatter.format(Math.round(amount));
}

/**
 * Formatea una fecha YYYY-MM-DD o ISO en formato largo para Costa Rica.
 */
export function formatCostaRicaDate(dateInput: string | Date): string {
  try {
    const date =
      typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
        ? new Date(`${dateInput}T12:00:00-06:00`)
        : new Date(dateInput);

    return new Intl.DateTimeFormat('es-CR', {
      timeZone: COSTA_RICA_TIMEZONE,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return String(dateInput);
  }
}

/**
 * Formatea fecha y hora con zona horaria America/Costa_Rica.
 */
export function formatCostaRicaDateTime(dateInput: string | Date): string {
  try {
    const date = new Date(dateInput);
    return new Intl.DateTimeFormat('es-CR', {
      timeZone: COSTA_RICA_TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return String(dateInput);
  }
}

export interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
  totalMilliseconds: number;
}

/**
 * Calcula el tiempo restante hasta una fecha en horario de Costa Rica (UTC-6).
 */
export function getCountdownToCostaRicaDate(targetDateStr: string): CountdownBreakdown {
  const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)
    ? `${targetDateStr}T20:00:00-06:00`
    : targetDateStr;

  const targetMs = new Date(targetIso).getTime();
  const nowMs = Date.now();
  const diff = targetMs - nowMs;

  if (diff <= 0 || Number.isNaN(diff)) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: true,
      totalMilliseconds: 0,
    };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / 1000 / 60) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return {
    days,
    hours,
    minutes,
    seconds,
    isPast: false,
    totalMilliseconds: diff,
  };
}
