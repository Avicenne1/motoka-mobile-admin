// src/types/models.ts
// Types basés sur le schéma SQL Motoka


export type RoleEnum = 'superAdmin' | 'adminAgence' | 'adminSuccursale' | 'dispatcher' | 'chauffeur' | 'client';

export type PlanEnum = 'starter' | 'business' | 'enterprise';
export type StatutAgenceEnum = 'actif' | 'suspendu' | 'ferme';
export type StatutVehiculeEnum = 'disponible' | 'en_mission' | 'maintenance' | 'hors_service';
export type StatutCourseEnum = 'en_attente' | 'en_cours' | 'termine' | 'annulee';
export type StatutChauffeurEnum = 'dispo' | 'en_course' | 'conge' | 'suspendu';
export type TypeVehiculeEnum = 'minibus' | 'taxi' | 'bus' | 'camion' | 'moto';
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

export type Layout = '1+1' | '1+2' | '2+1' | '2+2' | '2+3';
export type SeatPlan = { disposition: Layout; bloques: number[] };

export interface Vehicule {
  plan_sieges?: SeatPlan | null;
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
  km_estimes?: number;
  Idagence?: number ;
  created_at: string;
  updated_at: string;
  Idchauffeur?: number | null;
  agence_id?: number;
  succursale_id?: number | null;
  commission_fixe_course?: string | null;
  proprietaire?: { nomChauffeur: string } | null;
  succursale?: { nom: string } | null;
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
  CapacitePassagers?: number;
  CapacitePoids?: number;
  VolumeBagages?: number;
  statut_enum: StatutVehiculeEnum;
  Date_Expir_Assurance: string;
  visiteTech: string;
  kilometrage?: number | null;
  Idagence?: number;
  created_at: string;
  updated_at: string;
  Idchauffeur?: number | null;
  proprietaire_type?: string | null;
  commission_fixe_course?: number;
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
  type_contrat?: 'salarie' | 'adherent';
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
  est_actif?: boolean;
  agence?: { nom: string };
  succursale?: { nom: string };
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
  publiee?: boolean;
  marge_guichet?: number;
  places_libres?: number | null;
  Idsuccursale_arrivee?: number | null;
  origine?: { nom: string } | null;
  destination?: { nom: string } | null;
  depart_signale_le?: string | null;
  depart_confirme_le?: string | null;
  arrivee_signale_le?: string | null;
  arrivee_confirme_le?: string | null;
  poids_total?: number | null;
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
  type_course: "passager" | "colis" | "mixte";
  Iditinerary: number;

  departureTime?: string | null;
  arrivalTime?: string | null;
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
  type: 'controle' | 'echeance' | 'budget' | 'transfert' | 'course' | 'colis' | 'retrait' | 'support' | 'salaire' | 'vehicule' | 'abonnement';
  resource_id: number;
  created_at: string;
  lu_le: string | null;
  isRead: boolean;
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
  next_page_url?: string | null;
  links?: Record<string, any>;
}

// Ajout d'autres types selon le besoin du super admin

export interface Abonnement {
  IdAbonnement: number;
  nomAgence: string;
  slug: string;
  description: string;
  prix_mensuel: string;
  prix_annuel: string;
  max_vehicules: number;
  max_succursales: number;
  max_utilisateurs: number;
  devise: string;
  created_at: string;
  updated_at: string;
}

export interface AgenceDetail extends Agence {
  administrateurs: Pick<User, 'id' | 'name' | 'email'>[];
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
  CoutMaintenance: string | number;
  prochain_km?: number | null;
  depense?: { IdDepense: number; Montant: string } | null;
  Description: string;
  Facture_url?: string;
  Idvehicule: number;
}

