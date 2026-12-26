import React,{useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useQuery} from '@tanstack/react-query';
import {loyaltyStats} from '../../api/loyaltyStats';
import {useThemeColors} from '../../stores/themeStore';
import {Action,styles} from '../users/shared';
import ChoiceRow from '../../components/ChoiceRow';

const number=(n:number)=>n.toLocaleString('fr-FR');
const cash=(cents:number)=>number(cents/100)+' CDF';
const plural=(n:number,unit:string)=>number(n)+' '+unit+(n>1?'s':'');

export default function LoyaltyDashboard({agency,active}:{agency:number;active:boolean}){
  const t=useThemeColors();
  const [ranking,choose]=useState<'voyageurs'|'offres'>('voyageurs');
  const q=useQuery({queryKey:['loyaltyStats',agency],queryFn:()=>loyaltyStats(agency),
    retry:false,gcTime:0,staleTime:0});
  const data=q.data;
  if(!data) return q.error?<Action label="Recharger les statistiques" onPress={()=>q.refetch()}/>:<ActivityIndicator color={t.primary}/>;
  const p=data.points;
  const parts=[
    {label:'Disponibles',count:p.disponibles,color:t.success},
    {label:'Réservés',count:p.reserves,color:t.warning},
    {label:'Consommés',count:p.consommes,color:t.primary},
    {label:'Expirés',count:p.expires,color:t.textSecondary},
  ];
  const card=[styles.card,{backgroundColor:t.surface,gap:12}];
  const text={color:t.text};
  const secondary={color:t.textSecondary};
  const items=ranking==='voyageurs'
    ?data.voyageurs.map(row=>({title:row.nom,amount:plural(row.voyages,'voyage'),detail:''}))
    :data.recompenses.map(row=>({title:row.nom,amount:plural(row.utilisations,'billet'),
      detail:'Version '+row.version+' · '+cash(row.remise_centimes)+' de remises'}));
  return <View style={{gap:14}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
      <View style={{flex:1,gap:4}}>
        <Text style={{color:active?t.success:t.textSecondary,fontWeight:'700'}}>{active?'Programme actif':'Programme désactivé'}</Text>
        <Text style={secondary}>Depuis le début · {new Date(data.calcule_le).toLocaleString('fr-FR')}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Actualiser les statistiques" disabled={q.isFetching}
        onPress={()=>q.refetch()} style={{padding:12,borderRadius:14,backgroundColor:t.surface}}>
        {q.isFetching?<ActivityIndicator color={t.primary}/>:<Icon name="refresh" color={t.primary} size={24}/>}
      </Pressable>
    </View>
    {q.error && <Text style={{color:t.warning}}>Actualisation impossible. Les derniers résultats restent affichés.</Text>}
    <View style={card}>
      <View style={{flexDirection:'row',gap:12}}>
        <View style={{flex:1}}>
          <Text style={secondary}>Membres</Text>
          <Text style={{color:t.text,fontSize:26,fontWeight:'800'}}>{number(data.membres)}</Text>
        </View>
        <View style={{flex:1}}>
          <Text style={secondary}>Taux de retour</Text>
          <Text style={{color:t.primary,fontSize:26,fontWeight:'800'}}>{data.taux_retour===null?'—':number(data.taux_retour)+' %'}</Text>
        </View>
      </View>
      <Text style={secondary}>{data.membres
        ?plural(data.membres_reguliers,'membre')+' sur '+number(data.membres)+' avec au moins deux voyages crédités dans cette agence.'
        :'Aucun voyage crédité pour le moment.'}</Text>
    </View>
    <View style={card}>
      <Text style={[styles.heading,text]}>Points distribués · {number(p.distribues)}</Text>
      {!!p.distribues && <View style={{height:12,borderRadius:6,overflow:'hidden',flexDirection:'row'}}>
        {parts.filter(part=>part.count>0).map(part=><View key={part.label} style={{flex:part.count,backgroundColor:part.color}}/>)}
      </View>}
      {parts.map(part=><View key={part.label} style={{flexDirection:'row',alignItems:'center',gap:10}}>
        <View style={{width:10,height:10,borderRadius:5,backgroundColor:part.color}}/>
        <Text style={[text,{flex:1}]}>{part.label}</Text>
        <Text style={[text,{fontWeight:'700'}]}>{number(part.count)}</Text>
      </View>)}
      <Text style={secondary}>Les points réservés sont en attente d’émission du billet.</Text>
    </View>
    <View style={card}>
      <Text style={[styles.heading,text]}>Remises accordées</Text>
      <Text style={{color:t.primary,fontWeight:'800',fontSize:24}}>{cash(data.remises_centimes)}</Text>
      <Text style={secondary}>{plural(data.billets,'billet')} avec avantage · Trajets gratuits inclus, annulations exclues.</Text>
    </View>
    <View style={card}>
      <Text style={[styles.heading,text]}>Classement · Top 10</Text>
      <ChoiceRow<typeof ranking> label="Classement" selected={ranking} select={choose}
        options={[{value:'voyageurs',label:'Voyageurs'},{value:'offres',label:'Récompenses'}]}/>
      {!items.length && <Text style={secondary}>{ranking==='offres'?'Aucune récompense utilisée.':'Aucun voyage crédité.'}</Text>}
      {items.map((row,index)=><View key={index} style={{flexDirection:'row',gap:10,alignItems:'center'}}>
        <Text style={{fontWeight:'800',color:t.primary}}>{index+1}</Text>
        <View style={{flex:1,gap:3}}>
          <Text style={[text,{fontWeight:'700'}]}>{row.title}</Text>
          {!!row.detail && <Text style={secondary}>{row.detail}</Text>}
        </View>
        <Text style={text}>{row.amount}</Text>
      </View>)}
    </View>
  </View>;
}
