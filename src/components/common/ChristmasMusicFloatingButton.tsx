// =============================================================================
// REPRODUCTOR DE CANCIONES NAVIDEÑAS REALES CON VOZ (MP3 STREAMING)
// - Reproduce grabaciones originales cantadas con letra ("Feliz Navidad",
//   "Jingle Bell Rock - Bobby Helms", "White Christmas - Bing Crosby",
//   "Los Peces en el Río", "Campanas de Navidad" y "Noche de Paz").
// - Inicia automáticamente al ingresar al evento/sorteo y pasa a la siguiente
//   canción al terminar.
// - Mantiene un botón flotante compacto de parlante / parlante silenciado
//   (más un mini botón discreto para cambiar a la siguiente canción).
// =============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, Volume2, VolumeX } from 'lucide-react';

const MUTE_PREF_STORAGE_KEY = 'navidad_familiar_music_muted_v1';

export interface ChristmasSongTrack {
  title: string;
  artist: string;
  url: string;
}

const CHRISTMAS_VOCAL_PLAYLIST: ChristmasSongTrack[] = [
  {
    title: 'Feliz Navidad',
    artist: 'Clásico Navideño (Cantada)',
    url: 'https://archive.org/download/FelizNavidad_882/FelizNavidad.mp3',
  },
  {
    title: 'Jingle Bell Rock',
    artist: 'Bobby Helms (Original 1957)',
    url: 'https://archive.org/download/JingleBellRock_201709/Jingle%20Bell%20RockBobby%20Helms%201957.mp3',
  },
  {
    title: 'Los Peces en el Río',
    artist: 'Villancico Tradicional Coral',
    url: 'https://archive.org/download/20VillancicosNavideos-CoralVocesBlancas2001/02%20%20-%20Los%20Peces%20En%20El%20Rio.mp3',
  },
  {
    title: 'White Christmas',
    artist: 'Bing Crosby (Original)',
    url: 'https://archive.org/download/25-white-christmas/25%20White%20Christmas.mp3',
  },
  {
    title: 'Campanas de Navidad',
    artist: 'Villancico Coral en Español',
    url: 'https://archive.org/download/20VillancicosNavideos-CoralVocesBlancas2001/04%20%20-%20Campanas%20De%20Navidad.mp3',
  },
  {
    title: 'Noche de Paz',
    artist: 'Coral Navideña',
    url: 'https://archive.org/download/20VillancicosNavideos-CoralVocesBlancas2001/08%20%20-%20Noche%20De%20Paz.mp3',
  },
];

export const ChristmasMusicFloatingButton: React.FC = () => {
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_PREF_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [trackIndex, setTrackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMutedRef = useRef<boolean>(isMuted);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const currentTrack =
    CHRISTMAS_VOCAL_PLAYLIST[trackIndex % CHRISTMAS_VOCAL_PLAYLIST.length];

  const handleNextTrack = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTrackIndex((prev) => (prev + 1) % CHRISTMAS_VOCAL_PLAYLIST.length);
  }, []);

  // Reproducir cuando cambia de canción si no está silenciado
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = 0.45;
    audio.muted = isMuted;

    if (!isMuted) {
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          // El navegador espera la primera interacción del usuario
          setIsPlaying(false);
        });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [isMuted, trackIndex]);

  // Enganchar al primer toque o clic del usuario al ingresar al sorteo/evento
  useEffect(() => {
    const unlockAudioOnFirstInteraction = () => {
      const audio = audioRef.current;
      if (!audio || isMutedRef.current) return;
      if (audio.paused) {
        audio.volume = 0.45;
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
          })
          .catch(() => {
            // Ignorar si aún no pudo iniciar
          });
      }
    };

    window.addEventListener('pointerdown', unlockAudioOnFirstInteraction, {
      passive: true,
    });
    window.addEventListener('keydown', unlockAudioOnFirstInteraction, {
      passive: true,
    });

    return () => {
      window.removeEventListener('pointerdown', unlockAudioOnFirstInteraction);
      window.removeEventListener('keydown', unlockAudioOnFirstInteraction);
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

    const audio = audioRef.current;
    if (!audio) return;

    if (nextMuted) {
      audio.muted = true;
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.muted = false;
      audio.volume = 0.45;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        src={currentTrack.url}
        preload="auto"
        onEnded={() => handleNextTrack()}
        onError={() => handleNextTrack()}
      />

      <div className="fixed bottom-20 lg:bottom-5 right-3 z-40 flex items-center gap-1.5">
        {/* Mini botón discreto para saltar a la siguiente canción navideña cuando está sonando */}
        {!isMuted && (
          <button
            type="button"
            onClick={handleNextTrack}
            title={`Sonando: ${currentTrack.title} - ${currentTrack.artist} (Clic para siguiente canción)`}
            aria-label="Siguiente canción navideña"
            className="h-8 px-2.5 rounded-full bg-[#0F2D1E]/90 hover:bg-[#173D2B] text-[#FEF08A] border border-[#D4AF37]/50 shadow-md flex items-center gap-1 text-[10px] font-bold transition-all active:scale-95 cursor-pointer max-w-[145px]"
          >
            <span className="truncate">{currentTrack.title}</span>
            <SkipForward className="w-3 h-3 text-[#D4AF37] shrink-0" />
          </button>
        )}

        {/* Botón flotante principal compacto de Parlante / Parlante Silenciado */}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={
            isMuted ? 'Activar música navideña' : 'Silenciar música navideña'
          }
          title={
            isMuted
              ? 'Música navideña silenciada (Clic para activar)'
              : `Sonando: ${currentTrack.title} (${currentTrack.artist}) — Clic para silenciar`
          }
          className={`w-10 h-10 rounded-full flex items-center justify-center border shadow-lg transition-all duration-200 active:scale-90 cursor-pointer ${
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
      </div>
    </>
  );
};
