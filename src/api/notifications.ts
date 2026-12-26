import { resource } from './response';
import { apiClient } from './client';
import type { Notification, PaginatedResponse } from '../types/models';

export type Category = Notification['type'];
export type PushSettings = { registered: boolean; devices: number; disabled: Category[] };
const push = '/notifications/push';

export const notificationsApi = {
  async one(id: number) {
    return (await apiClient.get<Notification>('/notifications/' + id)).data;
  },
  async settings() {
    return (await apiClient.get<PushSettings>(push)).data;
  },
  async preferences(disabled: Category[]) {
    return (await apiClient.put<PushSettings>(push, { disabled })).data;
  },
  async register(token: string, platform: string) {
    return (await apiClient.put<PushSettings>(push + '/appareil', { token, platform })).data;
  },
  async unregister() {
    return (await apiClient.delete<PushSettings>(push + '/appareil')).data;
  },
  async getAll(page = 1, unread = false, type?: Category, q?: string) {
    return (await apiClient.get<PaginatedResponse<Notification>>('/notifications', {
      params: { page, type, q, non_lues: unread ? 1 : 0 },
    })).data;
  },
  async count() {
    let body: unknown = (await apiClient.get<unknown>('/notifications/compteur')).data;
    const invalid = new Error('Compteur de notifications indisponible.');
    if (typeof body === 'string') {
      try { body = JSON.parse(body.replace(/^\uFEFF/, '').trim()); }
      catch { throw invalid; }
    }
    const record = resource(body);
    if (!record || typeof record !== 'object' || !('non_lues' in record)) throw invalid;
    const raw = record.non_lues;
    const count = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) throw invalid;
    return count;
  },
  async markAsRead(id: number) {
    await apiClient.post('/notifications/marquer-lue/' + id);
  },
  async markSelection(jusqua: number, type?: Category, q?: string) {
    await apiClient.post('/notifications/lire-selection', { jusqua, type, q });
  },
  async markAll(jusqua: number) {
    await apiClient.post('/notifications/tout-lire', { jusqua });
  },
};
