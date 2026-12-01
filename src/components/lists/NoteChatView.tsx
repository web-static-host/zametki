import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, MoreVertical, Send, Plus, Share2, Trash2, Copy, X,
  Pencil, CheckCircle2, MessageSquarePlus, Mic, Camera as CameraIcon,
  Image as ImageIcon, File as FileIcon, Trash, Check, Search,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { VoiceRecorder } from 'capacitor-voice-recorder';
import { FileOpener } from '@capacitor-community/file-opener';
import { Keyboard } from '@capacitor/keyboard';
import { useListsStore } from '@/stores/listsStore';
import { haptic } from '@/lib/haptics';
import { ListIconView } from '@/lib/list-icon-view';
import { useListBackgroundStyle } from '@/lib/use-list-background';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListSettingsSheet } from './ListSettingsSheet';
import { MessageBubble } from './MessageBubble';
import { ImageViewer } from './ImageViewer';
import { PaperPlane } from '@/components/ui/PaperPlane';
import {
  saveBase64AsFile, saveBlobAsFile, getMediaUri, getNativeUri, extFromMime,
} from '@/lib/media-storage';
import { getImageFormatPref, setImageFormatPref } from '@/lib/note-prefs';
import { uid } from '@/lib/uid';
import type { List, ListItem, MessageType } from '@/types';

interface Props {
  list: List;
  onClose: () => void;
}

const PREVIEW_LIMIT = 80;
const MIN_RECORDING_MS = 300;
const SWIPE_CANCEL_PX = 80;
const WAVEFORM_BARS = 40;

function makePreviewForMessage(
  item: Pick<ListItem, 'name' | 'messageType' | 'mediaName'>,
): string | undefined {
  const type = item.messageType ?? 'text';
  if (type === 'image') return '📷 Фото';
  if (type === 'audio') return '🎤 Голосовое сообщение';
  if (type === 'file') return `📎 ${item.mediaName ?? 'Файл'}`;
  const cleaned = (item.name ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.length > PREVIEW_LIMIT ? cleaned.slice(0, PREVIEW_LIMIT) + '…' : cleaned;
}

interface PopupState { msg: ListItem; x: number; y: number; above: boolean; }
interface AttachAnchor { x: number; y: number; }
interface PendingImage {
  base64: string; ext: string; mime: string; width: number; height: number;
}

function getImageDimensions(base64: string, mime: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = `data:${mime};base64,${base64}`;
  });
}

/**
 * Downsample массива значений 0..1 до N элементов, беря максимум в каждом блоке.
 * Используется чтобы из ~100-200 точек уровня (60 fps × длительность) получить
 * 40 столбиков waveform для отрисовки.
 */
function downsampleWaveform(data: number[], targetSize: number): number[] {
  if (data.length === 0) return [];
  if (data.length <= targetSize) {
    // Дополняем нулями справа чтобы длина совпала
    return [...data, ...Array(targetSize - data.length).fill(0)];
  }
  const blockSize = data.length / targetSize;
  const result: number[] = [];
  for (let i = 0; i < targetSize; i++) {
    const start = Math.floor(i * blockSize);
    const end = Math.floor((i + 1) * blockSize);
    let max = 0;
    for (let j = start; j < end; j++) if (data[j] > max) max = data[j];
    result.push(max);
  }
  return result;
}

/**
 * Хук: вешает native non-passive `pointerdown` слушатель с preventDefault.
 *
 * Почему: React `onPointerDown` на Android Chrome может быть зарегистрирован
 * как passive event listener — это часть спецификации для производительности
 * скролла. Passive listener ИГНОРИРУЕТ preventDefault.
 *
 * Native listener через addEventListener({ passive: false }) гарантирует
 * non-passive поведение и реально отменяет focus shift на этой кнопке.
 * Это единственный способ удержать клавиатуру открытой при тапе на любую
 * не-input кнопку в Android WebView.
 */
function useNoFocusSteal(ref: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = (e: PointerEvent) => { e.preventDefault(); };
    el.addEventListener('pointerdown', handler, { passive: false });
    return () => el.removeEventListener('pointerdown', handler);
  }, [ref]);
}

