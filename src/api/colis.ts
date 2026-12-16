import { pageOf, resource } from './response';
import { apiClient } from './client';
import type { Colis, PaginatedResponse } from '../types/models';

export interface CreateColisRequest {
  reference: string;
  nomExpediteur: string;
  TelephoneExpedit: string;
  nomDestinateur: string;
  telephone_destinataire?: string;
  Description?: string;
  Poids: number;
  prix?: number;
  tarif_kg?: number;
  devise: 'CDF' | 'USD';
  methode_calcul_prix: 'manuel' | 'poids';
  Idpassager?: number;
  Idcource?: number;
  Idagence: number;
  Idsuccursale?: number;
}

export const colisApi = {
  async getAll(page = 1, Idagence?: number, code?: string, statut?: string, course?: number) {
    const params = { page, Idagence, code: code || undefined, statut: statut || undefined,
      pour_course: course, libre: course ? 1 : undefined };
    const response = await apiClient.get<PaginatedResponse<Colis>>('/colis', { params });
    return pageOf(response.data);
  },
  async getById(id: number) {
    return resource((await apiClient.get<Colis>(`/colis/${id}`)).data);
  },
  async create(data: CreateColisRequest) {
    return (await apiClient.post<{ data: Colis; otp: string }>('/colis', data)).data;
  },
  async renew(id: number) {
    return (await apiClient.post<{ otp: string }>(`/colis/${id}/code`)).data.otp;
  },
  async update(id: number, data: { statut_enum: 'livre'; otp_saisi: string } | { statut_enum: 'recupere' }) {
    return resource((await apiClient.put<Colis>(`/colis/${id}`, data)).data);
  },
  async delete(id: number) {
    await apiClient.delete(`/colis/${id}`);
  },
};
