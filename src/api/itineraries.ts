// src/api/itineraries.ts
import { apiClient, handleApiError } from './client';
import { Itineraire, PaginatedResponse } from '../types/models';
import { AxiosError } from 'axios';

export interface CreateItineraireRequest {
  nom: string;
  adresse_depart: string;
  latitude_depart: number;
  longitude_depart: number;
  adresse_arrivee: string;
  latitude_arrivee: number;
  longitude_arrivee: number;
  distance_km_estimee: number;
  prix_estime: number;
  prix_base_passager?: number;
  Idagence: number;
  Idsuccursale?: number | null;
  Idsuccursale_depart?: number | null;
  Idsuccursale_arrivee?: number | null;
}

export const itinerariesApi = {
  getAll: async (page = 1, agenceId?: number): Promise<PaginatedResponse<Itineraire>> => {
    const params: Record<string, number | string> = { page };
    if (agenceId) params.Idagence = agenceId;
    const response = await apiClient.get<PaginatedResponse<Itineraire>>('/itineraries', { params });
    return response.data;
  },

  getById: async (id: number): Promise<Itineraire> => {
    const response = await apiClient.get<Itineraire>(`/itineraries/${id}`);
    return response.data;
  },

  create: async (data: CreateItineraireRequest): Promise<Itineraire> => {
    const response = await apiClient.post<Itineraire>('/itineraries', data);
    return response.data;
  },

  update: async (id: number, data: Partial<CreateItineraireRequest>): Promise<Itineraire> => {
    const response = await apiClient.put<Itineraire>(`/itineraries/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/itineraries/${id}`);
  },
};