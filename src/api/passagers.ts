import { pageOf, resource } from './response';
// src/api/passagers.ts
import { apiClient } from './client';
import { Passager, PaginatedResponse, Colis } from '../types/models';

export interface CreatePassagerRequest {
  duree_minutes?: 15 | 30 | 60 | 120;
  nomPassager: string;
  telephone: string;
  nombre_sieges: number;
  sieges?: number[];
  accompagnants?: string[];
  tarif_paye?: number;
  tarif_unitaire?: number;
  reference?: string;
  devise: string;
  Idcource: number;
  colis?: Colis[];
}

export interface UpdatePassagerRequest {
  nomPassager?: string;
  telephone?: string;
  nombre_sieges?: number;
  sieges?: number[];
  accompagnants?: string[];
  tarif_unitaire?: number;
}

export const passagersApi = {
  async collectAtCounter(id:number,centimes:number,total_attendu?:number) {
    await apiClient.post('/passagers/'+id+'/reglements',{
      reference:'guichet-'+id,total_attendu,paye_avant:0,dernier_recu:0,guichet:true,nature:'paiement',mode:'especes',centimes,
    });
  },
  async board(id: number, billet: string, solde_confirme?: number) {
    return (await apiClient.post<{ voyageur: import('../types/models').Voyageur }>('/courses/' + id + '/embarquement', { billet, solde_confirme })).data.voyageur;
  },
  async issue(id: number): Promise<Passager> {
    const response = await apiClient.post<{ data: Passager }>(`/passagers/${id}/billet`);
    return response.data.data;
  },
  getAll: async (page = 1, courseId?: number): Promise<PaginatedResponse<Passager>> => {
    const params: Record<string, number | string> = { page };
    if (courseId) params.Idcource = courseId;
    const response = await apiClient.get<PaginatedResponse<Passager>>('/passagers', { params });
    return pageOf(response.data);
  },

  getById: async (id: number): Promise<Passager> => {
    const response = await apiClient.get<Passager>(`/passagers/${id}`);
    return resource(response.data);
  },

  create: async (data: CreatePassagerRequest): Promise<Passager> => {
    const response = await apiClient.post<Passager>('/passagers', data);
    return resource(response.data);
  },

  update: async (id: number, data: UpdatePassagerRequest): Promise<Passager> => {
    const response = await apiClient.put<Passager>(`/passagers/${id}`, data);
    return resource(response.data);
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/passagers/${id}`);
  },
};