function KeepFocusButton({
  onClick, children, className = '', ariaLabel,
}: {
  onClick: () => void; children: React.ReactNode;
  className?: string; ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useNoFocusSteal(ref);
  return (
    <div
      ref={ref} role="button" aria-label={ariaLabel} tabIndex={-1}
      onClick={onClick}
      className={['cursor-pointer select-none', className].join(' ')}
      style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {children}
    </div>
  );
}

export function NoteChatView({ list, onClose }: Props) {
  const backgroundStyle = useListBackgroundStyle(list);
  const messages = useListsStore((s) =>
    s.items.filter((i) => i.listId === list.id).sort((a, b) => a.createdAt - b.createdAt)
  );
  const addItem = useListsStore((s) => s.addItem);
  const updateItem = useListsStore((s) => s.updateItem);
  const deleteItem = useListsStore((s) => s.deleteItem);
  const deleteList = useListsStore((s) => s.deleteList);
  const updateList = useListsStore((s) => s.updateList);
  const clearAll = useListsStore((s) => s.clearAll);

  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [popup, setPopup] = useState<PopupState | null>(null);
  const [attachAnchor, setAttachAnchor] = useState<AttachAnchor | null>(null);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [rememberImageChoice, setRememberImageChoice] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDeleteList, setConfirmDeleteList] = useState(false);
  const [confirmDeleteMessages, setConfirmDeleteMessages] = useState(false);
  const [imageViewerSrc, setImageViewerSrc] = useState<string | null>(null);

  // ===== Запись голосового =====
  const recordingActiveRef = useRef(false);
  const recordingStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const recordingCancellingRef = useRef(false);
  const waveformDataRef = useRef<number[]>([]);

  const [recordingState, setRecordingState] = useState<{ startedAt: number } | null>(null);
  const [recordingMs, setRecordingMs] = useState(0);
  const [swipeDx, setSwipeDx] = useState(0);
  const [cancellingUi, setCancellingUi] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const visualStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const visualRafRef = useRef<number | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastMessageCountRef = useRef(messages.length);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const micButtonRef = useRef<HTMLDivElement>(null);
  useNoFocusSteal(micButtonRef);
  const attachButtonRef = useRef<HTMLDivElement>(null);
  const wasInputFocused = useRef(false);

  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const q = searchQuery.toLowerCase();
    return messages.filter((m) =>
      m.name?.toLowerCase().includes(q) || m.mediaName?.toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  const grouped = useMemo(() => groupByDay(filteredMessages), [filteredMessages]);

  // Native non-passive preventDefault на кнопке микрофона и attach
  useNoFocusSteal(micButtonRef);
  useNoFocusSteal(attachButtonRef);

  const captureFocus = () => {
    wasInputFocused.current = document.activeElement === inputRef.current;
  };
  const restoreFocusIfNeeded = () => {
    if (wasInputFocused.current) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  // Мгновенно прокрутить контейнер в самый низ.
  const scrollToBottom = (smooth = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: (smooth ? 'smooth' : 'instant') as ScrollBehavior,
    });
  };

  // Слушаем появление клавиатуры, чтобы прокрутить чат
  useEffect(() => {
    let active = true;
    const subShow = Keyboard.addListener('keyboardWillShow', () => {
      if (!active) return;
      // Во время анимации открытия клавиатуры (0.15с) прокручиваем список
      const interval = setInterval(() => scrollToBottom(false), 30);
      setTimeout(() => clearInterval(interval), 200);
    });
    return () => {
      active = false;
      subShow.then(s => s.remove()).catch(()=>{});
    };
  }, []);

  // Новое сообщение появилось — плавно вниз.
  useEffect(() => {
    if (messages.length > lastMessageCountRef.current) {
      scrollToBottom(true);
    }
    lastMessageCountRef.current = messages.length;
  }, [messages.length]);

  // При открытии чата — прокрутить в самый низ. Проблема в том, что аудио/фото
  // догружают высоту АСИНХРОННО уже после первого рендера, и низ съезжает.
  // Решение: ResizeObserver на внутреннем контенте — он сработает каждый раз
  // когда суммарная высота сообщений изменится (загрузилось фото, аудио и т.д.),
  // и мы доскроллим вниз. Активен первые 1.5 сек после открытия — этого хватает
  // на загрузку всех медиа, дальше отключается чтобы не мешать ручному скроллу.
  useEffect(() => {
    scrollToBottom(false);
    const inner = scrollContainerRef.current?.firstElementChild;
    if (!inner) return;
    const ro = new ResizeObserver(() => scrollToBottom(false));
    ro.observe(inner);
    const stop = setTimeout(() => ro.disconnect(), 1500);
    return () => { ro.disconnect(); clearTimeout(stop); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Window pointer listeners для recording — ловим pointer события всем экраном
  useEffect(() => {
    if (!recordingState) {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      setRecordingMs(0);
      return;
    }

    setRecordingMs(Date.now() - recordingState.startedAt);
    recordingTimerRef.current = setInterval(() => {
      setRecordingMs(Date.now() - recordingState.startedAt);
    }, 100);

    const onWindowMove = (e: PointerEvent) => {
      if (!recordingStartPosRef.current) return;
      const dx = recordingStartPosRef.current.x - e.clientX; // влево = положительный
      const clamped = Math.max(0, dx);
      setSwipeDx(clamped);
      const newCancelling = clamped > SWIPE_CANCEL_PX;
      if (newCancelling !== recordingCancellingRef.current) {
        recordingCancellingRef.current = newCancelling;
        setCancellingUi(newCancelling);
        if (newCancelling) haptic.light();
      }
    };
    const onWindowUp = () => finishMicRecording(recordingCancellingRef.current);
    const onWindowCancel = () => finishMicRecording(true);

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowCancel);
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowCancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingState?.startedAt]);

  // Visualization + waveform сбор
  const startMicVisualization = async (): Promise<void> => {
    waveformDataRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      visualStreamRef.current = stream;
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new Ctx();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) sum += buffer[i];
        const avg = sum / buffer.length;
        const level = Math.min(1, avg / 80);
        setMicLevel(level);
        waveformDataRef.current.push(level);
        visualRafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      console.warn('[chat] mic visualization unavailable (fallback to pulse)', err);
      setMicLevel(0);
    }
  };

  const stopMicVisualization = () => {
    if (visualRafRef.current !== null) {
      cancelAnimationFrame(visualRafRef.current);
      visualRafRef.current = null;
    }
    visualStreamRef.current?.getTracks().forEach((t) => t.stop());
    visualStreamRef.current = null;
    audioContextRef.current?.close().catch(() => {});
    audioContextRef.current = null;
    setMicLevel(0);
  };

  const onTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  };

  const sendMediaMessage = async (params: {
    name: string; type: MessageType; mediaPath: string;
    mediaMime?: string; mediaName?: string; mediaSize?: number;
    mediaDuration?: number; mediaWidth?: number; mediaHeight?: number;
    mediaCompact?: boolean; mediaWaveform?: number[];
  }) => {
    const item = await addItem(list.id, params.name, {
      messageType: params.type, mediaPath: params.mediaPath,
      mediaMime: params.mediaMime, mediaName: params.mediaName,
      mediaSize: params.mediaSize, mediaDuration: params.mediaDuration,
      mediaWidth: params.mediaWidth, mediaHeight: params.mediaHeight,
      mediaCompact: params.mediaCompact, mediaWaveform: params.mediaWaveform,
    });
    if (list.noteShowPreview) {
      updateList(list.id, { notePreview: makePreviewForMessage(item) });
    }
  };

  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    haptic.light();
    if (editingId) {
      await updateItem(editingId, { name: trimmed });
      setEditingId(null);
    } else {
      const item = await addItem(list.id, trimmed);
      if (list.noteShowPreview) {
        updateList(list.id, { notePreview: makePreviewForMessage(item) });
      }
    }
    setText('');
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.focus();
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setText('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    restoreFocusIfNeeded();
  };

  const openAttachMenu = (e: React.PointerEvent | React.MouseEvent) => {
    captureFocus();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    haptic.light();
    setAttachAnchor({ x: rect.left, y: rect.top - 6 });
  };
  const closeAttachMenu = () => { setAttachAnchor(null); restoreFocusIfNeeded(); };

  const handleCameraResult = async (base64: string, format: string) => {
    const normalized = (format || 'jpg').toLowerCase();
    const mime = normalized === 'jpg' || normalized === 'jpeg' ? 'image/jpeg' : `image/${normalized}`;
    const dim = await getImageDimensions(base64, mime);

    const pref = getImageFormatPref();
    if (pref !== 'ask') {
      try {
        const itemId = uid();
        const path = await saveBase64AsFile(list.id, itemId, base64, normalized);
        await sendMediaMessage({
          name: '', type: 'image', mediaPath: path, mediaMime: mime,
          mediaWidth: dim.width || undefined, mediaHeight: dim.height || undefined,
          mediaCompact: pref === 'compact',
        });
      } catch { /* */ }
      return;
    }
    setRememberImageChoice(false);
    setPendingImage({ base64, ext: normalized, mime, width: dim.width, height: dim.height });
  };

  const onAttachCamera = async () => {
    closeAttachMenu();
    try {
      const photo = await Camera.getPhoto({
        source: CameraSource.Camera, resultType: CameraResultType.Base64,
        quality: 70, allowEditing: false, correctOrientation: true,
      });
      if (!photo.base64String) return;
      await handleCameraResult(photo.base64String, photo.format ?? 'jpg');
    } catch { /* */ }
  };

  const onAttachGallery = async () => {
    closeAttachMenu();
    try {
      const photo = await Camera.getPhoto({
        source: CameraSource.Photos, resultType: CameraResultType.Base64,
        quality: 70, allowEditing: false, correctOrientation: true,
      });
      if (!photo.base64String) return;
      await handleCameraResult(photo.base64String, photo.format ?? 'jpg');
    } catch { /* */ }
  };

  const sendPendingImage = async (compact: boolean) => {
    if (!pendingImage) return;
    haptic.light();
    try {
      const itemId = uid();
      const path = await saveBase64AsFile(list.id, itemId, pendingImage.base64, pendingImage.ext);
      await sendMediaMessage({
        name: '', type: 'image', mediaPath: path, mediaMime: pendingImage.mime,
        mediaWidth: pendingImage.width || undefined, mediaHeight: pendingImage.height || undefined,
        mediaCompact: compact,
      });
      if (rememberImageChoice) setImageFormatPref(compact ? 'compact' : 'full');
    } catch { /* */ }
    setPendingImage(null);
    setRememberImageChoice(false);
  };

  const onAttachFile = () => { closeAttachMenu(); fileInputRef.current?.click(); };

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const itemId = uid();
      const ext = file.name.includes('.') ? file.name.split('.').pop()! : extFromMime(file.type);
      const path = await saveBlobAsFile(list.id, itemId, file, ext);
      await sendMediaMessage({
        name: file.name, type: 'file', mediaPath: path,
        mediaMime: file.type || 'application/octet-stream',
        mediaName: file.name, mediaSize: file.size,
      });
    } catch { /* */ }
  };

  // ===== Голосовое =====
  const startMicRecording = async (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (recordingActiveRef.current) return;
    recordingActiveRef.current = true;
    recordingCancellingRef.current = false;
    recordingStartPosRef.current = { x: e.clientX, y: e.clientY };
    setSwipeDx(0);
    setCancellingUi(false);

    try {
      const has = await VoiceRecorder.hasAudioRecordingPermission();
      if (!has.value) {
        const req = await VoiceRecorder.requestAudioRecordingPermission();
        if (!req.value) {
          console.warn('[chat] mic permission denied');
          recordingActiveRef.current = false;
          recordingStartPosRef.current = null;
          return;
        }
      }
    } catch (err) {
      console.error('[chat] mic permission check failed', err);
      recordingActiveRef.current = false;
      recordingStartPosRef.current = null;
      return;
    }

    if (!recordingActiveRef.current) return;

    try {
      await VoiceRecorder.startRecording();
    } catch (err) {
      console.error('[chat] mic start failed', err);
      recordingActiveRef.current = false;
      recordingStartPosRef.current = null;
      return;
    }

    if (!recordingActiveRef.current) {
      try { await VoiceRecorder.stopRecording(); } catch { /* */ }
      return;
    }

    haptic.medium();
    setRecordingState({ startedAt: Date.now() });
    startMicVisualization();
  };

  const finishMicRecording = async (cancel: boolean) => {
    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;

    const wasShowingUI = recordingState !== null;
    const rawWaveform = waveformDataRef.current;
    waveformDataRef.current = [];

    setRecordingState(null);
    recordingStartPosRef.current = null;
    recordingCancellingRef.current = false;
    setSwipeDx(0);
    setCancellingUi(false);
    stopMicVisualization();

    if (!wasShowingUI) {
      try { await VoiceRecorder.stopRecording(); } catch { /* */ }
      return;
    }

    let result;
    try {
      result = await VoiceRecorder.stopRecording();
    } catch (err) {
      console.error('[chat] mic stop failed', err);
      return;
    }

    if (cancel) { haptic.medium(); return; }

    const value = result?.value;
    const duration = value?.msDuration ?? 0;
    if (!value?.recordDataBase64 || duration < MIN_RECORDING_MS) return;

    haptic.light();
    try {
      const itemId = uid();
      const mime = value.mimeType || 'audio/aac';
      const ext = extFromMime(mime);
      const path = await saveBase64AsFile(list.id, itemId, value.recordDataBase64, ext);

      // Downsample waveform до фиксированного числа баров для отрисовки.
      // Если visualization была недоступна — массив пустой, downsample вернёт []
      // и в bubble отрисуется обычная progress-bar вместо waveform.
      const waveform = rawWaveform.length > 0
        ? downsampleWaveform(rawWaveform, WAVEFORM_BARS)
        : undefined;

      await sendMediaMessage({
        name: '', type: 'audio', mediaPath: path,
        mediaMime: mime, mediaDuration: duration,
        mediaWaveform: waveform,
      });
    } catch (err) {
      console.error('[chat] mic save failed', err);
    }
  };

  // На unmount — гарантированно остановить запись
  useEffect(() => {
    return () => {
      if (recordingActiveRef.current) finishMicRecording(true);
      stopMicVisualization();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closePopup = () => { setPopup(null); restoreFocusIfNeeded(); };
  const openPopupAt = (msg: ListItem, rect: DOMRect) => {
    const above = rect.top > 80;
    setPopup({
      msg, x: rect.left + rect.width / 2,
      y: above ? rect.top - 6 : rect.bottom + 6, above,
    });
  };

  const onMessageTap = (msg: ListItem, rect: DOMRect) => {
    if (selectionMode) { toggleSelection(msg.id); return; }
    const type = msg.messageType ?? 'text';
    if (type === 'image' && msg.mediaPath) {
      captureFocus(); haptic.light();
      getMediaUri(msg.mediaPath).then(setImageViewerSrc);
      return;
    }
    if (type === 'file' && msg.mediaPath) {
      captureFocus(); haptic.light(); openFileInSystem(msg);
      return;
    }
    if (type === 'audio') return;
    captureFocus(); haptic.light();
    openPopupAt(msg, rect);
  };

  const onMessageLongPress = (msg: ListItem) => {
    captureFocus(); haptic.medium();
    setSelectionMode(true);
    setSelectedIds(new Set([msg.id]));
    setPopup(null);
  };

  const toggleSelection = (id: string) => {
    haptic.light();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      if (next.size === 0) setSelectionMode(false);
      return next;
    });
  };

  const exitSelection = () => {
    setSelectionMode(false); setSelectedIds(new Set());
    restoreFocusIfNeeded();
  };

  const popupCopy = async () => {
    if (!popup) return;
    try { await navigator.clipboard.writeText(popup.msg.name); haptic.light(); } catch { /* */ }
    closePopup();
  };

  const popupEdit = () => {
    if (!popup) return;
    haptic.light();
    setEditingId(popup.msg.id);
    setText(popup.msg.name);
    setPopup(null);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.style.height = 'auto';
        inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 140) + 'px';
      }
    });
  };

  const popupDelete = async () => {
    if (!popup) return;
    haptic.medium();
    const id = popup.msg.id;
    setPopup(null);
    await deleteItem(id);
    if (editingId === id) { setEditingId(null); setText(''); }
    if (list.noteShowPreview) {
      const remaining = messages.filter((m) => m.id !== id);
      const last = remaining[remaining.length - 1];
      updateList(list.id, { notePreview: last ? makePreviewForMessage(last) : undefined });
    }
    restoreFocusIfNeeded();
  };

  const copySelected = async () => {
    const ordered = messages.filter((m) => selectedIds.has(m.id));
    const text = ordered.filter((m) => (m.messageType ?? 'text') === 'text')
      .map((m) => m.name).join('\n\n');
    if (text) { try { await navigator.clipboard.writeText(text); } catch { /* */ } }
    haptic.light(); exitSelection();
  };

  const deleteSelected = async () => {
    haptic.medium();
    const ids = Array.from(selectedIds);
    for (const id of ids) await deleteItem(id);
    if (list.noteShowPreview) {
      const remaining = messages.filter((m) => !selectedIds.has(m.id));
      const last = remaining[remaining.length - 1];
      updateList(list.id, { notePreview: last ? makePreviewForMessage(last) : undefined });
    }
    exitSelection();
  };

  const openFileInSystem = async (msg: ListItem) => {
    if (!msg.mediaPath) return;
    try {
      const nativeUri = await getNativeUri(msg.mediaPath);
      await FileOpener.open({ filePath: nativeUri, contentType: msg.mediaMime ?? 'application/octet-stream' });
    } catch { /* */ }
  };

  const shareChat = async () => {
    haptic.light();
    const allText = messages.filter((m) => (m.messageType ?? 'text') === 'text')
      .map((m) => `[${formatTime(m.createdAt)}] ${m.name}`).join('\n');
    try {
      await Share.share({ title: list.name, text: `📒 ${list.name}\n\n${allText}`, dialogTitle: 'Поделиться заметкой' });
    } catch { /* */ }
    setMenuOpen(false);
    restoreFocusIfNeeded();
  };

  const handleDeleteList = async () => {
    haptic.medium();
    await deleteList(list.id);
    setConfirmDeleteList(false);
    onClose();
  };

  const handleClearAll = async () => {
    haptic.medium();
    await clearAll(list.id);
    if (list.noteShowPreview && list.notePreview) {
      updateList(list.id, { notePreview: undefined });
    }
    setConfirmDeleteMessages(false);
    restoreFocusIfNeeded();
  };

  const showSendButton = text.trim().length > 0 || editingId !== null;
  const isRecording = recordingState !== null;

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col"
      style={{
        ...backgroundStyle,
        // Возвращаем paddingBottom — он компенсирует клавиатуру через --kb-h,
        // который теперь обновляется через @capacitor/keyboard events
        // (см. App.tsx). Это надёжнее resize:native в overlay-режиме статусбара.
        paddingBottom: 'var(--kb-h, 0px)',
        transition: 'padding-bottom 0.15s ease-out',
      }}
    >
      {selectionMode ? (
        <SelectionHeader count={selectedIds.size} onExit={exitSelection}
          onCopy={copySelected} onDelete={deleteSelected} />
      ) : (
        <header className="safe-top px-3 pt-3 pb-2 flex items-center gap-2 flex-shrink-0 min-h-[56px]">
          <HeaderButton onClick={() => {
            if (searchMode) { setSearchMode(false); setSearchQuery(''); }
            else { haptic.light(); onClose(); }
          }} ariaLabel="Назад">
            <ArrowLeft size={20} />
          </HeaderButton>
          
          {searchMode ? (
            <div className="flex-1 flex items-center bg-black/5 dark:bg-white/5 rounded-full px-3 py-1.5 min-w-0">
              <input
                type="text" autoFocus
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск..."
                className="flex-1 bg-transparent text-primary text-sm outline-none min-w-0"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="text-faint p-1 -mr-1">
                  <X size={16} />
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 flex items-center gap-2 min-w-0">
                <ListIconView icon={list.icon} preset={list.preset} size={36} />
                <h1 className="text-lg font-bold text-primary truncate">{list.name}</h1>
              </div>
              <HeaderButton onClick={() => { captureFocus(); haptic.light(); setSearchMode(true); }} ariaLabel="Поиск">
                <Search size={20} />
              </HeaderButton>
              <HeaderButton onClick={() => { captureFocus(); haptic.light(); setMenuOpen(true); }} ariaLabel="Меню">
                <MoreVertical size={20} />
              </HeaderButton>
            </>
          )}
        </header>
      )}

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 pt-2 pb-1">
        <div className="min-h-full flex flex-col justify-end">
          {messages.length === 0 ? (
            <EmptyState />
          ) : (
            grouped.map(({ date, items }) => (
              <div key={date}>
                <div className="flex justify-center my-3">
                  <span className="text-xs list-chip px-3 py-1 rounded-full">{date}</span>
                </div>
                {items.map((msg) => (
                  <MessageBubble key={msg.id} message={msg}
                    selected={selectedIds.has(msg.id)} selectionMode={selectionMode}
                    onTap={(rect) => onMessageTap(msg, rect)}
                    onLongPress={() => onMessageLongPress(msg)} />
                ))}
              </div>
            ))
          )}
          <div ref={scrollEndRef} />
        </div>
      </div>

      {editingId && (
        <div className="px-3 pb-1 flex-shrink-0">
          <div className="list-card rounded-2xl px-3 py-2 flex items-center gap-2">
            <Pencil size={14} className="text-sky-500 flex-shrink-0" />
            <span className="text-xs text-primary flex-1">Редактирование сообщения</span>
            <KeepFocusButton onClick={cancelEdit} ariaLabel="Отменить"
              className="w-6 h-6 rounded-full flex items-center justify-center text-faint">
              <X size={14} />
            </KeepFocusButton>
          </div>
        </div>
      )}

      <div
        className="px-3 pb-3 pt-1 flex-shrink-0 relative"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {isRecording && (
          <RecordingBar
            ms={recordingMs}
            cancelling={cancellingUi}
            micLevel={micLevel}
            swipeDx={swipeDx}
          />
        )}
        <div className={[
          "rounded-[22px] flex items-center gap-1.5 p-0.5 list-input",
          isRecording ? "absolute opacity-0 pointer-events-none -z-10" : ""
        ].join(' ')}>
          <div
            ref={attachButtonRef}
            role="button" tabIndex={-1} aria-label="Прикрепить"
            onClick={(e) => openAttachMenu(e)}
            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-faint cursor-pointer select-none"
            style={{ userSelect: 'none', background: 'var(--bg-elevated)' }}
          >
            <Plus size={20} strokeWidth={2.4} />
          </div>
          <textarea
            ref={inputRef} value={text} onChange={onTextChange}
            placeholder={editingId ? 'Измените сообщение...' : 'Сообщение...'}
            rows={1}
            className="flex-1 min-w-0 bg-transparent pl-0 pr-2 py-1.5 text-primary text-sm outline-none resize-none placeholder:text-faint"
            style={{ maxHeight: 140, lineHeight: '1.4' }}
          />
          {showSendButton ? (
            <KeepFocusButton onClick={send} ariaLabel={editingId ? 'Сохранить' : 'Отправить'}
              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-sky-400 to-blue-600 text-white">
              {editingId ? <CheckCircle2 size={18} strokeWidth={2.4} /> : <PaperPlane size={18} strokeWidth={2.4} className="-rotate-45 mt-[3px] -ml-[1px]" />}
            </KeepFocusButton>
          ) : (
            <div
              ref={micButtonRef}
              role="button" tabIndex={-1} aria-label="Удерживайте для записи"
              onPointerDown={startMicRecording}
              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-faint cursor-pointer select-none"
              style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
            >
              <Mic size={18} strokeWidth={2.2} />
            </div>
          )}
        </div>
      </div>

      {popup && (
        <>
          <div className="fixed inset-0 z-40"
            onPointerDown={(e) => { e.preventDefault(); closePopup(); }} aria-hidden />
          <div className="fixed z-50"
            style={{ left: popup.x, top: popup.y,
              transform: popup.above ? 'translate(-50%, -100%)' : 'translate(-50%, 0%)' }}
            onPointerDown={(e) => e.stopPropagation()}>
            <div className="glass rounded-2xl flex gap-1 p-1.5 shadow-2xl">
              <PopupIconButton onClick={popupEdit} Icon={Pencil} label="Изменить" />
              <PopupIconButton onClick={popupCopy} Icon={Copy} label="Копир." />
              <PopupIconButton onClick={popupDelete} Icon={Trash2} label="Удалить" destructive />
            </div>
          </div>
        </>
      )}

      {attachAnchor && (
        <>
          <div className="fixed inset-0 z-40"
            onPointerDown={(e) => { e.preventDefault(); closeAttachMenu(); }} aria-hidden />
          <div className="fixed z-50"
            style={{ left: attachAnchor.x, top: attachAnchor.y, transform: 'translate(0, -100%)' }}
            onPointerDown={(e) => e.stopPropagation()}>
            <div className="glass rounded-2xl flex flex-col gap-1 p-1.5 shadow-2xl w-max min-w-[140px]">
              <AttachPopupItem onClick={onAttachCamera} Icon={CameraIcon}>Камера</AttachPopupItem>
              <AttachPopupItem onClick={onAttachGallery} Icon={ImageIcon}>Галерея</AttachPopupItem>
              <AttachPopupItem onClick={onAttachFile} Icon={FileIcon}>Файл</AttachPopupItem>
            </div>
          </div>
        </>
      )}

      <Sheet open={pendingImage !== null}
        onClose={() => { setPendingImage(null); setRememberImageChoice(false); }}
        title="Как отправить фото?">
        <div className="space-y-3 pb-2">
          {pendingImage && (
            <div className="rounded-2xl overflow-hidden flex justify-center" style={{ background: 'var(--bg-elevated)' }}>
              <img src={`data:${pendingImage.mime};base64,${pendingImage.base64}`} alt=""
                className="max-h-[180px] object-contain" />
            </div>
          )}
          <button type="button" onClick={() => setRememberImageChoice(!rememberImageChoice)}
            className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left">
            <div className={[
              'w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors',
              rememberImageChoice ? 'bg-gradient-to-br from-sky-400 to-blue-600 border-transparent' : 'border-faint',
            ].join(' ')}>
              {rememberImageChoice && <Check size={12} className="text-white" strokeWidth={3} />}
            </div>
            <span className="text-sm text-primary">Запомнить и больше не спрашивать</span>
          </button>
          <AttachPopupItem onClick={() => sendPendingImage(false)} Icon={ImageIcon}>
            Полностью
            <div className="text-xs text-faint font-normal mt-0.5">Фото видно целиком</div>
          </AttachPopupItem>
          <AttachPopupItem onClick={() => sendPendingImage(true)} Icon={ImageIcon}>
            Компактно
            <div className="text-xs text-faint font-normal mt-0.5">Маленький квадратик 120×120</div>
          </AttachPopupItem>
        </div>
      </Sheet>

      <Sheet open={menuOpen} onClose={() => { setMenuOpen(false); restoreFocusIfNeeded(); }} title="Действия">
        <div className="space-y-2">
          <MenuButton onClick={shareChat} Icon={Share2}>Поделиться всеми сообщениями</MenuButton>
          <MenuButton onClick={() => { setSettingsOpen(true); setMenuOpen(false); }} Icon={MoreVertical}>Настройки заметки</MenuButton>
          <MenuButton onClick={() => { setConfirmDeleteMessages(true); setMenuOpen(false); }} Icon={MessageSquarePlus} destructive>Очистить все сообщения</MenuButton>
          <MenuButton onClick={() => { setConfirmDeleteList(true); setMenuOpen(false); }} Icon={Trash2} destructive>Удалить заметку</MenuButton>
        </div>
      </Sheet>

      <input ref={fileInputRef} type="file" className="hidden" onChange={onFileSelected} />

      <ListSettingsSheet open={settingsOpen}
        onClose={() => { setSettingsOpen(false); restoreFocusIfNeeded(); }}
        list={list} onDeleted={onClose} />

      <ConfirmSheet open={confirmDeleteList} title="Удалить заметку?"
        description={`«${list.name}» и все её сообщения будут удалены безвозвратно.`}
        confirmLabel="Удалить" destructive
        onConfirm={handleDeleteList} onCancel={() => setConfirmDeleteList(false)} />

      <ConfirmSheet open={confirmDeleteMessages} title="Очистить все сообщения?"
        description="Все сообщения в этой заметке будут удалены безвозвратно. Сама заметка останется."
        confirmLabel="Очистить" destructive
        onConfirm={handleClearAll} onCancel={() => setConfirmDeleteMessages(false)} />

      {imageViewerSrc && (
        <ImageViewer src={imageViewerSrc} onClose={() => { setImageViewerSrc(null); restoreFocusIfNeeded(); }} />
      )}
    </div>
  );
}

