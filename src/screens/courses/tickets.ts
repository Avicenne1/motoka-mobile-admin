import type { CourseDetail, Passager } from '../../types/models';

export function ticketCents(row: Passager) {
  if (row.tarif_unitaire == null) return Math.round(Number(row.tarif_paye) * 100);
  return Math.round(Number(row.tarif_unitaire) * 100) * row.nombre_sieges;
}

export function ticketSummary(course: CourseDetail) {
  const rows = course.statut_enum === 'annulee' ? [] : (course.passagers ?? []).filter(p => !p.annule_le);
  const seats = rows.reduce((sum, p) => sum + p.nombre_sieges, 0);
  const issued = rows.filter(p => p.billet);
  return {
    seats,
    remaining: Math.max(0, (course.capacite_sieges ?? 0) - seats - (course.plan_sieges?.bloques?.length ?? 0)),
    issuedSeats: issued.reduce((sum, p) => sum + p.nombre_sieges, 0),
    total: issued.filter(p => p.devise === 'CDF').reduce((sum, p) => sum + ticketCents(p), 0) / 100,
    allIssued: rows.length > 0 && rows.every(p => p.billet && p.devise === 'CDF' && p.tarif_unitaire != null),
  };
}

export function ticketText(course: CourseDetail, row: Passager) {
  if (!row.billet || row.annule_le || course.statut_enum === 'annulee') return '';
  return [
    'MOTOKA · Billet ' + row.billet,
    course.nomCourse + ' · #' + course.Idcource,
    course.AdresseDepart + ' → ' + course.AdresseArrive,
    course.departureTime ? new Date(course.departureTime).toLocaleString('fr-FR') : 'Départ à confirmer',
    ...(course.arrivalTime ? ['Arrivée prévue · ' + new Date(course.arrivalTime).toLocaleString('fr-FR')] : []),
    ...(row.sieges?.length ? ['Sièges · ' + row.sieges.join(', ')] : []),
    row.nomPassager + ' · ' + row.nombre_sieges + ' place(s)',
    'Tarif total · ' + (ticketCents(row) / 100).toFixed(2) + ' ' + row.devise,
    'Billet de transport sans justificatif de paiement',
  ].join('\n');
}

export function manifest(course: CourseDetail) {
  const people = course.statut_enum === 'annulee' ? [] : (course.passagers ?? [])
    .filter(p => !p.annule_le).flatMap(p => p.voyageurs ?? []);
  const present = people.filter(p => p.embarque_le).length;
  return { people, present, missing: people.length - present };
}

export function individual(row: Passager, person: import('../../types/models').Voyageur): Passager {
  return { ...row, billet: person.billet, embarque_le: person.embarque_le,
    nomPassager: person.nom || 'Nom à compléter', nombre_sieges: 1, sieges: person.siege ? [person.siege] : [],
    tarif_paye: row.tarif_unitaire == null ? Number(row.tarif_paye) / row.nombre_sieges : row.tarif_paye };
}

export function currentTicket(course: CourseDetail, row: Passager) {
  const booking = course.passagers?.find(p => p.Idpassager === row.Idpassager);
  const person = booking?.voyageurs?.find(v => v.billet === row.billet);
  if (!booking || booking.annule_le || !person?.nom || person.embarque_le || course.statut_enum !== 'en_attente') return;
  return individual(booking, person);
}
