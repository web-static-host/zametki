import { useRemoteConfigStore } from '@/stores/remoteConfigStore';
import type { AdSlotId } from '@/lib/remote-config';

interface Props {
  slotId: AdSlotId;
  className?: string;
}

export function AdSlot({ slotId, className }: Props) {
  const config = useRemoteConfigStore((s) => s.config);
  if (!config.ads.enabled) return null;
  const slot = config.ads.slots[slotId];
  if (!slot?.enabled) return null;

  return (
    <div
      className={[
        'w-full rounded-2xl border border-dashed border-teal-400/25',
        'flex items-center justify-center text-xs text-faint py-5',
        className ?? '',
      ].join(' ')}
      style={{ background: 'rgba(45, 212, 191, 0.06)' }}
    >
      Реклама
    </div>
  );
}
