import { apiClient } from './client';
import { pageOf } from './response';
import type { PaginatedResponse, User } from '../types/models';

export const roleNames = {
  superAdmin: 'Super administrateur', adminAgence: 'Administrateur d’agence',
  adminSuccursale: 'Administrateur de succursale', dispatcher: 'Dispatcher',
  chauffeur: 'Chauffeur', client: 'Client', comptable: 'Comptable',
};
export type AccountRole = keyof typeof roleNames;
export type Account = Omit<User, 'role_enum'> & {
  role_enum: AccountRole;
  est_actif: boolean;
  agence?: { nom: string } | null;
  succursale?: { Idmanager?: number | null; nom: string } | null;
};
const routes = { adminAgence: 'admin-agence', adminSuccursale: 'admin-succursale', dispatcher: 'dispatcher' };
type Filters = { q?: string; Idagence?: number; Idsuccursale?: number; role_enum?: string; est_actif?: number };
export type AccountFields = {
  responsable?: boolean;
  name: string; prenom: string; email: string; telephone: string;
  Idagence: number; Idsuccursale: number | null;
  password?: string; password_confirmation?: string;
};
const url = '/admin/users';

export const usersApi = {
  async list(page: number, filters: Filters) {
    const result = await apiClient.get<PaginatedResponse<Account>>(url, { params: { page, ...filters } });
    return pageOf(result.data);
  },
  async get(id: number) {
    return (await apiClient.get<Account>(url + '/' + id)).data;
  },
  async save(id: number | undefined, role: AccountRole, fields: AccountFields) {
    if (id) return (await apiClient.put<{ user: Account }>(url + '/' + id, { ...fields, role_enum: role })).data.user;
    if (role !== 'adminAgence' && role !== 'adminSuccursale' && role !== 'dispatcher') {
      throw new Error('Création indisponible pour ce rôle.');
    }
    return (await apiClient.post<{ user: Account }>(url + '/' + routes[role], fields)).data.user;
  },
  async setActive(id: number, active: boolean) {
    return (await apiClient.put<{ user: Account }>(url + '/' + id + '/toggle-status', { est_actif: active })).data.user;
  },
  async remove(id: number) {
    await apiClient.delete(url + '/' + id);
  },
  async changePassword(current_password: string, new_password: string, new_password_confirmation: string) {
    await apiClient.put('/user/change-password', { current_password, new_password, new_password_confirmation });
  },
};
