import History from '../components/History';
import ChoiceRow from '../components/ChoiceRow';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { subscriptions, type Period, type Usage } from '../api/abonnements';
import { useThemeColors } from '../stores/themeStore';
import { useAuthStore } from '../stores/authStore';
import type { Abonnement } from '../types/models';

const labels = { vehicules: 'Véhicules', succursales: 'Succursales', utilisateurs: 'Utilisateurs' };
const keys = Object.keys(labels) as (keyof Usage)[];
const fields = {
  prix_mensuel: 'Tarif mensuel', prix_annuel: 'Tarif annuel',
  max_vehicules: 'Véhicules', max_succursales: 'Succursales', max_utilisateurs: 'Utilisateurs',
};
const actions = { formule: 'Changement de formule', expiration: 'Échéance modifiée', mensuel: 'Renouvellement mensuel', annuel: 'Renouvellement annuel' };
const money = (value: number | string, currency: string) => Number(value).toLocaleString('fr-FR') + ' ' + currency;
const date = (value: string | null) => value ? value.slice(0, 10).split('-').reverse().join('/') : 'Sans échéance';

function Action({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  const theme = useThemeColors();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.action, { backgroundColor: theme.primary, opacity: disabled || pressed ? 0.5 : 1 }]}>
    <Text style={{ color: 'white', fontWeight: '600' }}>{title}</Text>
  </Pressable>;
}

function PlanEditor({ plan, close }: { plan: Abonnement; close: () => void }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [values, setValues] = useState({
    prix_mensuel: plan.prix_mensuel, prix_annuel: plan.prix_annuel,
    max_vehicules: String(plan.max_vehicules), max_succursales: String(plan.max_succursales),
    max_utilisateurs: String(plan.max_utilisateurs),
  });
  const save = useMutation({
    mutationFn: () => subscriptions.update(plan.IdAbonnement, {
      prix_mensuel: values.prix_mensuel.replace(',', '.'), prix_annuel: values.prix_annuel.replace(',', '.'),
      max_vehicules: Number(values.max_vehicules), max_succursales: Number(values.max_succursales),
      max_utilisateurs: Number(values.max_utilisateurs),
    }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['abonnements'] });
      close();
    },
  });
  const names = Object.keys(fields) as (keyof typeof fields)[];
  const valid = names.every(key => (key.startsWith('prix') ? /^\d{1,13}([.,]\d{1,2})?$/ : /^\d+$/).test(values[key]))
    && Number(values.max_utilisateurs) > 0;
  return <View style={{ gap: 10 }}>
    {names.map(key => <View key={key}>
      <Text style={{ color: theme.textSecondary }}>{fields[key]}</Text>
      <TextInput accessibilityLabel={fields[key]} keyboardType={key.startsWith('prix') ? 'decimal-pad' : 'number-pad'}
        style={[styles.field, { borderColor: theme.border, color: theme.text }]} value={values[key]}
        onChangeText={text => setValues(old => ({ ...old, [key]: text }))} />
    </View>)}
    {!valid && <Text style={{ color: theme.error }}>Vérifiez les prix et les quotas. Prévoyez au moins un utilisateur.</Text>}
    {save.error && <Text style={{ color: theme.error }}>{save.error.message}</Text>}
    <Action title="Enregistrer" disabled={!valid || save.isPending} onPress={() =>
      Alert.alert('Modifier ' + plan.nomAgence + ' ?', 'Ces tarifs et quotas concernent toutes les agences de cette formule.', [
        { text: 'Annuler' }, { text: 'Confirmer', onPress: () => save.mutate() },
      ])} />
    <Action title="Annuler" disabled={save.isPending} onPress={close} />
  </View>;
}

