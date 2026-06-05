// src/api/notifications.ts
import { apiClient, handleApiError } from './client';
import { Notification } from '../types/models';
import { AxiosError } from 'axios';

export const notificationsApi = {
  getAll: async (): Promise<Notification[]> => {
    try {
      const response = await apiClient.get<{ data: Notification[] }>('/notifications');
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  markAsRead: async (id: number): Promise<void> => {
    try {
      await apiClient.post(`/notifications/marquer-lue/${id}`);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
};