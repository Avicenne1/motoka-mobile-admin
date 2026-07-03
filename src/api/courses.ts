// src/api/courses.ts
import { apiClient, handleApiError } from './client';
import { Course, PaginatedResponse } from '../types/models';
import { AxiosError } from 'axios';
import { CourseDetail, StatutCourseEnum } from '../types/models';

export interface CreateCourseRequest {
  nomCourse: string;
  AdresseDepart: string;
  AdresseArrive: string;
  PrixEstime: number;

  Idclient: number;
  Idchauffeur: number;

  Idagence?: number;       
  Idsuccursale?: number;
  Idvehicule?: number;

  departureTime?: string;
  passengers?: number;
  load?: string;

  LatitudeDepart?: number;
  LongitudeDepart?: number;
  LatitudeArrivee?: number;
  LongitudeArrive?: number;
  Distance_Km?: number;
  PrixReel?: number;

  statut_enum?: StatutCourseEnum;
}

export const coursesApi = {
  getAll: async (page = 1, status?: string): Promise<PaginatedResponse<Course>> => {
    try {
      let url = `/courses?page=${page}`;
      if (status) url += `&status=${status}`;
      const response = await apiClient.get<PaginatedResponse<Course>>(url);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  create: async (data: CreateCourseRequest): Promise<Course> => {
    try {
      const response = await apiClient.post<Course>('/courses', data);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  update: async (id: number, data: Partial<CreateCourseRequest>): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${id}`, data);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  attachColis: async (courseId: number, colisIds: number[]): Promise<void> => {
    try {
      await apiClient.post(`/courses/${courseId}/colis`, { colis_ids: colisIds });
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getById: async (id: number): Promise<CourseDetail> => {
    try {
      const response = await apiClient.get<CourseDetail>(`/courses/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  updateStatus: async (id: number, statut_enum: StatutCourseEnum): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${id}`, { statut_enum });
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  assignChauffeur: async (courseId: number, chauffeurId: number): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${courseId}`, { Idchauffeur: chauffeurId });
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  assignVehicule: async (courseId: number, vehiculeId: number): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${courseId}`, { Idvehicule: vehiculeId });
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

};
