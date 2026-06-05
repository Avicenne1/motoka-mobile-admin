// src/api/client.ts
import axios, { AxiosError } from 'axios';
import { getAuthToken, clearAuthData } from '../utils/tokenManager';

const API_BASE_URL = 'http://10.0.2.2:8000/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// 🔑 Intercepteur request → injecte le token si présent
apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 🚨 Intercepteur response → gère les erreurs globales
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      await clearAuthData();
      // ⚠️ Ici, on ne fait plus appel direct au store
      // Le store détectera l’absence de token lors de restoreSession
    }
    return Promise.reject(error);
  }
);

// 🎯 Gestion centralisée des erreurs API
export const handleApiError = (error: AxiosError): string => {
  if (error.response?.status === 422) {
    const data = error.response.data as { errors?: Record<string, string[]> };
    if (data.errors) {
      const firstError = Object.values(data.errors)[0];
      return firstError?.[0] || 'Erreur de validation';
    }
  }
  if (error.response?.status === 403) return 'Permission refusée';
  if (error.response?.status === 404) return 'Ressource non trouvée';
  return error.message || 'Une erreur est survenue';
};
