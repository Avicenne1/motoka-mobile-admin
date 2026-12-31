type ParcelInput = {
  agency:string; branch:string; destination:string; sender:string; phone:string; recipient:string;
  weight:string; amount:string; byWeight:boolean; total:number; payer:string; initial:number;
};

export function parcelErrors(p:ParcelInput) {
  const errors:Partial<Record<keyof ParcelInput,string>> = {};
  const decimal = /^\d{1,13}([.,]\d{1,2})?$/;
  const kg = Number(p.weight.replace(',','.'));
  const rate = Number(p.amount.replace(',','.'));
  if (!p.agency) errors.agency = 'Choisissez une agence.';
  if (!p.branch) errors.branch = 'Choisissez la succursale de départ.';
  if (!p.destination || p.destination === p.branch) errors.destination = 'Choisissez une destination différente du départ.';
  if (!p.sender.trim()) errors.sender = 'Indiquez le nom de l’expéditeur.';
  if (!p.phone.trim()) errors.phone = 'Indiquez le téléphone de l’expéditeur.';
  if (!p.recipient.trim()) errors.recipient = 'Indiquez le nom du destinataire.';
  if (!decimal.test(p.weight) || kg < 0.1 || kg > 999999) errors.weight = 'Poids de 0,1 à 999 999 kg, deux décimales maximum.';
  if (!decimal.test(p.amount)) errors.amount = 'Indiquez un montant positif ou nul, avec deux décimales au maximum.';
  else if (p.byWeight && rate > 9999999) errors.amount = 'Le tarif par kg ne peut pas dépasser 9 999 999.';
  if (p.total>0 && p.payer==='partage' && (p.initial<=0 || p.initial>=p.total))
    errors.initial = 'L’acompte doit être positif et inférieur au tarif.';
  return errors;
}
