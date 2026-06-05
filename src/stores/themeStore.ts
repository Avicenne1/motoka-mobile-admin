// src/stores/themeStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeState {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

export const colors = {
  light: {
    primary: '#2563EB',
    primaryDark: '#1D4ED8',
    secondary: '#64748B',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceVariant: '#F1F5F9',
    text: '#0F172A',
    textSecondary: '#64748B',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    error: '#DC2626',
    success: '#16A34A',
    warning: '#CA8A04',
    info: '#0891B2',
    overlay: 'rgba(0,0,0,0.5)',
  },
  dark: {
    primary: '#3B82F6',
    primaryDark: '#2563EB',
    secondary: '#94A3B8',
    background: '#0F172A',
    surface: '#1E293B',
    surfaceVariant: '#334155',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    border: '#334155',
    error: '#EF4444',
    success: '#22C55E',
    warning: '#EAB308',
    info: '#06B6D4',
    overlay: 'rgba(0,0,0,0.7)',
  },
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      isDark: false,

      setTheme: (theme: ThemeMode) => {
        const systemColorScheme = Appearance.getColorScheme();
        const isDark =
          theme === 'dark' || (theme === 'system' && systemColorScheme === 'dark');
        set({ theme, isDark });
      },

      toggleTheme: () => {
        const current = get().theme;
        const next = current === 'light' ? 'dark' : 'light';
        set({ theme: next, isDark: next === 'dark' });
      },
    }),
    {
      name: 'theme-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

export const useThemeColors = () => {
  const { isDark } = useThemeStore();
  return isDark ? colors.dark : colors.light;
};
