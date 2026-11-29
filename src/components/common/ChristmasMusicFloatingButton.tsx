// =============================================================================
// REPRODUCTOR DE MÚSICA NAVIDEÑA CON BOTÓN FLOTANTE COMPACTO
// - Incluye sintetizador polifónico Web Audio API (sonido cálido de caja de música
//   navideña / celesta con "We Wish You a Merry Christmas", "Jingle Bells" y
//   "Silent Night") 100% libre de fallos de red o bloqueos CORS.
// - Se reproduce automáticamente en cuanto el usuario interactúa para ingresar
//   al evento/sorteo, y puede silenciarse/activarse en cualquier momento con el
//   botón flotante discreto de parlante (Volume2 / VolumeX).
// =============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const MUTE_PREF_STORAGE_KEY = 'navidad_familiar_music_muted_v1';

// Frecuencias musicales en Hz
const NOTE_FREQ: Record<string, number> = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  'F#4': 369.99,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  REST: 0,
};

interface MelodyStep {
  note: keyof typeof NOTE_FREQ;
  bass?: keyof typeof NOTE_FREQ;
  beats: number;
}

// Popurrí navideño clásico ("We Wish You a Merry Christmas" + "Jingle Bells")
const CHRISTMAS_MEDLEY: MelodyStep[] = [
  // We Wish You a Merry Christmas
  { note: 'D4', bass: 'G4', beats: 1 },
  { note: 'G4', bass: 'B4', beats: 1 },
  { note: 'G4', beats: 0.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 0.5 },
  { note: 'F#4', beats: 0.5 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'A4', bass: 'F#4', beats: 1 },
  { note: 'A4', beats: 0.5 },
  { note: 'B4', beats: 0.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 0.5 },
  { note: 'F#4', bass: 'D4', beats: 1 },
  { note: 'D4', beats: 1 },
  { note: 'D4', beats: 1 },
  { note: 'B4', bass: 'G4', beats: 1 },
  { note: 'B4', beats: 0.5 },
  { note: 'C5', beats: 0.5 },
  { note: 'B4', beats: 0.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', bass: 'E4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'D4', beats: 0.5 },
  { note: 'D4', beats: 0.5 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'A4', bass: 'F#4', beats: 1 },
  { note: 'F#4', beats: 1 },
  { note: 'G4', bass: 'D4', beats: 2.5 },
  { note: 'REST', beats: 0.5 },

  // Jingle Bells
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', bass: 'G4', beats: 2 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', bass: 'G4', beats: 2 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'G4', beats: 1 },
  { note: 'C4', beats: 1.5 },
  { note: 'D4', beats: 0.5 },
  { note: 'E4', bass: 'C4', beats: 3 },
  { note: 'REST', beats: 1 },
  { note: 'F4', bass: 'D4', beats: 1 },
  { note: 'F4', beats: 1 },
  { note: 'F4', beats: 1.5 },
  { note: 'F4', beats: 0.5 },
  { note: 'F4', beats: 1 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', beats: 0.5 },
  { note: 'E4', beats: 0.5 },
  { note: 'E4', bass: 'D4', beats: 1 },
  { note: 'D4', beats: 1 },
  { note: 'D4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'D4', bass: 'G4', beats: 2 },
  { note: 'G4', beats: 2 },

  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', bass: 'G4', beats: 2 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', bass: 'G4', beats: 2 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'G4', beats: 1 },
  { note: 'C4', beats: 1.5 },
  { note: 'D4', beats: 0.5 },
  { note: 'E4', bass: 'C4', beats: 3 },
  { note: 'REST', beats: 1 },
  { note: 'F4', bass: 'D4', beats: 1 },
  { note: 'F4', beats: 1 },
  { note: 'F4', beats: 1.5 },
  { note: 'F4', beats: 0.5 },
  { note: 'F4', beats: 1 },
  { note: 'E4', bass: 'C4', beats: 1 },
  { note: 'E4', beats: 1 },
  { note: 'E4', beats: 0.5 },
  { note: 'E4', beats: 0.5 },
  { note: 'G4', bass: 'D4', beats: 1 },
  { note: 'G4', beats: 1 },
  { note: 'F4', beats: 1 },
  { note: 'D4', beats: 1 },
  { note: 'C4', bass: 'E4', beats: 3 },
  { note: 'REST', beats: 1 },
];

