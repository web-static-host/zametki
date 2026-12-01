import { useEffect } from 'react';

// Простой LIFO-стек обработчиков системной кнопки "Назад".
// Компоненты с открытыми модалками/редакторами регистрируют свой обработчик
// через useBackHandler, и он будет вызван при нажатии back ПЕРЕД глобальной
// логикой App.tsx. Обработчик должен вернуть true если событие "съел"
// (закрыл модалку и т.п.), и false если хочет пропустить дальше.

type BackHandler = () => boolean;

const stack: BackHandler[] = [];

export function pushBackHandler(handler: BackHandler) {
  stack.push(handler);
  return () => {
    const i = stack.lastIndexOf(handler);
    if (i >= 0) stack.splice(i, 1);
  };
}

// Возвращает true если кто-то из обработчиков "съел" событие.
export function consumeBack(): boolean {
  // Берём с конца — последний открытый слой первым закрывается.
  for (let i = stack.length - 1; i >= 0; i--) {
    const handler = stack[i];
    if (handler()) return true;
  }
  return false;
}

// Удобный хук для компонентов: пока active=true — обработчик в стеке.
export function useBackHandler(active: boolean, handler: BackHandler) {
  useEffect(() => {
    if (!active) return;
    const unregister = pushBackHandler(handler);
    return unregister;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
