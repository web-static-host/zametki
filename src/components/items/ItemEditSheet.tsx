import { useEffect, useState } from 'react';
import { Trash2, Copy } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { useListsStore } from '@/stores/listsStore';
import { parsePrice, formatPrice } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { List, ListItem } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  list: List;
  item: ListItem | null;
  onDuplicate: () => void;
}

export function ItemEditSheet({ open, onClose, list, item, onDuplicate }: Props) {
  const updateItem = useListsStore((s) => s.updateItem);
  const deleteItem = useListsStore((s) => s.deleteItem);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [link, setLink] = useState('');
  const [comment, setComment] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setQuantity(item.quantity ?? '');
      setPriceStr(item.price !== undefined ? formatPrice(item.price).replace(' ₽', '').trim() : '');
      setLink(item.link ?? '');
      setComment(item.comment ?? '');
    }
  }, [item, open]);

  if (!item) return null;

  const cfg = list.preset === 'travel'
    ? { ...list.config, showPrice: false, showTotalSum: false, showLink: false }
    : list.config;
  const canShowLink = list.preset !== 'quick' && cfg.showLink;

  const save = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    haptic.medium();
    const price = parsePrice(priceStr);
    await updateItem(item.id, {
      name: trimmedName,
      quantity: quantity.trim() || undefined,
      price,
      link: canShowLink ? link.trim() || undefined : undefined,
      comment: comment.trim() || undefined,
    });
    onClose();
  };

  const remove = async () => {
    haptic.medium();
    await deleteItem(item.id);
    setConfirmDelete(false);
    onClose();
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Пункт списка"
        headerAction={
          <button
            type="button"
            onClick={save}
            disabled={!name.trim()}
            className={[
              'px-3 py-1.5 rounded-xl text-sm font-bold text-white',
              name.trim() ? 'bg-gradient-to-br from-teal-500 to-cyan-600' : 'bg-faint/30',
            ].join(' ')}
          >
            Готово
          </button>
        }
      >
        <div className="space-y-3">
          <Field label="Название">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              maxLength={200}
              className="w-full glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
            />
          </Field>

          {cfg.showQuantity && (
            <Field label="Количество">
              <input
                type="text"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="2 пачки, 500 г, до краёв..."
                maxLength={40}
                className="w-full glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
              />
            </Field>
          )}

          {cfg.showPrice && (
            <Field label="Цена за позицию, ₽">
              <input
                type="text"
                inputMode="decimal"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder="160"
                className="w-full glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
              />
            </Field>
          )}

          {canShowLink && (
            <Field label="Ссылка">
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://..."
                className="w-full glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
              />
            </Field>
          )}

          {cfg.showComment && (
            <Field label="Комментарий">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Например: без лактозы, маленькая упаковка..."
                rows={3}
                maxLength={500}
                className="w-full glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none resize-none"
              />
            </Field>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => { haptic.light(); onDuplicate(); }}
              className="flex-1 glass rounded-2xl py-3 flex items-center justify-center gap-2 text-primary font-semibold"
            >
              <Copy size={16} />
              В другой список
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex-1 rounded-2xl py-3 flex items-center justify-center gap-2 text-white font-semibold bg-gradient-to-br from-red-500 to-red-600"
            >
              <Trash2 size={16} />
              Удалить
            </button>
          </div>
        </div>
      </Sheet>

      <ConfirmSheet
        open={confirmDelete}
        title="Удалить пункт?"
        description={`«${item.name}» будет удалён безвозвратно.`}
        confirmLabel="Удалить"
        destructive
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
        {label}
      </label>
      {children}
    </div>
  );
}
