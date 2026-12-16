import { apiClient } from './client';
import { pageOf, resource } from './response';
import type { Depense, PaginatedResponse } from '../types/models';
import type { FinanceFilters, FinanceInput } from './transactions';

export interface CreateDepenseRequest extends FinanceInput {
  Libelle: string;
  Montant: string;
  typeDepense_ENUM: Depense['typeDepense_ENUM'];
  Date_Depense: string;
}

export const depensesApi = {
  async getAll(page = 1, filters: FinanceFilters | number = {}) {
    const params = typeof filters === 'number' ? { page, Idagence: filters } : { page, ...filters };
    return pageOf((await apiClient.get<PaginatedResponse<Depense>>('/depenses', { params })).data);
  },
  async getById(id: number) {
    return resource((await apiClient.get<Depense>(`/depenses/${id}`)).data);
  },
  async create(data: CreateDepenseRequest) {
    return resource((await apiClient.post<Depense>('/depenses', data)).data);
  },
  async cancel(id: number, motif_annulation: string) {
    await apiClient.post(`/depenses/${id}/annuler`, { motif_annulation });
  },
};
