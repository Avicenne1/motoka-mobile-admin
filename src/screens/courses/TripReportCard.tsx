import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import type {CourseDetail,TripReport} from '../../types/models';
import {useThemeColors} from '../../stores/themeStore';

export const cash=(value:number,currency='CDF')=>(value/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+currency;

export function TripReportCard({report,title}:{report:TripReport;title:string}) {
  const t=useThemeColors();
  const delta=report.ecart_cdf;
  const line=(label:string,value:string,color=t.text)=>(
    <View style={{flexDirection:'row',alignItems:'baseline',gap:8,flexWrap:'wrap',justifyContent:'space-between'}}>
      <Text style={{color:t.textSecondary,flexGrow:1}}>{label}</Text>
      <Text style={{fontWeight:'700',color}}>{value}</Text>
    </View>
  );
  return <View style={{gap:10,marginVertical:10}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Icon name="calculator-variant-outline" color={t.primary} size={22}/>
      <Text style={{fontSize:18,color:t.text,fontWeight:'800',flex:1}}>{title}</Text>
    </View>
    {Object.entries(report.devises).map(([unit,r])=><View key={unit} style={{borderRadius:16,backgroundColor:t.background,padding:14,gap:9}}>
      <Text style={{color:t.text,fontSize:19,fontWeight:'800'}}>{cash(r.attendu,unit)} · Tarifs</Text>
      {!!r.remises && line('Billets avant réduction',cash(r.billets+r.remises,unit))}
      {!!r.remises && line('Remises fidélité','− '+cash(r.remises,unit),t.primary)}
      {!!r.valeur_offerts && line('Dont trajets offerts',cash(r.valeur_offerts,unit))}
      {!!r.sieges && line('Billets ('+r.sieges+' sièges)',cash(r.billets,unit))}
      {!!r.envois && line('Colis ('+r.envois+')',cash(r.colis,unit))}
      {!!r.directs && line('Paiements directs',cash(r.directs,unit))}
      <View style={{height:1,backgroundColor:t.border}}/>
      {line('Payé, remboursements déduits',cash(r.paye,unit),t.success)}
      {!!r.reprise && line('Dont paiements antérieurs repris',cash(r.reprise,unit))}
      {line('Reste à percevoir',cash(r.reste,unit),r.reste?t.warning:t.success)}
      {!!r.du_billets && line('Sur les billets',cash(r.du_billets,unit))}
      {!!r.du_colis && line('Sur les colis',cash(r.du_colis,unit))}
      {!!r.a_verifier && <Text style={{color:t.warning}}>{r.a_verifier} colis à vérifier · {cash(r.inconnu,unit)} exclus du solde dû.</Text>}
    </View>)}
    {!Object.keys(report.devises).length && <Text style={{color:t.textSecondary}}>Aucun billet émis ni colis à rapprocher. Vérifiez le tarif convenu.</Text>}
    {!!report.en_attente && <Text style={{color:t.warning}}>{report.en_attente} places en attente d’émission exclues du calcul.</Text>}
    {line('Prix retenu pour la course',cash(report.prix_cdf))}
    {delta!==null && (delta===0?line('Écart sur les tarifs CDF','Aucun',t.success):
      <Text style={{color:t.warning,fontWeight:'700'}}>Le prix retenu est {delta>0?'supérieur':'inférieur'} aux tarifs de {cash(Math.abs(delta))}.</Text>)}
    {!!report.devises.USD && <Text style={{color:t.warning}}>Les USD restent séparés. Aucune conversion en CDF.</Text>}
    {line('Part agence',cash(report.agence_cdf))}
    {line('Part chauffeur',cash(report.chauffeur_cdf))}
    {report.ventilation && <Text style={{color:t.textSecondary}}>Ces parts répartissent le prix de la course. La clôture ne génère aucun nouvel encaissement.</Text>}
  </View>;
}

export function ArchivedReport({course}:{course:CourseDetail}) {
  const t=useThemeColors();
  const [open,toggle]=useState(false);
  const snapshot=course.bilan_cloture;
  if(course.statut_enum!=='termine') return null;
  if(!snapshot) return <Text style={{color:t.textSecondary}}>Course antérieure au suivi des clôtures. Seules les données actuelles sont disponibles.</Text>;
  return <View style={{gap:8}}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>toggle(!open)}
      style={{backgroundColor:t.surfaceVariant,borderRadius:12,padding:12}}>
      <Text style={{color:t.primary,fontWeight:'700'}}>{open?'Masquer':'Voir'} le bilan à la clôture</Text>
    </Pressable>
    {open && <>
      <Text style={{color:t.textSecondary}}>{new Date(snapshot.date).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi'})} · Agent #{snapshot.agent_id}</Text>
      {!!snapshot.motif && <Text style={{color:t.text}}>Justification · {snapshot.motif}</Text>}
      <TripReportCard report={snapshot} title="À la clôture"/>
    </>}
  </View>;
}
