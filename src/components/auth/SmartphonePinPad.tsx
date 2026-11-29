// =============================================================================
// TECLADO NUMÉRICO TIPO SMARTPHONE (SECCIÓN 3: ACCESO MEDIANTE PIN DE 6 DÍGITOS)
// Soporta:
// - Modo Primer Acceso: Crear PIN (6 dígitos) -> Confirmar PIN (6 dígitos)
// - Modo Desbloqueo: Ingresar PIN existente (6 dígitos)
// - Indicadores visuales de dígitos ingresados (puntos iluminados dorados)
// - Botón para borrar, botón de confirmación, soporte de teclado físico
// - Mensaje de PIN incorrecto con vibración visual y bloqueo temporal progresivo
// =============================================================================

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Delete,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PublicRosterMember } from '../../types/database';
import { getPinStrengthWarning } from '../../utils/pinCrypto';

interface SmartphonePinPadProps {
  member: PublicRosterMember;
  eventName: string;
  onBack: () => void;
  onSetupPin: (pin: string, confirmPin: string) => Promise<{
    success: boolean;
    message: string;
  }>;
  onUnlockPin: (pin: string) => Promise<{
    success: boolean;
    locked?: boolean;
    remainingSeconds?: number;
    message: string;
  }>;
}

export const SmartphonePinPad: React.FC<SmartphonePinPadProps> = ({
  member,
  eventName,
  onBack,
  onSetupPin,
  onUnlockPin,
}) => {
  const isFirstTimeSetup = !member.has_pin_configured || member.must_reset_pin;

  // 'create' -> primer paso de creación; 'confirm' -> segundo paso; 'unlock' -> acceso normal
  const [step, setStep] = useState<'create' | 'confirm' | 'unlock'>(
    isFirstTimeSetup ? 'create' : 'unlock'
  );
  const [digits, setDigits] = useState<string>('');
  const [firstPinDraft, setFirstPinDraft] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [shakeTrigger, setShakeTrigger] = useState<number>(0);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(() => {
    if (member.is_locked && member.locked_until) {
      const diff = Math.ceil(
        (new Date(member.locked_until).getTime() - Date.now()) / 1000
      );
      return Math.max(0, diff);
    }
    return 0;
  });

  // Temporizador de bloqueo temporal
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [lockoutSeconds]);

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (isSubmitting || lockoutSeconds > 0) return;
      setErrorMsg(null);
      setDigits((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + digit;
        if (step === 'create' && next.length === 6) {
          setWarningMsg(getPinStrengthWarning(next));
        } else {
          setWarningMsg(null);
        }
        return next;
      });
    },
    [isSubmitting, lockoutSeconds, step]
  );

  const handleBackspace = useCallback(() => {
    if (isSubmitting || lockoutSeconds > 0) return;
    setErrorMsg(null);
    setWarningMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  }, [isSubmitting, lockoutSeconds]);

  const handleConfirmAction = useCallback(async () => {
    if (digits.length !== 6 || isSubmitting || lockoutSeconds > 0) return;

    if (step === 'create') {
      setFirstPinDraft(digits);
      setDigits('');
      setErrorMsg(null);
      setWarningMsg(null);
      setStep('confirm');
      return;
    }

    if (step === 'confirm') {
      if (digits !== firstPinDraft) {
        setErrorMsg('Los PIN no coinciden. Intenta confirmarlo nuevamente.');
        setShakeTrigger((n) => n + 1);
        setDigits('');
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await onSetupPin(firstPinDraft, digits);
        if (!res.success) {
          setErrorMsg(res.message);
          setShakeTrigger((n) => n + 1);
          setDigits('');
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // step === 'unlock'
    setIsSubmitting(true);
    try {
      const res = await onUnlockPin(digits);
      if (!res.success) {
        setErrorMsg(res.message);
        setShakeTrigger((n) => n + 1);
        setDigits('');
        if (res.locked && res.remainingSeconds) {
          setLockoutSeconds(res.remainingSeconds);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [
    digits,
    firstPinDraft,
    isSubmitting,
    lockoutSeconds,
    onSetupPin,
    onUnlockPin,
    step,
  ]);

  // Soporte completo para teclado numérico físico
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && digits.length === 6) {
        e.preventDefault();
        void handleConfirmAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [digits.length, handleBackspace, handleConfirmAction, handleDigitPress]);

  const keypadNumbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="w-full max-w-sm mx-auto px-1">
      <div className="rounded-3xl sm:rounded-[2.25rem] bg-gradient-to-b from-[#0F2D1E] via-[#133826] to-[#0B2216] text-[#FBF8F3] p-4 sm:p-7 border-2 border-[#D4AF37]/45 shadow-2xl relative overflow-hidden">
        {/* Barra superior estilo smartphone */}
        <div className="flex items-center justify-between gap-2 mb-3.5 sm:mb-5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#F3EDE2]/80 hover:text-[#D4AF37] transition-colors py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Cambiar persona</span>
          </button>

          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/30 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            PIN Seguro
          </span>
        </div>

        {/* Identidad del participante seleccionado */}
        <div className="text-center space-y-1">
          <div className="w-13 h-13 sm:w-16 sm:h-16 mx-auto rounded-2xl bg-[#FBF8F3]/10 border-2 border-[#D4AF37]/60 flex items-center justify-center text-2xl sm:text-3xl shadow-inner">
            {member.avatar_emoji}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight px-2 break-words">
            {member.display_name}
          </h2>
          <p className="text-xs text-[#D4AF37] font-medium truncate px-2">
            {eventName}
          </p>
        </div>

        {/* Instrucción dinámica según el paso */}
        <div className="mt-3 text-center">
          {step === 'create' && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#9E1B1E]/40 border border-[#FCA5A5]/30 text-[11px] sm:text-xs font-semibold text-[#FECACA]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span>Primer acceso: Crea tu PIN de 6 dígitos</span>
            </div>
          )}
          {step === 'confirm' && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/25 border border-[#D4AF37]/50 text-[11px] sm:text-xs font-semibold text-[#FEF08A]">
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Paso 2 de 2: Confirma tu PIN de 6 dígitos</span>
            </div>
          )}
          {step === 'unlock' && (
            <p className="text-xs text-[#F3EDE2]/80">
              Introduce tu PIN personal de 6 dígitos para desbloquear
            </p>
          )}
        </div>

        {/* Indicadores de los 6 dígitos ingresados */}
        <div
          key={shakeTrigger}
          className={`my-4 sm:my-6 flex items-center justify-center gap-3 sm:gap-3.5 ${
            shakeTrigger > 0 ? 'animate-shake-pin' : ''
          }`}
          aria-label={`Dígitos ingresados: ${digits.length} de 6`}
        >
          {Array.from({ length: 6 }).map((_, idx) => {
            const isFilled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full transition-all duration-200 ${
                  isFilled
                    ? 'bg-[#D4AF37] scale-115 shadow-[0_0_12px_#D4AF37]'
                    : 'bg-white/15 border border-white/35'
                }`}
              />
            );
          })}
        </div>

        {/* Mensajes de error, advertencia o bloqueo temporal */}
        {lockoutSeconds > 0 ? (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-2xl bg-[#9E1B1E]/40 border border-[#FCA5A5]/40 text-center space-y-1"
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#FCA5A5]">
              <Lock className="w-4 h-4" />
              <span>Teclado bloqueado temporalmente</span>
            </div>
            <p className="text-xs text-white/90">
              Podrás volver a intentarlo en{' '}
              <strong className="text-[#FEF08A] tabular-nums">
                {lockoutSeconds}s
              </strong>
              .
            </p>
          </div>
        ) : errorMsg ? (
          <div
            role="alert"
            className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#9E1B1E]/60 border border-[#FCA5A5]/50 text-xs font-medium text-white text-center"
          >
            {errorMsg}
          </div>
        ) : warningMsg ? (
          <div className="mb-4 px-3.5 py-2 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[11px] text-[#FEF08A] text-center">
            {warningMsg}
          </div>
        ) : null}

        {/* Teclado numérico táctil 0-9 */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 select-none">
          {keypadNumbers.map((num) => (
            <button
              key={num}
              type="button"
              disabled={isSubmitting || lockoutSeconds > 0}
              onClick={() => handleDigitPress(num)}
              className="h-12 sm:h-15 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 active:bg-[#D4AF37] active:text-[#0F2D1E] border border-white/15 text-lg sm:text-xl font-bold text-white transition-all flex items-center justify-center shadow-sm disabled:opacity-40 cursor-pointer"
            >
              {num}
            </button>
          ))}

          {/* Botón para borrar */}
          <button
            type="button"
            disabled={isSubmitting || lockoutSeconds > 0 || digits.length === 0}
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="h-12 sm:h-15 rounded-2xl bg-white/5 hover:bg-white/15 active:scale-95 border border-white/10 text-white transition-all flex flex-col items-center justify-center disabled:opacity-30 cursor-pointer"
          >
            <Delete className="w-4 h-4 sm:w-5 sm:h-5 text-[#FCA5A5]" />
            <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider mt-0.5 text-white/75">
              Borrar
            </span>
          </button>

          {/* Número 0 */}
          <button
            type="button"
            disabled={isSubmitting || lockoutSeconds > 0}
            onClick={() => handleDigitPress('0')}
            className="h-12 sm:h-15 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 active:bg-[#D4AF37] active:text-[#0F2D1E] border border-white/15 text-lg sm:text-xl font-bold text-white transition-all flex items-center justify-center shadow-sm disabled:opacity-40 cursor-pointer"
          >
            0
          </button>

          {/* Botón de confirmación */}
          <button
            type="button"
            disabled={isSubmitting || lockoutSeconds > 0 || digits.length !== 6}
            onClick={() => void handleConfirmAction()}
            aria-label="Confirmar PIN"
            className="h-12 sm:h-15 rounded-2xl bg-[#D4AF37] hover:bg-[#E5C148] active:scale-95 text-[#0F2D1E] font-extrabold transition-all flex flex-col items-center justify-center shadow-lg shadow-[#D4AF37]/25 disabled:opacity-30 disabled:bg-white/10 disabled:text-white/40 cursor-pointer"
          >
            <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider mt-0.5">
              {step === 'create' ? 'Siguiente' : 'Entrar'}
            </span>
          </button>
        </div>

        {/* Opción para reiniciar el paso de creación si se equivocó en el primer PIN */}
        {step === 'confirm' && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setStep('create');
                setDigits('');
                setFirstPinDraft('');
                setErrorMsg(null);
              }}
              className="text-xs text-[#D4AF37] hover:underline font-medium"
            >
              ¿Te equivocaste en el paso anterior? Volver a escribir el PIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
