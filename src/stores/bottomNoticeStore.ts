import { create } from 'zustand';

/**
 * Что сейчас показывается над нижним меню. Одновременно — только одно:
 * объявление из удалённого конфига (AnnouncementBanner) важнее плашек
 * «Обновление» / «Что нового» (BottomNotice).
 */
export type UpdateStatus = 'none' | 'available' | 'downloading' | 'downloaded';

interface BottomNoticeState {
  announcementVisible: boolean;
  /** Плашка BottomNotice сейчас на экране — окно оценки в этот запуск не показываем. */
  noticeVisible: boolean;
  update: {
    status: UpdateStatus;
    versionName?: string;
    whatsNew?: string;
  };
  set: (patch: Partial<Omit<BottomNoticeState, 'set'>>) => void;
}

export const useBottomNoticeStore = create<BottomNoticeState>()((set) => ({
  announcementVisible: false,
  noticeVisible: false,
  update: { status: 'none' },
  set: (patch) => set(patch),
}));
