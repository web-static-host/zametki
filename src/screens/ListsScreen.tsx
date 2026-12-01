import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Plus, Search, LayoutGrid, List as ListIcon, ArrowLeft, ListChecks, FolderOpen, Rows3, Rows2, StretchVertical } from 'lucide-react';
import type { CardSize, List } from '@/types';
import { useListsStore } from '@/stores/listsStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { haptic } from '@/lib/haptics';
import { pushBackHandler } from '@/lib/back-handler';
import { ListCard } from '@/components/lists/ListCard';
import { ListCardMenu } from '@/components/lists/ListCardMenu';
import { FolderCard } from '@/components/lists/FolderCard';
import { CreateListSheet } from '@/components/lists/CreateListSheet';
import { CreateFolderSheet } from '@/components/lists/CreateFolderSheet';
import { ListSettingsSheet } from '@/components/lists/ListSettingsSheet';
import { FolderSettingsSheet } from '@/components/lists/FolderSettingsSheet';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { AdSlot } from '@/components/ads/AdSlot';

interface Props {
  onOpenList: (id: string) => void;
  onOpenSearch: () => void;
  /** True когда ListsScreen реально на экране (сверху не открыт список / поиск).
   *  Если false — back-handler для выхода из папки НЕ регистрируется,
   *  чтобы он не «съел» событие, пока юзер закрывает overlay. */
  visible: boolean;
}

const NEXT_SIZE: Record<CardSize, CardSize> = {
  compact: 'standard',
  standard: 'large',
  large: 'compact',
};

const SIZE_ICON: Record<CardSize, typeof Rows3> = {
  compact: Rows3,
  standard: Rows2,
  large: StretchVertical,
};

type FabPosition = { x: number; y: number };

const FAB_POSITION_KEY = 'lists-fab-position-v2';
const FAB_SIZE = 56;
const FAB_MARGIN = 8;

function clampFabPosition(x: number, y: number): FabPosition {
  if (typeof window === 'undefined') return { x, y };
  return {
    x: Math.min(Math.max(x, FAB_MARGIN), window.innerWidth - FAB_SIZE - FAB_MARGIN),
    y: Math.min(Math.max(y, FAB_MARGIN), window.innerHeight - FAB_SIZE - FAB_MARGIN),
  };
}

function readFabPosition(): FabPosition | null {
  if (typeof window === 'undefined') return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(FAB_POSITION_KEY) || 'null') as Partial<FabPosition> | null;
    if (typeof parsed?.x !== 'number' || typeof parsed?.y !== 'number') return null;
    return clampFabPosition(parsed.x, parsed.y);
  } catch {
    return null;
  }
}

