import React,{useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Text,View} from 'react-native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {apiClient} from '../../api/client';
import {ruleLines,type SalesRules} from '../../api/salesRules';
import {useAuthStore} from '../../stores/authStore';
import {useThemeColors} from '../../stores/themeStore';
import {useIdentity} from '../../components/AgencyBrand';
import FormField from '../../components/forms/FormField';
import {Action,ScopeFields,styles} from '../users/shared';

const url=(id:number)=>'/agences/'+id+'/conditions';
const key=(id:number)=>['sales-rules',id];
const numeric=[
  ['reservation','Durée maximale de réservation en ligne (min)',1,43200],
  ['acompte','Minimum à payer au guichet (%)',1,100],
  ['embarquement','Fermeture de l’embarquement (min)',0,1440],
  ['annulation','Annulation et remboursement (min)',0,43200],
  ['modification','Modification avant émission (min)',0,43200],
  ['poids_colis','Poids maximal par colis (kg)',0.1,999999],
] as const;
const instructions=[['bagages','Bagages autorisés'],['colis','Consignes pour les colis'],['report','Conditions de report au guichet']] as const;
const format=(data:SalesRules)=>Object.fromEntries(Object.entries(data).map(([k,v])=>[k,String(v??'')]));

function Editor({id,published,reload}:{id:number;published:SalesRules;reload:()=>void}) {
  const t=useThemeColors();
  const client=useQueryClient();
  const [base,remember]=useState(published);
  const [values,set]=useState(()=>format(base));
  const {data:identity}=useIdentity(id);
  const card=[styles.card,{backgroundColor:t.surface,gap:10}];
  const heading=[styles.heading,{color:t.text}];
  const muted={color:t.textSecondary};
  const draft={...base};
  const errors:Record<string,string>={};
  for(const [k,,min,max] of numeric){
    const raw=values[k].trim().replace(',','.');
    if(!raw && k!=='acompte'){draft[k]=null;continue;}
    if(!(k==='poids_colis'?/^\d+(\.\d{1,2})?$/:/^\d+$/).test(raw)||Number(raw)<min||Number(raw)>max){
      errors[k]='Valeur attendue entre '+min+' et '+max+'.';
    } else draft[k]=Number(raw);
  }
  for(const [k] of instructions) draft[k]=values[k].trim();
  const dirty=JSON.stringify(draft)!==JSON.stringify(base);
  const conflict=published.version!==base.version;
  const invalid=Object.keys(errors).length>0;
  function reset(next:SalesRules){remember(next);set(format(next));}
  const save=useMutation({
    mutationFn:async()=>(await apiClient.post<{data:SalesRules}>(url(id),draft)).data.data,
    onSuccess:rules=>{
      client.setQueryData(key(id),rules);reset(rules);
      Alert.alert('Règles publiées','Les réservations existantes conservent leurs conditions.');
    },
    onError:e=>{Alert.alert('Publication impossible',e.message);reload();},
  });
  const update=(k:string,v:string)=>set(old=>({...old,[k]:v}));
  return <>
    <View style={card}>
      <Text style={heading}>{identity?.nom??'Agence #'+id} · Version {base.version}</Text>
      <Text style={muted}>La première échéance entre la durée de réservation, la limite de paiement de la course et la fermeture de l’embarquement s’applique.</Text>
      {numeric.slice(0,2).map(([k,label])=><FormField key={k} label={label} value={values[k]} required={k==='acompte'}
        keyboardType="number-pad" error={errors[k]} editable={!save.isPending} onChangeText={v=>update(k,v)}/>)}
      <Text style={muted}>100 % exige le paiement intégral des réservations en ligne. Un acompte émet les billets et laisse un solde à encaisser.</Text>
    </View>
    <View style={card}>
      <Text style={heading}>Délais avant le départ</Text>
      <Text style={muted}>Indiquez les minutes avant le départ prévu. Zéro fixe la limite à l’heure du départ. Un champ vide conserve les contrôles habituels sans ajouter de délai.</Text>
      {numeric.slice(2,5).map(([k,label])=><FormField key={k} label={label} keyboardType="number-pad"
        value={values[k]} error={errors[k]} editable={!save.isPending} onChangeText={v=>update(k,v)}/>)}
    </View>
    <View style={card}>
      <Text style={heading}>Transport et reports</Text>
      <FormField label={numeric[5][1]} keyboardType="decimal-pad" value={values.poids_colis}
        error={errors.poids_colis} editable={!save.isPending} onChangeText={v=>update('poids_colis',v)}/>
      <Text style={muted}>Le poids est contrôlé à l’enregistrement du colis. Les trois consignes ci-dessous sont destinées aux voyageurs. Les reports sont traités par l’agence.</Text>
      {instructions.map(([k,label])=><FormField key={k} label={label} value={values[k]} maxLength={300} multiline
        editable={!save.isPending} onChangeText={v=>update(k,v)}/>)}
    </View>
    <View style={card}>
      <Text style={heading}>Aperçu voyageur</Text>
      {invalid?<Text style={{color:t.error}}>Corrigez les valeurs indiquées avant publication.</Text>:
        ruleLines(draft).map(line=><Text key={line} style={{color:t.text}}>{line}</Text>)}
      {conflict && <Text style={{color:t.error}}>Une autre version a été publiée. Rechargez les règles.</Text>}
      <Action label="Publier les règles" disabled={!dirty||invalid||conflict||save.isPending}
        onPress={()=>Alert.alert('Confirmer les nouvelles règles ?', 'Elles s’appliqueront aux nouvelles réservations et aux nouveaux colis.',
          [{text:'Retour'},{text:'Publier',onPress:()=>save.mutate()}])}/>
      {(dirty||conflict||invalid) && <Action label="Revenir aux règles publiées" disabled={save.isPending} onPress={()=>reset(published)}/>}
    </View>
  </>;
}

export default function SalesRulesScreen(){
  const t=useThemeColors();
  const {user,role}=useAuthStore();
  const [agency,choose]=useState(role==='superAdmin'?'':String(user?.Idagence??''));
  const id=Number(agency);
  const q=useQuery({queryKey:key(id),enabled:!!id,retry:false,staleTime:0,
    queryFn:async()=>(await apiClient.get<{data:SalesRules}>(url(id))).data.data});
  return <ScrollView style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {role==='superAdmin' && <ScopeFields agency={agency} branch="" hideBranch onAgency={choose} onBranch={()=>{}}/>}
    {q.data?<Editor key={id} id={id} published={q.data} reload={()=>q.refetch()}/>:q.error?
      <Action label={q.error.message+' · Réessayer'} onPress={()=>q.refetch()}/>:q.isLoading?<ActivityIndicator color={t.primary}/>:null}
  </ScrollView>;
}
