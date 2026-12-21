import { DocumentActions } from '../../components/DocumentActions';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import DateField from '../../components/forms/DateField';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { Action, ScopeFields, styles } from '../users/shared';
import { cents, methods } from '../courses/payments';

type Totals = { billets: number; rembourses: number; autres: number; depenses: number;
  especes: number; attendu: number; creances: number; agence: number; chauffeur: number;
  fond: number; theorique: number };
type Branch = Totals & {
  id: number; nom: string;
  session: null | { ouvert_par: number; ouvert_le: string; ferme_le: string | null;
    ferme_par: number; compte: number; ecart: number; motif: string | null };
  agents: { id: number; nom: string; entrees: number; sorties: number }[];
  modes: Record<string, number>;
  impayes: { course: number; nom: string; siege: number; reste: number }[];
};
type Filters = { jour: string; devise: string; Idagence: number; Idsuccursale?: number };
const url = '/finances/caisse';
const today = () => new Date(Date.now() + 7200000).toISOString().slice(0, 10);
const fmt = (n: number) => (n/100).toLocaleString('fr-FR', { minimumFractionDigits: 2 });

function Count({ row, params }: { row: Branch; params: Filters }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [value, enter] = useState('');
  const [note, explain] = useState('');
  const closing = !!row.session;
  const valid = /^\d{1,13}([.,]\d{1,2})?$/.test(value.trim());
  const amount = cents(value);
  const delta = amount - row.theorique;
  const title = closing ? 'Clôturer la caisse' : 'Ouvrir la caisse';
  const mutation = useMutation({
    mutationFn: () => apiClient.post(url, { ...params, Idsuccursale: row.id,
      action: closing ? 'fermer' : 'ouvrir', centimes: amount,
      theorique: row.theorique, motif: note.trim() || undefined }),
    onError: e => Alert.alert('Opération refusée', e.message),
    onSettled: () => client.invalidateQueries({ queryKey: ['cashDay'] }),
  });
  if (row.session?.ferme_le) return <View style={{ gap: 6 }}>
    <Text style={{ color: theme.text }}>Compté · {fmt(row.session.compte)} · Écart · {fmt(row.session.ecart)}</Text>
    <Text style={{ color: theme.textSecondary }}>Clôture · Agent #{row.session.ferme_par} · {new Date(row.session.ferme_le).toLocaleString('fr-FR')}</Text>
    <DocumentActions type="caisse" params={{ ...params, Idsuccursale: row.id }} />
    {!!row.session.motif && <Text style={{ color: theme.text }}>{row.session.motif}</Text>}
  </View>;
  if (!closing && params.jour !== today()) return null;
  return <View style={{ gap: 8 }}>
    <FormField label={(closing ? 'Espèces comptées' : 'Fond initial') + ' (' + params.devise + ')'}
      keyboardType="decimal-pad" value={value} onChangeText={enter} required />
    {closing && valid && <Text style={{ color: delta ? theme.error : theme.success }}>Écart · {fmt(delta)}</Text>}
    {closing && valid && delta !== 0 && <FormField label="Justification de l’écart" value={note}
      onChangeText={explain} maxLength={255} required />}
    <Action label={title} disabled={mutation.isPending || !valid || (closing && delta !== 0 && !note.trim())}
      onPress={() => Alert.alert(title + ' ?', row.nom + ' · ' + params.jour + ' · ' + fmt(amount) + ' ' + params.devise +
        (closing ? '\nÉcart · ' + fmt(delta) + '\nLa clôture bloque les écritures de cette journée et de cette devise.' : ''),
        [{ text: 'Retour' }, { text: 'Confirmer', onPress: () => mutation.mutate() }])} />
  </View>;
}

