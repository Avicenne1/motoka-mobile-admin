import React, {useState} from 'react';
import {ActivityIndicator, Alert, ScrollView, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useIsFocused} from '@react-navigation/native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import type {MoreStackParamList} from '../../navigation/AppNavigator';
import type {PaginatedResponse} from '../../types/models';
import {apiClient} from '../../api/client';
import {useAuthStore} from '../../stores/authStore';
import {useThemeColors} from '../../stores/themeStore';
import {Action,ScopeFields,styles} from '../users/shared';
import ChoiceRow from '../../components/ChoiceRow';
import FormField from '../../components/forms/FormField';
import {cents} from '../courses/payments';

const url='/finances/controle';
const views={attente:'À valider',journal:'Journal',alertes:'Doublons possibles',plafonds:'Plafonds'};
type Row={id:number;nom:string;role?:string;branche?:number;action?:string;libelle?:string;
  centimes:number|null;motif?:string;created_at?:string;alerte?:boolean};
type Report={central:boolean;lignes:PaginatedResponse<Row>};
const money=(n:number,unit:string)=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+unit;

function Decision({row,agency,unit,close}:{row:Row;agency:number;unit:string;close:()=>void}) {
  const t=useThemeColors();
  const client=useQueryClient();
  const [reason,write]=useState('');
  const [value,edit]=useState(row.role && row.centimes!==null?String(row.centimes/100):'');
  const valid=/^\d{1,12}([.,]\d{1,2})?$/.test(value.trim());
  const save=useMutation({
    mutationFn:async(action:string)=>{
      const base={Idagence:agency,devise:unit,motif:reason.trim()};
      if(row.role) await apiClient.post(url+'/plafonds',{...base,agent:row.id,avant:row.centimes,
        centimes:action==='remove'?null:cents(value)});
      else await apiClient.post(url+'/'+row.id,{...base,decision:action});
    },
    onSuccess:()=>{close();Alert.alert('Décision enregistrée');},
    onError:e=>Alert.alert('Opération impossible',e.message),
    onSettled:()=>Promise.all(['finance','cashDay','notifications'].map(key=>client.invalidateQueries({queryKey:[key]}))),
  });
  function button(action:string,label:string,detail:string) {
    return <Action label={label} danger={action==='refuse'||action==='remove'}
      disabled={save.isPending || reason.trim().length<3 || (action==='set'&&!valid)}
      onPress={()=>Alert.alert(label,row.nom+' · '+detail+'\n'+reason.trim(),
        [{text:'Annuler'},{text:'Confirmer',onPress:()=>save.mutate(action)}])}/>;
  }
  return <View style={[styles.card,{backgroundColor:t.surface}]}>
    <Text style={[styles.heading,{color:t.text}]}>{row.nom} · #{row.id}</Text>
    {row.role?<><Text style={{color:t.textSecondary}}>Zéro impose une validation pour toute dépense manuelle.</Text>
      <FormField label={'Plafond par opération en '+unit} keyboardType="decimal-pad" value={value} onChangeText={edit}
        required error={value&&!valid?'Montant positif ou nul avec deux décimales maximum.':undefined}/></>:
      <Text style={{color:t.text}}>{row.libelle} · {money(row.centimes!,unit)}{'\n'}{row.motif}</Text>}
    <FormField label="Justification (3 caractères minimum)" value={reason} onChangeText={write} maxLength={255} required/>
    {row.role?<>{button('set','Fixer le plafond',money(cents(value),unit))}
      {row.centimes!==null && button('remove','Retirer le plafond','Sans limite en '+unit)}</>:
      <>{button('approuve','Approuver la dépense',money(row.centimes!,unit))}
        {button('refuse','Refuser la dépense',money(row.centimes!,unit))}</>}
    <Action label="Retour" disabled={save.isPending} onPress={close}/>
  </View>;
}

