import { apiClient } from './client';

export type DocumentType = 'recu-colis' | 'billet' | 'manifeste' | 'colis' | 'recu' | 'finances' | 'caisse';
export type Format = 'pdf' | 'xlsx';

export async function travellerTicket(token:string, booking:number, passenger:number) {
  const path = '/voyageur/reservations/'+booking+'/billets/'+passenger;
  const response = await apiClient.get<ArrayBuffer>(path, {
    headers:{Authorization:'Bearer '+token}, responseType:'arraybuffer',timeout:60000,
  });
  return documentBytes(response.data,'pdf');
}

export async function download(type: DocumentType, id: number | undefined, params: object, format: Format) {
  const path = '/documents/' + type + (id == null ? '' : '/' + id);
  const response = await apiClient.get<ArrayBuffer>(path, {
    params: { ...params, format }, responseType: 'arraybuffer', timeout: 60000,
  });
  return documentBytes(response.data,format);
}

function documentBytes(data:ArrayBuffer,format:Format) {
  const raw = new Uint8Array(data);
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

export type CommercialType='billet'|'recu'|'recu-colis'|'colis';
export type CommercialTexts=Record<'entete'|'coordonnees'|'mention'|'merci'|'pied'|'billet'|'recu'|'colis',string>;
export type DocumentSettings={nom:string;contact:string;version:number;textes:CommercialTexts;
  limites:Record<keyof CommercialTexts,number>};
export async function previewDocument(id:number,type:CommercialType,textes:CommercialTexts) {
  const response=await apiClient.post<ArrayBuffer>('/agences/'+id+'/documents/apercu',{type,textes},
    {responseType:'arraybuffer',timeout:60000});
  return documentBytes(response.data,'pdf');
}
