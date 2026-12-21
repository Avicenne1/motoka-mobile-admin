import type { CourseDetail, Itineraire } from '../../types/models';

function point(lat: unknown, lng: unknown, address: string) {
  return lat != null && lng != null && (Number(lat) || Number(lng)) ? lat + ',' + lng : address;
}

export function directions(line?: Itineraire | null, trip?: CourseDetail, guide = false) {
  const origin = trip ? point(trip.LatitudeDepart, trip.LongitudeDepart, trip.AdresseDepart)
    : point(line?.latitude_depart, line?.longitude_depart, line?.adresse_depart ?? '');
  const end = trip ? point(trip.LatitudeArrivee, trip.LongitudeArrive, trip.AdresseArrive)
    : point(line?.latitude_arrivee, line?.longitude_arrivee, line?.adresse_arrivee ?? '');
  const via = (line?.etapes ?? []).slice(guide ? trip?.passages?.length ?? 0 : 0)
    .map(s => [s.adresse || s.nom, s.ville].filter(Boolean).join(', '));
  const params = ['api=1', 'travelmode=driving', 'destination=' + encodeURIComponent(end)];
  if (guide) params.push('dir_action=navigate');
  else params.push('origin=' + encodeURIComponent(origin));
  if (via.length) params.push('waypoints=' + encodeURIComponent(via.join('|')));
  return 'https://www.google.com/maps/dir/?' + params.join('&');
}