export default function ControlScreen({route}:NativeStackScreenProps<MoreStackParamList,'Control'>) {
  const t=useThemeColors();
  const user=useAuthStore(s=>s.user);
  const role=useAuthStore(s=>s.role);
  const focused=useIsFocused();
  const [agency,setAgency]=useState(String(route.params?.agency??user?.Idagence??''));
  const [unit,choose]=useState(route.params?.devise||'CDF');
  const [view,select]=useState(route.params?.pending?'attente':'journal');
  const [page,setPage]=useState(1);
  const [row,open]=useState<Row>();
  const params={Idagence:Number(agency),devise:unit,vue:view,page};
  const q=useQuery({queryKey:['finance','control',user?.id,params],enabled:focused && !!agency && !row,retry:false,
    queryFn:async()=>(await apiClient.get<{data:Report}>(url,{params})).data.data,
    refetchInterval:focused&&!row?60000:false});
  const data=q.data;
  const card=[styles.card,{backgroundColor:t.surface}];
  const heading=[styles.heading,{color:t.text}];
  const muted={color:t.textSecondary};
  return <ScrollView key={row?'editor':'list'} style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {row?<Decision agency={Number(agency)} unit={unit} row={row} close={()=>{open(undefined);setPage(1);}}/>:<>
      <View style={card}>
        {role==='superAdmin' && <ScopeFields agency={agency} branch="" hideBranch onAgency={v=>{setAgency(v);setPage(1);}} onBranch={()=>{}}/>}
        <ChoiceRow label="Devise" selected={unit} select={v=>{choose(v);setPage(1);}} options={['CDF','USD'].map(value=>({value,label:value}))}/>
        <ChoiceRow label="Contrôle" selected={view} select={v=>{select(v);setPage(1);}}
          options={Object.entries(views).filter(([k])=>k!=='plafonds'||role==='adminAgence'||role==='superAdmin').map(([value,label])=>({value,label}))}/>
        <Text style={muted}>{view==='plafonds'?'Par opération et par devise. Au-delà du plafond, les saisies manuelles attendent une décision et les factures fournisseurs doivent être réglées par l’agence.':
          view==='attente'?'Ces demandes restent hors caisse et hors budget avant validation.':
          view==='alertes'?'Même agent, date, succursale, montant et libellé. Vérifiez les justificatifs avant une annulation.':
          'Recettes, dépenses et décisions depuis l’activation du contrôle.'}</Text>
        {!!agency && <Action label="Actualiser" disabled={q.isFetching} onPress={()=>q.refetch()}/>}
      </View>
      {q.error?<Text style={{color:t.error}}>{q.error.message}</Text>:q.isLoading?<ActivityIndicator/>:data && <>
        {!data.lignes.data.length && <Text style={muted}>Aucune ligne dans cette sélection.</Text>}
        {data.lignes.data.map(item=><View key={item.id} style={card}>
          <Text style={heading}>{item.action??item.nom}</Text>
          <Text style={muted}>{item.action?item.nom:item.role??'Demande #'+item.id} · {item.branche?'Succursale #'+item.branche:'Agence'}</Text>
          {!!item.created_at && <Text style={muted}>{item.created_at} UTC</Text>}
          {!!item.libelle && <Text style={{color:t.text}}>{item.libelle}</Text>}
          <Text style={heading}>{item.centimes===null?'Sans plafond':money(item.centimes,unit)}</Text>
          {!!item.motif && <Text style={muted}>{item.motif}</Text>}
          {!!item.alerte && <Text style={{color:t.error}}>Doublon possible</Text>}
          {data.central && (view==='attente'||view==='plafonds') &&
            <Action label={view==='attente'?'Examiner':'Modifier le plafond'} onPress={()=>open(item)}/>}
        </View>)}
        {page>1 && <Action label="Page précédente" onPress={()=>setPage(page-1)}/>}
        {page<data.lignes.last_page && <Action label="Page suivante" onPress={()=>setPage(page+1)}/>}
      </>}
    </>}
  </ScrollView>;
}
