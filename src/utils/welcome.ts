import AsyncStorage from '@react-native-async-storage/async-storage';

const key = 'motoka.welcome.seen';

export async function finishWelcome() {
  // A storage failure must never prevent access to login.
  try { await AsyncStorage.setItem(key, '1'); } catch {}
}

export async function shouldWelcome(authenticated: boolean) {
  if (authenticated) {
    await finishWelcome();
    return false;
  }
  try { return (await AsyncStorage.getItem(key)) !== '1'; }
  catch { return false; }
}
