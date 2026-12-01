import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Download,
  Info,
  Moon,
  Send,
  Smartphone,
  Star,
  Sun,
  Upload,
} from 'lucide-react';
import { useSettingsStore } from '@/stores/settingsStore';
import { useListsStore } from '@/stores/listsStore';
import { Toggle } from '@/components/ui/Toggle';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { haptic } from '@/lib/haptics';
import { restoreBackupFromFile, saveBackupLocally, shareBackupFile } from '@/lib/backup';
import { requestReviewManual } from '@/lib/review';
import { DefaultCardStylesPicker } from '@/components/lists/BackgroundPicker';
import { APP_VERSION } from '@/lib/app-version';
import { DEFAULT_CARD_STYLES } from '@/lib/backgrounds';
import { CHANGELOG } from '@/lib/changelog';

export function SettingsScreen() {
  const theme = useSettingsStore((s) => s.theme);
  const vibrationEnabled = useSettingsStore((s) => s.vibrationEnabled);
  const defaultCardStyles = useSettingsStore((s) => s.defaultCardStyles ?? DEFAULT_CARD_STYLES);
  const update = useSettingsStore((s) => s.update);

  const [backupStatus, setBackupStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [backupBusy, setBackupBusy] = useState<'save' | 'share' | 'restore' | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const listsCount = useListsStore((s) => s.lists.length);
  const itemsCount = useListsStore((s) => s.items.length);
  const foldersCount = useListsStore((s) => s.folders.length);

  const setTheme = (t: 'system' | 'light' | 'dark') => {
    haptic.light();
    update({ theme: t });
  };

  const saveBackup = async () => {
    haptic.light();
    setBackupBusy('save');
    setBackupStatus(null);
    try {
      const saved = await saveBackupLocally();
      setBackupStatus({ type: 'ok', text: `Файл сохранен: ${saved.fileName}` });
    } catch {
      setBackupStatus({ type: 'error', text: 'Не получилось сохранить резервную копию' });
    } finally {
      setBackupBusy(null);
    }
  };

  const shareBackup = async () => {
    haptic.light();
    setBackupBusy('share');
    setBackupStatus(null);
    try {
      await shareBackupFile();
      setBackupStatus({ type: 'ok', text: 'Файл резервной копии готов к отправке' });
    } catch {
      setBackupStatus({ type: 'error', text: 'Не получилось отправить резервную копию' });
    } finally {
      setBackupBusy(null);
    }
  };

  const chooseRestoreFile = () => {
    haptic.light();
    setRestoreConfirmOpen(false);
    restoreInputRef.current?.click();
  };

  const restoreBackup = async (file?: File) => {
    if (!file) return;
    haptic.light();
    setBackupBusy('restore');
    setBackupStatus(null);
    try {
      const backup = await restoreBackupFromFile(file);
      setBackupStatus({
        type: 'ok',
        text: `Данные восстановлены: ${backup.data.lists.length} списков, ${backup.data.items.length} пунктов`,
      });
    } catch {
      setBackupStatus({ type: 'error', text: 'Не получилось восстановить данные из этого файла' });
    } finally {
      setBackupBusy(null);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <header className="px-4 py-3">
        <h1 className="text-2xl font-bold text-primary">Настройки</h1>
      </header>

      <div className="px-4 pb-4 space-y-4">
        <section>
          <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
            Внешний вид
          </h2>
          <div className="glass rounded-2xl p-1 grid grid-cols-3 gap-1">
            {[
              { id: 'system' as const, label: 'Системная', Icon: Smartphone },
              { id: 'light' as const, label: 'Светлая', Icon: Sun },
              { id: 'dark' as const, label: 'Темная', Icon: Moon },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={[
                  'relative flex flex-col items-center gap-1 py-2.5 rounded-xl transition-all',
                  theme === id ? 'text-primary' : 'text-faint',
                ].join(' ')}
              >
                {theme === id && (
                  <span
                    className="absolute inset-0 rounded-xl border border-teal-400/30"
                    style={{ background: 'var(--bg-active-tab)' }}
                    aria-hidden
                  />
                )}
                <Icon size={20} strokeWidth={theme === id ? 2.4 : 1.8} className="relative" />
                <span className="relative text-xs font-semibold">{label}</span>
              </button>
            ))}
          </div>

          <div className="mt-3 glass rounded-2xl p-3">
            <div className="text-sm font-semibold text-primary">Цвет пунктов по умолчанию</div>
            <div className="text-xs text-faint mt-0.5 mb-3">
              Для новых списков. В любом списке можно выбрать свой — в настройках списка, раздел «Тема»
            </div>
            <DefaultCardStylesPicker
              value={defaultCardStyles}
              onChange={(v) => update({ defaultCardStyles: v })}
            />
          </div>
        </section>

        <section>
          <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
            Поведение
          </h2>
          <div className="space-y-2">
            <div className="surface rounded-2xl px-4 py-3">
              <Toggle
                checked={vibrationEnabled}
                onChange={(v) => { haptic.light(); update({ vibrationEnabled: v }); }}
                label="Вибрация"
                description="Короткий отклик при нажатиях"
              />
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
            Резервная копия
          </h2>
          <div className="glass rounded-2xl p-3 space-y-3">
            <p className="text-sm text-faint">
              Сохраните JSON-файл на устройстве, отправьте его через системное меню или восстановите данные из сохраненной копии.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <BackupButton
                onClick={saveBackup}
                Icon={Download}
                disabled={backupBusy !== null}
              >
                {backupBusy === 'save' ? 'Сохранение...' : 'Сохранить файл'}
              </BackupButton>
              <BackupButton
                onClick={shareBackup}
                Icon={Send}
                disabled={backupBusy !== null}
              >
                {backupBusy === 'share' ? 'Подготовка...' : 'Отправить'}
              </BackupButton>
            </div>
            <BackupButton
              onClick={() => { haptic.medium(); setRestoreConfirmOpen(true); }}
              Icon={Upload}
              disabled={backupBusy !== null}
              variant="secondary"
            >
              {backupBusy === 'restore' ? 'Восстановление...' : 'Восстановить из файла'}
            </BackupButton>
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => restoreBackup(e.target.files?.[0])}
            />
            {backupStatus && (
              <div className={[
                'flex items-start gap-2 text-xs rounded-xl px-3 py-2',
                backupStatus.type === 'ok' ? 'text-teal-500 bg-teal-500/10' : 'text-rose-500 bg-rose-500/10',
              ].join(' ')}>
                {backupStatus.type === 'ok'
                  ? <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5" />
                  : <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />}
                <span>{backupStatus.text}</span>
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
            Статистика
          </h2>
          <div className="glass rounded-2xl p-3 space-y-1.5">
            <Row label="Папок" value={foldersCount} />
            <Row label="Списков" value={listsCount} />
            <Row label="Пунктов" value={itemsCount} />
          </div>
        </section>

        <section>
          <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
            О приложении
          </h2>
          <button
            type="button"
            onClick={() => { haptic.light(); setAboutOpen(true); }}
            className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center flex-shrink-0">
              <Info size={20} strokeWidth={2.2} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-primary">О приложении</div>
              <div className="text-xs text-faint mt-0.5">Версия, обновления и связь с разработчиком</div>
            </div>
            <ChevronRight size={18} className="text-faint flex-shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => { haptic.light(); requestReviewManual(); }}
            className="mt-2 w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-600 text-white flex items-center justify-center flex-shrink-0">
              <Star size={20} strokeWidth={2.2} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-primary">Оценить приложение</div>
              <div className="text-xs text-faint mt-0.5">Оценка в RuStore помогает приложению развиваться</div>
            </div>
            <ChevronRight size={18} className="text-faint flex-shrink-0" />
          </button>
        </section>
      </div>

      <Sheet open={aboutOpen} onClose={() => setAboutOpen(false)} title="О приложении">
        <div className="space-y-3 text-sm text-faint leading-relaxed">
          <div className="space-y-1">
            <div className="text-base font-bold text-primary">Списки.Заметки</div>
            <div>Версия {APP_VERSION}</div>
          </div>

          <div className="space-y-1.5">
            <div className="text-sm font-bold text-primary">Что изменилось</div>
            <ul className="list-disc pl-5 space-y-1">
              {CHANGELOG[0].items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => { haptic.light(); setVersionHistoryOpen(true); }}
            className="w-full surface rounded-xl px-3 py-3 flex items-center justify-between gap-3 text-left"
          >
            <span className="font-semibold text-primary">История версий</span>
            <ChevronRight size={18} className="text-faint flex-shrink-0" />
          </button>

          <div className="rounded-xl px-3 py-2 bg-teal-500/10 border border-teal-400/30">
            Обновления невозможны без вашей поддержки. Чтобы приложение развивалось, поставьте отзыв,
            порекомендуйте его друзьям, а если возникли трудности или проблемы, можно связаться с разработчиком:
            {' '}
            <a href="mailto:almos.app@yandex.com" className="font-semibold text-teal-500">
              almos.app@yandex.com
            </a>
          </div>
        </div>
      </Sheet>

      <Sheet open={versionHistoryOpen} onClose={() => setVersionHistoryOpen(false)} title="История версий">
        <div className="space-y-4 text-sm text-faint leading-relaxed">
          {CHANGELOG.map((e) => <VersionBlock key={e.version} version={e.version} items={e.items} />)}
        </div>
      </Sheet>

      <ConfirmSheet
        open={restoreConfirmOpen}
        title="Восстановить данные?"
        description="Текущие списки, папки, пункты и настройки будут заменены данными из файла резервной копии."
        confirmLabel="Выбрать файл"
        destructive
        onConfirm={chooseRestoreFile}
        onCancel={() => setRestoreConfirmOpen(false)}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-faint">{label}</span>
      <span className="text-primary font-semibold">{value}</span>
    </div>
  );
}

function VersionBlock({ version, items }: { version: string; items: string[] }) {
  return (
    <div className="space-y-1.5">
      <div className="text-sm font-bold text-primary">{version}</div>
      <ul className="list-disc pl-5 space-y-1">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function BackupButton({
  onClick,
  Icon,
  disabled,
  children,
  variant = 'primary',
}: {
  onClick: () => void;
  Icon: typeof Download;
  disabled?: boolean;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'min-h-12 rounded-2xl flex items-center justify-center gap-2 px-3 text-sm font-semibold shadow-card disabled:opacity-60 disabled:grayscale',
        variant === 'secondary'
          ? 'w-full text-primary bg-[var(--bg-active-tab)] border border-teal-400/30'
          : 'text-white bg-gradient-to-br from-teal-500 to-cyan-600',
      ].join(' ')}
    >
      <Icon size={18} strokeWidth={2.2} />
      <span className="leading-tight">{children}</span>
    </button>
  );
}
