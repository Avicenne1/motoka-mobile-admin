import type { Account, AccountRole } from '../../api/users';

export function isManager(account?: Account) {
  return !!account?.succursale?.Idmanager && Number(account.succursale.Idmanager) === Number(account.id);
}

export function visibleRole(actor: string | null, target: string) {
  if (actor === 'superAdmin') return true;
  if (target === 'superAdmin') return false;
  return actor === 'adminAgence' || (actor === 'adminSuccursale' && !['adminAgence', 'adminSuccursale'].includes(target));
}

export const roleHelp: Partial<Record<AccountRole, string>> = {
  adminAgence: 'Gère toute l’agence et ses succursales.',
  adminSuccursale: 'Gère les opérations de sa succursale. La modification de la succursale reste réservée à l’agence.',
  dispatcher: 'Organise les départs et suit les courses.',
  chauffeur: 'Consulte ses courses et signale les départs et les arrivées.',
};
