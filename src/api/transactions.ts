// src/api/transactions.ts
import { apiClient, handleApiError } from './client';
import { TransactionFinance, PaginatedResponse } from '../types/models';
import { AxiosError } from 'axios';

export interface CreateTransactionRequest {
  montant: number;
  devise: string;
  mode_paiement_Enum: 'especes' | 'mobile_money' | 'banque' | 'virement';
  reference_paiement?: string;
  description?: string;
  Date_Paiement: string;
  Idcource?: number;
  Idagence: number;
  Idchauffeur?: number | null;
  Idsuccursale?: number | null;
}

export const transactionsApi = {
  getAll: async (page = 1, agenceId?: number): Promise<PaginatedResponse<TransactionFinance>> => {
    const params: Record<string, number | string> = { page };
    if (agenceId) params.Idagence = agenceId;
    const response = await apiClient.get<PaginatedResponse<TransactionFinance>>('/transactions-finances', { params });
    return response.data;
  },

  getById: async (id: number): Promise<TransactionFinance> => {
    const response = await apiClient.get<TransactionFinance>(`/transactions-finances/${id}`);
    return response.data;
  },

  create: async (data: CreateTransactionRequest): Promise<TransactionFinance> => {
    const response = await apiClient.post<TransactionFinance>('/transactions-finances', data);
    return response.data;
  },
};