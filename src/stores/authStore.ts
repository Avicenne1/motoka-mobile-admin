import { connect, disconnect, restoreBook, unavailable, useJournal } from '../offline/journal';
import { create } from 'zustand';
import axios from 'axios';
import type { User, RoleEnum } from '../types/models';
import { authApi, type AgencyRegistration } from '../api/auth';
import { apiClient, setBearer } from '../api/client';
import { clearAuthData, getAuthToken, saveAuthToken } from '../utils/tokenManager';
import { handleApiError } from '../utils/apiError';

interface AuthState {
  user: User | null;
  role: RoleEnum | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  restoring: boolean;
  restoreError: string | null;
  error: string | null;
  register: (data: AgencyRegistration) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => Promise<void>;
  restoreSession: () => Promise<void>;
  clearError: () => void;
}

const empty = { user: null, role: null, token: null, isAuthenticated: false, error: null };
function session(user: User, token: string) {
  if (!token || !user?.id || !user.role_enum) throw new Error('Réponse de connexion incomplète.');
  return { user, role: user.role_enum, token, isAuthenticated: true };
}

export const useAuthStore = create<AuthState>((set, get) => {
  const authenticate = async (request: () => Promise<{ user: User; token: string }>) => {
    if (get().isLoading) return;
    set({ isLoading: true, error: null });
    try {
      const { user, token } = await request();
      const account = session(user, token);
      await saveAuthToken(token);
      setBearer(token);
      await connect(account.user, token).catch(() => useJournal.setState({ issue: 'Stockage hors connexion indisponible.' }));
      set(account);
    } catch (error) {
      set({ error: handleApiError(error) });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  };
  return {
    ...empty, isLoading: false, restoring: true, restoreError: null,
    clearError: () => set({ error: null }),
    login: (email, password) => authenticate(() => authApi.login({ email, password })),
    register: data => authenticate(() => authApi.register(data)),
    restoreSession: async () => {
      if (get().isLoading) return;
      set({ restoring: true, isLoading: true, restoreError: null });
      try {
        const token = await getAuthToken();
        if (!token) return;
        const account = session(await authApi.me(token), token);
        setBearer(token);
        await connect(account.user, token).catch(() => useJournal.setState({ issue: 'Stockage hors connexion indisponible.' }));
        set(account);
      } catch (error) {
        if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
          await get().clearSession();
        } else {
          if (unavailable(error)) {
            const token = await getAuthToken().catch(() => null);
            if (token) await restoreBook(token).catch(() => {});
          }
          set({ restoreError: handleApiError(error) });
        }
      } finally {
        set({ restoring: false, isLoading: false });
      }
    },
    clearSession: async () => {
      setBearer(null);
      set({ ...empty, restoreError: null, isLoading: true });
      try {
        await Promise.all([clearAuthData(), disconnect()]);
        await import('../api/background').then(m => m.stopBackground()).catch(() => {});
      } catch {
        set({ error: 'Impossible de supprimer la session enregistrée.' });
      } finally {
        set({ isLoading: false });
      }
    },
    logout: async () => {
      if (get().isLoading) return;
      set({ isLoading: true });
      try {
        await authApi.logout();
      } catch {
        // La déconnexion locale reste possible hors connexion.
      } finally {
        await get().clearSession();
      }
    },
  };
});

apiClient.interceptors.response.use(undefined, async error => {
  const { token, clearSession } = useAuthStore.getState();
  if (token && error.response?.status === 401 && error.config?.url !== '/logout'
      && error.config?.headers?.Authorization === 'Bearer ' + token) {
    await clearSession();
  }
  throw error;
});