export default function AbonnementsScreen() {
  const theme = useThemeColors();
  const { user, role } = useAuthStore();
  const admin = role === 'superAdmin';
  const route = useRoute<RouteProp<{ Abonnements: { agenceId: number } | undefined }, 'Abonnements'>>();
  const id = admin ? route.params?.agenceId : user?.Idagence;
  const client = useQueryClient();
  const [section, setSection] = useState('usage');
  const [duration, setDuration] = useState<Period>('mensuel');
  const [editing, setEditing] = useState<number>();
  const plans = useQuery({ queryKey: ['abonnements', 'plans'], queryFn: subscriptions.plans });
  const info = useQuery({
    queryKey: ['abonnements', 'agence', id],
    queryFn: () => subscriptions.summary(id!), enabled: !!id,
  });
  const current = info.data;
  const refresh = () => client.invalidateQueries({ queryKey: ['abonnements'] });
  const change = useMutation({
    mutationFn: async (action: { period: Period } | { slug: string }) => {
      if (!current) throw new Error('Agence indisponible');
      if ('period' in action) await subscriptions.renew(current, action.period);
      else await subscriptions.change(current.agence.Idagence, action.slug);
    },
    onSuccess: async () => {
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: ['agence', id] }),
        client.invalidateQueries({ queryKey: ['agences'] })]);
    },
    onError: error => { Alert.alert('Opération refusée', error.message); void refresh(); },
  });
  const title = [styles.title, { color: theme.text }];
  const text = { color: theme.textSecondary };
  const card = [styles.card, { backgroundColor: theme.surface, borderColor: theme.border }];
  const error = plans.error || info.error;
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
    keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={info.isRefetching || plans.isRefetching} onRefresh={refresh} />}>
    {(plans.isLoading || info.isLoading || change.isPending) && <ActivityIndicator color={theme.primary} />}
    {error && <View style={card}><Text style={{ color: theme.error }}>{error.message}</Text>
      <Action title="Réessayer" onPress={refresh} /></View>}
    {current && <ChoiceRow label="Abonnement" selected={section} select={setSection} options={[
      { value: 'usage', label: 'Mon offre' }, { value: 'plans', label: 'Formules' },
      ...(role === 'adminSuccursale' ? [] : [{ value: 'history', label: 'Historique' }]),
    ]}/>}
    {current && section === 'usage' && <View style={card}>
      <Text style={title}>{current.agence.nom} · {current.plan.nomAgence}</Text>
      <Text style={{ color: current.expire ? theme.error : theme.textSecondary }}>
        {current.expire ? 'Expiré le ' : current.expiration ? 'Échéance le ' : ''}{date(current.expiration)}
      </Text>
      {role === 'adminSuccursale' && <Text style={text}>Les quotas sont partagés par toute l’agence.</Text>}
      {keys.map(k => {
        const limit = current.plan[`max_${k}`];
        const used = current.usage[k];
        const color = used >= limit ? theme.warning : theme.primary;
        return <View key={k}>
          <Text style={{ color: theme.text }}>{labels[k]}   {used} / {limit}{used >= limit ? ' · quota atteint' : ''}</Text>
          <View style={[styles.track, { backgroundColor: theme.border }]}>
            <View style={{ backgroundColor: color, height: 6, width: `${Math.min(100, 100 * used / Math.max(1, limit))}%` }} />
          </View>
        </View>;
      })}
      {admin && <ChoiceRow<Period> label="Renouvellement" selected={duration} select={setDuration}
        options={[{ value: 'mensuel', label: 'Mensuel' }, { value: 'annuel', label: 'Annuel' }]}/>}
      {admin && [duration].map(period => {
        const label = (period === 'mensuel' ? '1 mois' : '1 an') + ' · ' + money(current.plan[`prix_${period}`], current.plan.devise);
        return <Action key={period} title={'Renouveler · ' + label} disabled={change.isPending}
          onPress={() => Alert.alert('Renouveler ' + current.agence.nom + ' ?', label + '. Aucun paiement ne sera déclenché.', [
            { text: 'Annuler' }, { text: 'Confirmer', onPress: () => change.mutate({ period }) },
          ])} />;
      })}
    </View>}
    {(!current || section === 'plans') && <>
    <Text style={title}>Formules</Text>
    {admin && !id && <Text style={text}>Pour renouveler une agence, ouvrez sa fiche dans Agences.</Text>}
    {plans.data?.map(plan => {
      const blocked = current && keys.some(k => current.usage[k] > plan[`max_${k}`]);
      return <View key={plan.IdAbonnement} style={card}>
        <Text style={title}>{plan.nomAgence}{current?.plan.slug === plan.slug ? ' · actuelle' : ''}</Text>
        <Text style={text}>{plan.description}</Text>
        <Text style={{ color: theme.primary, fontWeight: '700' }}>{money(plan.prix_mensuel, plan.devise)} / mois</Text>
        <Text style={text}>{money(plan.prix_annuel, plan.devise)} / an</Text>
        <Text style={text}>{keys.map(k => labels[k] + ' ' + plan[`max_${k}`]).join(' · ')}</Text>
        {admin && !id && (editing === plan.IdAbonnement ?
          <PlanEditor plan={plan} close={() => setEditing(undefined)} /> :
          <Action title="Modifier les tarifs et quotas" onPress={() => setEditing(plan.IdAbonnement)} />)}
        {admin && current && current.plan.slug !== plan.slug && <Action
          title={blocked ? 'Quotas insuffisants' : 'Choisir ' + plan.nomAgence} disabled={blocked || change.isPending}
          onPress={() => Alert.alert('Changer de formule ?', current.agence.nom + ' passera à ' + plan.nomAgence + ' sans modifier son échéance.', [
            { text: 'Annuler' }, { text: 'Confirmer', onPress: () => change.mutate({ slug: plan.slug }) },
          ])} />}
      </View>;
    })}
    </>}
    {current && section === 'history' && role !== 'adminSuccursale' && <View style={card}>
      <History<(typeof current.historique)[number]> title="Historique" group="abonnements"
        url={'/agences/' + id + '/abonnement'} params={{ rubrique: 'historique' }} identify={r => r.id} render={entry => <View key={entry.id}>
        <Text style={{ color: theme.text }}>{date(entry.created_at)} · {actions[entry.action]} · {entry.plan}</Text>
        <Text style={text}>{date(entry.expiration)}{entry.tarif != null ? ' · ' + money(entry.tarif, entry.devise ?? '') : ''}</Text>
      </View>}/>
    </View>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { padding: 16, gap: 12, borderRadius: 16, borderWidth: 1 },
  title: { fontSize: 19, fontWeight: '700' },
  track: { marginTop: 6, borderRadius: 3, overflow: 'hidden' },
  action: { padding: 13, borderRadius: 10, alignItems: 'center' },
  field: { borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 4 },
});
