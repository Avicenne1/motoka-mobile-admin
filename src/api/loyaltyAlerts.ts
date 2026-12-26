import {apiClient} from './client';

export const categories={
  gain:'Points gagnés',disponible:'Récompenses accessibles',proche:'Prochain palier',
  expiration:'Points bientôt expirés',utilisation:'Points utilisés',restitution:'Points restitués',
};
export type Category=keyof typeof categories;
type Settings=Record<Category,boolean>;
export type Feed={
  data:{id:string;type:Category;agence:string;message:string;date:string|null;lu:boolean}[];
  preferences:Settings;rappels:string[];
};
export type Change={preferences?:Partial<Settings>;lus?:string[]};

export async function loyaltyAlerts(token:string,change?:Change){
  const config={headers:{Authorization:'Bearer '+token}};
  const path='/voyageur/fidelite/alertes';
  const {data}=change?await apiClient.patch<Feed>(path,change,config):await apiClient.get<Feed>(path,config);
  if(!Array.isArray(data?.data)||!data.preferences||!Array.isArray(data.rappels))
    throw new Error('Alertes fidélité incomplètes.');
  return data;
}

export function expiryDates(dates:string[],now:number){
  return [...new Set(dates.map(s=>Date.parse(s)).filter(date=>date>now))]
    .sort((a,b)=>a-b).slice(0,10).map(date=>({
      key:'motoka-fidelite-'+date,date,title:'Vos points de fidélité pourraient bientôt expirer',
    }));
}
