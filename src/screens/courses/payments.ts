import type { ModePaiementEnum, Passager, Voyageur } from '../../types/models';

export const methods: Record<ModePaiementEnum, string> = {
  especes: 'Espèces', carte_bancaire: 'Carte bancaire', m_pesa: 'M-Pesa',
  orange_money: 'Orange Money', airtel_money: 'Airtel Money',
};

export function paymentState(paid:number,receipts?:Receipt[]){
  if(!Array.isArray(receipts)) return null;
  let net=0;
  let last=0;
  for(const r of receipts){
    if(!Number.isSafeInteger(r.id)||!Number.isSafeInteger(r.centimes)||
      (r.nature!=='paiement'&&r.nature!=='remboursement')) return null;
    net+=r.nature==='paiement'?r.centimes:-r.centimes;
    last=Math.max(last,r.id);
  }
  return net===paid?{paye_avant:paid,dernier_recu:last}:null;
}

export type Payment = {
  paye_avant?:number; dernier_recu?:number;
  reference: string; nature: 'paiement' | 'remboursement'; mode: ModePaiementEnum;
  centimes: number; voyageur_id?: number; motif?: string;
};
export type Receipt = Payment & {
  id: number; created_at: string; agent_id: number; Idsuccursale: number | null;
  repartition: { id: number; siege: number; centimes: number; solde_centimes: number }[];
};

export function cents(input: string) {
  if (!/^\d{1,13}([.,]\d{1,2})?$/.test(input.trim())) return 0;
  const [units, fraction = ''] = input.trim().split(/[.,]/);
  return Number(units) * 100 + Number(fraction.padEnd(2, '0'));
}

export function balance(row: Passager, person?: Voyageur) {
  const paid = person ? person.paye_centimes ?? 0 : cents(String(row.tarif_paye));
  const total = cents(String(row.tarif_unitaire)) * (person ? 1 : row.nombre_sieges);
  return { paid, due: total - paid };
}

export const money = (value: number) => (value / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' CDF';

export function receiptText(receipt: Receipt, row: Passager) {
  return [
    'MOTOKA · Reçu de ' + receipt.nature + ' #' + receipt.id,
    'Course #' + row.Idcource + ' · Réservation #' + row.Idpassager,
    new Date(receipt.created_at).toLocaleString('fr-FR') + ' · Agent #' + receipt.agent_id,
    'Montant · ' + money(receipt.centimes) + ' · ' + methods[receipt.mode],
    ...receipt.repartition.map(part => 'Siège ' + part.siege + ' · ' + money(part.centimes) +
      ' · Solde après opération ' + money(part.solde_centimes)),
    receipt.motif ? 'Motif · ' + receipt.motif : '',
  ].filter(Boolean).join('\n');
}
