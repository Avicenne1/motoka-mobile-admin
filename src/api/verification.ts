import {apiClient} from './client';

export const steps=['enregistre','affecte','en_transit','disponible','remise_validee','recupere'] as const;
export const labels={
  enregistre:'Colis enregistré',affecte:'Affecté à une course',en_transit:'En transit',
  disponible:'Disponible au retrait',remise_validee:'Code de remise validé',recupere:'Colis retiré',
  valide:'Billet valide',utilise:'Billet déjà contrôlé',clos:'Embarquement clos',
  annule:'Billet annulé ou expiré',indisponible:'À vérifier auprès de l’agence',
};
type Common={agence:string|null;depart:string|null;arrivee:string|null};
export type Result=Common & (
  {type:'colis';etat:typeof steps[number]|'indisponible';guichet:string|null;adresse:string|null;recu_le:string|null;enregistre_le:string|null}
  |{type:'billet';etat:'valide'|'utilise'|'clos'|'annule'|'indisponible';depart_le:string|null;siege:number|null}
);
export async function verify(raw:string) {
  const reference=raw.trim().toUpperCase();
  if(!/^(MOT-[A-F0-9]{12}|MTK-[A-F0-9]{16})$/.test(reference))
    throw new Error('Utilisez la référence complète MOT- du colis ou MTK- du billet. Le code de retrait reste confidentiel.');
  const {data}=await apiClient.post<Result>('/public/verification',{reference},{headers:{Authorization:null}});
  if(!data || !Object.hasOwn(labels,data.etat) || data.type!==(reference.startsWith('MOT-')?'colis':'billet'))
    throw new Error('Réponse indisponible. Réessayez plus tard.');
  return data;
}

export function parcelMessage(code:string) {
  if(!/^MOT-[A-F0-9]{12}$/.test(code)) throw new Error('Référence de colis invalide.');
  return 'whatsapp://send?text='+encodeURIComponent(code);
}
