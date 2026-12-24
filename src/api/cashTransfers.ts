import {apiClient} from './client';
import type {PaginatedResponse} from '../types/models';

export type Desk={Idagence:number;Idsuccursale?:number;devise:string;jour:string};
export type Transfer={
  id:number;origine:number;destination:number|null;centimes:number;motif:string;justification?:string;
  etat:'demande'|'envoye'|'refuse'|'recu'|'retourne'|'annule';
  creation_par:number;envoi_par:number|null;decision_par:number|null;retour_par:number|null;
  creation_le:string;envoi_le:string|null;decision_le:string|null;retour_le:string|null;
};
export type TransferAction='envoyer'|'confirmer'|'refuser'|'annuler'|'retour';
export type TransferOrder={action:'demander'|'envoyer';reference:string;centimes:number;motif:string;destination:number|null};
type Results={data:PaginatedResponse<Transfer>;agents:Record<number,string>;succursales:{Idsuccursale:number;nom:string;ville:string}[];
  caisse:{ouverte:boolean;theorique:number;compte:number|null}|null;
  par_origine:{origine:number;etat:'demande'|'envoye'|'refuse';montant:number}[];
  a_reverser:number;en_transit:number;recu_siege:number};
const url='/finances/caisse/transferts';

export function availableActions(row:Transfer,branch:number|undefined,central:boolean,agent:number):TransferAction[] {
  const source=branch===row.origine;
  const destination=row.destination===null?central:branch===row.destination;
  if(row.etat==='demande') {
    const choices:TransferAction[]=[];
    if(source && !central) choices.push('envoyer');
    if(central) choices.push('annuler');
    return choices;
  }
  if(row.etat==='envoye' && destination && agent!==row.envoi_par) return ['confirmer','refuser'];
  if(row.etat==='refuse' && source) return ['retour'];
  return [];
}

export const cashTransfers={
  async list(params:Desk,history:boolean,page:number) {
    return (await apiClient.get<Results>(url,{params:{...params,page,filtre:history?'historique':'actifs'}})).data;
  },
  async create(params:Desk,order:TransferOrder) {
    return (await apiClient.post<{data:Transfer}>(url,{...params,...order})).data.data;
  },
  async change(params:Desk,id:number,action:TransferAction,centimes:number,motif?:string) {
    return (await apiClient.post<{data:Transfer}>(url+'/'+id,{...params,action,centimes,motif})).data.data;
  },
};
