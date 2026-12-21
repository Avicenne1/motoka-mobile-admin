import { apiClient } from './client';

export type DocumentType = 'billet' | 'manifeste' | 'colis' | 'recu' | 'finances' | 'caisse';
export type Format = 'pdf' | 'xlsx';

export async function download(type: DocumentType, id: number | undefined, params: object, format: Format) {
  const path = '/documents/' + type + (id == null ? '' : '/' + id);
  const response = await apiClient.get<ArrayBuffer>(path, {
    params: { ...params, format }, responseType: 'arraybuffer', timeout: 60000,
  });
  const raw = new Uint8Array(response.data);
  // Older servers can prepend whitespace during PHP bootstrap.
  let offset = 0;
  while (offset < 32 && [9,10,13,32].includes(raw[offset])) offset++;
  const bytes = offset ? raw.slice(offset) : raw;
  const signature = format === 'pdf' ? '%PDF-' : 'PK';
  if (!signature.split('').every((ch,i) => bytes[i] === ch.charCodeAt(0)))
    throw new Error('Document invalide. Actualisez les données avant de réessayer.');
  return bytes;
}

export function period(day: string, kind: 'Jour' | 'Mois' | 'Année') {
  return { du: kind === 'Jour' ? day : kind === 'Mois' ? day.slice(0,7) + '-01' : day.slice(0,4) + '-01-01', au: day };
}
