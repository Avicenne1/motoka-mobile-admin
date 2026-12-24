import * as SecureStore from 'expo-secure-store';

// A new generation becomes visible only after all its parts are written.
type Header = { generation: string; parts: number };
async function header(key: string): Promise<Header | null> {
  const raw = await SecureStore.getItemAsync(key);
  return raw ? JSON.parse(raw) : null;
}

async function remove(key: string, h: Header) {
  for (let i = 0; i < h.parts; i++) await SecureStore.deleteItemAsync(key + '.' + h.generation + '.' + i);
}

export async function read<T>(key: string): Promise<T | null> {
  const h = await header(key);
  if (!h) return null;
  let raw = '';
  for (let i = 0; i < h.parts; i++) {
    const part = await SecureStore.getItemAsync(key + '.' + h.generation + '.' + i);
    if (part == null) throw new Error('Données locales incomplètes.');
    raw += part;
  }
  return JSON.parse(raw);
}

export async function write(key: string, value: unknown) {
  const previous = await header(key);
  const parts = JSON.stringify(value).match(/[\s\S]{1,450}/gu) ?? [];
  const generation = Date.now().toString(36) + Math.random().toString(36).slice(2);
  let count = 0;
  try {
    for (const part of parts) {
      await SecureStore.setItemAsync(key + '.' + generation + '.' + count, part);
      count++;
    }
    await SecureStore.setItemAsync(key, JSON.stringify({ generation, parts: count }));
  } catch (error) {
    await remove(key, { generation, parts: count }).catch(() => {});
    throw error;
  }
  if (previous) await remove(key, previous).catch(() => {});
}
