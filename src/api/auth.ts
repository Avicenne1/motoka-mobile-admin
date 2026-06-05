// src/api/auth.ts
import { apiClient } from './client';
import { handleApiError } from '../utils/apiError';
import { LoginRequest, LoginResponse } from '../types/models';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AxiosError } from 'axios';

export const authApi = {
  // 🔑 Connexion
  login: async (credentials: LoginRequest): Promise<LoginResponse> => {
    try {
      const response = await apiClient.post<LoginResponse>('/login', credentials);

      // Sauvegarde du token et des infos utilisateur
      if (response.data.token) {
        await AsyncStorage.setItem('auth_token', response.data.token);
      }
      if (response.data.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.data.user));
      }

      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  // 👤 Récupérer l'utilisateur connecté
  me: async (): Promise<LoginResponse['user']> => {
    try {
      const response = await apiClient.get('/me');
      await AsyncStorage.setItem('user_data', JSON.stringify(response.data));
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  // 🚪 Déconnexion
  logout: async (): Promise<void> => {
    try {
      await apiClient.post('/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user_data');
    }
  },
};
