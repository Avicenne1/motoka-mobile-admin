import { apiClient } from './client';

export type Balance = { recettes: number; depenses: number; solde: number };
export type Day = Balance & { date: string };
type Row = Balance & { id: number; nom: string };
export type Filters = { jours: 7 | 30 | 90; devise: 'CDF' | 'USD'; au?: string; Idagence?: number; Idsuccursale?: number };
export type Statistics = {
  du: string; au: string; devise: string; actuel: Balance; precedent: Balance; serie: Day[];
  succursales: Row[]; vehicules: Row[]; immobilises: number; courses_terminees: number;
  chauffeurs: { id: number; nom: string; courses: number; km: number }[];
};

export async function statistics(params: Filters) {
  return (await apiClient.get<{ data: Statistics }>('/dashboard/statistiques', { params })).data.data;
}

export function periods(days: Day[]) {
  const width = days.length <= 7 ? 1 : days.length <= 30 ? 3 : 10;
  const result = [];
  for (let i = 0; i < days.length; i += width) {
    const group = days.slice(i, i + width);
    const sum = (field: 'recettes' | 'depenses') =>
      group.reduce((acc, d) => acc + Math.round(d[field] * 100), 0) / 100;
    result.push({ from: group[0].date, to: group[group.length - 1].date, income: sum('recettes'), costs: sum('depenses') });
  }
  return result;
}
