import { apiClient } from './client';
import { pageOf, resource } from './response';
import type { Depense, PaginatedResponse } from '../types/models';
import type { FinanceFilters, FinanceInput } from './transactions';

export interface CreateDepenseRequest extends FinanceInput {
  Idcource?: number;
  Idvehicule?: number;
  litres?: string;
  poste?: string;
  Libelle: string;
  Montant: string;
  typeDepense_ENUM: Depense['typeDepense_ENUM'];
  Date_Depense: string;
}

export const depensesApi = {
  async links(Idagence: number, Idsuccursale?: number) {
    type Links = { courses: { Idcource: number; nomCourse: string; Idvehicule?: number }[];
      vehicules: { Idvehicule: number; immatriculation: string }[] };
    return (await apiClient.get<{ data: Links }>('/finances/affectations', { params: { Idagence, Idsuccursale } })).data.data;
  },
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
