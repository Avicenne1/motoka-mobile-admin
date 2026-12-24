export type SalesRules={
  version:number;reservation:number|null;acompte:number;embarquement:number|null;annulation:number|null;
  modification:number|null;poids_colis:number|null;bagages:string;colis:string;report:string;
};
export function minimum(total:number,percent=100) {
  return Math.ceil(total*percent/100);
}
export function ruleLines(r:SalesRules) {
  const cutoff=(n:number)=>n===0?'au départ':n+' min avant le départ';
  return [
    r.reservation?'Réservation en ligne · '+r.reservation+' min maximum, dans la limite du guichet.':'',
    r.acompte===100?'Paiement intégral au guichet.':'Acompte minimum de '+r.acompte+' % pour émettre les billets. Le solde reste dû.',
    r.embarquement!=null?'Fin de l’embarquement · '+cutoff(r.embarquement)+'.':'',
    r.annulation!=null?'Annulation et remboursement · limite '+cutoff(r.annulation)+'.':'',
    r.modification!=null?'Modification au guichet · limite '+cutoff(r.modification)+'.':'',
    r.bagages?'Bagages · '+r.bagages:'',
    r.poids_colis?'Poids maximal par colis · '+r.poids_colis+' kg.':'',
    r.colis?'Colis · '+r.colis:'',
    r.report?'Report · '+r.report:'',
  ].filter(Boolean);
}