export function ListsScreen({ onOpenList, onOpenSearch, visible }: Props) {
  const loadAll = useListsStore((s) => s.loadAll);
  const initialized = useListsStore((s) => s.initialized);
  const folders = useListsStore((s) => s.folders);
  const lists = useListsStore((s) => s.lists);
  const toggleFavorite = useListsStore((s) => s.toggleFavorite);
  const deleteList = useListsStore((s) => s.deleteList);

  const viewMode = useSettingsStore((s) => s.catalogViewMode);
  const cardSize = useSettingsStore((s) => s.catalogCardSize);
  const updateSettings = useSettingsStore((s) => s.update);

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [createListOpen, setCreateListOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [menuList, setMenuList] = useState<List | null>(null);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [settingsList, setSettingsList] = useState<List | null>(null);
  const [confirmDeleteList, setConfirmDeleteList] = useState<List | null>(null);
  const [fabPosition, setFabPosition] = useState<FabPosition | null>(() => readFabPosition());
  const [isFabDragging, setIsFabDragging] = useState(false);
  const fabPositionRef = useRef<FabPosition | null>(fabPosition);
  const fabDraggingRef = useRef(false);
  const fabLongPressTimer = useRef<number | null>(null);
  const fabPointerOffset = useRef({ x: FAB_SIZE / 2, y: FAB_SIZE / 2 });
  const suppressFabClick = useRef(false);

  useEffect(() => {
    if (!initialized) loadAll();
  }, [initialized, loadAll]);

  useEffect(() => {
    fabPositionRef.current = fabPosition;
  }, [fabPosition]);

  // Системная кнопка «назад» / жест back внутри папки — выходим в родительскую.
  // КЛЮЧЕВОЕ условие — visible: пока сверху открыт список или поиск,
  // ListsScreen не претендует на back-event. Иначе первый back бы «съел»
  // событие на выход из папки невидимо для юзера, а второй закрывал бы overlay
  // — выглядело бы как «прыжок на два шага».
  useEffect(() => {
    if (currentFolderId === null || !visible) return;

    const unregister = pushBackHandler(() => {
      const folder = folders.find((f) => f.id === currentFolderId);
      setCurrentFolderId(folder?.parentFolderId ?? null);
      return true;
    });

    return unregister;
  }, [currentFolderId, folders, visible]);

  const currentFolder = currentFolderId ? folders.find((f) => f.id === currentFolderId) : null;
  const editingFolder = editingFolderId ? folders.find((f) => f.id === editingFolderId) : null;
  const visibleFolders = folders.filter((f) => f.parentFolderId === currentFolderId);
  const visibleLists = lists.filter((l) => l.folderId === currentFolderId);

  const isEmpty = initialized && visibleFolders.length === 0 && visibleLists.length === 0;

  const toggleView = () => {
    haptic.light();
    updateSettings({ catalogViewMode: viewMode === 'tiles' ? 'list' : 'tiles' });
  };

  const cycleSize = () => {
    haptic.light();
    updateSettings({ catalogCardSize: NEXT_SIZE[cardSize] });
  };

  const SizeIcon = SIZE_ICON[cardSize];
  const gapClass = cardSize === 'compact' ? 'gap-1.5' : cardSize === 'large' ? 'gap-3' : 'gap-2';
  const spaceClass = cardSize === 'compact' ? 'space-y-1.5' : cardSize === 'large' ? 'space-y-3' : 'space-y-2';
  const gridClass = viewMode === 'tiles'
    ? (cardSize === 'compact' ? `grid grid-cols-3 ${gapClass}` : `grid grid-cols-2 ${gapClass}`)
    : spaceClass;
  const fabStyle: CSSProperties = fabPosition
    ? { left: `${fabPosition.x}px`, top: `${fabPosition.y}px`, touchAction: 'none' }
    : { right: '1rem', bottom: 'calc(var(--bottom-nav-h, 80px) + 12px)', touchAction: 'none' };

  const clearFabLongPress = () => {
    if (fabLongPressTimer.current !== null) {
      window.clearTimeout(fabLongPressTimer.current);
      fabLongPressTimer.current = null;
    }
  };

  const handleFabPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    clearFabLongPress();
    fabLongPressTimer.current = window.setTimeout(() => {
      const rect = target.getBoundingClientRect();
      fabPointerOffset.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      const nextPosition = clampFabPosition(rect.left, rect.top);
      fabPositionRef.current = nextPosition;
      setFabPosition(nextPosition);
      fabDraggingRef.current = true;
      suppressFabClick.current = true;
      setIsFabDragging(true);
      haptic.medium();
    }, 420);
  };

  const handleFabPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!fabDraggingRef.current) return;
    event.preventDefault();
    const nextPosition = clampFabPosition(
      event.clientX - fabPointerOffset.current.x,
      event.clientY - fabPointerOffset.current.y,
    );
    fabPositionRef.current = nextPosition;
    setFabPosition(nextPosition);
  };

  const finishFabPointer = (event: ReactPointerEvent<HTMLButtonElement>) => {
    clearFabLongPress();
    if (fabDraggingRef.current && fabPositionRef.current) {
      window.localStorage.setItem(FAB_POSITION_KEY, JSON.stringify(fabPositionRef.current));
    }
    fabDraggingRef.current = false;
    setIsFabDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    window.setTimeout(() => {
      suppressFabClick.current = false;
    }, 0);
  };

  const openListMenu = (list: List, x: number, y: number) => {
    setMenuList(list);
    setMenuPos({ x, y });
  };

  const handleDeleteList = async () => {
    if (!confirmDeleteList) return;
    haptic.medium();
    await deleteList(confirmDeleteList.id);
    setConfirmDeleteList(null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <header className="px-4 py-3 flex items-center gap-2">
        {currentFolder ? (
          <>
            <button
              type="button"
              onClick={() => { haptic.light(); setCurrentFolderId(currentFolder.parentFolderId); }}
              className="w-9 h-9 rounded-2xl glass flex items-center justify-center text-primary"
              aria-label="Назад"
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-xl font-bold text-primary flex-1 truncate">{currentFolder.name}</h1>
          </>
        ) : (
          <h1 className="text-2xl font-bold text-primary flex-1">Все списки</h1>
        )}
        <button
          type="button"
          onClick={() => { haptic.light(); onOpenSearch(); }}
          className="w-9 h-9 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Поиск"
        >
          <Search size={18} />
        </button>
        <button
          type="button"
          onClick={cycleSize}
          className="w-9 h-9 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Размер карточек"
        >
          <SizeIcon size={18} />
        </button>
        <button
          type="button"
          onClick={toggleView}
          className="w-9 h-9 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Переключить вид"
        >
          {viewMode === 'tiles' ? <ListIcon size={18} /> : <LayoutGrid size={18} />}
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-24">
        <AdSlot slotId="lists_top" className="mb-2" />
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center px-6 text-center mt-16">
            <ListChecks size={48} strokeWidth={1.4} className="text-faint mb-3" />
            <p className="text-faint text-sm leading-relaxed">
              {currentFolder
                ? 'Папка пуста. Создайте список или вложенную папку.'
                : 'Пока пусто. Создайте первый список — быстрые покупки, что хочу купить, сборы или что-то своё.'}
            </p>
          </div>
        ) : (
          <div className={gridClass}>
            {visibleFolders.map((f) => (
              <FolderCard
                key={f.id}
                folder={f}
                viewMode={viewMode}
                size={cardSize}
                onOpen={() => setCurrentFolderId(f.id)}
                onEdit={() => setEditingFolderId(f.id)}
              />
            ))}
            {visibleLists.map((l) => (
              <ListCard
                key={l.id}
                list={l}
                viewMode={viewMode}
                size={cardSize}
                onOpen={() => onOpenList(l.id)}
                onLongPress={(x, y) => openListMenu(l, x, y)}
              />
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          if (suppressFabClick.current) return;
          haptic.medium();
          setCreateMenuOpen(true);
        }}
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={finishFabPointer}
        onPointerCancel={finishFabPointer}
        className={[
          'fixed z-10 w-14 h-14 rounded-2xl text-white shadow-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center select-none transition-transform',
          isFabDragging ? 'scale-105' : '',
        ].join(' ')}
        style={fabStyle}
        aria-label="Создать"
      >
        <Plus size={26} strokeWidth={2.4} />
      </button>

      <Sheet open={createMenuOpen} onClose={() => setCreateMenuOpen(false)} title="Что создать?">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => { setCreateMenuOpen(false); setCreateListOpen(true); }}
            className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
              <ListChecks size={20} color="white" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-primary">Список</div>
              <div className="text-xs text-faint">Покупки, сборы, заметки</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => { setCreateMenuOpen(false); setCreateFolderOpen(true); }}
            className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center">
              <FolderOpen size={20} color="white" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-primary">Папка</div>
              <div className="text-xs text-faint">Для группировки списков</div>
            </div>
          </button>
        </div>
      </Sheet>

      <CreateListSheet
        open={createListOpen}
        onClose={() => setCreateListOpen(false)}
        folderId={currentFolderId}
        onCreated={onOpenList}
      />

      <CreateFolderSheet
        open={createFolderOpen}
        onClose={() => setCreateFolderOpen(false)}
        parentFolderId={currentFolderId}
      />

      <FolderSettingsSheet
        open={!!editingFolder}
        onClose={() => setEditingFolderId(null)}
        folder={editingFolder ?? null}
      />

      {menuList && (
        <ListCardMenu
          list={menuList}
          x={menuPos.x}
          y={menuPos.y}
          onClose={() => setMenuList(null)}
          onToggleFavorite={() => toggleFavorite(menuList.id)}
          onSettings={() => setSettingsList(menuList)}
          onDelete={() => setConfirmDeleteList(menuList)}
        />
      )}

      <ListSettingsSheet
        open={settingsList !== null}
        onClose={() => setSettingsList(null)}
        list={settingsList}
        onDeleted={() => setSettingsList(null)}
      />

      <ConfirmSheet
        open={confirmDeleteList !== null}
        title="Удалить список?"
        description={confirmDeleteList
          ? `«${confirmDeleteList.name}» и все его пункты будут удалены безвозвратно.`
          : ''}
        confirmLabel="Удалить"
        destructive
        onConfirm={handleDeleteList}
        onCancel={() => setConfirmDeleteList(null)}
      />
    </div>
  );
}
