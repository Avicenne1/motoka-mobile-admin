// src/api/passagers.ts
import { apiClient, handleApiError } from './client';
import { Passager, PaginatedResponse, Colis } from '../types/models';
import { AxiosError } from 'axios';

export interface CreatePassagerRequest {
  nomPassager: string;
  telephone: string;
  nombre_sieges: number;
  tarif_paye: number;
  devise: string;
  Idcource: number;
  colis?: Colis[];
}

export interface UpdatePassagerRequest {
  nomPassager?: string;
  telephone?: string;
  nombre_sieges?: number;
  tarif_paye?: number;
}

export const passagersApi = {
  getAll: async (page = 1, courseId?: number): Promise<PaginatedResponse<Passager>> => {
    const params: Record<string, number | string> = { page };
    if (courseId) params.Idcource = courseId;
    const response = await apiClient.get<PaginatedResponse<Passager>>('/passagers', { params });
    return response.data;
  },

  getById: async (id: number): Promise<Passager> => {
    const response = await apiClient.get<Passager>(`/passagers/${id}`);
    return response.data;
  },

  create: async (data: CreatePassagerRequest): Promise<Passager> => {
    const response = await apiClient.post<Passager>('/passagers', data);
    return response.data;
  },

  update: async (id: number, data: UpdatePassagerRequest): Promise<Passager> => {
    const response = await apiClient.put<Passager>(`/passagers/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/passagers/${id}`);
  },
};