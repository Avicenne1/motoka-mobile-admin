import LoyaltyDashboard from './LoyaltyDashboard';
import ChoiceRow from '../../components/ChoiceRow';
import RewardCatalog from './RewardCatalog';
import React,{useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Switch,Text,View} from 'react-native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {apiClient} from '../../api/client';
import {useThemeColors} from '../../stores/themeStore';
import {useAuthStore} from '../../stores/authStore';
import FormField from '../../components/forms/FormField';
import {Action,ScopeFields,styles} from '../users/shared';

type Rules={actif:boolean;points:number;mois:number;version:number};
const url=(id:number)=>'/agences/'+id+'/fidelite';

function Editor({id,rules}:{id:number;rules:Rules}){
  const t=useThemeColors();
  const client=useQueryClient();
  const [active,toggle]=useState(rules.actif);
  const [points,setPoints]=useState(String(rules.points));
  const [months,setMonths]=useState(String(rules.mois));
  const validPoints=/^[0-9]+$/.test(points) && Number(points)>=1 && Number(points)<=1000;
  const validMonths=/^[0-9]+$/.test(months) && Number(months)<=60;
  const save=useMutation({
    mutationFn:async()=> (await apiClient.put<Rules>(url(id),{
      actif:active,points:Number(points),mois:Number(months),version:rules.version,
    })).data,
    onSuccess:data=>{
      client.setQueryData(['loyalty',id],data);
      Alert.alert('Programme enregistré',data.actif?'Les prochains voyages éligibles rapporteront des points.':'Les nouveaux crédits sont suspendus.');
    },
    onError:e=>Alert.alert('Programme non enregistré',e.message,[
      {text:'Fermer'},{text:'Recharger',onPress:()=>void client.invalidateQueries({queryKey:['loyalty',id]})},
    ]),
  });
  return <View style={[styles.card,{backgroundColor:t.surface,gap:14}]}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <Text style={[styles.heading,{color:t.text,flex:1}]}>{active?'Programme actif':'Programme désactivé'}</Text>
      <Switch accessibilityLabel="Activer la fidélité" value={active} onValueChange={toggle} disabled={save.isPending}/>
    </View>
    <Text style={{color:t.textSecondary}}>À l’arrivée confirmée, le compte ayant réservé reçoit un crédit si au moins un billet est payé en totalité et contrôlé. Une réservation de groupe rapporte un seul crédit.</Text>
    <FormField label="Points par voyage" keyboardType="number-pad" value={points} onChangeText={setPoints}
      editable={!save.isPending} error={validPoints?undefined:'Saisissez un entier de 1 à 1 000.'}/>
    <FormField label="Validité en mois (0 pour une durée illimitée)" keyboardType="number-pad" value={months}
      editable={!save.isPending} onChangeText={setMonths} error={validMonths?undefined:'Saisissez un entier de 0 à 60.'}/>
    <Text style={{color:t.textSecondary}}>Les points déjà acquis gardent leur date de validité.</Text>
    <Action label={save.isPending?'Enregistrement…':'Enregistrer le programme'} disabled={save.isPending||!validMonths||!validPoints} onPress={()=>save.mutate()}/>
  </View>;
}

export default function LoyaltyScreen(){
  const {role,user}=useAuthStore();
  const t=useThemeColors();
  const [agency,choose]=useState(role==='superAdmin'?'':String(user?.Idagence??''));
  const [tab,select]=useState<'stats'|'rules'|'offers'>('stats');
  const id=Number(agency);
  const q=useQuery({queryKey:['loyalty',id],enabled:id>0,gcTime:0,retry:false,refetchOnWindowFocus:false,
    queryFn:async()=> (await apiClient.get<Rules>(url(id))).data});
  return <ScrollView style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {role==='superAdmin' && <ScopeFields agency={agency} branch="" hideBranch onAgency={choose} onBranch={()=>{}}/>}
    {q.isLoading?<ActivityIndicator color={t.primary}/>:q.error?<Action label="Réessayer" onPress={()=>q.refetch()}/>:null}
    {q.data && <>
      <ChoiceRow<typeof tab> label="Fidélité" selected={tab} select={select} options={[
        {value:'stats',label:'Statistiques'},{value:'rules',label:'Programme'},{value:'offers',label:'Récompenses'},
      ]}/>
      {tab==='stats' && <LoyaltyDashboard key={id} agency={id} active={q.data.actif}/>}
      <View style={{display:tab==='rules'?'flex':'none'}}>
        <Editor key={id+'-'+q.data.version} id={id} rules={q.data}/>
      </View>
      <View style={{display:tab==='offers'?'flex':'none'}}>
        <RewardCatalog key={id} agency={id}/>
      </View>
    </>}
  </ScrollView>;
}
