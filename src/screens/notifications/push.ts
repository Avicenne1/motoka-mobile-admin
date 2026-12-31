import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { notificationsApi } from '../../api/notifications';
import { useAuthStore } from '../../stores/authStore';

const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
export const unavailable = Platform.OS === 'web' || Constants.executionEnvironment === 'storeClient'
  ? 'Les notifications push nécessitent une version installée de Motoka. Les alertes internes restent disponibles ici.'
  : !projectId ? 'Ce build ne contient pas l’identifiant du projet Expo.' : '';
// Keep Expo Go usable without loading native push listeners.
const native: typeof import('expo-notifications') | null = unavailable ? null : require('expo-notifications');

if (native) native.setNotificationHandler({
  handleNotification: async notification => {
    const travel=notification.request.content.data?.traveller===true;
    return {shouldShowBanner:travel,shouldShowList:travel,shouldPlaySound:travel,shouldSetBadge:false};
  },
});

export async function enableDevice(prompt: boolean) {
  if (!native) throw new Error(unavailable);
  const session = useAuthStore.getState().token;
  if (Platform.OS === 'android') await native.setNotificationChannelAsync('motoka', {
    name: 'Motoka', importance: native.AndroidImportance.HIGH,
  });
  let permission = await native.getPermissionsAsync();
  if (!permission.granted && prompt && permission.canAskAgain) permission = await native.requestPermissionsAsync();
  if (!permission.granted) {
    if (!prompt && session && session === useAuthStore.getState().token) return notificationsApi.unregister();
    throw new Error('Autorisez les notifications Motoka dans les réglages du téléphone.');
  }
  const token = (await native.getExpoPushTokenAsync({ projectId })).data;
  if (!session || session !== useAuthStore.getState().token) throw new Error('Session modifiée.');
  return notificationsApi.register(token, Platform.OS);
}

export function usePushNavigation(ref: ReturnType<typeof useNavigationContainerRef<RootStackParamList>>) {
  const session = useAuthStore(s => s.token);
  const client = useQueryClient();
  useEffect(() => {
    if (!native || !session) return;
    const api = native;
    let disposed = false;
    let last = '';
    let pending = false;
    const refresh = () => client.invalidateQueries({ queryKey: ['notifications'] });
    const resume = async () => {
      if (pending || disposed) return;
      pending = true;
      try {
        const settings = await notificationsApi.settings();
        if (!disposed && settings.registered && session === useAuthStore.getState().token) {
          await enableDevice(false);
          await refresh();
        }
      } catch {
        // Retry on the next foreground transition. Internal alerts are independent.
      } finally { pending = false; }
    };
    function tap(response: import('expo-notifications').NotificationResponse | null) {
      if (!response || disposed || !ref.isReady() || session !== useAuthStore.getState().token) return;
      const { identifier, content } = response.notification.request;
      const id = Number(content.data?.notificationId);
      if (!Number.isSafeInteger(id) || id <= 0 || identifier === last) return;
      last = identifier;
      api.clearLastNotificationResponse();
      ref.navigate('Main', { screen: 'More', params: { screen: 'Notifications', initial: false, params: { openId: id, identifier } } });
    }
    const response = api.addNotificationResponseReceivedListener(tap);
    const received = api.addNotificationReceivedListener(() => { void refresh(); });
    const rotated = api.addPushTokenListener(() => { void resume(); });
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') void resume(); });
    const frame = requestAnimationFrame(() => tap(api.getLastNotificationResponse()));
    void resume();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      response.remove(); received.remove(); rotated.remove(); foreground.remove();
    };
  }, [session, client, ref]);
  return ref;
}
