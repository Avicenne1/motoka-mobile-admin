import React,{useState} from 'react';
import {ActivityIndicator,Alert,Text,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuthStore} from '../../stores/authStore';
import {useThemeColors} from '../../stores/themeStore';
import {cashTransfers,availableActions,type Desk,type Transfer,type TransferAction,type TransferOrder} from '../../api/cashTransfers';
import ChoiceRow from '../../components/ChoiceRow';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import {Action,styles} from '../users/shared';
import {cents} from '../courses/payments';

const labels={demande:'À reverser',envoye:'En transit',refuse:'Retour attendu',recu:'Reçu',retourne:'Retourné',annule:'Demande annulée'};
const actions={envoyer:'Confirmer l’envoi',confirmer:'Confirmer la réception',refuser:'Refuser la réception',annuler:'Annuler la demande',retour:'Confirmer le retour des espèces'};
const reference=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const stamp=(date:string)=>new Date(date).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi'});

export function CashTransfers({params}:{params:Desk}) {
  const t=useThemeColors();
  const {role,user}=useAuthStore();
  const central=role==='superAdmin'||(role==='adminAgence'&&!user?.Idsuccursale);
  const desk=params.Idsuccursale;
  const client=useQueryClient();
  const focused=useIsFocused();
  const [page,go]=useState(1);
  const [view,select]=useState('En cours');
  const history=view==='Historique';
  const [target,choose]=useState('');
  const [input,edit]=useState('');
  const [note,write]=useState('');
  const [ref,renew]=useState(reference);
  const [decision,decide]=useState<{row:Transfer;action:TransferAction}>();
  const query=useQuery({
    queryKey:['cashDay','transfers',user?.id,params,history,page],
    queryFn:()=>cashTransfers.list(params,history,page),staleTime:0,refetchInterval:focused&&!history?20000:false,
  });
  const reset=()=>{edit('');write('');choose('');renew(reference());decide(undefined);};
  const changeView=(v:string)=>{select(v);go(1);reset();};
  const save=useMutation({
    mutationFn:(operation:TransferOrder|{row:Transfer;action:TransferAction;motif?:string})=>
      'row' in operation?cashTransfers.change(params,operation.row.id,operation.action,operation.row.centimes,operation.motif):
        cashTransfers.create(params,operation),
    onSuccess:r=>{changeView('En cours');Alert.alert('Transfert n° '+r.id,labels[r.etat]);},
    onError:e=>Alert.alert('Transfert non confirmé',e.message),
    onSettled:()=>client.invalidateQueries({queryKey:['cashDay']}),
  });
  const data=query.data;
  if(!data) return query.error?<Action label={query.error.message+' · Réessayer'} onPress={()=>void query.refetch()}/>:<ActivityIndicator/>;
  const branch=(id:number|null)=>id===null?'Siège':data.succursales.find(b=>b.Idsuccursale===id)?.nom??'Guichet #'+id;
  const money=(n:number)=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+params.devise;
  const card=[styles.card,{backgroundColor:t.surface,gap:10}];
  const muted={color:t.textSecondary};
  const heading=[styles.heading,{color:t.text}];
  const amount=cents(input);
  const pending=save.isPending || !!query.error;
  const request=view==='Demander';
  const buttons=['En cours','Historique','Envoyer',...(central?['Demander']:[])];
  const insufficient=!!data.caisse && amount>data.caisse.theorique;
  const summary=[['À reverser',data.a_reverser],['En transit et retours attendus',data.en_transit],['Reçu au siège depuis le début',data.recu_siege]] as const;
  const negative=decision?.action==='annuler'||decision?.action==='refuser';
  const count=decision?.action==='confirmer'||decision?.action==='retour';
  return <>
    <View style={card}>
      <Text style={heading}>{desk?branch(desk):'Toutes les succursales'}</Text>
      {data.caisse && <View style={{gap:5,borderRadius:12,padding:12,backgroundColor:t.background}}>
        <Text style={muted}>{data.caisse.ouverte?'Caisse ouverte · Espèces attendues':data.caisse.compte!=null?'Caisse clôturée · Espèces comptées':'Caisse non ouverte · Espèces attendues'}</Text>
        <Text style={{fontSize:22,fontWeight:'800',color:t.text}}>{money(data.caisse.compte??data.caisse.theorique)}</Text>
        {!data.caisse.ouverte && <Text style={muted}>Les mouvements d’espèces nécessitent une caisse ouverte dans l’onglet Journée.</Text>}
      </View>}
      {summary.map(([label,value])=><View key={label} style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>
        <Text style={[muted,{flexGrow:1}]}>{label}</Text>
        <Text style={{color:t.text,fontWeight:'800'}}>{money(value)}</Text>
      </View>)}
      {!desk && data.par_origine.map(row=><Text key={row.origine+'-'+row.etat} style={{color:t.text}}>
        {branch(row.origine)} · {labels[row.etat]} · {money(Number(row.montant))}
      </Text>)}
      <Text style={muted}>Les espèces en transit sont déjà sorties du guichet de départ. Le cumul du siège ne représente pas son solde disponible.</Text>
    </View>
    <ChoiceRow label="Transferts" selected={view} select={changeView} options={buttons.map(value=>({value,label:value}))}/>
    {!!query.error && <Text style={{color:t.warning}} onPress={()=>void query.refetch()}>Actualisation impossible · Réessayer</Text>}
    {request || view==='Envoyer'?<View style={card}>
      {!desk?<Text style={muted}>Sélectionnez la succursale de départ dans le filtre ci-dessus.</Text>:<>
        <Text style={heading}>{request?'Demander un reversement au siège':'Envoyer des espèces'}</Text>
        <Text style={muted}>{request?'Le guichet devra confirmer la sortie des fonds.':'Ouvrez la caisse du jour et enregistrez seulement les fonds effectivement remis. Pour une demande existante, passez par « En cours ».'}</Text>
        {!request && <SelectField label="Destination" required value={target} onSelect={choose} options={[
          ...(!central?[{label:'Siège de l’agence',value:'siege'}]:[]),
          ...data.succursales.filter(b=>b.Idsuccursale!==desk).map(b=>({label:b.nom+' · '+b.ville,value:String(b.Idsuccursale)})),
        ]}/>}
        <FormField label={'Montant en '+params.devise} keyboardType="decimal-pad" value={input} onChangeText={edit} required/>
        <FormField label="Motif" value={note} onChangeText={write} maxLength={255} required/>
        {!request && insufficient && <Text style={{color:t.error}}>Le montant dépasse les espèces disponibles.</Text>}
        {!request && target==='siege' && data.a_reverser>0 && <Text style={{color:t.warning}}>Traitez la demande du siège dans « En cours ».</Text>}
        <Action label={request?'Envoyer la demande':'Enregistrer l’envoi'} disabled={pending||!amount||note.trim().length<3||(!request&&(!target||!data.caisse?.ouverte||insufficient||(target==='siege'&&data.a_reverser>0)))}
          onPress={()=>{
            const destination=request||target==='siege'?null:Number(target);
            Alert.alert(request?'Demander ce montant ?':'Espèces remises ?',branch(desk)+' → '+branch(destination)+'\n'+money(amount),[
              {text:'Annuler',style:'cancel'},{text:'Confirmer',onPress:()=>save.mutate({action:request?'demander':'envoyer',
                destination,centimes:amount,motif:note.trim(),reference:ref})},
            ]);
          }}/>
      </>}
    </View>:<>
      {!data.data.data.length && <Text style={muted}>Aucun transfert dans cette sélection.</Text>}
      {data.data.data.map(row=><View key={row.id} style={card}>
        <Text style={{color:row.etat==='refuse'?t.error:t.primary,fontWeight:'700'}}>#{row.id} · {labels[row.etat]}</Text>
        <Text style={heading}>{branch(row.origine)} → {branch(row.destination)}</Text>
        <Text style={{fontSize:21,fontWeight:'800',color:t.text}}>{money(row.centimes)}</Text>
        <Text style={{color:t.text}}>{row.motif}</Text>
        {!!row.justification && <Text style={{color:t.warning}}>{row.justification}</Text>}
        {(['creation','envoi','decision','retour'] as const).map(key=>{
          const when=row[`${key}_le` as const],agent=row[`${key}_par` as const];
          if(!when||!agent||key==='creation' && when===row.envoi_le && agent===row.envoi_par) return null;
          return <Text key={key} style={muted}>{{creation:'Demande',envoi:'Envoi',decision:row.etat==='retourne'?'Refus':labels[row.etat],retour:'Retour'}[key]} · {data.agents[agent]??'Agent'} #{agent} · {stamp(when)}</Text>;
        })}
        {!desk && row.destination && row.etat==='envoye' && <Text style={muted}>Sélectionnez le guichet d’arrivée pour traiter cet envoi.</Text>}
        {decision?.row.id===row.id && decision.row.etat===row.etat?<View style={{gap:8}}>
          {negative && <FormField label="Justification" value={note} onChangeText={write} maxLength={255} required/>}
          {count && <FormField label={'Espèces reçues en '+params.devise} keyboardType="decimal-pad" value={input} onChangeText={edit}
            error={input && amount!==row.centimes?'Le montant compté doit correspondre à l’envoi.':undefined}/>}
          {decision.action==='envoyer' && row.centimes>(data.caisse?.theorique??0) && <Text style={{color:t.error}}>Espèces insuffisantes pour ce reversement.</Text>}
          <Action label={actions[decision.action]} disabled={pending||(!negative && !(decision.action==='confirmer' && row.destination===null) && !data.caisse?.ouverte)||(decision.action==='envoyer' && row.centimes>(data.caisse?.theorique??0))||(count&&amount!==row.centimes)||(negative&&note.trim().length<3)}
            onPress={()=>Alert.alert(actions[decision.action]+' ?',money(row.centimes)+' · #'+row.id,[
              {text:'Annuler',style:'cancel'},{text:'Confirmer',onPress:()=>save.mutate({...decision,motif:negative?note.trim():undefined})},
            ])}/>
          <Action label="Retour" disabled={pending} onPress={reset}/>
        </View>:availableActions(row,desk,central,user?.id??0).map(action=><Action key={action} disabled={pending}
          label={actions[action]} onPress={()=>{reset();decide({row,action});}}/>)}
      </View>)}
      {page>1 && <Action label="Précédent" onPress={()=>{reset();go(page-1);}}/>}
      {page<data.data.last_page && <Action label="Suivant" onPress={()=>{reset();go(page+1);}}/>}
    </>}
  </>;
}
