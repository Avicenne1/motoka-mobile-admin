import { pageOf, resource } from './response';
// src/api/courses.ts
import { apiClient, handleApiError } from './client';
import { Course, PaginatedResponse, Client, ModePaiementEnum } from '../types/models';
import { AxiosError } from 'axios';
import { CourseDetail, StatutCourseEnum } from '../types/models';

export interface CreateCourseRequest {
  nomCourse: string;
  AdresseDepart: string;
  AdresseArrive: string;
  PrixEstime: number;

  Idclient?: number;
  nomClient?: string;
  telephoneClient?: string;
  type_course: Course['type_course'];
  Iditinerary?: number | null;
  poids_total?: number | null;
  mode_paiement?: ModePaiementEnum;
  part_confirmee?: number;
  appliquer_billets?: boolean;
  appliquer_fret?: boolean;
  Idchauffeur: number;

  Idagence?: number;
  Idsuccursale?: number;
  Idvehicule?: number | null;

  departureTime?: string | null;
  passengers?: number;
  load?: string | null;

  LatitudeDepart: number;
  LongitudeDepart: number;
  LatitudeArrivee: number;
  LongitudeArrive: number;
  Distance_Km: number;
  PrixReel?: number;

  statut_enum?: StatutCourseEnum;
}

export const coursesApi = {
  async clients(Idagence: number) {
    const response = await apiClient.get<{ data: Client[] }>('/courses/clients', { params: { Idagence } });
    return response.data.data;
  },
  getAll: async (page = 1, status?: string): Promise<PaginatedResponse<Course>> => {
    try {
      let url = `/courses?page=${page}`;
      if (status) url += `&statut=${status}`;
      const response = await apiClient.get<PaginatedResponse<Course>>(url);
      return pageOf(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  create: async (data: CreateCourseRequest): Promise<Course> => {
    try {
      const response = await apiClient.post<Course>('/courses', data);
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  update: async (id: number, data: Partial<CreateCourseRequest>): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${id}`, data);
      return resource(response.data);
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
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  updateStatus: async (id: number, statut_enum: StatutCourseEnum): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${id}`, { statut_enum });
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  assignChauffeur: async (courseId: number, chauffeurId: number): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${courseId}`, { Idchauffeur: chauffeurId });
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  assignVehicule: async (courseId: number, vehiculeId: number): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${courseId}`, { Idvehicule: vehiculeId });
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

};
