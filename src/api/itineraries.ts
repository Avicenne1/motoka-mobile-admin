import { pageOf, resource } from './response';
// src/api/itineraries.ts
import { apiClient } from './client';
import { Itineraire, PaginatedResponse } from '../types/models';

export interface CreateItineraireRequest {
  etapes?: number[];
  nom: string;
  adresse_depart: string;
  latitude_depart: number | null;
  longitude_depart: number | null;
  adresse_arrivee: string;
  latitude_arrivee: number | null;
  longitude_arrivee: number | null;
  distance_km_estimee: number | null;
  prix_estime: number | null;
  prix_base_passager?: number | null;
  Idagence: number;
  Idsuccursale?: number | null;
  Idsuccursale_depart?: number | null;
  Idsuccursale_arrivee?: number | null;
}

export const itinerariesApi = {
  getAll: async (page = 1, agenceId?: number, q?: string, branch?: number): Promise<PaginatedResponse<Itineraire>> => {
    const params: Record<string, number | string> = { page };
    if (q) params.q = q;
    if (branch) params.Idsuccursale = branch;
    if (agenceId) params.Idagence = agenceId;
    const response = await apiClient.get<PaginatedResponse<Itineraire>>('/itineraries', { params });
    return pageOf(response.data);
  },

  async options(agency: number, branch?: number) {
    const items: Itineraire[] = [];
    for (let page = 1; ; page++) {
      const result = await itinerariesApi.getAll(page, agency, undefined, branch);
      items.push(...result.data);
      if (page >= result.last_page) return items;
    }
  },

  getById: async (id: number): Promise<Itineraire> => {
    const response = await apiClient.get<Itineraire>(`/itineraries/${id}`);
    return resource(response.data);
  },

  create: async (data: CreateItineraireRequest): Promise<Itineraire> => {
    const response = await apiClient.post<Itineraire>('/itineraries', data);
    return resource(response.data);
  },

  update: async (id: number, data: Partial<CreateItineraireRequest>): Promise<Itineraire> => {
    const response = await apiClient.put<Itineraire>(`/itineraries/${id}`, data);
    return resource(response.data);
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/itineraries/${id}`);
  },
};