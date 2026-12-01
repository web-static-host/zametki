import { useEffect, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { formatDuration } from '@/lib/media-storage';

interface Props {
  src: string;
  durationMs: number;
  /** Громкость голоса по времени (0..1, ~40 точек). Если не передано —
   *  fallback на обычную progress-bar. */
  waveform?: number[];
}

/**
 * Аудио-плеер для голосовых сообщений с waveform в стиле Telegram.
 * - Без waveform: обычная горизонтальная полоса прогресса.
 * - С waveform: 40 столбиков разной высоты, проигранные подсвечены,
 *   ещё не проигранные — серые.
 */
export function AudioPlayer({ src, durationMs, waveform }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [loadedDurationMs, setLoadedDurationMs] = useState<number | null>(null);

  const totalMs = loadedDurationMs ?? durationMs;
  const progress = totalMs > 0 ? Math.min(1, currentMs / totalMs) : 0;

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptic.light();
    const el = audioRef.current;
    if (!el) return;
    if (playing) el.pause();
    else el.play().catch(() => {});
  };

  useEffect(() => {
    let raf: number;
    const tick = () => {
      if (playing && audioRef.current) {
        setCurrentMs(audioRef.current.currentTime * 1000);
      }
      raf = requestAnimationFrame(tick);
    };
    if (playing) {
      raf = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const hasWaveform = waveform && waveform.length > 0;

  return (
    <div className="flex items-center gap-2 min-w-[180px]" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={toggle}
        onPointerDown={(e) => e.preventDefault()}
        className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center flex-shrink-0"
        aria-label={playing ? 'Пауза' : 'Воспроизвести'}
      >
        {playing
          ? <Pause size={16} fill="white" strokeWidth={0} />
          : <Play size={16} fill="white" strokeWidth={0} className="translate-x-[1px]" />
        }
      </button>

      <div className="flex-1 min-w-0">
        {hasWaveform ? (
          <Waveform values={waveform!} progress={progress} />
        ) : (
          <div className="h-1 rounded-full overflow-hidden bg-slate-400/30">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-blue-500 transition-[width] duration-100"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        )}
        <div className="text-[10px] text-faint mt-0.5 font-mono">
          {playing || currentMs > 0
            ? `${formatDuration(currentMs)} / ${formatDuration(totalMs)}`
            : formatDuration(totalMs)}
        </div>
      </div>

      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrentMs(0); }}
        onTimeUpdate={(e) => {
          if (!playing) setCurrentMs(e.currentTarget.currentTime * 1000);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setLoadedDurationMs(d * 1000);
        }}
      />
    </div>
  );
}

/**
 * Столбики уровня — как в Telegram. Каждый столбик высотой пропорционально
 * значению waveform[i] (минимум 15% чтобы было видно даже тихий звук).
 * Цвет меняется при проигрывании.
 */
function Waveform({ values, progress }: { values: number[]; progress: number }) {
  const playedIndex = Math.floor(progress * values.length);
  return (
    <div className="flex gap-[2px] items-center h-5">
      {values.map((v, i) => {
        const played = i < playedIndex;
        const height = Math.max(15, Math.min(100, v * 100));
        return (
          <div
            key={i}
            className={['flex-1 rounded-full transition-colors duration-75', played ? 'bg-sky-500' : 'bg-slate-400/30'].join(' ')}
            style={{
              height: `${height}%`,
              minWidth: 2,
            }}
          />
        );
      })}
    </div>
  );
}
