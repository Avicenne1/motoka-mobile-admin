import {apiClient} from './client';
import type {SalesRules} from './salesRules';

export type AgencyCard={id:number;nom:string;presentation:string;couleur:string;departs:number;prochain:string};
export type Line={depart:string;arrivee:string};
export type AgencyProfile=AgencyCard & {logo:string|null;conditions:SalesRules;trajets:Line[]};
type DirectoryPage={current_page:number;last_page:number;total:number;data:AgencyCard[]};
const publicHeaders={Authorization:null};
const auth=(token:string)=>({Authorization:'Bearer '+token});

export async function directory(q:string,page:number,token?:string) {
  return (await apiClient.get<DirectoryPage>(token?'/voyageur/favoris':'/annuaire',{
    headers:token?auth(token):publicHeaders,params:{q:q.trim()||undefined,page,liste:token?1:undefined},
  })).data;
}
export async function agencyProfile(id:number) {
  return (await apiClient.get<{data:AgencyProfile}>('/annuaire/'+id,{headers:publicHeaders})).data.data;
}
export async function favoriteIds(token:string) {
  return (await apiClient.get<{ids:number[]}>('/voyageur/favoris',{headers:auth(token)})).data.ids;
}
export async function updateFavorite(token:string,id:number,favori:boolean) {
  await apiClient.put('/voyageur/favoris/'+id,{favori},{headers:auth(token)});
}
