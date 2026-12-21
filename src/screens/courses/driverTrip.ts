import type { Course } from '../../types/models';

export function driverStep(trip:Course) {
  if (trip.statut_enum === 'en_attente') return {
    step:'depart' as const, label:'le départ', sent:trip.depart_signale_le, branch:'de départ',
  };
  if (trip.statut_enum === 'en_cours') return {
    step:'arrivee' as const, label:'l’arrivée', sent:trip.arrivee_signale_le, branch:'d’arrivée',
  };
  return null;
}

function priority(trip:Course) {
  if (trip.statut_enum === 'en_cours') return 0;
  return trip.depart_signale_le ? 1 : 2;
}

export function driverSchedule(trips:Course[]) {
  const time = (c:Course) => Date.parse(c.departureTime ?? '') || Infinity;
  return trips.filter(t=>driverStep(t)).sort((a,b)=>
    priority(a)-priority(b) || time(a)-time(b) || a.Idcource-b.Idcource);
}
