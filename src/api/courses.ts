import { validationFields } from '../utils/apiError';
import { InvalidPageError, pageOf, resource } from './response';
// src/api/courses.ts
import { apiClient, handleApiError } from './client';
import { Course, PaginatedResponse, Client, ModePaiementEnum } from '../types/models';
import { AxiosError } from 'axios';
import { CourseDetail, StatutCourseEnum } from '../types/models';

export interface CreateCourseRequest {
  reference_creation?: string;
  publiee?: boolean;
  marge_guichet?: number;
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
  version_bilan?:string;
  motif_ecart?:string;
  appliquer_billets?: boolean;
  appliquer_fret?: boolean;
  Idchauffeur: number;

  Idagence?: number;
  Idsuccursale?: number;
  Idsuccursale_arrivee?: number;
  Idvehicule?: number | null;

  departureTime?: string | null;
  arrivalTime?: string | null;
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

export class CourseUnavailable extends Error {}

export function retryCourse(attempt:number,error:Error){
  return !(error instanceof CourseUnavailable) && attempt<2;
}

export class CourseValidationError extends Error {
  constructor(readonly fields: Record<string,string>) {
    super(Object.values(fields).join('\n'));
  }
}

function courseError(error: unknown) {
  const failure = error as AxiosError<{ errors?: Record<string, string[]> }>;
  if (failure.config?.method==='get' && [401,403,404].includes(failure.response?.status??0)) {
    return new CourseUnavailable('Cette course est indisponible ou hors de votre périmètre.');
  }
  const fields = validationFields(error);
  return Object.keys(fields).length ? new CourseValidationError(fields) : new Error(handleApiError(failure));
}

export const coursesApi = {
  async branches(Idagence: number) {
    return (await apiClient.get<{ data: { Idsuccursale: number; nom: string; ville: string }[] }>('/courses/succursales', { params: { Idagence } })).data.data;
  },
  async createClient(Idagence: number, nomClient: string, telephoneClient: string) {
    return (await apiClient.post<{ data: Client }>('/courses/clients', { Idagence, nomClient, telephoneClient })).data.data;
  },
  async passage(id: number, Idsuccursale: number) {
    await apiClient.post('/courses/' + id + '/signaler', { etape: 'passage', Idsuccursale });
  },

  async signal(id: number, etape: 'depart' | 'arrivee') {
    await apiClient.post('/courses/' + id + '/signaler', { etape });
  },
  async clients(Idagence: number) {
    const response = await apiClient.get<{ data: Client[] }>('/courses/clients', { params: { Idagence } });
    return response.data.data;
  },
  getAll: async (page = 1, status?: string, compact = false, search = '', reservation = false, signal?: AbortSignal): Promise<PaginatedResponse<Course>> => {
    try {
      let url = `/courses?page=${page}`;
      if (search) url += '&q=' + encodeURIComponent(search);
      if (reservation) url += '&reservation=1';
      if (compact) url += '&compact=1';
      if (status) url += `&statut=${status}`;
      const response = await apiClient.get<PaginatedResponse<Course>>(url, { signal });
      return pageOf(response.data);
    } catch (error) {
      if (error instanceof InvalidPageError) throw error;
      throw courseError(error);
    }
  },

  create: async (data: CreateCourseRequest): Promise<Course> => {
    try {
      const response = await apiClient.post<Course>('/courses', data);
      return resource(response.data);
    } catch (error) {
      throw courseError(error);
    }
  },

  update: async (id: number, data: Partial<CreateCourseRequest>): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${id}`, data);
      return resource(response.data);
    } catch (error) {
      throw courseError(error);
    }
  },

  attachColis: async (courseId: number, colisIds: number[]): Promise<void> => {
    try {
      await apiClient.post(`/courses/${courseId}/colis`, { colis_ids: colisIds });
    } catch (error) {
      throw courseError(error);
    }
  },

  getById: async (id: number, signal?: AbortSignal): Promise<CourseDetail> => {
    try {
      const response = await apiClient.get<CourseDetail>(`/courses/${id}`, { signal });
      return resource(response.data);
    } catch (error) {
      throw courseError(error);
    }
  },

  updateStatus: async (id: number, statut_enum: StatutCourseEnum): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${id}`, { statut_enum });
      return resource(response.data);
    } catch (error) {
      throw courseError(error);
    }
  },

  assignChauffeur: async (courseId: number, chauffeurId: number): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${courseId}`, { Idchauffeur: chauffeurId });
      return resource(response.data);
    } catch (error) {
      throw courseError(error);
    }
  },

  assignVehicule: async (courseId: number, vehiculeId: number): Promise<Course> => {
    try {
      const response = await apiClient.put<Course>(`/courses/${courseId}`, { Idvehicule: vehiculeId });
      return resource(response.data);
    } catch (error) {
      throw courseError(error);
    }
  },

};
