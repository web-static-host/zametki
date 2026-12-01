import { useState } from 'react';
import {
  Star, LayoutGrid, List as ListIcon,
  Rows3, Rows2, StretchVertical,
} from 'lucide-react';
import { useListsStore } from '@/stores/listsStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { haptic } from '@/lib/haptics';
import { ListCard } from '@/components/lists/ListCard';
import { ListCardMenu } from '@/components/lists/ListCardMenu';
import { ListSettingsSheet } from '@/components/lists/ListSettingsSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { AdSlot } from '@/components/ads/AdSlot';
import type { List, CardSize } from '@/types';

interface Props {
  onOpenList: (id: string) => void;
}

// Следующий размер в цикле compact → standard → large → compact
const NEXT_SIZE: Record<CardSize, CardSize> = {
  compact: 'standard',
  standard: 'large',
  large: 'compact',
};

// Иконка текущего размера для кнопки
const SIZE_ICON: Record<CardSize, typeof Rows3> = {
  compact: Rows3,
  standard: Rows2,
  large: StretchVertical,
};

export function FavoritesScreen({ onOpenList }: Props) {
  const favorites = useListsStore((s) => s.lists.filter((l) => l.isFavorite));
  const initialized = useListsStore((s) => s.initialized);
  const toggleFavorite = useListsStore((s) => s.toggleFavorite);
  const deleteList = useListsStore((s) => s.deleteList);
  const viewMode = useSettingsStore((s) => s.favoritesViewMode);
  const cardSize = useSettingsStore((s) => s.favoritesCardSize);
  const updateSettings = useSettingsStore((s) => s.update);

  const [menuList, setMenuList] = useState<List | null>(null);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [settingsList, setSettingsList] = useState<List | null>(null);
  const [confirmDeleteList, setConfirmDeleteList] = useState<List | null>(null);

  const toggleView = () => {
    haptic.light();
    updateSettings({ favoritesViewMode: viewMode === 'tiles' ? 'list' : 'tiles' });
  };

  const cycleSize = () => {
    haptic.light();
    updateSettings({ favoritesCardSize: NEXT_SIZE[cardSize] });
  };

  const openMenu = (list: List, x: number, y: number) => {
    setMenuList(list);
    setMenuPos({ x, y });
  };

  const handleDelete = async () => {
    if (!confirmDeleteList) return;
    haptic.medium();
    await deleteList(confirmDeleteList.id);
    setConfirmDeleteList(null);
  };

  // Отступ между карточками зависит от размера
  const gapClass = cardSize === 'compact' ? 'gap-1.5' : cardSize === 'large' ? 'gap-3' : 'gap-2';
  const spaceClass = cardSize === 'compact' ? 'space-y-1.5' : cardSize === 'large' ? 'space-y-3' : 'space-y-2';
  const gridClass = viewMode === 'tiles'
    ? (cardSize === 'compact' ? `grid grid-cols-3 ${gapClass}` : `grid grid-cols-2 ${gapClass}`)
    : spaceClass;

  const SizeIcon = SIZE_ICON[cardSize];

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <header className="px-4 py-3 flex items-center gap-2">
        <h1 className="text-2xl font-bold text-primary flex-1">Избранное</h1>
        {favorites.length > 0 && (
          <>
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
          </>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
        <AdSlot slotId="favorites_top" className="mb-2" />
        {!initialized && favorites.length === 0 ? null : favorites.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 text-center mt-16">
            <Star size={48} strokeWidth={1.4} className="text-faint mb-3" />
            <p className="text-faint text-sm leading-relaxed">
              Здесь появятся ваши избранные списки.
              <br />
              Чтобы добавить — зажмите плитку списка и выберите «В избранное».
            </p>
          </div>
        ) : (
          <div className={gridClass}>
            {favorites.map((l) => (
              <ListCard
                key={l.id}
                list={l}
                viewMode={viewMode}
                size={cardSize}
                hideStar
                onOpen={() => onOpenList(l.id)}
                onLongPress={(x, y) => openMenu(l, x, y)}
              />
            ))}
          </div>
        )}
      </div>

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
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteList(null)}
      />
    </div>
  );
}
