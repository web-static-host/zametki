import { create } from 'zustand';
import { DEFAULT_CONFIG, fetchRemoteConfig, type RemoteConfig } from '@/lib/remote-config';

interface RemoteConfigStore {
  config: RemoteConfig;
  loaded: boolean;
  load: () => Promise<void>;
}

export const useRemoteConfigStore = create<RemoteConfigStore>((set) => ({
  config: DEFAULT_CONFIG,
  loaded: false,
  load: async () => {
    const config = await fetchRemoteConfig();
    set({ config, loaded: true });
  },
}));
