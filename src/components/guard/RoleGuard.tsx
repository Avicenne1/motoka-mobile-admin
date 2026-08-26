// src/components/guard/RoleGuard.tsx
import React, { ReactNode } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { RoleEnum } from '../../types/models';

interface RoleGuardProps {
  /** Rôles autorisés à voir le contenu */
  allowedRoles: RoleEnum[];
  /** Contenu affiché si le rôle est autorisé */
  children: ReactNode;
  /** Contenu affiché si le rôle n'est PAS autorisé (optionnel) */
  fallback?: ReactNode;
}

/**
 * Affiche conditionnellement son contenu selon le rôle de l'utilisateur connecté.
 *
 * @example
 * <RoleGuard allowedRoles={['superAdmin']}>
 *   <TouchableOpacity onPress={createAgence}>
 *     <Text>Créer une agence</Text>
 *   </TouchableOpacity>
 * </RoleGuard>
 */
export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRoles,
  children,
  fallback = null,
}) => {
  const { role } = useAuthStore();

  if (!role || !allowedRoles.includes(role as RoleEnum)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

export default RoleGuard;
