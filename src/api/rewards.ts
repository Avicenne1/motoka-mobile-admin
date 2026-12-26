import {apiClient} from './client';

export type Kind='pourcentage'|'montant'|'gratuit';
export type Offer={nom:string;points:number;type:Kind;valeur:number|null};
export type Reward=Offer & {id:number;active:boolean;version:number};
export type Milestone=Offer & {id:number;manquants:number};
export function benefit(r:Offer){
  if(r.type==='gratuit') return 'Trajet gratuit';
  return r.type==='montant'?r.valeur?.toLocaleString('fr-FR')+' CDF de réduction':r.valeur+' % de réduction';
}

const path=(id:number)=>'/agences/'+id+'/fidelite/recompenses';
type Catalog={data:Reward[]};
export async function rewards(id:number){
  return (await apiClient.get<Catalog>(path(id))).data.data;
}
export async function saveReward(id:number,offer:Offer & {active:boolean},original?:Reward){
  const response=original
    ?await apiClient.put<Catalog>(path(id)+'/'+original.id,{...offer,version:original.version})
    :await apiClient.post<Catalog>(path(id),offer);
  return response.data.data;
}
