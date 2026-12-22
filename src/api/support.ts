import { apiClient } from './client';
import type { PaginatedResponse } from '../types/models';

export type Status = 'ouvert' | 'en_cours' | 'resolu' | 'ferme';
type Person = { id: number; name: string };
export type Level = 'interne' | 'motoka';
type Input = { niveau: Level; source_id?: number; sujet: string; message: string; priorite_ENUM: string; categorie: string };
export type Ticket = Input & {
  IdTicketSupp: number;
  numero_ticket: string;
  statut_ENUM: Status;
  agence?: { nom: string } | null;
  utilisateur?: Person;
  responsable?: Person | null;
  created_at: string;
};
type Detail = Ticket & {
  peut_gerer: boolean;
  technique?: Pick<Ticket, 'IdTicketSupp' | 'numero_ticket' | 'statut_ENUM'> | null;
  responsables: Person[];
  messages: { id: number; contenu: string; auteur: string; evenement: boolean; created_at: string }[];
};

export const supportApi = {
  async list(page: number, q: string, statut: string, niveau?: Level, priorite?: string) {
    return (await apiClient.get<PaginatedResponse<Ticket>>('/support', { params: { page, q, statut, niveau, priorite } })).data;
  },
  async create(input: Input) {
    return (await apiClient.post<{ data: Ticket }>('/support', input)).data.data;
  },
  async detail(id: number) {
    return (await apiClient.get<{ data: Detail }>('/support/' + id)).data.data;
  },
  async reply(id: number, message: string) {
    await apiClient.post('/support/' + id + '/messages', { message });
  },
  async update(id: number, fields: { responsable_id: number } | { statut_ENUM: Status; resolution?: string }) {
    await apiClient.patch('/support/' + id, fields);
  },
};
