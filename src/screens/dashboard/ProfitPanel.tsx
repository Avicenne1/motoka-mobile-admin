import LoyaltyImpact from './LoyaltyImpact';
import ChoiceRow from '../../components/ChoiceRow';
import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import type { FinanceFilters } from '../../api/transactions';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';

import { Action, styles } from '../users/shared';

const axes = { courses: 'Courses', vehicules: 'Véhicules', itineraires: 'Itinéraires', succursales: 'Succursales' };
type Axis = keyof typeof axes;
type Totals = { recettes: number; depenses: number; resultat: number; carburant: number;
  volume: number; postes: Record<string,number> };
type Month = { mois:string; resultat:number; recettes:number; depenses:number };
type Warning = { id:number; poste:string; montant:number; mediane:number; effectif:number;
  jour:string|null; course:number|null; libelle:string|null };
type Report = Record<Axis, (Totals & { id: number; nom: string })[]> & { total: Totals; mois?:Month[]; alertes?:Warning[]; nombre_alertes?:number };
const labels: Record<string,string> = { peage: 'Péage', stationnement: 'Stationnement', mission: 'Mission',
  reparation: 'Réparation', maintenance: 'Entretien', carburant: 'Carburant', salaire: 'Salaire',
  taxe: 'Taxe', assurance: 'Assurance', autre: 'Autres' };
