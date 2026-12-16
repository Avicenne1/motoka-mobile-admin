import { pageOf } from './response';
// src/api/agences.ts
import { apiClient, handleApiError } from './client';
import { Agence, PaginatedResponse, ApiError, AgenceDetail, User, CreateAdminAgenceResponse, CreateAdminAgenceRequest } from '../types/models';
import { AxiosError } from 'axios';

export interface CreateAgenceRequest {
  nom: string;
  email: string;
  telephone: string;
  adresse: string | null;
  slug: string;
  plan_enum: Agence["plan_enum"];
  ExpirationDate: string | null;
}

export type UpdateAgenceRequest = Partial<CreateAgenceRequest>;

export const agencesApi = {
  getAll: async (page = 1, statut?: string, q?: string, plan?: string): Promise<PaginatedResponse<Agence>> => {
    try {
      const response = await apiClient.get<PaginatedResponse<Agence>>(
        `/agences`,
        { params: { page, statut_enum: statut, q, plan_enum: plan } }
      );
      return pageOf(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getAllAgences: async (): Promise<Agence[]> => {
    try {
      let page = 1;
      const all: Agence[] = [];
      while (true) {
        const response = await apiClient.get<PaginatedResponse<Agence>>(`/agences`, { params: { page } });
        const items = response.data.data;
        all.push(...items);
        if (!response.data.next_page_url) break;
        page += 1;
      }
      return all;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getByIdDetail: async (id: number): Promise<AgenceDetail> => {
    const response = await apiClient.get<AgenceDetail>(`/agences/${id}`);
    return response.data;
  },


  create: async (data: CreateAgenceRequest): Promise<Agence> => {
    try {
      const response = await apiClient.post<{ agence: Agence }>('/agences', data);
      return response.data.agence;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  update: async (id: number, data: UpdateAgenceRequest): Promise<Agence> => {
    try {
      const response = await apiClient.put<{ agence: Agence }>(`/agences/${id}`, data);
      return response.data.agence;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  delete: async (id: number): Promise<void> => {
    try {
      await apiClient.delete(`/agences/${id}`);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
  // Ajout api_details pour récupérer les détails d'une agence
  getById: async (id: number): Promise<AgenceDetail> => {
    try {
      const response = await apiClient.get<AgenceDetail>(`/agences/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  updateStatus: async (id: number, statut_enum: 'actif' | 'suspendu' | 'ferme'): Promise<Agence> => {
    try {
      const response = await apiClient.put<{ agence: Agence }>(`/agences/${id}`, { statut_enum });
      return response.data.agence;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  // Admin Agence creation
  
  createAdminAgence: async (data: CreateAdminAgenceRequest): Promise<CreateAdminAgenceResponse> => {
    try {
      const response = await apiClient.post<CreateAdminAgenceResponse>('/admin/users/admin-agence', data);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
  
};

