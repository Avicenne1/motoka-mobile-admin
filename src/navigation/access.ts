import type { RoleEnum } from '../types/models';

const managers: RoleEnum[] = ['superAdmin', 'adminAgence'];
const operations: RoleEnum[] = [...managers, 'dispatcher', 'adminSuccursale'];
const roles: RoleEnum[] = [...operations, 'chauffeur'];

export const access = {
  Dashboard: roles,
  Agences: ['superAdmin'],
  Vehicules: [...managers, 'dispatcher'],
  Courses: operations,
  Finance: [...managers, 'adminSuccursale'],
  FinanceForm: managers,
  Parcels: operations,
  ParcelAdmin: managers,
  Itineraries: operations,
  ItineraryForm: managers,
  More: roles,
  Users: managers,
  Abonnements: managers,
  MySalaries: ['chauffeur'],
  DriverProfile: ['chauffeur'],
  Chauffeurs: managers,
  Succursales: [...managers, 'adminSuccursale'],
  SuccursaleForm: managers,
  VehiculeForm: managers,
  CourseForm: managers,
} satisfies Record<string, RoleEnum[]>;

export function can(role: RoleEnum | null, screen: keyof typeof access) {
  return access[screen].some(r => r === role);
}
