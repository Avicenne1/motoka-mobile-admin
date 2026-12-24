import type {Reservation} from './traveller';

export type Snapshot = {token:string;server?:string;updated:number;rows:Reservation[]};

export function upcoming(rows:Reservation[], now=Date.now()) {
  return rows.filter(row=>row.etat==='confirmee' && Date.parse(row.depart_le)>now &&
    row.voyageurs.some(person=>person.billet && !person.embarque))
    .sort((a,b)=>Date.parse(a.depart_le)-Date.parse(b.depart_le));
}

export function restoreWallet(raw:string|null,token:string,server?:string):Snapshot|undefined {
  if(!raw) return;
  try {
    const saved:Snapshot=JSON.parse(raw);
    if(saved.token===token && saved.server===server && Number.isFinite(saved.updated))
      return {...saved,rows:upcoming(saved.rows)};
  } catch { return; }
}

export function countdown(departure:string,now:number) {
  const minutes=Math.ceil((Date.parse(departure)-now)/60000);
  if(!(minutes>0)) return 'Heure de départ atteinte';
  const days=Math.floor(minutes/1440);
  const hours=Math.floor(minutes%1440/60);
  return 'Dans '+[days && days+' j',hours && hours+' h',minutes%60 && minutes%60+' min'].filter(Boolean).join(' ');
}
