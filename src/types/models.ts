// src/types/models.ts
// Types basés sur le schéma SQL Motoka

import { AxiosError } from "axios";
import { handleApiError } from "../utils/apiError";
import { apiClient } from "../api/client";

export type RoleEnum = 'superAdmin' | 'adminAgence' | 'dispatcher' | 'chauffeur' | 'client';

export type PlanEnum = 'starter' | 'business' | 'enterprise';
export type StatutAgenceEnum = 'actif' | 'suspendu' | 'ferme';
export type StatutVehiculeEnum = 'disponible' | 'en_mission' | 'maintenance' | 'hors_service';
export type StatutCourseEnum = 'en_attente' | 'en_cours' | 'termine' | 'annulee';
export type StatutChauffeurEnum = 'dispo' | 'en_course' | 'conge' | 'suspendu';
export type TypeVehiculeEnum = 'bus' | 'taxi' | 'camion' | 'moto';
export type TypeClientEnum = 'particulier' | 'entreprise' | 'revendeur';
export type CanalEnum = 'sms' | 'whatsapp' | 'email' | 'push';
export type StatutNotificationEnum = 'envoye' | 'echoue' | 'en_attente';
export type ModePaiementEnum = 'especes' | 'carte_bancaire' | 'm_pesa' | 'orange_money' | 'airtel_money';
export type TypeTransactionEnum = 'course' | 'colis' | 'abonnements' | 'autre';

export interface User {
  id: number;
  name: string;
  prenom?: string;
  email: string;
  telephone?: string;
  email_verified_at?: string;
  role_enum: RoleEnum;
  photo?: string;
  Idagence?: number;
  Idsuccursale?: number;
  created_at: string;
  updated_at: string;
}

export interface CreateAdminAgenceRequest {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  telephone: string;
  Idagence: number;
}

export interface CreateAdminAgenceResponse {
  message: string;
  user: User;
}

export const agencesApi = {
  // ...
  createAdminAgence: async (data: CreateAdminAgenceRequest): Promise<CreateAdminAgenceResponse> => {
    try {
      const response = await apiClient.post<CreateAdminAgenceResponse>('/admin/users/admin-agence', data);
      return response.data;
    } catch (error) {
      throw new Error(handleApiError(error as AxiosError));
    }
  },
};
  

export interface Agence {
  Idagence: number;
  nom: string;
  slug: string;
  email: string;
  telephone?: string;
  adresse?: string;
  ville?: string;
  logo_url?: string;
  plan_enum: PlanEnum;
  statut_enum: StatutAgenceEnum;
  ExpirationDate?: string;
  IdAbonnement?: number;
  created_at: string;
  updated_at: string;
}

export interface Vehicule {
  id: number;
  immatriculation: string;
  type: TypeVehiculeEnum;
  marque?: string | null;
  modele?: string | null;
  couleur?: string | null;
  annee?: string | null;
  capacite:{
    globale:number | null;
    passagers: number | null;
    poids: number | null;
    volume_bagages: number | null;
  };
  statut: StatutVehiculeEnum;
  dates_importantes:{
    expiration_assurance: string | null;
    visite_technique: string | null;
  };
  kilometrage?: number | null;
  Idagence?: number ;
  created_at: string;
  updated_at: string;
  Idchauffeur?: string | null
  proprietaire_type: string;
}

// Utilisée pour lire les véhicules depuis l’API
export interface VehiculeRead {
  Idvehicule: number; // clé primaire réelle
  immatriculation: string;
  TypeVehicule: TypeVehiculeEnum;
  marque?: string | null;
  modele?: string | null;
  couleur?: string | null;
  annee?: string | null;
  Capacite: number;
  statut_enum: StatutVehiculeEnum;
  Date_Expir_Assurance: string;
  visiteTech: string;
  kilometrage?: number | null;
  Idagence?: number;
  created_at: string;
  updated_at: string;
  Idchauffeur?: number | null;
  proprietaire_type?: string | null;
}


export interface Chauffeur {
  Idchauffeur: number;
  nomChauffeur: string;
  telephone?: string | null;
  adresse?: string | null;
  numeroPermis?: string | null;
  Url_Permis?: string | null;
  photo?: string | null;
  DateValidite?: string | null;
  statut_Enum: StatutChauffeurEnum;
  salaireBase?: number | null;
  DateEmbauche?: string | null;
  commission?: number | null;
  revenu?: number | null;
  NbreCourse?: number | null;
  NoteMoyenne?: number | null;
  Idutilisateur?: number | null;
  Idagence?: number | null;
  created_at: string;
  updated_at: string;
}

export interface ChauffeurUser {
  id: number;
  name: string;
  prenom?: string;
  email: string;
  telephone?: string;
  role_enum: string;
  Idagence?: number;

  chauffeur?: Chauffeur | null;
}

export interface Course {
  Idcource: number;              
  nomCourse: string;

  AdresseDepart: string;
  LatitudeDepart?: number | null;
  LongitudeDepart?: number | null;

  AdresseArrive: string;
  LatitudeArrivee?: number | null;
  LongitudeArrive?: number | null;

  Distance_Km?: number | null;
  PrixEstime: number;
  PrixReel?: number | null;

