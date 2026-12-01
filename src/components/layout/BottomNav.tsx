import { useEffect, useRef } from 'react';
import { Star, ListChecks, Settings as SettingsIcon } from 'lucide-react';
import { haptic } from '@/lib/haptics';

export type Tab = 'favorites' | 'lists' | 'settings';

interface Props {
  current: Tab;
  onChange: (tab: Tab) => void;
}

const tabs: { id: Tab; label: string; icon: typeof Star }[] = [
  { id: 'favorites', label: 'Избранное', icon: Star },
  { id: 'lists', label: 'Все списки', icon: ListChecks },
  { id: 'settings', label: 'Настройки', icon: SettingsIcon },
];

export function BottomNav({ current, onChange }: Props) {
  const navRef = useRef<HTMLElement>(null);

  // Транслируем реальную высоту nav в CSS-переменную,
  // чтобы модалки и другие фиксированные элементы могли её учитывать.
  // ВАЖНО: считаем не offsetHeight (только сам элемент), а расстояние от верха
  // меню до низа окна. Тогда переменная покрывает И само меню, И зону под ним
  // (системная нав-панель + safe-area). Иначе модалки залезают под системную панель.
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const apply = () => {
      const rect = el.getBoundingClientRect();
      const fromTopOfNav = window.innerHeight - rect.top;
      document.documentElement.style.setProperty('--bottom-nav-h', `${fromTopOfNav}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    // Реагируем и на изменение размера окна (появление/скрытие системной нав-панели,
    // поворот экрана), и на скролл (на всякий случай).
    window.addEventListener('resize', apply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, []);

  return (
    <nav ref={navRef} className="relative z-20 px-2 nav-safe-bottom flex-shrink-0">
      <div className="glass rounded-2xl p-1 flex items-center justify-around">
        {tabs.map((tab) => {
          const isActive = current === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (current !== tab.id) {
                  haptic.light();
                  onChange(tab.id);
                }
              }}
              className={[
                // ВАЖНО: space-y-0.5 вместо gap-0.5 — flex gap не работает в Chrome < 84
                // (старые Android WebView). space-y-* использует margin и работает везде.
                'relative flex-1 flex flex-col items-center space-y-0.5 py-1.5 rounded-xl transition-all',
                isActive ? 'text-primary' : 'text-faint',
              ].join(' ')}
            >
              {isActive && (
                <span
                  className="absolute inset-0 rounded-xl border border-teal-400/30"
                  style={{ background: 'var(--bg-active-tab)' }}
                  aria-hidden
                />
              )}
              <span className="relative">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
              </span>
              <span className="relative text-[10px] font-semibold leading-none">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
