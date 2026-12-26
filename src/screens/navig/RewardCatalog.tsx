import React,{useState} from 'react';
import {ActivityIndicator,Alert,Pressable,Switch,Text,View} from 'react-native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {benefit,rewards,saveReward,type Kind,type Reward} from '../../api/rewards';
import {useThemeColors} from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import ChoiceRow from '../../components/ChoiceRow';
import {Action,styles} from '../users/shared';

const kinds=[
  {label:'Pourcentage',value:'pourcentage'},
  {label:'Montant CDF',value:'montant'},
  {label:'Trajet gratuit',value:'gratuit'},
] as const;
const valid=(v:string,max:number)=>/^[0-9]+$/.test(v)&&Number(v)>0&&Number(v)<=max;

function Editor({agency,row,close}:{agency:number;row?:Reward;close:()=>void}){
  const t=useThemeColors();
  const client=useQueryClient();
  const [name,rename]=useState(row?.nom??'');
  const [type,choose]=useState<Kind>(row?.type??'pourcentage');
  const [value,change]=useState(String(row?.valeur??''));
  const [points,setPoints]=useState(String(row?.points??''));
  const [active,toggle]=useState(row?.active??false);
  const percent=type==='pourcentage';
  const amountOK=type==='gratuit'||valid(value,percent?99:100000000);
  const costOK=valid(points,1000000);
  const save=useMutation({
    mutationFn:()=>saveReward(agency,{nom:name.trim(),type,active,points:Number(points),valeur:type==='gratuit'?null:Number(value)},row),
    onSuccess:data=>{
      client.setQueryData(['rewards',agency],data);
      close();
    },
    onError:e=>Alert.alert('Enregistrement impossible',e.message,[
      {text:'Fermer'},
      {text:'Recharger',onPress:()=>{close();void client.invalidateQueries({queryKey:['rewards',agency]});}},
    ]),
  });
  return <View style={{gap:12}} pointerEvents={save.isPending?'none':'auto'}>
    <FormField label="Nom de la récompense" value={name} onChangeText={rename} maxLength={80} placeholder="Ex. Escapade à Goma"/>
    <ChoiceRow<Kind> label="Avantage" options={kinds} selected={type}
      select={v=>{if(v!==type){choose(v);change('');}}}/>
    {type!=='gratuit' && <FormField label={percent?'Réduction en %':'Réduction en CDF'} keyboardType="number-pad"
      value={value} onChangeText={change} error={value&&!amountOK?(percent?'De 1 à 99 %':'De 1 à 100 000 000 CDF'):undefined}/>}
    <FormField label="Points nécessaires" value={points} onChangeText={setPoints} keyboardType="number-pad"
      error={points&&!costOK?'De 1 à 1 000 000 points':undefined}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Text style={{color:t.text,flex:1}}>Visible quand le programme est actif</Text>
      <Switch accessibilityLabel="Publier cette récompense" value={active} onValueChange={toggle}/>
    </View>
    <Action label={save.isPending?'Enregistrement…':'Enregistrer la récompense'} disabled={!name.trim()||!costOK||!amountOK||save.isPending}
      onPress={()=>save.mutate()}/>
    <Pressable accessibilityRole="button" onPress={close} style={{padding:12}}>
      <Text style={{textAlign:'center',color:t.text}}>Annuler</Text>
    </Pressable>
  </View>;
}

export default function RewardCatalog({agency}:{agency:number}){
  const t=useThemeColors();
  const [editing,edit]=useState<Reward|'new'>();
  const q=useQuery({queryKey:['rewards',agency],queryFn:()=>rewards(agency),retry:false,gcTime:0});
  return <View style={[styles.card,{backgroundColor:t.surface,gap:14}]}>
    <Text style={[styles.heading,{color:t.text}]}>Catalogue des récompenses</Text>
    <Text style={{color:t.textSecondary}}>Une récompense par réservation individuelle. La réduction est plafonnée au prix du billet.</Text>
    {editing?<Editor agency={agency} row={editing==='new'?undefined:editing} close={()=>edit(undefined)}/>:
      q.error?<Action label="Recharger le catalogue" onPress={()=>q.refetch()}/>:!q.data?<ActivityIndicator color={t.primary}/>:<>
        <Action label="Ajouter une récompense" onPress={()=>edit('new')}/>
        {!q.data.length && <Text style={{color:t.textSecondary}}>Aucune récompense configurée.</Text>}
        {q.data.map(r=><Pressable key={r.id} accessibilityRole="button" accessibilityLabel={'Modifier '+r.nom}
          onPress={()=>edit(r)} style={{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:14,backgroundColor:t.background}}>
          <View style={{flex:1,gap:4}}>
            <Text style={{fontWeight:'700',color:t.text}}>{r.nom}</Text>
            <Text style={{color:t.text}}>{benefit(r)}</Text>
            <Text style={{color:r.active?t.primary:t.textSecondary}}>{r.points} pts · {r.active?'Active':'Masquée'}</Text>
          </View>
          <Icon name="pencil-outline" size={22} color={t.primary}/>
        </Pressable>)}
      </>}
  </View>;
}