// ===== UI компоненты =====

function HeaderButton({
  onClick, children, ariaLabel,
}: { onClick: () => void; children: React.ReactNode; ariaLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useNoFocusSteal(ref);
  return (
    <div ref={ref} role="button" tabIndex={-1} aria-label={ariaLabel}
      onClick={onClick}
      className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary cursor-pointer select-none">
      {children}
    </div>
  );
}

function AttachPopupItem({ onClick, Icon, children }: {
  onClick: () => void; Icon: typeof CameraIcon; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useNoFocusSteal(ref);
  return (
    <div ref={ref} role="button" tabIndex={-1} onClick={onClick}
      className="w-full rounded-xl p-2 flex items-center gap-3 text-left cursor-pointer select-none"
      style={{ userSelect: 'none' }}>
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center flex-shrink-0">
        <Icon size={20} />
      </div>
      <div className="text-sm font-semibold text-primary flex-1 min-w-0">{children}</div>
    </div>
  );
}

function PopupIconButton({ Icon, label, onClick, destructive = false }: {
  Icon: typeof Pencil; label: string; onClick: () => void; destructive?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useNoFocusSteal(ref);
  return (
    <div ref={ref} role="button" tabIndex={-1} onClick={onClick}
      className={['flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl min-w-[64px] cursor-pointer select-none',
        destructive ? 'text-red-500' : 'text-primary'].join(' ')}
      style={{ userSelect: 'none' }}>
      <Icon size={18} strokeWidth={2.2} />
      <span className="text-[10px] font-semibold">{label}</span>
    </div>
  );
}

/**
 * Бар записи в стиле Telegram:
 * - Слева: красная точка-индикатор, реагирующая на громкость (или pulse если visualization недоступна) + время
 * - Центр: подсказка «← Сдвиньте для отмены» (исчезает при свайпе)
 * - Справа: круглая кнопка mic, которая физически едет за пальцем влево.
 *   При достижении порога — фон становится красным и иконка меняется на корзину.
 * - Когда mic поехал, под ним проступает корзина-намёк на отмену.
 */
function RecordingBar({ ms, cancelling, micLevel, swipeDx }: {
  ms: number; cancelling: boolean; micLevel: number; swipeDx: number;
}) {
  const seconds = Math.floor(ms / 1000);
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  const noLiveSignal = micLevel < 0.02;

  // Микрофон следует за пальцем (чтобы он был под ним без отставания)
  const micTranslate = -swipeDx;
  // Прозрачность подсказки уменьшается по свайпу
  const hintOpacity = Math.max(0, 1 - swipeDx / SWIPE_CANCEL_PX);

  return (
    <div className="glass rounded-3xl flex items-center gap-2 p-1.5 relative overflow-hidden">
      <div className="flex items-center gap-2 flex-shrink-0 px-2">
        <span className="w-3 h-3 rounded-full bg-red-500"
          style={{
            transform: `scale(${1 + micLevel * 1.2})`,
            transition: 'transform 0.08s ease-out',
            animation: noLiveSignal ? 'pulse 1s ease-in-out infinite' : 'none',
          }} />
        <span className="text-sm font-mono font-bold text-primary">{m}:{s}</span>
      </div>

      <div className="flex-1 text-center relative h-9 flex items-center justify-center">
        {cancelling ? (
          <span className="text-sm text-red-500 font-semibold">Отпустите для отмены</span>
        ) : (
          <span className="text-xs text-faint flex items-center gap-1"
            style={{ opacity: hintOpacity, transition: 'opacity 0.1s' }}>
            <span style={{ display: 'inline-block', transform: 'translateX(-2px)' }}>‹</span>
            Сдвиньте для отмены
          </span>
        )}
      </div>

      {/* Корзина-намёк, появляется при свайпе */}
      <div
        className="absolute right-3 w-9 h-9 rounded-full flex items-center justify-center text-red-500"
        style={{
          opacity: Math.min(1, swipeDx / 40),
          background: 'rgba(239, 68, 68, 0.15)',
        }}
      >
        <Trash size={16} />
      </div>

      {/* Кнопка mic — едет за пальцем */}
      <div
        className={[
          'relative w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0',
          cancelling ? 'bg-red-500 text-white' : 'bg-gradient-to-br from-sky-400 to-blue-600 text-white',
        ].join(' ')}
        style={{
          transform: `translateX(${micTranslate}px) scale(${1 + micLevel * 0.3})`,
          transition: 'transform 0.05s ease-out, background 0.15s',
          zIndex: 2,
        }}
      >
        {cancelling ? <Trash size={16} /> : <Mic size={18} />}
      </div>
    </div>
  );
}

function SelectionHeader({ count, onExit, onCopy, onDelete }: {
  count: number; onExit: () => void; onCopy: () => void; onDelete: () => void;
}) {
  return (
    <header className="safe-top px-3 pt-3 pb-2 flex items-center gap-2 flex-shrink-0">
      <KeepFocusButton onClick={onExit} ariaLabel="Отменить"
        className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary">
        <X size={20} />
      </KeepFocusButton>
      <div className="flex-1 text-sm font-bold text-primary">Выбрано: {count}</div>
      <KeepFocusButton onClick={onCopy} ariaLabel="Копировать"
        className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary">
        <Copy size={18} />
      </KeepFocusButton>
      <KeepFocusButton onClick={onDelete} ariaLabel="Удалить"
        className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-red-500">
        <Trash2 size={18} />
      </KeepFocusButton>
    </header>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center text-center py-8 px-6">
      <div className="text-sm font-semibold text-primary mb-1">Пока ничего нет</div>
      <div className="text-xs text-faint leading-snug max-w-[240px]">
        Напиши себе первое сообщение — мысль, идею, что угодно
      </div>
    </div>
  );
}

function MenuButton({ onClick, Icon, children, destructive = false }: {
  onClick: () => void; Icon: typeof Share2; children: React.ReactNode; destructive?: boolean;
}) {
  return (
    <button type="button" onClick={onClick}
      className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left">
      <Icon size={18} className={destructive ? 'text-red-500' : 'text-primary'} />
      <span className={['text-sm font-semibold', destructive ? 'text-red-500' : 'text-primary'].join(' ')}>
        {children}
      </span>
    </button>
  );
}

function groupByDay(items: ListItem[]): Array<{ date: string; items: ListItem[] }> {
  const groups = new Map<string, { date: string; items: ListItem[] }>();
  for (const item of items) {
    const key = dayKeyOf(item.createdAt);
    if (!groups.has(key)) groups.set(key, { date: formatDayLabel(item.createdAt), items: [] });
    groups.get(key)!.items.push(item);
  }
  return Array.from(groups.values());
}

function dayKeyOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(ts: number): string {
  const date = new Date(ts);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, today)) return 'Сегодня';
  if (sameDay(date, yesterday)) return 'Вчера';
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
