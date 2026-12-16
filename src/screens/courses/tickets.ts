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
    remaining: Math.max(0, (course.capacite_sieges ?? 0) - seats),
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
    row.nomPassager + ' · ' + row.nombre_sieges + ' place(s)',
    'Tarif total · ' + (ticketCents(row) / 100).toFixed(2) + ' ' + row.devise,
    'Billet de transport sans justificatif de paiement',
  ].join('\n');
}
