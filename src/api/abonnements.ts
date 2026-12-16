import { apiClient } from './client';
import type { Abonnement, Agence } from '../types/models';

export type Period = 'mensuel' | 'annuel';
export type Usage = Record<'vehicules' | 'succursales' | 'utilisateurs', number>;
export type PriceList = Pick<Abonnement, 'prix_mensuel' | 'prix_annuel' | 'max_vehicules' | 'max_succursales' | 'max_utilisateurs'>;
export interface Summary {
  agence: Pick<Agence, 'Idagence' | 'nom' | 'statut_enum'>;
  plan: Abonnement;
  usage: Usage;
  expiration: string | null;
  expire: boolean;
  historique: {
    id: number;
    action: 'formule' | 'expiration' | Period;
    plan: string;
    expiration: string | null;
    tarif: string | number | null;
    devise: string | null;
    created_at: string;
  }[];
}

export const subscriptions = {
  async plans() {
    return (await apiClient.get<Abonnement[]>('/abonnements')).data;
  },
  async update(id: number, prices: PriceList) {
    return (await apiClient.put<{ data: Abonnement }>('/abonnements/' + id, prices)).data.data;
  },
  async summary(id: number) {
    return (await apiClient.get<Summary>('/agences/' + id + '/abonnement')).data;
  },
  async change(id: number, slug: string) {
    await apiClient.put('/agences/' + id + '/update-plan', { plan_enum: slug });
  },
  async renew(current: Summary, periode: Period) {
    const { agence, plan, expiration } = current;
    return (await apiClient.post<{ expiration: string }>('/agences/' + agence.Idagence + '/renouveler', {
      periode, plan: plan.slug, expiration, tarif: plan[`prix_${periode}`],
    })).data;
  },
};
