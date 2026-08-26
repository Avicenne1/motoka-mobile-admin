// src/api/vehicules.ts
import { apiClient, handleApiError } from './client';
import { Vehicule, PaginatedResponse, TypeVehiculeEnum, VehiculeDetail, Maintenance, AlerteMaintenance, StatutVehiculeEnum, VehiculeRead} from '../types/models';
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

export const vehiculesApi = {
  getAll: async (page = 1, status?: string): Promise<PaginatedResponse<Vehicule>> => {
    try {
      
      const response = await apiClient.get<PaginatedResponse<Vehicule>>(`/vehicules`, {
        params: { page, statut_enum: status },
      });
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  getDisponibles: async (): Promise<VehiculeRead[]> => {
    try {
        const response = await apiClient.get('/vehicules/disponibles');

        console.log("Réponse complète :", JSON.stringify(response.data, null, 2));

        return response.data.data;
    } catch (error) {
        throw new Error(handleApiError(error as AxiosError));
    }
},

  create: async (data: CreateVehiculeRequest): Promise<Vehicule> => {
    try {
      const response = await apiClient.post<Vehicule>('/vehicules', data);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },

  update: async (id: number, data: UpdateVehiculeRequest): Promise<Vehicule> => {
    try {
      const response = await apiClient.put<Vehicule>(`/vehicules/${id}`, data);
      return response.data;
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
      return response.data;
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
