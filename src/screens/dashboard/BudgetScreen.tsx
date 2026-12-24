import React, { useState } from 'react';
import { type DimensionValue, ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import ChoiceRow from '../../components/ChoiceRow';
import FormField from '../../components/forms/FormField';
import { Action, ScopeFields, styles } from '../users/shared';
import { cents } from '../courses/payments';

type Line = {prevu:number;depense:number;reste:number;projection:number|null;seuil:number};
type Budget = {
  Idagence:number;Idsuccursale:number;succursale:string;devise:string;mois:string;revision:number;
  total:Line;postes:Record<string,Line & {nom:string}>;
};
const url = '/finances/budgets';
const current = () => new Date(Date.now()+7200000).toISOString().slice(0,7);
const money = (n:number) => (n/100).toLocaleString('fr-FR',{maximumFractionDigits:2});
function shift(month:string,n:number) {
  const [y,m]=month.split('-').map(Number);
  return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);
}
function title(month:string) {
  return new Date(month+'-01T12:00:00Z').toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
}

function Meter({row,name,unit}:{row:Line;name:string;unit:string}) {
  const t=useThemeColors();
  const ratio=row.prevu ? row.depense*100/row.prevu : 0;
  const color=(row.prevu>0 && row.reste<0) || row.seuil===100?t.error:row.seuil===80?'#B7791F':t.primary;
  const risk=row.prevu>0 && row.projection!==null && row.projection>row.prevu;
  return <View style={{gap:6,paddingVertical:8}}>
    <Text style={[styles.heading,{color:t.text}]}>{name}</Text>
    <Text style={{color:t.text}}>{money(row.depense)} / {money(row.prevu)} {unit}</Text>
    {!!row.prevu && <View style={{backgroundColor:t.border,borderRadius:6}}>
      <View style={{backgroundColor:color,height:8,borderRadius:6,width:(Math.min(100,ratio)+'%') as DimensionValue}}/>
    </View>}
    <Text style={{color,fontWeight:'700'}}>{row.prevu ? (Math.floor(ratio*10)/10).toLocaleString('fr-FR')+' % utilisé' : 'Sans enveloppe'}
      {row.prevu ? ' · '+(row.reste<0?'Dépassement ':'Disponible ')+money(Math.abs(row.reste))+' '+unit : ''}</Text>
    {row.projection!==null && !!row.depense && <Text style={{color:risk?t.error:t.textSecondary}}>
      Fin de mois estimée · {money(row.projection)} {unit}{risk?' · Dépassement prévu':''}
    </Text>}
  </View>;
}

function Editor({data,close}:{data:Budget;close:()=>void}) {
  const t=useThemeColors();
  const client=useQueryClient();
  const {Idagence,Idsuccursale,mois,devise,revision}=data;
  const [values,set]=useState<Record<string,string>>(()=>Object.fromEntries(
    Object.entries(data.postes).map(([key,row])=>[key,row.prevu?String(row.prevu/100):''])));
  const valid=(v:string)=>!v.trim() || /^\d{1,12}([.,]\d{1,2})?$/.test(v.trim());
  const postes=Object.fromEntries(Object.entries(values).map(([key,v])=>[key,cents(v)]));
  const total=Object.values(postes).reduce((sum,n)=>sum+n,0);
  const save=useMutation({
    mutationFn:()=>apiClient.post(url,{Idagence,Idsuccursale,mois,devise,revision,postes}),
    onError:e=>Alert.alert('Budget non enregistré',e.message),
    onSuccess:async()=>{await client.invalidateQueries({queryKey:['finance','budgets']});close();},
  });
  return <>
    <Text style={[styles.heading,{color:t.text}]}>Enveloppes · {devise}</Text>
    <Text style={{color:t.textSecondary}}>Un champ vide vaut zéro. Les dépenses correspondantes restent comptées dans le total.</Text>
    {Object.entries(data.postes).map(([key,row])=><FormField key={key} label={row.nom} keyboardType="decimal-pad"
      value={values[key]} onChangeText={v=>set(old=>({...old,[key]:v}))}
      error={valid(values[key])?undefined:'Montant positif ou nul avec deux décimales maximum.'}/>)}
    {!total && <Text style={{color:t.textSecondary}}>Prévoyez un montant positif sur au moins un poste.</Text>}
    <Text style={[styles.heading,{color:t.text}]}>Total · {money(total)} {devise}</Text>
    <Action label="Enregistrer le budget" disabled={save.isPending || !total || !Object.values(values).every(valid)}
      onPress={()=>Alert.alert('Confirmer le budget',title(mois)+' · '+data.succursale+'\n'+money(total)+' '+devise,
        [{text:'Annuler'},{text:'Confirmer',onPress:()=>save.mutate()}])}/>
    <Action label="Retour au suivi" disabled={save.isPending} onPress={close}/>
  </>;
}