export default function CashDayScreen() {
  const theme = useThemeColors();
  const { user, role } = useAuthStore();
  const focused = useIsFocused();
  const [agency, setAgency] = useState(role === 'superAdmin' ? '' : String(user?.Idagence ?? ''));
  const [branch, setBranch] = useState(String(user?.Idsuccursale ?? ''));
  const [jour, setDay] = useState(today);
  const [devise, setCurrency] = useState('CDF');
  const params = { jour, devise, Idagence: Number(agency), Idsuccursale: Number(branch) || undefined };
  const query = useQuery({
    queryKey: ['cashDay', user?.id, params], enabled: focused && !!agency && !!jour && jour <= today(),
    queryFn: async () => (await apiClient.get<{ data: { total: Totals; succursales: Branch[] } }>(url, { params })).data.data,
    refetchInterval: focused && jour === today() ? 30000 : false, retry: false,
  });
  const data = query.error ? undefined : query.data;
  const card = [styles.card, { backgroundColor: theme.surface }];
  const heading = [styles.heading, { color: theme.text }];
  const muted = { color: theme.textSecondary };
  const line = (name: string, amount: number) => <View style={{ flexDirection: 'row', gap: 8 }}>
    <Text style={[muted, { flex: 1 }]}>{name}</Text>
    <Text style={{ color: amount < 0 ? theme.error : theme.text, fontWeight: '600' }}>{fmt(amount)}</Text>
  </View>;
  function summary(row: Totals) {
    return <>
      {devise === 'CDF' && <>
        {line('Billets encaissés', row.billets)}
        {line('Remboursements', row.rembourses)}
      </>}
      {line('Autres entrées', row.autres)}
      {line('Dépenses', row.depenses)}
      {line('Net tous modes', row.billets - row.rembourses + row.autres - row.depenses)}
      {line('Fond initial', row.fond)}
      {line('Mouvement net en espèces', row.especes)}
      {line('Espèces attendues', row.theorique)}
      {devise === 'CDF' && <>
        <Text style={heading}>Billets des départs du jour</Text>
        {line('Tarifs attendus', row.attendu)}
        {line('Reste à recevoir', row.creances)}
        <Text style={heading}>Courses terminées du jour</Text>
        {line('Part agence', row.agence)}
        {line('Part chauffeurs', row.chauffeur)}
        <Text style={muted}>Ces parts ne s’ajoutent pas aux encaissements.</Text>
      </>}
    </>;
  }
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => { if (agency && jour) void query.refetch(); }} />}>
    <View style={card}>
      <ScopeFields agency={agency} branch={branch} filter onBranch={setBranch} onAgency={v => { setAgency(v); setBranch(''); }} />
      {!agency && <Text style={muted}>Sélectionnez une agence pour consolider ses succursales.</Text>}
      <DateField label="Journée de Lubumbashi" today={today()} max={today()} value={jour} onSelect={setDay} required
        error={!jour || jour > today() ? 'Choisissez une date au plus tard aujourd’hui.' : undefined} />
      <SelectField label="Devise" value={devise} onSelect={setCurrency} options={['CDF','USD'].map(value => ({ value, label: value }))} />
    </View>
    {query.isLoading && <ActivityIndicator />}
    {query.error && <Action label={query.error.message + ' · Réessayer'} onPress={() => query.refetch()} />}
    {data && !branch && <View style={card}>
      <Text style={heading}>Consolidation · {devise}</Text>
      {summary(data.total)}
      <Text style={muted}>Sélectionnez une succursale pour consulter les détails et gérer sa caisse.</Text>
    </View>}
    {data?.succursales.map(row => <View key={row.id} style={card}>
      <Text style={heading}>{row.nom} · {devise}</Text>
      <Text style={muted}>{row.session?.ferme_le ? 'Clôturée · bilan figé' : row.session ? 'Ouverte · Agent #' + row.session.ouvert_par : 'Sans ouverture'}</Text>
      {branch || !row.id ? <>
        {summary(row)}
        <Text style={heading}>Net par mode</Text>
        {Object.entries(row.modes).map(([mode, amount]) => <View key={mode}>{line(methods[mode as keyof typeof methods] ?? 'Non précisé', amount)}</View>)}
        <Text style={heading}>Mouvements par agent</Text>
        {row.agents.map(a => <View key={a.id}>
          <Text style={{ color: theme.text }}>{a.nom}</Text>
          {line('Entrées', a.entrees)}{line('Sorties', a.sorties)}
        </View>)}
        {!!row.impayes.length && <Text style={heading}>Créances par siège</Text>}
        {row.impayes.map((p,i) => <View key={i}>{line('#' + p.course + ' · ' + (p.nom || 'Voyageur') + ' · siège ' + p.siege, p.reste)}</View>)}
        {!!row.id && <Count key={[jour,devise,row.id,!!row.session].join('-')} row={row} params={params} />}
      </> : <>
        {line('Espèces attendues', row.theorique)}
        {row.session?.ferme_le && line('Écart', row.session.ecart)}
        <Action label="Détail de la succursale" onPress={() => setBranch(String(row.id))} />
      </>}
    </View>)}
  </ScrollView>;
}
