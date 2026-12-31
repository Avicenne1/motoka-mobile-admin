import { useNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './src/navigation/AppNavigator';
import {AgencyProvider} from './src/components/AgencyBrand';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineHub } from './src/offline/OfflineHub';
import React, { useEffect } from 'react';
import { useColorScheme, ActivityIndicator, Button, StatusBar, Text, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppNavigator from './src/navigation/AppNavigator';
import { useThemeStore, useThemeColors } from './src/stores/themeStore';
import { useAuthStore } from './src/stores/authStore';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 300000, refetchOnWindowFocus: false } },
});

export default function App() {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const { isDark,theme:mode,setTheme } = useThemeStore();
  const scheme=useColorScheme();
  useEffect(()=>{
    if(mode==='system' && scheme && isDark!==(scheme==='dark')) setTheme('system');
  },[scheme,mode,isDark,setTheme]);
  const theme = useThemeColors();
  const { restoring, restoreError, restoreSession, clearSession } = useAuthStore();
  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (previous.token !== state.token) queryClient.clear();
    });
    void restoreSession();
    return unsubscribe;
  }, [restoreSession]);

  return (
    <SafeAreaProvider><QueryClientProvider client={queryClient}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <OfflineHub navigationRef={navigationRef}/>
      {restoring || restoreError ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: 32, gap: 16, backgroundColor: theme.background }}>
          {restoring ? <ActivityIndicator size="large" color={theme.primary} /> : <>
            <Text style={{ color: theme.text }}>{restoreError}</Text>
            <Button title="Réessayer" onPress={restoreSession} />
            <Button title="Oublier cette session" onPress={clearSession} />
          </>}
        </View>
      ) : <AgencyProvider><AppNavigator navigationRef={navigationRef} /></AgencyProvider>}
    </QueryClientProvider></SafeAreaProvider>
  );
}
