import axios from 'axios';
import { handleApiError } from '../utils/apiError';
export { handleApiError };

export const apiClient = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8000/api',
  timeout: 30000,
  headers: { Accept: 'application/json' },
});

export function setBearer(token: string | null) {
  if (token) apiClient.defaults.headers.common.Authorization = 'Bearer ' + token;
  else delete apiClient.defaults.headers.common.Authorization;
}

apiClient.interceptors.response.use(undefined, error => {
  if (axios.isAxiosError(error)) error.message = handleApiError(error);
  return Promise.reject(error);
});
