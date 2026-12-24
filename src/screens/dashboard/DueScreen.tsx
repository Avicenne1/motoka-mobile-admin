import React, {useState} from 'react';
import {ActivityIndicator, Alert, ScrollView, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {useIsFocused} from '@react-navigation/native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import type {MainTabParamList,MoreStackParamList} from '../../navigation/AppNavigator';
import type {PaginatedResponse} from '../../types/models';
import {apiClient} from '../../api/client';
import {useAuthStore} from '../../stores/authStore';
import {useThemeColors} from '../../stores/themeStore';
import {Action,ScopeFields,styles} from '../users/shared';
import ChoiceRow from '../../components/ChoiceRow';
import DateField from '../../components/forms/DateField';
import {pretty} from '../../components/forms/calendar';
import FormField from '../../components/forms/FormField';
import {cents} from '../courses/payments';

const url='/finances/echeances';
const categories={carburant:'Carburant',maintenance:'Entretien',assurance:'Assurance',taxe:'Taxes',autre:'Autres'};
const filters={tous:'En cours',retard:'En retard',billet:'Billets',colis:'Colis',fournisseur:'Fournisseurs',solde:'Factures soldées'};
type Row={id:number;nature:'billet'|'colis'|'fournisseur';nom:string;code:string;branche:number;
  montant:number;paye:number;course:number|null;echeance:string|null;retard:boolean};
type Report={a_recevoir:number;a_payer:number;retards:number;lignes:PaginatedResponse<Row>};
const today=()=>new Date(Date.now()+7200000).toISOString().slice(0,10);
const amount=(n:number,unit:string)=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+unit;
type Desk={Idagence:number;Idsuccursale?:number;devise:string;jour:string};

function Invoice({desk,row,close}:{desk:Desk;row?:Row;close:(saved:boolean)=>void}) {
  const t=useThemeColors();
  const client=useQueryClient();
  const [name,setName]=useState('');
  const [code,setCode]=useState('');
  const [category,select]=useState('autre');
  const [value,edit]=useState('');
  const [date,pick]=useState('');
  const [reference]=useState(()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  const sum=cents(value);
  const remaining=row?row.montant-row.paye:0;
  const money=(n:number)=>amount(n,desk.devise);
  const invalid=sum<=0 || sum>99999999999999 || (!!row && sum>remaining);
  const save=useMutation({
    mutationFn:async()=>{if(row) await apiClient.post(url+'/'+row.id+'/payer',{...desk,Idsuccursale:row.branche,
      reference,centimes:sum,reste:remaining}); else await apiClient.post(url,{...desk,fournisseur:name.trim(),
      facture:code.trim(),categorie:category,centimes:sum,echeance:date});},
    onError:e=>Alert.alert('Vérifiez le solde avant de réessayer',e.message),
    onSuccess:()=>{close(true);Alert.alert(row?'Règlement enregistré':'Facture enregistrée');},
    onSettled:()=>Promise.all(['finance','cashDay','notifications'].map(key=>client.invalidateQueries({queryKey:[key]}))),
  });
  return <View style={[styles.card,{backgroundColor:t.surface}]}>
    <Text style={[styles.heading,{color:t.text}]}>{row?'Règlement en espèces':'Nouvelle dette fournisseur'}</Text>
    <Text style={{color:t.textSecondary}}>Succursale #{row?.branche??desk.Idsuccursale} · {desk.devise}</Text>
    {row?<><Text style={{color:t.text}}>{row.nom} · {row.code}</Text>
      <Text style={{color:t.textSecondary}}>Reste à payer · {money(remaining)}. Chaque versement crée une dépense dans la caisse ouverte.</Text></>:<>
      <Text style={{color:t.textSecondary}}>Enregistrez uniquement la somme encore due. La facture ne débite pas la caisse.</Text>
      <FormField label="Fournisseur" required value={name} onChangeText={setName} maxLength={80}/>
      <FormField label="Référence de facture" required value={code} onChangeText={setCode} maxLength={40}/>
      <ChoiceRow label="Catégorie" selected={category} select={select}
        options={Object.entries(categories).map(([value,label])=>({value,label}))}/>
      <DateField label="Échéance" required value={date} onSelect={pick} today={today()}/>
    </>}
    <FormField label={'Montant en '+desk.devise} keyboardType="decimal-pad" required value={value} onChangeText={edit}
      error={value && invalid?'Vérifiez le montant, le solde et les deux décimales maximum.':undefined}/>
    {!!row && !invalid && <Text style={{color:t.text}}>Solde après paiement · {money(remaining-sum)}</Text>}
    <Action label={row?'Valider le règlement':'Créer la facture'} disabled={save.isPending || invalid || (!row&&(!name.trim()||!code.trim()||!date))}
      onPress={()=>Alert.alert(row?'Sortie de caisse':'Enregistrer la dette',(row?.nom??name)+' · '+(row?.code??code)+'\n'+money(sum),
        [{text:'Annuler'},{text:'Confirmer',onPress:()=>save.mutate()}])}/>
    <Action label="Retour à la liste" disabled={save.isPending} onPress={()=>close(false)}/>
  </View>;
}

export default function DueScreen({route,navigation}:NativeStackScreenProps<MoreStackParamList,'Dues'>) {
  const t=useThemeColors();
  const user=useAuthStore(s=>s.user);
  const focused=useIsFocused();
  const [agency,setAgency]=useState(String(route.params?.agency??user?.Idagence??''));
  const [branch,setBranch]=useState(String(route.params?.branch??user?.Idsuccursale??''));
  const [unit,choose]=useState(route.params?.devise||'CDF');
  const [filter,select]=useState(route.params?.late?'retard':'tous');
  const [date,pick]=useState('');
  const [search,type]=useState('');
  const [term,find]=useState('');
  const [page,setPage]=useState(1);
  const [form,open]=useState<Row|'new'>();
  React.useEffect(()=>{
    const timer=setTimeout(()=>{find(search.trim());setPage(1);},350);
    return ()=>clearTimeout(timer);
  },[search]);
  const desk={Idagence:Number(agency),Idsuccursale:Number(branch)||undefined,devise:unit,jour:today()};
  const params={...desk,filtre:filter,date:date||undefined,q:term||undefined,page};
  const q=useQuery({queryKey:['finance','dues',user?.id,params],enabled:focused && !!agency && !form,retry:false,
    queryFn:async()=>(await apiClient.get<{data:Report}>(url,{params})).data.data,
    refetchInterval:focused && !form?60000:false});
  const data=q.data;
  const card=[styles.card,{backgroundColor:t.surface}];
  const heading=[styles.heading,{color:t.text}];
  const muted={color:t.textSecondary};
  const money=(n:number)=>amount(n,unit);
  return <ScrollView key={form?'editor':'list'} style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {form?<Invoice desk={desk} row={form==='new'?undefined:form} close={saved=>{
      if(saved){select('fournisseur');setPage(1);pick('');type('');find('');} open(undefined);
    }}/>:<>
      <View style={card}>
        <ScopeFields agency={agency} branch={branch} filter onAgency={v=>{setAgency(v);setBranch('');setPage(1);}}
          onBranch={v=>{setBranch(v);setPage(1);}}/>
        <ChoiceRow label="Devise" selected={unit} select={v=>{choose(v);setPage(1);}} options={['CDF','USD'].map(value=>({value,label:value}))}/>
        {agency && branch?<Action label="Nouvelle facture fournisseur" onPress={()=>open('new')}/>:
          <Text style={muted}>Choisissez une succursale pour enregistrer une facture.</Text>}
      </View>
      {!!agency && <>
        <View style={card}>
          <FormField label="Nom, course ou référence" value={search} onChangeText={type} maxLength={80}/>
          <DateField label="Jour d’échéance" value={date} today={today()} onSelect={v=>{pick(v);setPage(1);}}/>
          {!!date && <Action label="Toutes les dates" onPress={()=>{pick('');setPage(1);}}/>}
          {data && !q.error && <>
            <Text style={heading}>À recevoir · {money(data.a_recevoir)}</Text>
            <Text style={heading}>À payer · {money(data.a_payer)}</Text>
            <Text style={{color:data.retards?t.error:t.textSecondary}}>{data.retards} en retard · Totaux avant filtre par type</Text>
          </>}
          <ChoiceRow label="Échéancier" selected={filter} select={v=>{select(v);setPage(1);}}
            options={Object.entries(filters).map(([value,label])=>({value,label}))}/>
          <Text style={muted}>Billets émis classés au jour du départ. Les colis sont suivis sans date limite de retrait.</Text>
          <Action label="Actualiser" disabled={q.isFetching} onPress={()=>q.refetch()}/>
        </View>
        {q.error?<Text style={{color:t.error}}>{q.error.message}</Text>:!data?<ActivityIndicator/>:<>
          {!data.lignes.data.length && <Text style={muted}>Aucun résultat pour ces filtres.</Text>}
          {data.lignes.data.map(row=><View key={row.nature+row.id} style={card}>
            <Text style={muted}>{filters[row.nature]} · #{row.id} · Succursale {row.branche??'non précisée'}</Text>
            <Text style={heading}>{row.nom} · {row.code}</Text>
            <Text style={{color:row.retard?t.error:t.text}}>{row.retard?'En retard · ':''}{row.echeance?pretty(row.echeance):row.nature==='colis'?'Au retrait':'Sans date'}</Text>
            <Text style={muted}>Payé {money(row.paye)} sur {money(row.montant)}</Text>
            <Text style={heading}>Reste · {money(row.montant-row.paye)}</Text>
            {row.nature==='fournisseur' && row.paye<row.montant && <Action label="Régler en caisse" onPress={()=>open(row)}/>}
            {row.nature==='colis' && <Action label="Ouvrir le colis" onPress={()=>navigation.push('Parcels',{status:'',code:row.code})}/>}
            {!!row.course && <Action label="Voir les billets de la course" onPress={()=>navigation.getParent<BottomTabNavigationProp<MainTabParamList>>()
              .navigate('Courses',{screen:'CourseDetail',params:{courseId:Number(row.course)},initial:false})}/>}
          </View>)}
          {page>1 && <Action label="Page précédente" onPress={()=>setPage(page-1)}/>}
          {page<data.lignes.last_page && <Action label="Page suivante" onPress={()=>setPage(page+1)}/>}
        </>}
      </>}
    </>}
  </ScrollView>;
}
