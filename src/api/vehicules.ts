import { pageOf, resource } from './response';
// src/api/vehicules.ts
import { apiClient, handleApiError } from './client';
import { Vehicule, PaginatedResponse, TypeVehiculeEnum, VehiculeDetail, Maintenance, AlerteMaintenance, StatutVehiculeEnum} from '../types/models';
import { AxiosError } from 'axios';

export interface CreateVehiculeRequest {
  immatriculation: string;
  TypeVehicule: TypeVehiculeEnum;
  marque?: string;
  modele?: string;
  couleur?: string;
  annee?: string;
  Capacite?: number;
  CapacitePassagers?: number;
  CapacitePoids?: number;
  VolumeBagages?: number;
  Idagence?: number;
  Idsuccursale?: number;
  Idchauffeur?: number | null;
  proprietaire_type?: 'agence' | 'chauffeur';
  commission_fixe_course?: number;
  kilometrage?: number;
  Date_Expir_Assurance?: string;
  visiteTech?: string;
  statut_enum?: 'disponible' | 'en_mission' | 'maintenance' | 'hors_service';
}

export interface UpdateVehiculeRequest {
  immatriculation?: string;
  TypeVehicule?: TypeVehiculeEnum;
  marque?: string;
  modele?: string;
  couleur?: string;
  annee?: string;
  Capacite?: number;
  CapacitePassagers?: number;
  CapacitePoids?: number;
  VolumeBagages?: number;
  Idagence?: number;
  Idsuccursale?: number;
  Idchauffeur?: number | null;
  proprietaire_type?: 'agence' | 'chauffeur';
  commission_fixe_course?: number;
  kilometrage?: number;
  Date_Expir_Assurance?: string;
  visiteTech?: string;
  statut_enum?: 'disponible' | 'en_mission' | 'maintenance' | 'hors_service';
}

export interface MaintenanceInput {
  reference: string;
  Date_maintenance: string;
  Kilometrage: number;
  Type_Enum: Maintenance['Type_Enum'];
  CoutMaintenance: string;
  Description?: string;
  prochain_km?: number;
}

export const vehiculesApi = {
  savePlan: (id: number, plan: import('../types/models').SeatPlan) =>
    apiClient.put('/vehicules/' + id + '/plan-sieges', plan),
  recordMileage: (id: number, kilometrage: number) =>
    apiClient.put('/vehicules/' + id + '/kilometrage', { kilometrage }),
  async recordMaintenance(id: number, input: MaintenanceInput): Promise<Maintenance> {
    const response = await apiClient.post<{ data: Maintenance }>(`/vehicules/${id}/maintenances`, input);
    return response.data.data;
  },

  getAll: async (page = 1, status?: string, q?: string): Promise<PaginatedResponse<Vehicule>> => {
    try {
      
      const response = await apiClient.get<PaginatedResponse<Vehicule>>(`/vehicules`, {
        params: { page, statut_enum: status, q: q || undefined },
      });
      return pageOf(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getDisponibles: async (Idagence?: number, Idsuccursale?: number | null): Promise<Vehicule[]> => {
    try {
        const response = await apiClient.get<{ data: Vehicule[] }>('/vehicules/disponibles', { params: { Idagence, Idsuccursale } });


        return response.data.data;
    } catch (error) {
        throw new Error(handleApiError(error as AxiosError));
    }
},

  create: async (data: CreateVehiculeRequest): Promise<Vehicule> => {
    try {
      const response = await apiClient.post<Vehicule>('/vehicules', data);
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  update: async (id: number, data: UpdateVehiculeRequest): Promise<Vehicule> => {
    try {
      const response = await apiClient.put<Vehicule>(`/vehicules/${id}`, data);
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  delete: async (id: number): Promise<void> => {
    try {
      await apiClient.delete(`/vehicules/${id}`);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  // Ajout pour details véhicules
  getById: async (id: number): Promise<VehiculeDetail> => {
    try {
      const response = await apiClient.get<{data:VehiculeDetail}>(`/vehicules/${id}`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  updateStatus: async (id: number, statut_enum: StatutVehiculeEnum): Promise<Vehicule> => {
    try {
      const response = await apiClient.put<Vehicule>(`/vehicules/${id}`, { statut_enum });
      return resource(response.data);
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getMaintenances: async (vehiculeId: number): Promise<Maintenance[]> => {
    try {
      const response = await apiClient.get<{ data: Maintenance[] }>(`/vehicules/${vehiculeId}/maintenances`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getAlertes: async (vehiculeId: number): Promise<AlerteMaintenance[]> => {
    try {
      const response = await apiClient.get<{ data: AlerteMaintenance[] }>(`/vehicules/${vehiculeId}/alertes`);
      return response.data.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
};