export default function BudgetScreen({route}:NativeStackScreenProps<MoreStackParamList,'Budgets'>) {
  const t=useThemeColors();
  const user=useAuthStore(s=>s.user);
  const focused=useIsFocused();
  const [agency,setAgency]=useState(String(route.params?.agency??user?.Idagence??''));
  const [branch,setBranch]=useState(String(route.params?.branch??user?.Idsuccursale??''));
  const [month,setMonth]=useState(current);
  const [unit,setUnit]=useState(route.params?.devise||'CDF');
  const [editing,edit]=useState<Budget>();
  const id=route.params?.id;
  const params=id?{id}:{Idagence:Number(agency),Idsuccursale:Number(branch),mois:month,devise:unit};
  const q=useQuery({
    queryKey:['finance','budgets',user?.id,params],enabled:focused && (!!id || !!agency && !!branch),
    queryFn:async()=>(await apiClient.get<{data:Budget}>(url,{params})).data.data,
    retry:false,refetchInterval:focused && !editing?60000:false,
  });
  const data=q.data;
  const card=[styles.card,{backgroundColor:t.surface}];
  const muted={color:t.textSecondary};
  return <ScrollView style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {!id && !editing && <View style={card}>
      <ScopeFields agency={agency} branch={branch} requiredBranch onBranch={setBranch} onAgency={v=>{setAgency(v);setBranch('');}}/>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        {[-1,0,1].map(n=><TouchableOpacity key={n} accessibilityRole="button"
          accessibilityLabel={n===0?'Mois actuel':n<0?'Mois précédent':'Mois suivant'}
          onPress={()=>setMonth(n?shift(month,n):current())} style={{padding:12}}>
          <Text style={{color:t.primary,fontSize:18,fontWeight:'700'}}>{n===0?title(month):n<0?'‹':'›'}</Text>
        </TouchableOpacity>)}
      </View>
      <ChoiceRow label="Devise" selected={unit} select={setUnit} options={['CDF','USD'].map(value=>({value,label:value}))}/>
      {(!agency || !branch) && <Text style={muted}>Sélectionnez l’agence et la succursale à suivre.</Text>}
    </View>}
    {editing?<View style={card}>
      <Text style={muted}>{title(editing.mois)} · {editing.succursale}</Text>
      <Editor data={editing} close={()=>edit(undefined)}/>
    </View>:q.error?<Action label={q.error.message+' · Réessayer'} onPress={()=>q.refetch()}/>:q.isLoading?<ActivityIndicator/>:data && <>
      <View style={card}>
        <Text style={muted}>{title(data.mois)} · {data.succursale}</Text>
        {data.revision===0?<Text style={[styles.heading,{color:t.text}]}>Aucun budget défini · {money(data.total.depense)} {data.devise} dépensés</Text>
          :<Meter name="Budget global" row={data.total} unit={data.devise}/>}
        {data.mois>=current()?<Action label={data.revision?'Modifier les enveloppes':'Définir le budget'} onPress={()=>edit(data)}/>
          :<Text style={muted}>Mois passé · Consultation uniquement</Text>}
        <Text style={muted}>Alertes à 80 % et 100 % du budget et de chaque enveloppe positive. Les dépenses ne sont pas bloquées.</Text>
        {data.total.projection!==null && <Text style={muted}>Estimation au rythme moyen depuis le premier du mois, jour actuel inclus. Une charge ponctuelle peut la surestimer.</Text>}
        <Action label="Actualiser" disabled={q.isFetching} onPress={()=>q.refetch()}/>
      </View>
      {Object.entries(data.postes).map(([key,row])=><View key={key} style={card}>
        <Meter name={row.nom} row={row} unit={data.devise}/>
      </View>)}
    </>}
  </ScrollView>;
}
