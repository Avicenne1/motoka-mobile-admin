import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const key = 'auth_token';
const legacy = [key, 'user_data', 'auth-storage'];

export async function getAuthToken() {
  const saved = await SecureStore.getItemAsync(key);
  const token = saved ?? await AsyncStorage.getItem(key);
  if (token && !saved) await SecureStore.setItemAsync(key, token);
  await AsyncStorage.multiRemove(legacy);
  return token;
}

export const saveAuthToken = (token: string) => SecureStore.setItemAsync(key, token);
export async function clearAuthData() {
  await Promise.all([SecureStore.deleteItemAsync(key), AsyncStorage.multiRemove(legacy)]);
}
