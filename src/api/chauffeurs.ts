// src/api/chauffeurs.ts
import { apiClient, handleApiError } from './client';
import { Chauffeur, PaginatedResponse, ChauffeurDetail, SalaireChauffeur, Course, StatutChauffeurEnum} from '../types/models';
import { AxiosError } from 'axios';

export const chauffeursApi = {
  getAll: async (page = 1): Promise<PaginatedResponse<Chauffeur>> => {
    try {
      const response = await apiClient.get<PaginatedResponse<Chauffeur>>(
        `/chauffeurs?page=${page}`
      );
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
  getById: async (id: number): Promise<ChauffeurDetail> => {
    try {
      const response = await apiClient.get<ChauffeurDetail>(`/chauffeurs/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  updateStatus: async (id: number, statut_Enum: StatutChauffeurEnum): Promise<Chauffeur> => {
    try {
      const response = await apiClient.put<Chauffeur>(`/chauffeurs/${id}`, { statut_Enum });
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



