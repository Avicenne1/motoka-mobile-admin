import {createContext,useContext,useMemo} from 'react';
import {accent} from './brandColors';
export type Identity = {presentation_publique?:string;logo_public?:boolean;Idagence:number;nom:string;couleur_primaire:string;logo:string|null;version:string};
export const BrandContext=createContext<Identity|undefined>(undefined);
export const useBrand=()=>useContext(BrandContext);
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
    textMuted: '#596C84',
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
    textMuted: '#9BADCA',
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
        const next = get().isDark ? 'light' : 'dark';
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
  const hex=useBrand()?.couleur_primaire;
  return useMemo(()=>themeFor(isDark,hex),[isDark,hex]);
};

export function themeFor(dark:boolean,hex?:string) {
  const base=dark?colors.dark:colors.light;
  return hex ? {...base,...accent(hex,dark)} : base;
}
