import { useJournal } from '../../offline/journal';
import React,{useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {colisApi} from '../../api/colis';
import type {Colis,ModePaiementEnum,ParcelPayer} from '../../types/models';
import {useAuthStore} from '../../stores/authStore';
import {useThemeColors} from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import {DocumentActions} from '../../components/DocumentActions';
import {Action} from '../users/shared';
import {cents,methods} from './payments';

export const payers:Record<ParcelPayer,string>={expediteur:'Expéditeur',destinataire:'Destinataire',partage:'Paiement partagé'};
export const amountText=(n:number,currency:string)=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+currency;
export function PaymentMode({value,change}:{value:ModePaiementEnum;change:(v:ModePaiementEnum)=>void}) {
  const theme=useThemeColors();
  return <>
    <SelectField label="Moyen de paiement" required value={value} onSelect={v=>change(v as ModePaiementEnum)}
      options={Object.entries(methods).map(([value,label])=>({value,label}))}/>
    {value!=='especes' && <Text style={{color:theme.textSecondary}}>Vérifiez la transaction avant de la saisir. Motoka ne déclenche aucun transfert.</Text>}
  </>;
}

const reference=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);

export function ParcelPayments({item}:{item:Colis}) {
  const theme=useThemeColors();
  const client=useQueryClient();
  const {role,user}=useAuthStore();
  const [open,toggle]=useState(false);
  const [refund,reverse]=useState(false);
  const [mode,change]=useState<ModePaiementEnum>('especes');
  const [input,edit]=useState('');
  const [reason,explain]=useState('');
  const [ref,renew]=useState(reference);
  const id=item.Idcolis;
  const offline = useJournal(s => s.offline);
  const history=useQuery({queryKey:['colis','payments',user?.id,id],enabled:!offline && open && !!item.payeur,
    queryFn:()=>colisApi.payments(id),staleTime:0});
  const total=cents(String(item.prix));
  const paid=open && history.data?history.data.paye_centimes:item.paye_centimes??0;
  const due=total-paid;
  const currency=item.devise??'CDF';
  const fmt=(n:number)=>amountText(n,currency);
  const amount=cents(input);
  const branch=item.Idsuccursale_reception;
  const canWrite=['enregistre','en_transit','livre'].includes(item.statut_enum) &&
    (!branch || !user?.Idsuccursale || role==='superAdmin' || branch===user.Idsuccursale);
  const canPay=canWrite && due>0 && (item.payeur!=='destinataire'||!!item.recu_le);
  const canRefund=canWrite && item.statut_enum!=='livre' && paid>0 && role!=='dispatcher';
  const save=useMutation({
    mutationFn:(payload:Parameters<typeof colisApi.pay>[1])=>colisApi.pay(id,payload),
    onSuccess:()=>{edit('');explain('');reverse(false);renew(reference());},
    onError:async(error,attempt)=>{
      const latest=await history.refetch();
      const receipt=latest.data?.data?.find(r=>r.reference===attempt.reference);
      if(receipt && receipt.agent_id===user?.id && receipt.centimes===attempt.centimes &&
         receipt.nature===attempt.nature && receipt.mode===attempt.mode){
        edit(''); explain(''); reverse(false); renew(reference());
        Alert.alert('Opération enregistrée','Reçu #'+receipt.id+' · '+fmt(receipt.centimes));
        return;
      }
      if (!useJournal.getState().offline) edit('');
      Alert.alert('Opération non confirmée',error.message);
    },
    onSettled:async()=>{await Promise.all(['colis','cashDay','course','courses','finance'].map(key=>client.invalidateQueries({queryKey:[key]})));},
  });
  const opening=useMutation({
    mutationFn:()=>colisApi.openingBalance(id,amount,currency,reason.trim()),
    onError:e=>Alert.alert('Reprise impossible',e.message),
    onSuccess:async()=>{
      edit('');explain('');toggle(false);
      await Promise.all(['colis','course','courses','finance','cashDay'].map(key=>client.invalidateQueries({queryKey:[key]})));
    },
  });
  if(!item.payeur) return <View style={{gap:10}}>
    <Text style={{color:theme.warning}}>Ancien colis · Paiement à vérifier dans les registres</Text>
    {canWrite && role!=='dispatcher' && item.prix!=null && total>0 && <>
      <Action label={open?'Fermer':'Vérifier le paiement antérieur'} onPress={()=>toggle(!open)}/>
      {open && <>
        <Text style={{color:theme.textSecondary}}>Consultez le registre avant de saisir le montant déjà payé. Indiquez 0 si aucun paiement n’a été reçu. Cette reprise unique ne crée aucun mouvement de caisse.</Text>
        <FormField label={'Déjà payé en '+currency} value={input} onChangeText={edit} keyboardType="decimal-pad"/>
        <FormField label="Référence du registre ou du reçu" value={reason} onChangeText={explain} maxLength={255}/>
        <Action label="Confirmer la reprise" disabled={offline||opening.isPending||!/^\d{1,13}([.,]\d{1,2})?$/.test(input)||amount>total||reason.trim().length<3}
          onPress={()=>Alert.alert('Confirmer définitivement ?',fmt(amount)+' déjà payés. Solde à percevoir à destination · '+fmt(total-amount),[
            {text:'Annuler',style:'cancel'},{text:'Confirmer',onPress:()=>opening.mutate()},
          ])}/>
      </>}
    </>}
  </View>;
  if(!total) return <Text style={{color:theme.success}}>Transport gratuit</Text>;
  const title=refund?'Rembourser':'Encaisser';
  const confirm=()=>Alert.alert(title+' '+fmt(amount)+' ?',item.CodeColis+' · '+methods[mode]+
    '\nReste dû après opération · '+fmt(due+(refund?amount:-amount)),[
    {text:'Annuler',style:'cancel'},{text:title,onPress:()=>save.mutate({reference:ref,mode,centimes:amount,
      nature:refund?'remboursement':'paiement',motif:refund?reason.trim():undefined,devise:currency,paye_avant:paid,dernier_recu:history.data?.data[0]?.id??0})},
  ]);
  return <View style={{backgroundColor:theme.background,padding:12,borderRadius:14,gap:10}}>
    <Text style={{color:due?theme.warning:theme.success,fontWeight:'800'}}>
      {due?(paid?'Partiellement payé':'Non payé'):'Payé intégralement'} · {payers[item.payeur]}
    </Text>
    <Text style={{color:theme.text}}>Payé · {fmt(paid)}   Reste dû · {fmt(due)}</Text>
    {due>0 && !item.recu_le && item.payeur==='destinataire' && <Text style={{color:theme.textSecondary}}>À encaisser au guichet d’arrivée.</Text>}
    <Action label={open?'Fermer les règlements':canPay?'Encaisser ou voir les reçus':'Règlements et reçus'} onPress={()=>toggle(!open)}/>
    {open && (history.error?<Action label="Réessayer le chargement" onPress={()=>void history.refetch()}/>:!history.data?
      <Text style={{color:theme.textSecondary}}>Chargement…</Text>:<>
      {canRefund && <Action disabled={save.isPending} label={refund?'Annuler le remboursement':'Préparer un remboursement'}
        onPress={()=>{reverse(!refund);edit('');explain('');renew(reference());}}/>}
      {(refund?canRefund:canPay) && <>
        <FormField label={title+' en '+currency} value={input} onChangeText={edit} keyboardType="decimal-pad"/>
        {!refund && <Text accessibilityRole="button" style={{color:theme.primary,paddingVertical:8}} onPress={()=>edit((due/100).toFixed(2))}>Encaisser tout le solde · {fmt(due)}</Text>}
        <PaymentMode value={mode} change={change}/>
        {refund && <FormField label="Motif du remboursement" required value={reason} onChangeText={explain} maxLength={255}/>}
        <Action label={title+' '+fmt(amount)} danger={refund} disabled={offline||!!history.error||history.isFetching||save.isPending||!amount||amount>(refund?paid:due)||(refund&&!reason.trim())} onPress={confirm}/>
      </>}
      {history.data.reprise && <Text style={{color:theme.text}}>Reprise hors caisse · {fmt(history.data.reprise.centimes)} · {history.data.reprise.justificatif} · Agent #{history.data.reprise.agent_id}</Text>}
      {!history.data.reprise && !history.data.data.length && <Text style={{color:theme.textSecondary}}>Aucun règlement enregistré.</Text>}
      {history.data.data.map(row=><View key={row.id} style={{gap:6,borderTopWidth:1,borderColor:theme.border,paddingTop:10}}>
        <Text style={{color:theme.text,fontWeight:'700'}}>#{row.id} · {row.nature==='paiement'?'Paiement':'Remboursement'} · {fmt(row.centimes)}</Text>
        <Text style={{color:theme.textSecondary}}>{methods[row.mode]} · Guichet #{row.Idsuccursale} · Agent #{row.agent_id}</Text>
        <Text style={{color:theme.textSecondary}}>{new Date(row.created_at).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi'})} · Reste dû {fmt(row.solde_centimes)}</Text>
        {!!row.motif && <Text style={{color:theme.text}}>{row.motif}</Text>}
        <DocumentActions type="recu-colis" id={row.id}/>
      </View>)}
    </>)}
  </View>;
}
