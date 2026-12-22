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
type Report = Record<Axis, (Totals & { id: number; nom: string })[]> & { total: Totals };
const labels: Record<string,string> = { peage: 'Péage', stationnement: 'Stationnement', mission: 'Mission',
  reparation: 'Réparation', maintenance: 'Entretien', carburant: 'Carburant', salaire: 'Salaire',
  taxe: 'Taxe', assurance: 'Assurance', autre: 'Autres' };
const format = (value: number) => (value / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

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
      <ChoiceRow label="Regrouper par" selected={axis} select={v=>{select(v);more(8);}}
        options={(Object.keys(axes) as Axis[]).map(value=>({value,label:axes[value]}))}/>
      {q.isLoading && <ActivityIndicator color={theme.primary} />}
      {q.error ? <Action label={q.error.message + ' · Réessayer'} onPress={() => q.refetch()} /> : q.data && <>
        <Text style={[styles.heading, { color: theme.text }]}>Résultat de la période</Text>
        {summary(q.data.total)}
        <Text style={muted}>Du résultat le plus élevé au plus faible · Non affecté en dernier</Text>
        {[...q.data[axis]].sort((a,b)=>Number(!a.id)-Number(!b.id)||b.resultat-a.resultat).slice(0,count).map(row => <View key={row.id} style={{ gap: 4, borderTopWidth: 1, borderColor: theme.border, paddingVertical: 10 }}>
          <Text style={{ color: theme.text, fontWeight: '700' }}>{row.id ? '#' + row.id + ' · ' : ''}{row.nom}</Text>
          {summary(row)}
        </View>)}
        {q.data[axis].length > count && <Action label="Afficher la suite" onPress={() => more(count+8)} />}
      </>}
    </>}
  </View>;
}
