import { pageOf } from './response';
import { apiClient, handleApiError } from './client';
import { ModePaiementEnum, Chauffeur, ChauffeurUser, PaginatedResponse, SalaireChauffeur, Course, StatutChauffeurEnum } from '../types/models';
import { AxiosError } from 'axios';


export interface CreateChauffeurRequest {
  name: string;
  prenom?: string;
  email: string;
  telephone: string;
  password: string;
  password_confirmation: string;
  Idagence?: number;
  Idsuccursale?: number;
}

export interface UpdateChauffeurRequest {
  nomChauffeur?: string;
  telephone?: string;
  adresse?: string;
  numeroPermis?: string;
  salaireBase?: number;
  commission?: number;
  DateValidite?: string;
  Idagence?: number;
}

export interface CreateChauffeurResponse {
  message: string;
  user: ChauffeurUser;
  email: string;
}

export type RatedTrip = {
  Idcource: number; nomCourse: string; AdresseDepart: string; AdresseArrive: string;
  arrivee_confirme_le: string | null; note: number | null; commentaire: string | null;
};
export type ReviewFilter = 'toutes' | 'attente' | 'notees';
export type DriverReport = {
  stats: { total: number; notes: number; moyenne: string | number | null; mesures: number; ponctuels: number };
  semaines: number[];
  perimetre: 'agence' | 'succursale';
  classement: { id: number; name: string; notes: number; moyenne: number | string }[];
  historique: { data: RatedTrip[]; last_page: number; total: number };
};

export const chauffeursApi = {
  async performance(accountId: number, filtre: ReviewFilter = 'toutes', page = 1) {
    return (await apiClient.get<DriverReport>('/admin/chauffeurs/' + accountId + '/performance',
      { params: { filtre, page } })).data;
  },

  async evaluate(accountId: number, course: number, note: number, comment: string) {
    await apiClient.post('/admin/chauffeurs/' + accountId + '/courses/' + course + '/evaluation',
      { note, commentaire: comment.trim() || null });
  },

  getAll: async (page = 1, statut?: StatutChauffeurEnum | 'incomplet', q?: string, Idagence?: number): Promise<PaginatedResponse<ChauffeurUser>> => {
    try {
      const response = await apiClient.get('/admin/chauffeurs', { params: { page, statut, q, Idagence } });
      return pageOf(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  async available(Idagence: number, Idsuccursale?: number | null) {
    type Option = Pick<Chauffeur, 'Idchauffeur' | 'nomChauffeur' | 'telephone'>;
    const options: Option[] = [];
    let page = 1;
    while (true) {
      const response = await apiClient.get<PaginatedResponse<Option>>('/chauffeurs/disponibles', {
        params: { Idagence, Idsuccursale, page },
      });
      const result = pageOf(response.data);
      options.push(...result.data);
      if (page >= result.last_page) return options;
      page++;
    }
  },

  async saveMine(existing: boolean, data: Pick<UpdateChauffeurRequest, 'numeroPermis' | 'DateValidite' | 'telephone' | 'adresse'>) {
    if (existing) await apiClient.put('/chauffeur/profile', data);
    else await apiClient.post('/chauffeur/complete-profile', data);
  },

  getMonProfil: async (): Promise<Chauffeur | null> => {
    try {
      const response = await apiClient.get<{ chauffeur: Chauffeur | null }>('/chauffeur/profile');
      return response.data.chauffeur;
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

  update: async (id: number, data: UpdateChauffeurRequest): Promise<ChauffeurUser> => {
    try {
      const response = await apiClient.put<{ user: ChauffeurUser }>(`/admin/chauffeurs/${id}`, data);
      return response.data.user;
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

  updateStatus: async (id: number, statut: StatutChauffeurEnum): Promise<ChauffeurUser> => {
    try {
      const response = await apiClient.put<{ user: ChauffeurUser }>(`/admin/chauffeurs/${id}`, { statut_Enum: statut });
      return response.data.user;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  mySalaries: async () =>
    (await apiClient.get<{ data: SalaireChauffeur[] }>('/chauffeur/salaires')).data.data,

  prepareSalary: async (id: number, input: { Mois: number; Annee: number; Primes: string; Deduction: string; revision?: number }) =>
    (await apiClient.post<{ data: SalaireChauffeur }>(`/admin/chauffeurs/${id}/salaires`, input)).data.data,

  paySalary: async (id: number, slip: SalaireChauffeur, mode: ModePaiementEnum) =>
    (await apiClient.post<{ data: SalaireChauffeur }>(`/admin/chauffeurs/${id}/salaires/${slip.IdSalaireChauffeur}/payer`,
      { revision: slip.revision, mode_paiement: mode })).data.data,

  getSalaires: async (chauffeurId: number): Promise<SalaireChauffeur[]> => {
    try {
      const response = await apiClient.get<{ data: SalaireChauffeur[] }>(`/admin/chauffeurs/${chauffeurId}/salaires`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getCourses: async (chauffeurId: number): Promise<Course[]> => {
    try {
      const response = await apiClient.get<{ data: Course[] }>(`/admin/chauffeurs/${chauffeurId}/courses`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
};
