import type { RoleEnum } from '../types/models';

const managers: RoleEnum[] = ['superAdmin', 'adminAgence'];
const local: RoleEnum[] = [...managers, 'adminSuccursale'];
const operations: RoleEnum[] = [...local, 'dispatcher'];
const roles: RoleEnum[] = [...operations, 'chauffeur'];

export const access = {
  Dashboard: roles,
  Agences: ['superAdmin'],
  Vehicules: operations,
  Courses: roles,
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
