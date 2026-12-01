import { useEffect, useRef, useState } from 'react';
import { File as FileIcon, CheckCircle2 } from 'lucide-react';
import { AudioPlayer } from './AudioPlayer';
import { getMediaUri, readableSize } from '@/lib/media-storage';
import type { ListItem } from '@/types';

interface Props {
  message: ListItem;
  selected: boolean;
  selectionMode: boolean;
  onTap: (rect: DOMRect) => void;
  onLongPress: () => void;
}

export function MessageBubble({
  message,
  selected,
  selectionMode,
  onTap,
  onLongPress,
}: Props) {
  const type = message.messageType ?? 'text';

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPos = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  // Native non-passive pointerdown — гарантирует что preventDefault сработает
  // даже на Android Chrome где React onPointerDown может оказаться passive.
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const handler = (e: PointerEvent) => { e.preventDefault(); };
    el.addEventListener('pointerdown', handler, { passive: false });
    return () => el.removeEventListener('pointerdown', handler);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ }
    startPos.current = { x: e.clientX, y: e.clientY };
    longPressed.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      longPressed.current = true;
      onLongPress();
    }, 500);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPos.current) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    if (Math.sqrt(dx * dx + dy * dy) > 10) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    if (longPressed.current) {
      e.preventDefault();
      startPos.current = null;
      return;
    }
    if (startPos.current) {
      e.preventDefault();
      const rect = bubbleRef.current?.getBoundingClientRect();
      if (rect) onTap(rect);
    }
    startPos.current = null;
  };

  const cancel = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    startPos.current = null;
  };

  return (
    <div
      ref={rowRef}
      className="flex justify-end items-end mb-1 select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={cancel}
      style={{ touchAction: 'pan-y', userSelect: 'none' }}
    >
      <div
        ref={bubbleRef}
        className={[
          'rounded-2xl break-words overflow-hidden transition-colors',
          type === 'image' && !selected ? '' : 'list-card',
          type === 'image' ? '' : 'px-3 py-2',
          'max-w-[78%]',
          selected ? '!bg-gradient-to-br from-sky-400/30 to-blue-600/30 ring-2 ring-sky-400' : '',
        ].join(' ')}
        style={{ userSelect: 'none' }}
      >
        {type === 'text' && <TextContent message={message} />}
        {type === 'image' && <ImageContent message={message} />}
        {type === 'file' && <FileContent message={message} />}
        {type === 'audio' && <AudioContent message={message} />}
      </div>

      {selectionMode && (
        <div className="flex items-center ml-1.5 mb-1">
          <div className={[
            'w-5 h-5 rounded-full flex items-center justify-center transition-colors',
            selected ? 'bg-sky-500' : 'bg-white/10 border border-white/20',
          ].join(' ')}>
            {selected && <CheckCircle2 size={14} className="text-white" />}
          </div>
        </div>
      )}
    </div>
  );
}

function TextContent({ message }: { message: ListItem }) {
  return (
    <div className="flex items-end gap-2">
      <div className="text-sm text-primary whitespace-pre-wrap break-words flex-1 min-w-0">
        {message.name}
      </div>
      <Time ts={message.createdAt} className="text-faint text-[10px] pb-0.5" />
    </div>
  );
}

function ImageContent({ message }: { message: ListItem }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (message.mediaPath) {
      getMediaUri(message.mediaPath).then((u) => { if (!cancelled) setUri(u); });
    }
    return () => { cancelled = true; };
  }, [message.mediaPath]);

  const compact = message.mediaCompact === true;
  const aspectRatio = message.mediaWidth && message.mediaHeight
    ? `${message.mediaWidth} / ${message.mediaHeight}` : '4 / 3';
  const containerStyle: React.CSSProperties = compact
    ? { width: 120, height: 120 }
    : { width: 'min(280px, 70vw)', aspectRatio };

  return (
    <div className="relative" style={{ ...containerStyle, pointerEvents: 'none' }}>
      {uri ? (
        <img src={uri} alt="" className="w-full h-full" draggable={false}
          style={{
            display: 'block',
            objectFit: compact ? 'cover' : 'contain',
            WebkitTouchCallout: 'none',
            WebkitUserSelect: 'none',
            userSelect: 'none',
            pointerEvents: 'none',
          }} />
      ) : (
        <div className="w-full h-full flex items-center justify-center" style={{ background: 'var(--bg-elevated)' }}>
          <span className="text-xs text-faint">…</span>
        </div>
      )}
      <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md text-[10px] text-white font-medium"
        style={{ background: 'rgba(0,0,0,0.5)' }}>
        <Time ts={message.createdAt} />
      </div>
      {message.name && !compact && (
        <div className="absolute bottom-0 left-0 right-0 px-2 py-1.5 text-xs text-white"
          style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.6))', paddingRight: 60 }}>
          {message.name}
        </div>
      )}
    </div>
  );
}

function FileContent({ message }: { message: ListItem }) {
  return (
    <div className="flex items-center gap-3 min-w-[200px]" style={{ pointerEvents: 'none' }}>
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center flex-shrink-0">
        <FileIcon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm text-primary font-semibold truncate">
          {message.mediaName ?? message.name ?? 'Файл'}
        </div>
        <div className="text-[10px] text-faint mt-0.5">
          {message.mediaSize ? readableSize(message.mediaSize) : ''}
          {message.mediaSize ? ' · ' : ''}
          <Time ts={message.createdAt} />
        </div>
      </div>
    </div>
  );
}

/**
 * Компактный аудио-bubble:
 * - Плеер занимает основную часть
 * - Время — справа от плеера, на одной с ним строке (как у текстовых сообщений)
 * - Высота bubble уменьшена за счёт убранной отдельной строки времени
 */
function AudioContent({ message }: { message: ListItem }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (message.mediaPath) {
      getMediaUri(message.mediaPath).then((u) => { if (!cancelled) setUri(u); });
    }
    return () => { cancelled = true; };
  }, [message.mediaPath]);

  return (
    <div className="flex items-end gap-2 min-h-[36px]">
      <div className="flex-1 min-w-0">
        {uri ? (
          <AudioPlayer
            src={uri}
            durationMs={message.mediaDuration ?? 0}
            waveform={message.mediaWaveform}
          />
        ) : (
          <div className="text-xs text-faint flex items-center h-9">Загрузка...</div>
        )}
      </div>
      <Time ts={message.createdAt} className="text-faint text-[10px] pb-0.5 flex-shrink-0" />
    </div>
  );
}

function Time({ ts, className = '' }: { ts: number; className?: string }) {
  return (
    <span className={['flex-shrink-0 select-none', className].join(' ')}>
      {new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
    </span>
  );
}
