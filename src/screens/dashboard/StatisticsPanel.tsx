import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { statistics, periods, type Filters, type Statistics } from '../../api/dashboard';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { ScopeFields, Action } from '../users/shared';

const amount = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const date = (day: string) => day.split('-').reverse().slice(0, 2).join('/');

function Choices({ values, selected, change }: {
  values: string[]; selected: string; change: (value: string) => void;
}) {
  const theme = useThemeColors();
  return <View style={{ flexDirection: 'row', gap: 5 }}>
    {values.map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: value === selected }}
      onPress={() => change(value)} style={{ flex: 1, paddingVertical: 11, borderRadius: 10,
        backgroundColor: selected === value ? theme.primary : theme.background }}>
      <Text style={{ textAlign: 'center', fontWeight: '600', fontSize: 13, color: selected === value ? '#fff' : theme.text }}>{value}</Text>
    </Pressable>)}
  </View>;
}

export function Chart({ data }: { data: Statistics }) {
  const theme = useThemeColors();
  const bars = periods(data.serie);
  const [index, select] = useState<number>();
  const active = index ?? bars.length - 1;
  const current = bars[active];
  const max = Math.max(...bars.map(bar => Math.max(bar.income, bar.costs)), 0);
  const caption = (bar: typeof current) => date(bar.from) + (bar.from === bar.to ? '' : ' – ' + date(bar.to));
  if (!max || !current) return <Text style={{ color: theme.textSecondary }}>Aucun mouvement sur cette période en {data.devise}.</Text>;
  return <>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={{ color: theme.success }}>● Recettes</Text>
      <Text style={{ color: theme.error }}>● Dépenses</Text>
    </View>
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {bars.map((bar, i) => <Pressable key={bar.from} accessibilityRole="button" accessibilityState={{ selected: i === active }}
        accessibilityLabel={caption(bar) + ', recettes ' + amount(bar.income) + ', dépenses ' + amount(bar.costs) + ' ' + data.devise}
        onPress={() => select(i)} style={{ flex: 1, borderRadius: 6, backgroundColor: i === active ? theme.background : 'transparent' }}>
        <View style={{ flexDirection: 'row', height: 112, alignItems: 'flex-end', justifyContent: 'center', gap: 2,
          borderBottomWidth: 1, borderColor: theme.border }}>
          {[bar.income, bar.costs].map((n, j) => <View key={j} style={{ width: '32%', borderTopLeftRadius: 4,
            borderTopRightRadius: 4, backgroundColor: j ? theme.error : theme.success, height: n ? Math.max(2, n / max * 104) : 0 }} />)}
        </View>
        <Text style={{ color: i === active ? theme.primary : theme.textSecondary, textAlign: 'center', fontSize: 11, paddingVertical: 5 }}>{bar.from.slice(-2)}</Text>
      </Pressable>)}
    </View>
    <Text style={{ color: theme.textSecondary }}>Sélection du {caption(current)} · {data.devise}</Text>
    <Text style={{ color: theme.text }}>Recettes {amount(current.income)} · Dépenses {amount(current.costs)}</Text>
  </>;
}

function Comparison({ data }: { data: Statistics }) {
  const theme = useThemeColors();
  const [tab, select] = useState('Chauffeurs');
  const [expanded, expand] = useState(false);
  const currency = data.devise;
  const vehicle = tab === 'Véhicules';
  const rows = tab === 'Chauffeurs' ? data.chauffeurs.map(d => ({
    ...d, metric: d.courses + ' course(s)', detail: amount(d.km) + ' km parcourus',
  })) : (vehicle ? data.vehicules : data.succursales).map(row => ({
    ...row, metric: amount(row.solde) + ' ' + currency,
    detail: 'Recettes ' + amount(row.recettes) + (vehicle ? ' · Entretien ' : ' · Dépenses ') + amount(row.depenses),
  }));
  return <>
    <Choices values={['Chauffeurs', 'Véhicules', 'Succursales']} selected={tab} change={v => { select(v); expand(false); }} />
    <Text style={{ color: theme.textSecondary }}>{vehicle
      ? 'Recettes des courses moins les dépenses et entretiens affectés au véhicule. Les charges communes restent hors calcul.'
      : tab === 'Chauffeurs' ? 'Courses terminées au départ, toutes devises.' : 'Solde des écritures par succursale en ' + currency + '.'}</Text>
    {!rows.length && <Text style={{ color: theme.text }}>Aucune donnée sur la période.</Text>}
    {rows.slice(0, expanded ? rows.length : 5).map((row, i) => <View key={row.id ?? i}
      style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: theme.border, gap: 5 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: theme.text, fontWeight: '600' }}>{row.nom}</Text>
        <Text style={{ color: theme.primary, fontWeight: '600' }}>{row.metric}</Text>
      </View>
      <Text style={{ color: theme.textSecondary }}>{row.detail}</Text>
    </View>)}
    {rows.length > 5 && <Action label={expanded ? 'Réduire' : 'Voir les ' + rows.length + ' résultats'} onPress={() => expand(!expanded)} />}
  </>;
}

export default function StatisticsPanel() {
  const theme = useThemeColors();
  const { role, user } = useAuthStore();
  const [days, setDays] = useState<Filters['jours']>(30);
  const [currency, setCurrency] = useState<Filters['devise']>('CDF');
  const [agency, setAgency] = useState('');
  const [branch, setBranch] = useState('');
  const filters: Filters = { jours: days, devise: currency, Idagence: Number(agency) || undefined, Idsuccursale: Number(branch) || undefined };
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: ['finance', 'dashboard', user?.id, filters], queryFn: () => statistics(filters),
    enabled: focused, refetchInterval: 60000,
  });
  const data = query.data;
  const delta = data ? data.actuel.solde - data.precedent.solde : 0;
  return <View style={{ margin: 16, padding: 16, borderRadius: 16, gap: 14, backgroundColor: theme.surface }}>
    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Activité sur la période</Text>
    {role === 'superAdmin' && <ScopeFields filter agency={agency} branch={branch} onBranch={setBranch}
      onAgency={value => { setAgency(value); setBranch(''); }} />}
    <Choices values={['7 jours', '30 jours', '90 jours']} selected={days + ' jours'} change={s => setDays(parseInt(s, 10) as Filters['jours'])} />
    <Choices values={['CDF', 'USD']} selected={currency} change={s => setCurrency(s as Filters['devise'])} />
    {query.isLoading && <ActivityIndicator color={theme.primary} />}
    {query.error && <Action label={query.error.message + ' · Réessayer'} onPress={() => query.refetch()} />}
    {data && <>
      <Text style={{ color: theme.textSecondary }}>{date(data.du)} – {date(data.au)} · Solde de la période</Text>
      <Text style={{ color: data.actuel.solde < 0 ? theme.error : theme.text, fontWeight: '700', fontSize: 25 }}>
        {amount(data.actuel.solde)} {currency}
      </Text>
      <Text style={{ color: theme.textSecondary }}>Écart avec les {days} jours précédents · {delta > 0 ? '+' : ''}{amount(delta)} {currency}</Text>
      <Text style={{ color: theme.text }}>Recettes {amount(data.actuel.recettes)} · Dépenses {amount(data.actuel.depenses)}</Text>
      <Chart key={data.du + currency + agency + '-' + branch} data={data} />
      <Text style={{ color: theme.text, fontWeight: '600' }}>{data.courses_terminees} course(s) terminée(s) sur la période</Text>
      <Text style={{ color: theme.textSecondary }}>{data.immobilises} véhicule(s) actuellement en maintenance ou hors service</Text>
      <Comparison data={data} />
    </>}
  </View>;
}
