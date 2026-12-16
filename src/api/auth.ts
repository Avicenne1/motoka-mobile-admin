import { apiClient } from './client';
import type { LoginRequest, LoginResponse, User } from '../types/models';

export const authApi = {
  async login(credentials: LoginRequest) {
    return (await apiClient.post<LoginResponse>('/login', credentials)).data;
  },
  async me(token: string) {
    return (await apiClient.get<User>('/me', {
      headers: { Authorization: 'Bearer ' + token },
    })).data;
  },
  async logout() {
    await apiClient.post('/logout');
  },
};
