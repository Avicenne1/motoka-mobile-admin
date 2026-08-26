import { apiClient, handleApiError } from './client';
import { Chauffeur,ChauffeurUser, PaginatedResponse, ChauffeurDetail, SalaireChauffeur, Course, StatutChauffeurEnum } from '../types/models';
import { AxiosError } from 'axios';


export interface CreateChauffeurRequest {
  name: string;
  prenom?: string;
  email: string;
  telephone: string;
  password: string;
  password_confirmation: string;
  Idagence?: number;
}

export interface UpdateChauffeurRequest {
  nomChauffeur?: string;
  telephone?: string;
  adresse?: string;
  numeroPermis?: string;
  salaireBase?: number;
  commission?: number;
  statut?: StatutChauffeurEnum;
  Idagence?: number;
}

export interface CreateChauffeurResponse {
  message: string;
  user: any;
  email: string;
  temp_password: string;
}

export const chauffeursApi = {
  getAll: async (page = 1, statut?: StatutChauffeurEnum): Promise<PaginatedResponse<ChauffeurUser>> => {
    try {
      let url = `admin/chauffeurs?page=${page}`;
      if (statut) url += `&statut=${statut}`;
      const response = await apiClient.get<PaginatedResponse<ChauffeurUser>>(url);
      
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getMonProfil: async (): Promise<Chauffeur> => {
    try {
      const response = await apiClient.get<Chauffeur>('/chauffeurs/mon-profil');
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getById: async (id: number): Promise<ChauffeurUser> => {
    try {
      const response = await apiClient.get<ChauffeurUser>(`/admin/chauffeurs/${id}`);
      
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  create: async (
    data: CreateChauffeurRequest
  ): Promise<CreateChauffeurResponse> => {
    try {
      const response = await apiClient.post<CreateChauffeurResponse>(
        '/admin/chauffeurs',
        data
      );

      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  update: async (id: number, data: UpdateChauffeurRequest): Promise<Chauffeur> => {
    try {
      const response = await apiClient.put<Chauffeur>(`/admin/chauffeurs/${id}`, data);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  delete: async (id: number): Promise<void> => {
    try {
      await apiClient.delete(`/admin/chauffeurs/${id}`);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  updateStatus: async (id: number, statut: StatutChauffeurEnum): Promise<Chauffeur> => {
    try {
      const response = await apiClient.put<Chauffeur>(`/chauffeurs/${id}`, { statut });
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getSalaires: async (chauffeurId: number): Promise<SalaireChauffeur[]> => {
    try {
      const response = await apiClient.get<{ data: SalaireChauffeur[] }>(`/chauffeurs/${chauffeurId}/salaires`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getCourses: async (chauffeurId: number): Promise<Course[]> => {
    try {
      const response = await apiClient.get<{ data: Course[] }>(`/chauffeurs/${chauffeurId}/courses`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
};
