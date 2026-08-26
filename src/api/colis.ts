// src/api/colis.ts
import { apiClient, handleApiError } from './client';
import { Colis, PaginatedResponse } from '../types/models';
import { AxiosError } from 'axios';

export interface CreateColisRequest {
  nomExpediteur: string;
  TelephoneExpedit: string;
  nomDestinateur: string;
  Description?: string;
  Poids?: number;
  prix: number;
  devise?: string;
  methode_calcul_prix?: 'fixe' | 'au_kg';
  Idpassager?: number;
  Idclient: number;
  Idagence: number;
  statut_enum?: 'en_attente' | 'en_transit' | 'livre' | 'annule';
}

export interface UpdateColisRequest {
  nomExpediteur?: string;
  TelephoneExpedit?: string;
  nomDestinateur?: string;
  Description?: string;
  Poids?: number;
  prix?: number;
  statut_enum?: 'en_attente' | 'en_transit' | 'livre' | 'annule';
}

export const colisApi = {
  getAll: async (page = 1, agenceId?: number): Promise<PaginatedResponse<Colis>> => {
    const params: Record<string, number | string> = { page };
    if (agenceId) params.Idagence = agenceId;
    const response = await apiClient.get<PaginatedResponse<Colis>>('/colis', { params });
    return response.data;
  },

  getById: async (id: number): Promise<Colis> => {
    const response = await apiClient.get<Colis>(`/colis/${id}`);
    return response.data;
  },

  create: async (data: CreateColisRequest): Promise<Colis> => {
    const response = await apiClient.post<Colis>('/colis', data);
    return response.data;
  },

  update: async (id: number, data: UpdateColisRequest): Promise<Colis> => {
    const response = await apiClient.put<Colis>(`/colis/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/colis/${id}`);
  },
};