export const ChristmasMusicFloatingButton: React.FC = () => {
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_PREF_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const stepIndexRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(isMuted);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const playChimeNote = useCallback(
    (ctx: AudioContext, freq: number, durationSec: number, volume: number) => {
      if (freq <= 0 || isMutedRef.current) return;
      const now = ctx.currentTime;

      // Oscilador principal (timbre cálido de caja de música / celesta)
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmonicGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      // Armónico suave de campana navideña (octava superior tenue)
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 1.35);

      harmonicGain.gain.setValueAtTime(0.0001, now);
      harmonicGain.gain.exponentialRampToValueAtTime(volume * 0.18, now + 0.015);
      harmonicGain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + durationSec * 0.7
      );

      osc.connect(gain);
      harmonic.connect(harmonicGain);
      gain.connect(ctx.destination);
      harmonicGain.connect(ctx.destination);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + durationSec * 1.4);
      harmonic.stop(now + durationSec * 0.75);
    },
    []
  );

  const scheduleNextStep = useCallback(() => {
    if (isMutedRef.current) return;

    if (!audioCtxRef.current) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtxRef.current = new AudioContextClass();
    }

    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const step = CHRISTMAS_MEDLEY[stepIndexRef.current % CHRISTMAS_MEDLEY.length];
    stepIndexRef.current = (stepIndexRef.current + 1) % CHRISTMAS_MEDLEY.length;

    const beatDurationMs = 360; // ~166 BPM suave
    const noteDurationSec = (step.beats * beatDurationMs) / 1000;

    const mainFreq = NOTE_FREQ[step.note] ?? 0;
    if (mainFreq > 0) {
      playChimeNote(ctx, mainFreq, noteDurationSec, 0.075);
    }

    if (step.bass) {
      const bassFreq = (NOTE_FREQ[step.bass] ?? 0) * 0.5;
      if (bassFreq > 0) {
        playChimeNote(ctx, bassFreq, noteDurationSec * 1.2, 0.035);
      }
    }

    timerRef.current = window.setTimeout(() => {
      scheduleNextStep();
    }, step.beats * beatDurationMs);
  }, [playChimeNote]);

  const startMusicLoop = useCallback(() => {
    if (isMutedRef.current) return;
    if (timerRef.current !== null) return;
    setIsPlaying(true);
    scheduleNextStep();
  }, [scheduleNextStep]);

  const stopMusicLoop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  // Reproducción automática al ingresar o al primer toque/clic en la aplicación
  useEffect(() => {
    if (isMuted) {
      stopMusicLoop();
      return;
    }

    const unlockAndPlay = () => {
      if (!isMutedRef.current && timerRef.current === null) {
        startMusicLoop();
      }
    };

    // Intentar iniciar o enganchar al primer clic/toque de ingreso al evento
    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
    };
  }, [isMuted, startMusicLoop, stopMusicLoop]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;

    try {
      window.localStorage.setItem(MUTE_PREF_STORAGE_KEY, String(nextMuted));
    } catch {
      // Ignorar
    }

    if (nextMuted) {
      stopMusicLoop();
    } else {
      startMusicLoop();
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggleMute}
      aria-label={
        isMuted ? 'Activar música navideña' : 'Silenciar música navideña'
      }
      title={
        isMuted
          ? 'Música navideña silenciada (Clic para activar)'
          : 'Música navideña activa (Clic para silenciar)'
      }
      className={`fixed bottom-20 lg:bottom-5 right-3.5 z-40 w-10 h-10 rounded-full flex items-center justify-center border shadow-lg transition-all duration-200 active:scale-90 cursor-pointer ${
        !isMuted && isPlaying
          ? 'bg-[#0F2D1E]/95 text-[#D4AF37] border-[#D4AF37] shadow-[#0F2D1E]/30 hover:bg-[#173D2B]'
          : isMuted
          ? 'bg-[#9E1B1E]/90 text-white/90 border-white/30 hover:bg-[#7F1215]'
          : 'bg-[#0F2D1E]/90 text-[#FEF08A] border-[#D4AF37]/60 hover:bg-[#173D2B]'
      }`}
    >
      {isMuted ? (
        <VolumeX className="w-4 h-4" />
      ) : (
        <Volume2 className="w-4 h-4 animate-pulse" />
      )}
    </button>
  );
};
