import {apiClient} from './client';

export type LoyaltyStats={
  calcule_le:string;membres:number;membres_reguliers:number;taux_retour:number|null;
  points:{distribues:number;reserves:number;consommes:number;expires:number;disponibles:number};
  billets:number;remises_centimes:number;
  voyageurs:{nom:string;voyages:number}[];
  recompenses:{id:number;version:number;nom:string;utilisations:number;remise_centimes:number}[];
};

export async function loyaltyStats(agency:number){
  const {data}=await apiClient.get<LoyaltyStats>('/agences/'+agency+'/fidelite/statistiques');
  if(!data?.points || !Array.isArray(data.recompenses) || !Array.isArray(data.voyageurs))
    throw new Error('Statistiques de fidélité incomplètes.');
  return data;
}
