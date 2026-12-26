import {apiClient} from './client';
import type {FinanceFilters} from './transactions';

export type Impact={
  brut:number;remises:number;net:number;offerts:number;valeur_offerts:number;
  encaisse_net:number;remboursements:number;points_restitues:number;points_perimes:number;anomalies:number;
};
export type CourseImpact=Impact & {
  id:number;nom:string;statut:string;depart:string;recettes_agence:number;charges:number;resultat:number;
  alertes:{reservation:number;motifs:string[]}[];
};
type Report={bilan:Impact;data:CourseImpact[];total:number;current_page:number;last_page:number};

export async function loyaltyFinance(filters:FinanceFilters,page:number,alerts:boolean){
  const {Idagence,Idsuccursale,du,au}=filters;
  const {data}=await apiClient.get<Report>('/finances/fidelite',{
    params:{Idagence,Idsuccursale,du,au,devise:'CDF',page,alertes:alerts?1:0},
  });
  if(!data?.bilan || !Array.isArray(data.data)) throw new Error('Bilan fidélité incomplet.');
  return data;
}