export interface AlerteMaintenance {
  IdAlertemaintenance: number | string;
  type_alerte: string;
  seuil_valeur: number | null;
  message: string;
  date_alerte: string | null;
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

export type TripTotals = {
  remises?:number; valeur_offerts?:number;
  billets:number; colis:number; directs:number; sieges:number; envois:number;
  paye_billets:number; paye_colis:number; reprise:number; inconnu:number; a_verifier:number;
  du_billets:number; du_colis:number; attendu:number; paye:number; reste:number;
};
export type TripReport = {
  version:string; devises:Record<string,TripTotals>; prix_cdf:number; agence_cdf:number; chauffeur_cdf:number;
  en_attente:number; ecart_cdf:number|null; ventilation:boolean; justifier:boolean;
};
export interface CourseDetail extends Course {
  bilan_actuel?:TripReport;
  bilan_cloture?: (TripReport & {date:string;agent_id:number;motif:string|null})|null;
  passages?: { Idsuccursale: number; le: string }[] | null;
  passagers?: Passager[];
  capacite_sieges?: number;
  plan_sieges?: Partial<SeatPlan> | null;
  itinerary?: Itineraire | null;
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



export interface Client {
  Idclient: number;
  nomClient: string;
  emailClient?: string;
  telephoneClient?: string;
  ville?: string;
  addresseClient?: string;
  typeClient_ENUM: TypeClientEnum;
}

export type ParcelPayer='expediteur'|'destinataire'|'partage';
export interface Colis {
  payeur?:ParcelPayer|null;
  paye_centimes?:number;
  Idsuccursale_destination?: number|null;
  destination?: {nom:string;ville:string}|null;
  recu_le?: string | null;
  Idsuccursale_reception?: number | null;
  telephone_destinataire?: string | null;
  prix?: string | number | null;
  devise?: string;
  methode_calcul_prix?: 'manuel' | 'poids';
  tarif_kg?: string | number | null;
  Idpassager?: number | null;
  passager?: Passager | null;
  courses?: Course[];
  livre_le?: string | null;
  recupere_le?: string | null;
  Idcolis: number;
  nomExpediteur: string;
  TelephoneExpedit?: string;
  nomDestinateur: string;
  CodeColis: string;
  Qr_code_Url?: string;
  statut_enum: 'enregistre' | 'en_transit' | 'livre' | 'recupere';
  Poids?: number | string;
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
  revision: number;
  mode_paiement?: ModePaiementEnum | null;
  depense?: { IdDepense: number } | null;
  Mois: number;
  Annee: number;
  Montant_base: number | string;
  Commission: number | string;
  Primes: number | string;
  Deduction: number | string;
  Montant_total: number | string;
  Statut_Salaire_ENUM: 'en_attente' | 'paye';
  Date_paiement?: string;
  nbre_courses: number;
  revenu_course: number | string;
}

export interface LedgerEntry {
  devise: string;
  mode_paiement_Enum?: ModePaiementEnum | null;
  Idsuccursale?: number | null;
  Idagence: number;
  agence?: { nom: string } | null;
  succursale?: { nom: string } | null;
  saisi_par?: number | null;
  annule_le?: string | null;
  motif_annulation?: string | null;
}

export interface Depense extends LedgerEntry {
  IdSalaireChauffeur?: number | null;
  IdMaintenance?: number | null;
  Idcource?: number | null;
  Idvehicule?: number | null;
  litres?: string | null;
  poste?: string | null;
  IdDepense: number;
  Libelle: string;
  Montant: number | string;
  typeDepense_ENUM: 'carburant' | 'salaire' | 'maintenance' | 'assurance' | 'taxe' | 'autre';
  Date_Depense: string;
  justificatif_url?: string;
  Idagence: number;
}


export interface Succursale {
  agence?: Pick<Agence, 'Idagence' | 'nom'>;
  manager?: Pick<User, 'id' | 'name'> | null;
  users?: Pick<User, 'id' | 'name' | 'role_enum'>[];
  vehicules?: { Idvehicule: number; immatriculation: string; statut_enum: string }[];
  courses_count?: number;
  courses?: { Idcource: number; nomCourse: string; statut_enum: string }[];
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

export interface Itineraire {
  etapes?: { Idsuccursale: number; nom: string; ville: string; adresse: string }[] | null;
  agence?: { nom: string };
  branch_depart?: { nom: string; ville: string } | null;
  branch_arrivee?: { nom: string; ville: string } | null;
  courses_count: number;
  nom: string;
  adresse_depart: string;
  latitude_depart: number | string | null;
  longitude_depart: number | string | null;
  adresse_arrivee: string;
  latitude_arrivee: number | string | null;
  longitude_arrivee: number | string | null;
  distance_km_estimee: number | string | null;
  prix_estime: number | string | null;
  prix_base_passager: number | string | null;
  Idagence: number;
  Idsuccursale?: number | null;
  Iditinerary: number;
  Idsuccursale_depart?: number | null;
  Idsuccursale_arrivee?: number | null;
}

export type Voyageur = { paye_centimes?: number; id: number; nom: string | null; siege: number | null; billet: string | null; embarque_le: string | null };
export interface Passager {
  echeance_le?: string | null;
  expire_le?: string | null;
  duree_minutes?: number | null;
  conditions_vente?: import('../api/salesRules').SalesRules|null;
  avantage?:import('../api/traveller').Discount|null;
  au_guichet?: boolean;
  voyageurs?: Voyageur[];
  Idpassager: number;
  nomPassager: string;
  telephone?: string;
  nombre_sieges: number;
  tarif_paye: number | string;
  tarif_unitaire: string | number | null;
  billet: string | null;
  sieges?: number[] | null;
  embarque_le?: string | null;
  annule_le: string | null;
  devise: string;
  Idcource: number;
  Idagence: number;
  colis?: Colis[];
}

// Une Interface à utiliser à la place de l'interface Course
export interface CreateCourseRequest {
  nomCourse: string;
  type_course: 'passager' | 'colis' | 'mixte';  
  Iditinerary: number;                            
  client_id: number;
  Idagence: number;
  Idchauffeur?: number;
  Idvehicule?: number;
  Idsuccursale?: number;
  departureTime?: string;
  arrivalTime?: string;
  passengers?: number;
  poids_total?: number;
  PrixReel?: number;
  frais_fret?: number;
  montant_chauffeur?: number;
  paye_a?: 'agence' | 'chauffeur';
  statut_enum?: StatutCourseEnum;
}

export interface TransactionFinance extends LedgerEntry {
  ventilation?:boolean;
  IdTransactionFinance: number;
  montant: number | string;
  Type_Transaction_Enum: TypeTransactionEnum;
  reference_paiement?: string | null;
  description?: string | null;
  Date_Paiement: string;
  Idcource?: number | null;
  Idchauffeur?: number | null;
  course?: { nomCourse: string; frais_fret: number | string } | null;
}