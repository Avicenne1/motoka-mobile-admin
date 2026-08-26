// src/api/succursales.ts
import { apiClient, handleApiError } from './client';
import { Succursale, PaginatedResponse } from '../types/models';
import { AxiosError } from 'axios';

export interface CreateSuccursaleRequest {
  nom: string;
  agence_id: number;
  adresse: string;
  telephone: string;
  manager_id?: number;
}

export interface UpdateSuccursaleRequest {
  nom?: string;
  adresse?: string;
  telephone?: string;
  manager_id?: number | null;
}

export const succursalesApi = {
  getAll: async (page = 1, agenceId?: number): Promise<PaginatedResponse<Succursale>> => {
    try {
      const params: Record<string, number | string> = { page };
      if (agenceId) params.agence_id = agenceId;
      const response = await apiClient.get<PaginatedResponse<Succursale>>('/succursales', { params });
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getById: async (id: number): Promise<Succursale> => {
    const response = await apiClient.get<Succursale>(`/succursales/${id}`);
    return response.data;
  },

  create: async (data: CreateSuccursaleRequest): Promise<Succursale> => {
    const response = await apiClient.post<Succursale>('/succursales', data);
    return response.data;
  },

  update: async (id: number, data: UpdateSuccursaleRequest): Promise<Succursale> => {
    const response = await apiClient.put<Succursale>(`/succursales/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/succursales/${id}`);
  },
};