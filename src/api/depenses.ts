// src/api/depenses.ts
import { apiClient, handleApiError } from './client';
import { Depense, PaginatedResponse } from '../types/models';
import { AxiosError } from 'axios';

export interface CreateDepenseRequest {
  Libelle: string;
  Montant: number;
  typeDepense_ENUM: 'carburant' | 'salaire' | 'maintenance' | 'assurance' | 'taxe' | 'autre';
  Date_Depense: string;
  justificatif_url?: string;
  Idagence: number;
}

export interface UpdateDepenseRequest {
  Libelle?: string;
  Montant?: number;
  typeDepense_ENUM?: 'carburant' | 'salaire' | 'maintenance' | 'assurance' | 'taxe' | 'autre';
  Date_Depense?: string;
  justificatif_url?: string;
}

export const depensesApi = {
  getAll: async (page = 1, agenceId?: number): Promise<PaginatedResponse<Depense>> => {
    const params: Record<string, number | string> = { page };
    if (agenceId) params.Idagence = agenceId;
    const response = await apiClient.get<PaginatedResponse<Depense>>('/depenses', { params });
    return response.data;
  },

  getById: async (id: number): Promise<Depense> => {
    const response = await apiClient.get<Depense>(`/depenses/${id}`);
    return response.data;
  },

  create: async (data: CreateDepenseRequest): Promise<Depense> => {
    const response = await apiClient.post<Depense>('/depenses', data);
    return response.data;
  },

  update: async (id: number, data: UpdateDepenseRequest): Promise<Depense> => {
    const response = await apiClient.put<Depense>(`/depenses/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/depenses/${id}`);
  },
};