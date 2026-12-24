import type { Layout, Passager } from '../../types/models';
import { balance } from './payments';

export function defaultLayout(capacity: number): Layout {
  return capacity <= 5 ? '1+1' : capacity <= 18 ? '1+2' : '2+2';
}

export function seatStates(rows: Passager[], except?: number) {
  const states = new Map<number, 'reserved' | 'issued' | 'paid'>();
  for (const row of rows) {
    if (row.annule_le || (except != null && row.Idpassager === except)) continue;
    for (const n of row.sieges ?? []) {
      const person = row.voyageurs?.find(v => v.siege === n);
      const paid = row.tarif_unitaire != null && Number(row.tarif_unitaire) > 0 &&
        (balance(row).due <= 0 || (!!person && balance(row, person).due <= 0));
      states.set(n, !row.billet ? 'reserved' : paid ? 'paid' : 'issued');
    }
  }
  return states;
}
