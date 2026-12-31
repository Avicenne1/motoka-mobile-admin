import { InvalidPageError, pageOf, resource } from './response';
import { apiClient } from './client';
import type { Colis, PaginatedResponse, ParcelPayer, ModePaiementEnum } from '../types/models';

export type ParcelMovement={
  reference:string;mode:ModePaiementEnum;devise:string;centimes:number;nature:'paiement'|'remboursement';motif?:string;
};
export type ParcelReceipt=ParcelMovement & {id:number;agent_id:number;Idsuccursale:number;created_at:string;solde_centimes:number};
export interface CreateColisRequest {
  payeur:ParcelPayer;
  encaissement?:{mode:ModePaiementEnum;centimes:number};
  reference: string;
  nomExpediteur: string;
  TelephoneExpedit: string;
  nomDestinateur: string;
  telephone_destinataire?: string;
  Description?: string;
  Poids: number;
  prix?: number;
  tarif_kg?: number;
  devise: 'CDF' | 'USD';
  methode_calcul_prix: 'manuel' | 'poids';
  Idpassager?: number;
  Idcource?: number;
  Idagence: number;
  Idsuccursale?: number;
  Idsuccursale_destination: number;
}

type ParcelTrip={Idcource:number;nomCourse:string;departureTime:string|null;destination?:{nom:string;ville:string}};

export const colisApi = {
  async openingBalance(id:number,centimes:number,devise:string,justificatif:string) {
    await apiClient.post('/colis/'+id+'/reprise',{centimes,devise,justificatif});
  },
  async payments(id:number) {
    return (await apiClient.get<{data:ParcelReceipt[];paye_centimes:number;reprise?:{centimes:number;justificatif:string;agent_id:number}|null}>('/colis/'+id+'/reglements')).data;
  },
  async pay(id:number,input:ParcelMovement & {paye_avant:number;dernier_recu:number}) {
    return (await apiClient.post<{data:ParcelReceipt}>('/colis/'+id+'/reglements',input)).data.data;
  },
  async trips(id:number,page=1) {
    return pageOf((await apiClient.get<PaginatedResponse<ParcelTrip>>('/colis/'+id+'/courses',{params:{page}})).data);
  },
  async getAll(page = 1, Idagence?: number, code?: string, statut?: string, course?: number, signal?: AbortSignal) {
    const params = { page, compact:1, Idagence, code: code || undefined, statut: statut || undefined,
      pour_course: course, libre: course ? 1 : undefined };
    const read = async () => {
      const response = await apiClient.get<PaginatedResponse<Colis>>('/colis', { params, signal });
      return pageOf(response.data);
    };
    try {
      return await read();
    } catch (error) {
      if (signal?.aborted || !(error instanceof InvalidPageError)) throw error;
      // Retry only a malformed successful GET, never a mutation or an HTTP rejection.
      await new Promise(resolve=>setTimeout(resolve,350));
      return read();
    }
  },
  async getById(id: number) {
    return resource((await apiClient.get<Colis>(`/colis/${id}`)).data);
  },
  async create(data: CreateColisRequest) {
    return (await apiClient.post<{ data: Colis; otp: string }>('/colis', data)).data;
  },
  async renew(id: number) {
    return (await apiClient.post<{ otp: string }>(`/colis/${id}/code`)).data.otp;
  },
  async update(id: number, data: { statut_enum: 'livre'; otp_saisi: string } | { statut_enum: 'recupere' }) {
    return resource((await apiClient.put<Colis>(`/colis/${id}`, data)).data);
  },
  async delete(id: number) {
    await apiClient.delete(`/colis/${id}`);
  },
};
