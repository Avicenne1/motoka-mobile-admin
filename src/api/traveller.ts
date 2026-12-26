import type {SalesRules} from './salesRules';
import {apiClient} from './client';
import type {SeatPlan} from '../types/models';

export type Profile = {id:number;nom:string;email:string;telephone:string};
type Session = {token:string;profil:Profile};
export type Discount={id:number;version:number;nom:string;points:number;initial:number;remise:number;net:number};
export type Quote=Discount & {solde:number};
export const choice=(q:Quote)=>({id:q.id,version:q.version,net:q.net});
export type Reservation = {avantage?:Discount|null; conditions?:SalesRules|null;
  au_guichet:boolean;guichet:string;adresse:string;id:number;etat:'attente'|'confirmee'|'annulee'|'expiree';depart:string;arrivee:string;agence:string;
  depart_le:string;echeance_le:string|null;tarif_cdf:string;paye_cdf:string;
  course:number; arrivee_le:string|null; plaque:string|null;
  voyageurs:{id:number;paye_centimes:number;nom:string;siege:number;billet:string|null;embarque:boolean}[];
};
type Availability = {offres?:Quote[];conditions?:SalesRules;limite_guichet:string;guichet:string;adresse:string;capacite:number;plan:SeatPlan|null;occupes:number[];tarif_cdf:string|null;
  depart_le:string;depart:string;arrivee:string;agence:string};
type Hold = {avantage?:ReturnType<typeof choice>;version_conditions?:number;voyage:number;reference:string;sieges:number[];noms:string[];tarif_cdf:string};

const root = '/voyageur';
const auth = (token:string) => ({headers:{Authorization:'Bearer '+token}});
export const travellerApi = {
  async connect(email:string,password:string,create?:{nom:string;telephone:string;password_confirmation:string}) {
    return (await apiClient.post<Session>(root+(create?'/inscription':'/connexion'),
      {email:email.trim(),password,...create},{headers:{Authorization:null}})).data;
  },
  async profile(token:string) {
    return (await apiClient.get<Profile>(root+'/profil',auth(token))).data;
  },
  async update(token:string,nom:string,telephone:string) {
    return (await apiClient.put<Profile>(root+'/profil',{nom,telephone},auth(token))).data;
  },
  async password(token:string,current_password:string,password:string,password_confirmation:string) {
    await apiClient.put(root+'/mot-de-passe',{current_password,password,password_confirmation},auth(token));
  },
  async logout(token:string) {
    await apiClient.post(root+'/deconnexion',{},auth(token));
  },
  async seats(token:string,id:number) {
    return (await apiClient.get<Availability>(root+'/voyages/'+id+'/sieges',auth(token))).data;
  },
  async offers(token:string,id:number){
    return (await apiClient.get<{offres:Quote[]}>(root+'/reservations/'+id+'/recompenses',auth(token))).data.offres;
  },
  async redeem(token:string,id:number,q:Quote){
    await apiClient.post(root+'/reservations/'+id+'/recompenses',{avantage:choice(q)},auth(token));
  },
  async reserve(token:string,hold:Hold) {
    return (await apiClient.post<{id:number;echeance_le:string}>(root+'/reservations',hold,auth(token))).data;
  },
  async history(token:string,page=1) {
    return (await apiClient.get<{data:Reservation[];wallet?:Reservation[];pending?:(Pick<Reservation,'id'|'depart'|'arrivee'|'depart_le'|'echeance_le'> & {gratuit?:boolean})[];last_page:number}>(root+'/reservations',{...auth(token),params:{page,wallet:1}})).data;
  },
  async cancel(token:string,id:number) {
    await apiClient.delete(root+'/reservations/'+id,auth(token));
  },
};