  statut_enum: StatutCourseEnum;

  Idclient: number;
  Idchauffeur: number;
  Idvehicule?: number | null;
  Idagence?: number | null;
  Idsuccursale?: number | null;

  departureTime?: string | null;
  passengers?: number | null;
  load?: string | null;

  frais_fret?: number | null;
  montant_agence?: number | null;
  montant_chauffeur?: number | null;
  paye_a?: 'agence' | 'chauffeur';

  created_at: string;
  updated_at: string;
}

export interface Notification {
  IdNotification: number;
  titre: string;
  message: string;
  canal_ENUM: CanalEnum;
  destinataire?: string;
  statutNotification_ENUM: StatutNotificationEnum;
  Idagence?: number;
  created_at: string;
  updated_at: string;
  isRead?: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
  role: RoleEnum;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}

// Ajout d'autres types selon le besoin du super admin

export interface Abonnement {
  IdAbonnement: number;
  nomAgence: string;
  slug: string;
  description: string;
  prix_mensuel: number;
  prix_annuel: number;
  devise: string;
  created_at: string;
  updated_at: string;
}

export interface AgenceDetail extends Agence {
  abonnement?: Abonnement;
  admin_agence?: User;
  succursales_count?: number;
  vehicules_count?: number;
  chauffeurs_count?: number;
  courses_count?: number;
  revenusTotal?: number;

  succursales?: Succursale[];
  vehicules?: Vehicule[];
  chauffeurs?: Chauffeur[]
  depense? : Depense[];
  courses?: Course[];
}

export interface VehiculeDetail extends Vehicule {
  agence?: Agence;
  chauffeur?: Chauffeur;
  maintenances?: Maintenance[];
  alertesMaintenance?: AlerteMaintenance[];
  trackingGPS?: TrackingGPS[];
}

export interface Maintenance {
  IdMaintenance: number;
  Date_maintenance: string;
  Kilometrage: number;
  Type_Enum: 'vidange' | 'pneus' | 'freins' | 'moteur' | 'electrique' | 'autres';
  CoutMaintenance: number;
  Description: string;
  Facture_url?: string;
  Idvehicule: number;
}

export interface AlerteMaintenance {
  IdAlertemaintenance: number;
  type_alerte: string;
  seuil_valeur: number;
  message: string;
  date_alerte: string;
  Idvehicule: number;
}

export interface TrackingGPS {
  IdTracking: number;
  Latitude: number;
  Longitude: number;
  Vitesse: number;
  Position_Km: number;
  altitude: number;
  precisionGPS: string;
  angle: number;
  Idvehicule: number;
  created_at: string;
}

export interface CourseDetail extends Course {
  client?: Client;
  chauffeur?: Chauffeur;
  vehicule?: Vehicule;
  colis?: Colis[];
  transactions?: TransactionFinance[];
}

export interface Client {
  Idclient: number;
  nomClient: string;
  emailClient?: string;
  telephoneClient?: string;
  ville?: string;
  addresseClient?: string;
  typeClient_ENUM: TypeClientEnum;
}

export interface Colis {
  Idcolis: number;
  nomExpediteur: string;
  TelephoneExpedit?: string;
  nomDestinateur: string;
  CodeColis: string;
  Qr_code_Url?: string;
  statut_enum: 'enregistre' | 'en_transit' | 'livre' | 'recupere';
  Poids?: number;
  Description?: string;
}

export interface TransactionFinance {
  IdTransactionFinance: number;
  montant: number;
  mode_paiement_Enum: ModePaiementEnum;
  Type_Transaction_Enum: TypeTransactionEnum;
  Date_Paiement: string;
}


export interface Client {
  Idclient: number;
  nomClient: string;
  emailClient?: string;
  telephoneClient?: string;
  ville?: string;
  addresseClient?: string;
  typeClient_ENUM: TypeClientEnum;
}

export interface Colis {
  Idcolis: number;
  nomExpediteur: string;
  TelephoneExpedit?: string;
  nomDestinateur: string;
  CodeColis: string;
  Qr_code_Url?: string;
  statut_enum: 'enregistre' | 'en_transit' | 'livre' | 'recupere';
  Poids?: number;
  Description?: string;
}

export interface ChauffeurDetail extends Chauffeur {
  agence?: Agence;
  utilisateur?: User;
  courses?: Course[];
  salaires?: SalaireChauffeur[];
  revenusMensuels?: { mois: string; revenu: number; nbreCourses: number }[];
}

export interface SalaireChauffeur {
  IdSalaireChauffeur: number;
  Mois: number;
  Annee: number;
  Montant_base: number;
  Commission: number;
  Primes: number;
  Deduction: number;
  Montant_total: number;
  Statut_Salaire_ENUM: 'en_attente' | 'paye';
  Date_paiement?: string;
  nbre_courses: number;
  revenu_course: number;
}

export interface Depense {
  Iddepense: number;
  Idagence: number;
  montant: number;
  description?: string;
  created_at: string;
  updated_at: string;
}


export interface Succursale {
  Idsuccursale: number;
  Idagence: number;
  nom: string;
  ville: string;
  adresse: string;
  telephone: string;
  Idmanager?: number | null;
  created_at: string;
  updated_at: string;
}


