import type {Reservation} from './traveller';

export type Journey=Pick<Reservation,'id'|'depart'|'arrivee'|'depart_le'|'echeance_le'> & {gratuit?:boolean};
export type Notice={gratuit?:boolean;id:number;title:string;body:string;at:number;changed:boolean;issued:boolean;start:string};
export function notices(rows:Journey[],previous:Notice[],now:number):Notice[] {
  return rows.flatMap(row=>{
    const prior=previous.find(n=>n.id===row.id);
    const issued=!row.echeance_le;
    const time=row.echeance_le||row.depart_le;
    const at=Date.parse(time);
    if(!(at>now)) return [];
    const changed=!!prior && (Date.parse(prior.start)!==Date.parse(row.depart_le) || prior.changed);
    const title=row.gratuit&&!issued?'Retrait gratuit au guichet':changed?(issued?'Horaire modifié · Billet disponible':'Horaire modifié · Paiement attendu'):
      issued?(at-now<=7200000?'Départ imminent':'Billet émis'):'Paiement au guichet';
    const format=(iso:string)=>new Date(iso).toLocaleString('fr-FR',{
      timeZone:'Africa/Lubumbashi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    const body=row.depart+' → '+row.arrivee+' · #'+row.id+'\nDépart le '+format(row.depart_le)+
      (issued?'':(row.gratuit?' · Retrait avant le ':' · Réglez avant le ')+format(time));
    return [{gratuit:row.gratuit,id:row.id,title,body,at,issued,changed,start:row.depart_le}];
  }).sort((a,b)=>a.at-b.at);
}

export function reminders(list:Notice[],now:number) {
  return list.flatMap(n=>(n.issued?[120,30]:[60]).map(minutes=>({
    key:'motoka-voyage-'+n.id+'-'+n.at+'-'+minutes+'-'+Number(n.issued)+(n.gratuit?'-free':''),
    date:n.at-minutes*60000,
    title:n.issued?'Départ dans '+(minutes===120?'2 h':'30 min'):n.gratuit?'Billet à retirer dans l’heure':'Paiement à effectuer dans l’heure',
  }))).filter(r=>r.date>now).sort((a,b)=>a.date-b.date).slice(0,40);
}
