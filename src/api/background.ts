import * as Tasks from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Secure from 'expo-secure-store';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import axios from 'axios';
import { apiClient } from './client';

const key = 'motoka_trip';
export const nativeTracking = Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient';
export const activeTrip = async () => Number(await Secure.getItemAsync(key));

export async function stopBackground() {
  if (!nativeTracking) return;
  await Secure.deleteItemAsync(key);
  if (await Location.hasStartedLocationUpdatesAsync(key)) await Location.stopLocationUpdatesAsync(key);
}

if (nativeTracking) Tasks.defineTask<{ locations: Location.LocationObject[] }>(key, async ({ data, error }) => {
  const id = await activeTrip();
  const token = await Secure.getItemAsync('auth_token');
  if (!id || !token || error) return stopBackground();
  const last = data?.locations?.[data.locations.length - 1];
  if (!last || Date.now() - last.timestamp > 60000) return;
  try {
    await axios.post(apiClient.defaults.baseURL + '/courses/' + id + '/positions', {
      latitude: last.coords.latitude, longitude: last.coords.longitude, precision_m: last.coords.accuracy,
    }, { timeout: 12000, headers: { Accept: 'application/json', Authorization: 'Bearer ' + token } });
  } catch (e) {
    if (axios.isAxiosError(e) && [401,403,404,409].includes(e.response?.status ?? 0)
        && await activeTrip() === id) await stopBackground();
  }
});

export async function startBackground(id: number) {
  if (!(await Location.requestForegroundPermissionsAsync()).granted ||
      !(await Location.requestBackgroundPermissionsAsync()).granted)
    throw new Error('Autorisez la localisation en arrière-plan dans les réglages.');
  const current = await activeTrip();
  if (current && current !== id) throw new Error('Arrêtez le suivi de la course #' + current + ' avant de continuer.');
  await Secure.setItemAsync(key, String(id));
  try {
    await Location.startLocationUpdatesAsync(key, {
      accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 0,
      showsBackgroundLocationIndicator: true, pausesUpdatesAutomatically: false,
      foregroundService: { notificationTitle: 'Motoka · Course #' + id,
        notificationBody: 'Partage GPS actif. Ouvrez la fiche pour arrêter.', killServiceOnDestroy: true },
    });
  } catch (error) {
    await stopBackground();
    throw error;
  }
}
