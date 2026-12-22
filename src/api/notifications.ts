import { apiClient } from './client';
import type { Notification, PaginatedResponse } from '../types/models';

export const notificationsApi = {
  async getAll(page = 1, unread = false, type?: Notification['type']) {
    return (await apiClient.get<PaginatedResponse<Notification>>('/notifications', {
      params: { page, type, non_lues: unread ? 1 : 0 },
    })).data;
  },
  async count() {
    return (await apiClient.get<{ non_lues: number }>('/notifications/compteur')).data.non_lues;
  },
  async markAsRead(id: number) {
    await apiClient.post('/notifications/marquer-lue/' + id);
  },
  async markAll(jusqua: number) {
    await apiClient.post('/notifications/tout-lire', { jusqua });
  },
};
