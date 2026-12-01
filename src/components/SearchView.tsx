import { useState } from 'react';
import { Search, ArrowLeft, X } from 'lucide-react';
import { useListsStore } from '@/stores/listsStore';
import { ListIconView } from '@/lib/list-icon-view';
import { PresetIcon } from '@/lib/preset-icons';
import { haptic } from '@/lib/haptics';

interface Props {
  onClose: () => void;
  onOpenList: (id: string) => void;
}

export function SearchView({ onClose, onOpenList }: Props) {
  const [query, setQuery] = useState('');
  const search = useListsStore((s) => s.search);

  const results = search(query);
  const hasResults = results.lists.length > 0 || results.items.length > 0;

  return (
    <div className="absolute inset-0 z-30 flex flex-col" style={{ background: 'var(--bg-base)' }}>
      <header className="safe-top px-3 pt-3 pb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => { haptic.light(); onClose(); }}
          className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Назад"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1 glass rounded-2xl flex items-center gap-2 px-3">
          <Search size={18} className="text-faint" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Найти список или пункт..."
            autoFocus
            className="flex-1 bg-transparent py-2 text-primary outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-faint"
              aria-label="Очистить"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {!query.trim() ? (
          <p className="text-center text-faint text-sm py-12">
            Введите название списка или пункта
          </p>
        ) : !hasResults ? (
          <p className="text-center text-faint text-sm py-12">Ничего не найдено</p>
        ) : (
          <div className="space-y-4 mt-2">
            {results.lists.length > 0 && (
              <section>
                <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
                  Списки · {results.lists.length}
                </h2>
                <div className="space-y-2">
                  {results.lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => { haptic.light(); onOpenList(l.id); }}
                      className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
                    >
                      <ListIconView icon={l.icon} preset={l.preset} size={40} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-primary truncate">{l.name}</div>
                      </div>
                      <PresetIcon preset={l.preset} size={16} />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {results.items.length > 0 && (
              <section>
                <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
                  Пункты · {results.items.length}
                </h2>
                <div className="space-y-2">
                  {results.items.map(({ item, list }) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { haptic.light(); onOpenList(list.id); }}
                      className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
                    >
                      <ListIconView icon={list.icon} preset={list.preset} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-primary truncate">{item.name}</div>
                        <div className="text-xs text-faint truncate">в списке «{list.name}»</div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
