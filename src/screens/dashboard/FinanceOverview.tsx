import React, { useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { statistics, type Filters } from '../../api/dashboard';
import type { Report, FinanceFilters } from '../../api/transactions';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { styles } from '../users/shared';
import ChoiceRow from '../../components/ChoiceRow';
import { Chart } from './StatisticsPanel';
import { balanceDelta } from './financeDisplay';

const fmt = (v:number) => v.toLocaleString('fr-FR',{maximumFractionDigits:2});
const date = (v:string) => v.split('-').reverse().join('/');

export function BalanceCard({currency,row,children}:{currency:string;row:Report[string];children:React.ReactNode}) {
  const t = useThemeColors();
  const [expanded,toggle] = useState(false);
  const total = row.recettes + row.depenses;
  return <View style={[styles.card,{backgroundColor:t.surface,borderRadius:20,gap:14}]}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Icon name="wallet-outline" color={t.primary} size={22}/>
      <Text style={{color:t.textSecondary,flex:1,fontWeight:'600'}}>Résultat enregistré sur la période</Text>
      <Text style={{color:t.text,fontWeight:'700',backgroundColor:t.surfaceVariant,borderRadius:9,padding:7}}>{currency}</Text>
    </View>
    <Text style={{fontSize:28,fontWeight:'800',color:row.solde<0?t.error:t.text}}>{fmt(row.solde)} {currency}</Text>
    <Text style={{color:t.textSecondary}}>Les recettes comprennent la part de l’agence sur les courses clôturées, même si des billets restent à payer.</Text>
    <View style={{flexDirection:'row',gap:3,borderRadius:5,overflow:'hidden',height:7,backgroundColor:t.border}}>
      {total>0 && <><View style={{flex:row.recettes/total,backgroundColor:t.success}}/>
        <View style={{flex:row.depenses/total,backgroundColor:t.error}}/></>}
    </View>
    <View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>
      {(['recettes','depenses'] as const).map(k=><View key={k} style={{flexGrow:1,flexBasis:'45%',gap:5}}>
        <Text style={{color:k==='recettes'?t.success:t.error,fontWeight:'700'}}>{k==='recettes'?'↙ Recettes':'↗ Dépenses'}</Text>
        <Text style={{color:t.text,fontSize:17,fontWeight:'700'}}>{fmt(row[k])}</Text>
      </View>)}
    </View>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>toggle(!expanded)}
      style={{flexDirection:'row',alignItems:'center',borderTopWidth:1,borderColor:t.border,paddingTop:10,minHeight:44}}>
      <Text style={{flex:1,color:t.text,fontWeight:'600'}}>{expanded?'Masquer le détail':'Catégories et agences'}</Text>
      <Icon name={expanded?'chevron-up':'chevron-down'} size={22} color={t.textSecondary}/>
    </TouchableOpacity>
    {expanded && children}
  </View>;
}

export function Trend({filters}:{filters:FinanceFilters}) {
  const t = useThemeColors();
  const focused = useIsFocused();
  const user = useAuthStore(s=>s.user?.id);
  const [days,setDays] = useState<Filters['jours']>(30);
  const [currency,choose] = useState<Filters['devise']>('CDF');
  const params:Filters = {jours:days,devise:filters.devise==='USD'?'USD':filters.devise==='CDF'?'CDF':currency,
    Idagence:filters.Idagence,Idsuccursale:filters.Idsuccursale,au:filters.au};
  const q = useQuery({queryKey:['finance','dashboard',user,params],queryFn:()=>statistics(params),enabled:focused,refetchInterval:focused?60000:false});
  const data = q.data;
  const delta = data ? balanceDelta(data.actuel.solde,data.precedent.solde) : 0;
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Text style={[styles.heading,{color:t.text}]}>Évolution du solde · {params.devise}</Text>
    <Text style={{color:t.textSecondary}}>{days} jours jusqu’au {filters.au?date(filters.au):'jour actuel'}, quelle que soit la date de début du bilan.</Text>
    <ChoiceRow label="Durée" options={([7,30,90] as const).map(value=>({value,label:value+' jours'}))} selected={days} select={setDays}/>
    {!filters.devise && <ChoiceRow label="Devise" options={(['CDF','USD'] as const).map(value=>({value,label:value}))} selected={currency} select={choose}/>}
    {q.isLoading && <ActivityIndicator/>}
    {q.error ? <Text onPress={()=>q.refetch()} style={{color:t.error}}>Évolution indisponible · Réessayer</Text> : data && <>
      <Text style={{color:t.textSecondary}}>{date(data.du)} → {date(data.au)}</Text>
      <Text style={{color:t.text,fontSize:21,fontWeight:'700'}}>{fmt(data.actuel.solde)} {data.devise}</Text>
      <Text style={{color:delta<0?t.error:delta>0?t.success:t.textSecondary}}>
        {delta>0?'+':''}{fmt(delta)} {data.devise} par rapport aux {days} jours précédents
      </Text>
      <Chart key={data.du+data.au+data.devise} data={data}/>
    </>}
  </View>;
}
