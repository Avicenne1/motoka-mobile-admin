import { apiClient } from './client';

export type Search = { agence?:number; depart:string; arrivee:string; date:string; tri:'heure'|'prix' };
export type Departure = {
  id:number; agence:string; depart:string; arrivee:string; limite_guichet:string; depart_le:string;
  arrivee_le:string|null; tarif_cdf:number|string|null; places_libres:number|null;
};
type Page = {current_page:number; last_page:number; total:number; data:Departure[]};

export async function searchTrips(search:Search,page:number) {
  const {data} = await apiClient.get<Page>('/voyages', {
    params:{page,agence:search.agence,tri:search.tri,depart:search.depart.trim() || undefined,
      arrivee:search.arrivee.trim() || undefined,date:search.date || undefined},
    headers:{Authorization:null},
  });
  return data;
}
