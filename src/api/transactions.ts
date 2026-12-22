import { pageOf, resource } from './response';
import { apiClient } from './client';
import type { TransactionFinance, PaginatedResponse, ModePaiementEnum, TypeTransactionEnum } from '../types/models';

export interface FinanceFilters {
  q?: string;
  Idagence?: number;
  Idsuccursale?: number;
  du?: string;
  au?: string;
  devise?: string;
}

export interface FinanceInput {
  Idagence: number;
  Idsuccursale?: number;
  devise: string;
  mode_paiement_Enum: ModePaiementEnum;
  reference_saisie: string;
}

export interface CreateTransactionRequest extends FinanceInput {
  montant: string;
  Type_Transaction_Enum: TypeTransactionEnum;
  reference_paiement?: string;
  description: string;
  Date_Paiement: string;
}

export type Report = Record<string, {
  recettes: number;
  depenses: number;
  commissions: number;
  solde: number;
  agences: Array<{ Idagence: number; nom: string; recettes: number; depenses: number; solde: number }>;
  categories: { recettes: Record<string, number>; depenses: Record<string, number> };
}>;

export const transactionsApi = {
  async report(params: FinanceFilters = {}) {
    return (await apiClient.get<{ data: Report }>('/finances/rapport', { params })).data.data;
  },
  async getAll(page = 1, filters: FinanceFilters | number = {}) {
    const params = typeof filters === 'number' ? { page, Idagence: filters } : { page, ...filters };
    return pageOf((await apiClient.get<PaginatedResponse<TransactionFinance>>('/transactions-finances', { params })).data);
  },
  async getById(id: number) {
    return resource((await apiClient.get<TransactionFinance>(`/transactions-finances/${id}`)).data);
  },
  async create(data: CreateTransactionRequest) {
    return resource((await apiClient.post<TransactionFinance>('/transactions-finances', data)).data);
  },
  async cancel(id: number, motif_annulation: string) {
    await apiClient.post(`/transactions-finances/${id}/annuler`, { motif_annulation });
  },
};
