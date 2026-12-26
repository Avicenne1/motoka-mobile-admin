import React,{useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useIsFocused} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import {loyaltyFinance,type Impact,type CourseImpact} from '../../api/loyaltyFinance';
import type {FinanceFilters} from '../../api/transactions';
import {useAuthStore} from '../../stores/authStore';
import {useThemeColors} from '../../stores/themeStore';
import ChoiceRow from '../../components/ChoiceRow';
import {Action,styles} from '../users/shared';

const money=(n:number)=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' CDF';

function Figures({row}:{row:Impact}){
  const t=useThemeColors();
  const line=(label:string,value:string,color=t.text)=><View style={{flexDirection:'row',flexWrap:'wrap',gap:6,justifyContent:'space-between'}}>
    <Text style={{color:t.textSecondary}}>{label}</Text>
    <Text style={{color,fontWeight:'700'}}>{value}</Text>
  </View>;
  return <View style={{gap:8}}>
    {line('Billets avant remise',money(row.brut))}
    {line('Remises fidélité',money(row.remises),t.primary)}
    {!!row.offerts && line('Dont billets offerts ('+row.offerts+')',money(row.valeur_offerts))}
    {line('Billets après remise',money(row.net))}
    {line('Encaissements nets des billets',money(row.encaisse_net))}
    {!!row.remboursements && line('Remboursé sur billets fidélité',money(row.remboursements))}
    {!!row.points_restitues && line('Points restitués',row.points_restitues+' pts')}
    {!!row.points_perimes && line('Déjà expirés à la libération',row.points_perimes+' pts')}
    {!!row.anomalies && line('Dossiers à vérifier',String(row.anomalies),t.warning)}
  </View>;
}

function CourseRow({row}:{row:CourseImpact}){
  const t=useThemeColors();
  const [open,toggle]=useState(false);
  const day=new Date(row.depart).toLocaleDateString('fr-FR',{timeZone:'Africa/Lubumbashi'});
  return <View style={{borderTopWidth:1,borderColor:t.border,gap:10}}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>toggle(!open)}
      style={{flexDirection:'row',gap:8,alignItems:'center',paddingVertical:12}}>
      <View style={{flex:1,gap:4}}>
        <Text style={{color:t.text,fontWeight:'700'}}>#{row.id} · {row.nom}</Text>
        <Text style={{color:t.textSecondary}}>{day} · Remises {money(row.remises)}</Text>
        {!!row.anomalies && <Text style={{color:t.warning}}>Vérification requise · {row.anomalies}</Text>}
      </View>
      <Icon name={open?'chevron-up':'chevron-down'} size={22} color={t.primary}/>
    </Pressable>
    {open && <>
      <Figures row={row}/>
      <Text style={{color:t.textSecondary}}>Recettes agence {money(row.recettes_agence)} · Charges affectées {money(row.charges)}</Text>
      <Text style={{color:row.resultat<0?t.error:t.success,fontWeight:'700'}}>
        {row.statut==='termine'?'Résultat comptabilisé':row.statut==='annulee'?'Course annulée · Résultat':'Résultat provisoire'} · {money(row.resultat)}
      </Text>
      {row.alertes.map(a=><Text style={{color:t.warning}} key={a.reservation}>
        Réservation #{a.reservation} · {a.motifs.join(' · ')}
      </Text>)}
    </>}
  </View>;
}

export default function LoyaltyImpact({filters}:{filters:FinanceFilters}){
  const t=useThemeColors();
  const focused=useIsFocused();
  const user=useAuthStore(s=>s.user?.id);
  const [open,toggle]=useState(false);
  const [page,go]=useState(1);
  const [alerts,select]=useState(false);
  const q=useQuery({queryKey:['finance','loyalty',user,filters,page,alerts],
    queryFn:()=>loyaltyFinance(filters,page,alerts),enabled:open&&focused,retry:false,
    refetchInterval:open&&focused?60000:false});
  const report=q.data;
  return <View style={{backgroundColor:t.background,borderRadius:14,padding:12,gap:12}}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>toggle(!open)}
      style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:44}}>
      <Icon name="star-circle-outline" size={26} color={t.primary}/>
      <Text style={[styles.heading,{flex:1,color:t.text}]}>Impact de la fidélité</Text>
      <Icon name={open?'chevron-up':'chevron-down'} size={22} color={t.textSecondary}/>
    </Pressable>
    {open && <>
      <Text style={{color:t.textSecondary}}>Courses avec une récompense, filtrées par date de départ à Lubumbashi. Chaque course inclut tous ses billets et mouvements en CDF, même réglés à une autre date.</Text>
      <ChoiceRow<boolean> label="Courses" selected={alerts} select={v=>{select(v);go(1);}}
        options={[{value:false,label:'Toutes'},{value:true,label:'À vérifier'}]}/>
      {q.error?<Action label="Recharger le bilan fidélité" onPress={()=>q.refetch()}/>:!report?<ActivityIndicator color={t.primary}/>:
        report.total===0?<Text style={{color:t.textSecondary}}>{alerts?'Aucun écart détecté.':'Aucune course avec récompense sur cette période.'}</Text>:<>
          <Text style={{color:t.text,fontWeight:'700'}}>Bilan · {report.total} course(s)</Text>
          <Figures row={report.bilan}/>
          <Text style={{color:t.textSecondary}}>Le résultat utilise les recettes de l’agence et ses charges. La remise est déjà comprise dans le tarif réduit.</Text>
          {report.data.map(row=><CourseRow key={row.id} row={row}/>)}
          {report.last_page>1 && <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
            <Action label="Retour" disabled={page===1} onPress={()=>go(page-1)}/>
            <Text style={{color:t.text}}>{page} / {report.last_page}</Text>
            <Action label="Suite" disabled={page>=report.last_page} onPress={()=>go(page+1)}/>
          </View>}
        </>}
    </>}
  </View>;
}
