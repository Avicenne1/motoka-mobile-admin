import { apiClient } from './client';
import type { LoginRequest, LoginResponse, User, Abonnement } from '../types/models';

export type AgencyRegistration = {
  agence_nom: string; agence_email: string; agence_telephone: string; agence_adresse: string;
  admin_name: string; admin_email: string; admin_telephone: string; admin_password: string; code: string;
};
export type Starter = Pick<Abonnement, 'nomAgence' | 'prix_mensuel' | 'prix_annuel' | 'devise' | 'max_succursales' | 'max_vehicules' | 'max_utilisateurs'>;

export const authApi = {
  async requestCode(admin_email: string) {
    return (await apiClient.post<{ plan: Starter }>('/register-agence/code', { admin_email })).data.plan;
  },
  async register(input: AgencyRegistration) {
    const { admin, token } = (await apiClient.post<{ admin: User; token: string }>('/register-agence', input)).data;
    return { user: admin, token };
  },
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
