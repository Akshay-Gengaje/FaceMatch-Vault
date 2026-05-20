import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type User } from '../lib/api';
import { clearTokens, setTokens } from '../lib/tokens';

interface AuthState {
  user:            User | null;
  isAuthenticated: boolean;
  hydrated:        boolean;

  setAuth:     (user: User, access: string, refresh: string) => Promise<void>;
  clearAuth:   () => Promise<void>;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user:            null,
      isAuthenticated: false,
      hydrated:        false,

      setAuth: async (user, access, refresh) => {
        await setTokens(access, refresh);
        set({ user, isAuthenticated: true });
      },

      clearAuth: async () => {
        await clearTokens();
        set({ user: null, isAuthenticated: false });
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name:    'fv-auth',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist the user object — tokens live in SecureStore
      partialize: (s) => ({ user: s.user, isAuthenticated: s.isAuthenticated }),
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    },
  ),
);