const format = (value: number) => (value / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

function Insights({report,currency}:{report:Report;currency:string}) {
  const theme = useThemeColors();
  const [view,change] = useState('Priorités');
  const [limit,extend] = useState(5);
  const heading = [styles.heading,{color:theme.text}];
  const muted = {color:theme.textSecondary};
  const money = (n:number)=>format(n)+' '+currency;
  const losses = report.courses.filter(row=>row.id && row.resultat<0).sort((a,b)=>a.resultat-b.resultat);
  const unassigned = report.courses.find(row=>!row.id)?.depenses || 0;
  const months = report.mois || [];
  const peak = months.reduce((max,m)=>Math.max(max,Math.abs(m.resultat)),1);
  const alerts = report.alertes || [];
  const size = view==='Par mois'?months.length:view==='Déficits'?losses.length:view==='Dépenses'?alerts.length:0;
  const line = {borderTopWidth:1,borderColor:theme.border,paddingVertical:9,gap:5};
  return <>
    <ChoiceRow label="Pilotage" selected={view} select={v=>{change(v);extend(5);}}
      options={['Priorités','Par mois','Déficits','Dépenses'].map(value=>({value,label:value}))}/>
    {view==='Priorités' && <>
      <Text style={heading}>{losses.length} course(s) en déficit · {report.nombre_alertes??0} alerte(s)</Text>
      {!!losses.length && <Text style={{color:theme.text}}>Commencez par {losses[0].nom} (#{losses[0].id}). Les charges dépassent les recettes de {money(-losses[0].resultat)}. Vérifiez les recettes manquantes et les justificatifs.</Text>}
      {!!alerts.length && <Text style={{color:theme.text}}>Contrôlez la dépense n° {alerts[0].id} de {money(alerts[0].montant)} dans le journal des dépenses.</Text>}
      {!!unassigned && <Text style={muted}>{money(unassigned)} de charges sans course. Vérifiez leur affectation avant de comparer les trajets.</Text>}
      {!losses.length && !alerts.length && <Text style={muted}>Aucun déficit ni pic détecté sur les écritures disponibles. Consultez les critères dans Dépenses.</Text>}
    </>}
    {view==='Par mois' && <>
      <Text style={muted}>Résultat des mois avec écritures, du plus récent au plus ancien. Le filtre peut couvrir une partie du mois.</Text>
      {months.slice(0,limit).map(m=>{
        const color=m.resultat<0?theme.error:theme.success;
        return <View key={m.mois} style={line}>
          <Text style={{color:theme.text,fontWeight:'700'}}>{m.mois} · {money(m.resultat)}</Text>
          <View style={{backgroundColor:theme.border,borderRadius:5}}>
            <View style={{height:8,borderRadius:5,backgroundColor:color,width:Math.abs(m.resultat)/peak*100+'%' as `${number}%`}}/>
          </View>
          <Text style={muted}>Recettes {format(m.recettes)} · Charges {format(m.depenses)}</Text>
        </View>;
      })}
    </>}
    {view==='Déficits' && <>
      <Text style={muted}>Charges supérieures aux recettes sur la période. Une course encore ouverte ou payée sur un autre mois peut apparaître ici.</Text>
      {losses.slice(0,limit).map(row=><View key={row.id} style={line}>
        <Text style={{color:theme.error,fontWeight:'700'}}>{row.nom} · #{row.id} · {money(row.resultat)}</Text>
        <Text style={muted}>Recettes {format(row.recettes)} · Charges {format(row.depenses)}</Text>
        {Object.entries(row.postes).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([key,n])=>
          <Text key={key} style={muted}>{labels[key]||key} · {money(n)}</Text>)}
      </View>)}
    </>}
    {view==='Dépenses' && <>
      <Text style={muted}>Au moins deux fois la médiane du poste, à partir de cinq dépenses positives sur la période. Les dix plus élevées sont affichées. Vérifiez les quantités avant de conclure à une erreur.</Text>
      {alerts.slice(0,limit).map(a=><View key={a.id} style={line}>
        <Text style={{color:theme.text,fontWeight:'700'}}>#{a.id} · {a.libelle || labels[a.poste] || a.poste} · {money(a.montant)}</Text>
        <Text style={muted}>{a.jour}{a.course?' · Course #'+a.course:''}</Text>
        <Text style={muted}>{labels[a.poste]||a.poste} · Médiane de {a.effectif} dépenses · {money(a.mediane)}</Text>
      </View>)}
    </>}
    {view!=='Priorités' && size===0 && <Text style={muted}>Aucun élément pour les filtres sélectionnés.</Text>}
    {size>limit && <Action label="Voir plus" onPress={()=>extend(limit+5)}/>}
  </>;
}

export default function ProfitPanel({ filters }: { filters: FinanceFilters }) {
  const [open, setOpen] = useState(false);
  const [axis, select] = useState<Axis>('courses');
  const [currency, choose] = useState('CDF');
  const [count, more] = useState(8);
  const theme = useThemeColors();
  const user = useAuthStore(s => s.user?.id);
  const focused = useIsFocused();
  const params = { ...filters, devise: filters.devise || currency };
  const q = useQuery({
    queryKey: ['finance', 'profit', user, params], enabled: open && focused,
    queryFn: async () => (await apiClient.get<{data: Report}>('/finances/rentabilite', {params})).data.data,
    refetchInterval: open && focused ? 60000 : false,
  });
  const muted = { color: theme.textSecondary };
  function summary(row: Totals) {
    return <>
      <Text style={{ color: row.resultat < 0 ? theme.error : theme.success, fontSize: 18, fontWeight: '700' }}>
        {format(row.resultat)} {params.devise}
      </Text>
      <Text style={muted}>Recettes {format(row.recettes)} · Charges {format(row.depenses)}</Text>
      {Object.entries(row.postes).map(([key, amount]) => <Text key={key} style={muted}>
        {labels[key] || key} · {format(amount)}{key === 'carburant' && row.volume ? ' · ' + format(row.volume) + ' L renseignés' : ''}
      </Text>)}
    </>;
  }
  return <View style={[styles.card, { backgroundColor: theme.surface }]}>
    <Action label={open ? 'Masquer la rentabilité' : 'Analyser la rentabilité'} onPress={() => setOpen(!open)} />
    {open && <>
      <Text style={muted}>Dates et périmètre du bilan. Chaque groupe déduit uniquement ses charges affectées. Les dépenses communes restent dans « Non affecté ».</Text>
      {!filters.devise && <ChoiceRow label="Devise" selected={currency} select={choose}
        options={['CDF','USD'].map(value=>({value,label:value}))}/>}
      {q.isLoading && <ActivityIndicator color={theme.primary} />}
      {q.error ? <Action label={q.error.message + ' · Réessayer'} onPress={() => q.refetch()} /> : q.data && <>
        <Text style={[styles.heading, { color: theme.text }]}>Résultat de la période</Text>
        {summary(q.data.total)}
        {params.devise==='CDF' && <LoyaltyImpact key={JSON.stringify(params)} filters={params}/>}
        {q.data.mois ? <Insights report={q.data} currency={params.devise}/> :
          <Text style={muted}>Mettez à jour le serveur pour afficher le pilotage.</Text>}
        <ChoiceRow label="Classement par" selected={axis} select={v=>{select(v);more(8);}}
          options={(Object.keys(axes) as Axis[]).map(value=>({value,label:axes[value]}))}/>
        <Text style={muted}>Du résultat le plus élevé au plus faible · Non affecté en dernier</Text>
        {[...q.data[axis]].sort((a,b)=>Number(!a.id)-Number(!b.id)||b.resultat-a.resultat).slice(0,count).map((row,index) => <View key={row.id} style={{ gap: 4, borderTopWidth: 1, borderColor: theme.border, paddingVertical: 10 }}>
          <Text style={{ color: theme.text, fontWeight: '700' }}>{row.id ? (index+1)+'. '+row.nom+' · #' + row.id : row.nom}</Text>
          {summary(row)}
          {row.recettes>0 && <Text style={muted}>Résultat / recettes · {(100*row.resultat/row.recettes).toFixed(1)} %</Text>}
        </View>)}
        {q.data[axis].length > count && <Action label="Afficher la suite" onPress={() => more(count+8)} />}
      </>}
    </>}
  </View>;
}
