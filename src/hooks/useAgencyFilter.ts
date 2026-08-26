// src/hooks/useAgencyFilter.ts
import { useAuthStore } from '../stores/authStore';
import { RoleEnum } from '../types/models';

export interface AgencyFilter {
  /** ID de l'agence de l'utilisateur connecté (undefined pour SuperAdmin global) */
  agenceId?: number;
  /** ID de la succursale de l'utilisateur connecté (AdminSuccursale/Dispatcher) */
  succursaleId?: number;
  /** Rôle courant */
  role: RoleEnum | null;
  isSuperAdmin: boolean;
  isAdminAgence: boolean;
  isAdminSuccursale: boolean;
  isDispatcher: boolean;
  isChauffeur: boolean;
}

/**
 * Hook utilitaire pour récupérer le contexte agence/succursale de l'utilisateur.
 *
 * Le backend filtre déjà les données par Idagence via le token, mais ce hook :
 *  - permet d'ajouter agenceId dans les queryKeys (refetch propre au changement d'utilisateur)
 *  - fournit l'Idagence à envoyer dans les requêtes POST (création)
 *  - expose des booléens pratiques pour l'affichage conditionnel
 *
 * @example
 * const { agenceId, isAdminAgence } = useAgencyFilter();
 * const { data } = useQuery({
 *   queryKey: ['vehicules', agenceId, page],
 *   queryFn: () => vehiculesApi.getAll(page),
 * });
 */
export const useAgencyFilter = (): AgencyFilter => {
  const { user, role } = useAuthStore();
  const currentRole = (role as RoleEnum) ?? null;

  return {
    agenceId: user?.Idagence,
    succursaleId: user?.Idsuccursale,
    role: currentRole,
    isSuperAdmin: currentRole === 'superAdmin',
    isAdminAgence: currentRole === 'adminAgence',
    isAdminSuccursale: currentRole === 'adminSuccursale',
    isDispatcher: currentRole === 'dispatcher',
    isChauffeur: currentRole === 'chauffeur',
  };
};

export default useAgencyFilter;
