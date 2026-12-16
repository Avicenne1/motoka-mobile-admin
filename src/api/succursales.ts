import { pageOf } from './response';
import { apiClient } from './client';
import type { Succursale, PaginatedResponse, User } from '../types/models';

export type BranchFields = Pick<Succursale, 'nom' | 'ville' | 'adresse' | 'telephone' | 'Idmanager'>;
export type CreateSuccursaleRequest = BranchFields & { Idagence: number };
export type Responsible = Pick<User, 'id' | 'name' | 'email'>;

export const succursalesApi = {
  async getAll(page = 1, Idagence?: number, q?: string) {
    const response = await apiClient.get<PaginatedResponse<Succursale>>('/succursales', {
      params: { page, Idagence, q },
    });
    return pageOf(response.data);
  },
  async managers(Idagence: number, Idsuccursale?: number) {
    return (await apiClient.get<Responsible[]>('/succursales/responsables', {
      params: { Idagence, Idsuccursale },
    })).data;
  },
  async getById(id: number) {
    return (await apiClient.get<Succursale>('/succursales/' + id)).data;
  },
  async create(data: CreateSuccursaleRequest) {
    return (await apiClient.post<Succursale>('/succursales', data)).data;
  },
  async update(id: number, data: Partial<BranchFields>) {
    return (await apiClient.put<Succursale>('/succursales/' + id, data)).data;
  },
  async delete(id: number) {
    await apiClient.delete('/succursales/' + id);
  },
};
