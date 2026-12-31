import type { RoleEnum, Notification } from '../types/models';

const managers: RoleEnum[] = ['superAdmin', 'adminAgence'];
const local: RoleEnum[] = [...managers, 'adminSuccursale'];
const operations: RoleEnum[] = [...local, 'dispatcher'];
const roles: RoleEnum[] = [...operations, 'chauffeur'];

export const access = {
  Dashboard: roles,
  Agences: ['superAdmin'],
  Vehicules: operations,
  Courses: roles,
  Tickets: operations,
  Branding: managers,
  Loyalty: managers,
  SalesRules: managers,
  CashDay: local,
  Finance: [...managers, 'adminSuccursale'],
  DriverExpense: ['chauffeur'],
  FinanceForm: local,
  Notifications: roles,
  Support: roles,
  SupportAdmin: local,
  Parcels: operations,
  ParcelAdmin: local,
  Fleet: local,
  Itineraries: operations,
  ItineraryForm: local,
  More: roles,
  Users: local,
  Abonnements: local,
  MySalaries: ['chauffeur'],
  DriverProfile: ['chauffeur'],
  Chauffeurs: local,
  Succursales: [...managers, 'adminSuccursale'],
  SuccursaleForm: managers,
  VehiculeForm: local,
  CourseForm: local,
} satisfies Record<string, RoleEnum[]>;

export function can(role: RoleEnum | null, screen: keyof typeof access) {
  return access[screen].some(r => r === role);
}

const notificationTargets = {
  controle:'CashDay',echeance:'CashDay',budget:'CashDay',transfert:'CashDay',
  salaire:'MySalaries',abonnement:'Abonnements',support:'Support',vehicule:'Vehicules',
  course:'Courses',colis:'Parcels',retrait:'Parcels',
} satisfies Record<Notification['type'],keyof typeof access>;

export function canOpenNotification(role:RoleEnum|null,type:Notification['type']){
  return Object.prototype.hasOwnProperty.call(notificationTargets,type) && can(role,notificationTargets[type]);
}

export function courseKey(id:number,user?:{id:number;Idagence?:number|null;Idsuccursale?:number|null}|null,role?:RoleEnum|null){
  return ['course',id,user?.id,role,user?.Idagence,user?.Idsuccursale] as const;
}

export function canSellTickets(role:RoleEnum|null,branch:number|null|undefined,origin:number|null|undefined){
  if(!can(role,'Tickets')) return false;
  if(role==='superAdmin') return true;
  if(role==='adminSuccursale' && !branch) return false;
  return !branch || branch===origin;
}
