import History, { historyPage } from '../../components/History';
import ChoiceRow from '../../components/ChoiceRow';
import DateField from '../../components/forms/DateField';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chauffeursApi } from '../../api/chauffeurs';
import { useThemeColors } from '../../stores/themeStore';
import type { ModePaiementEnum, SalaireChauffeur } from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { Action, styles } from '../users/shared';

const modes = { especes: 'Espèces', carte_bancaire: 'Carte bancaire', m_pesa: 'M-Pesa', orange_money: 'Orange Money', airtel_money: 'Airtel Money' };
const money = (n: number | string) => Number(n).toLocaleString('fr-FR') + ' CDF';
const localDate = () => new Date(Date.now() + 2 * 3600000); // Lubumbashi UTC+2

function Editor({ id, month, year, slip }: { id: number; month: number; year: number; slip?: SalaireChauffeur }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [bonus, setBonus] = useState(String(slip?.Primes ?? 0));
  const [minus, setMinus] = useState(String(slip?.Deduction ?? 0));
  const [mode, setMode] = useState<ModePaiementEnum>('especes');
  const valid = [bonus, minus].every(v => /^\d{1,12}(\.\d{1,2})?$/.test(v));
  const clean = slip && valid && Number(bonus) === Number(slip.Primes) && Number(minus) === Number(slip.Deduction);
  const save = useMutation({
    mutationFn: (pay: boolean) => pay && slip
      ? chauffeursApi.paySalary(id, slip, mode)
      : chauffeursApi.prepareSalary(id, { Mois: month, Annee: year, Primes: bonus, Deduction: minus, revision: slip?.revision }),
    onError: (error: any) => Alert.alert('Paie', error.response?.data?.message ?? error.message),
    onSettled: () => Promise.all(['chauffeur-salaires', 'finance', 'depenses'].map(key => client.invalidateQueries({ queryKey: [key] }))),
  });
  if (slip?.Statut_Salaire_ENUM === 'paye') return <Text style={{ color: theme.success }}>Mois déjà payé</Text>;
  function confirm() {
    if (!slip || !clean) return;
    const now = localDate();
    const warning = month === now.getUTCMonth() + 1 && year === now.getUTCFullYear()
      ? ' Le mois est en cours. Les prochaines courses ne seront pas ajoutées à cette fiche.' : '';
    Alert.alert('Confirmer le versement de ' + money(slip.Montant_total) + ' ?',
      month + '/' + year + ' · ' + modes[mode] + '. Confirmez uniquement si le versement a déjà eu lieu. Cette action clôture la fiche et enregistre une dépense sans transférer de fonds.' + warning,
      [{ text: 'Annuler', style: 'cancel' }, { text: 'Versement effectué', onPress: () => save.mutate(true) }]);
  }
  return <>
    <FormField label="Primes (CDF)" value={bonus} keyboardType="decimal-pad" onChangeText={v => setBonus(v.replace(',', '.'))} />
    <FormField label="Déductions (CDF)" value={minus} keyboardType="decimal-pad" onChangeText={v => setMinus(v.replace(',', '.'))} />
    {!valid && <Text style={{ color: theme.error }}>Saisissez deux montants positifs ou nuls avec deux décimales au maximum.</Text>}
    <Action label={slip ? 'Recalculer la fiche' : 'Préparer la paie'} disabled={!valid || save.isPending} onPress={() => save.mutate(false)} />
    {slip && clean && <>
      <Text style={[styles.heading, { color: theme.text }]}>Net à payer · {money(slip.Montant_total)}</Text>
      <SelectField label="Mode de versement" value={mode} onSelect={v => setMode(v as ModePaiementEnum)}
        options={Object.entries(modes).map(([value, label]) => ({ value, label }))} />
      <Action label="Enregistrer le versement" disabled={save.isPending} onPress={confirm} />
    </>}
  </>;
}

export default function Payroll({ accountId, employee }: { accountId?: number; employee?: boolean }) {
  const theme = useThemeColors();
  const now = localDate();
  const [month, setMonth] = useState(String(now.getUTCMonth() + 1));
  const [year, setYear] = useState(String(now.getUTCFullYear()));
  const url = accountId ? '/admin/chauffeurs/' + accountId + '/salaires' : '/chauffeur/salaires';
  const periode = year + '-' + month.padStart(2, '0');
  const query = useQuery({
    queryKey: ['chauffeur-salaires', accountId, periode],
    queryFn: () => historyPage<SalaireChauffeur>(url, { periode }),
    enabled: !!accountId && !!employee,
  });
  const [filter, setFilter] = useState('');

  const selected = query.data?.data[0];
  const text = { color: theme.text };
  const card = [styles.card, { backgroundColor: theme.surface, gap: 10 }];
  return <View style={{ gap: 12, padding: 16 }}>
    {accountId && employee && <View style={card}>
      <Text style={[styles.heading, text]}>Paie mensuelle</Text>
      <DateField label="Période de paie" mode="month" required value={year + '-' + month.padStart(2,'0')}
        onSelect={value => { setYear(value.slice(0,4)); setMonth(String(Number(value.slice(5)))); }} />
      {query.isLoading ? <ActivityIndicator/> : query.isError ? <Action label="Recharger les salaires" onPress={() => query.refetch()}/> :
        /^[0-9]{4}$/.test(year) && <Editor key={[accountId, month, year, selected?.revision].join('-')}
        id={accountId} month={+month} year={+year} slip={selected} />}
    </View>}
    {accountId && <ChoiceRow label="Versement" selected={filter} select={setFilter} options={[
      { value: '', label: 'Tous' }, { value: 'pending', label: 'En attente' }, { value: 'paid', label: 'Payés' },
    ]}/>}
    <History<SalaireChauffeur> title="Historique des salaires" url={url} group="chauffeur-salaires"
      params={{ etat: filter }} identify={s => s.IdSalaireChauffeur} render={s => <View key={s.IdSalaireChauffeur} style={card}>
      <Text style={[styles.heading, text]}>{s.Mois}/{s.Annee} · {money(s.Montant_total)}</Text>
      <Text style={text}>Base {money(s.Montant_base)} · Commission {money(s.Commission)}</Text>
      <Text style={text}>{s.nbre_courses} courses · Part agence {money(s.revenu_course)}</Text>
      <Text style={text}>Primes {money(s.Primes)} · Déductions {money(s.Deduction)}</Text>
      <Text style={{ color: s.Statut_Salaire_ENUM === 'paye' ? theme.success : theme.warning, fontWeight: '700' }}>{s.Statut_Salaire_ENUM === 'paye' ? 'Payé' : 'En attente'}
        {s.Date_paiement && ' le ' + new Date(s.Date_paiement).toLocaleDateString('fr-FR')}
        {s.mode_paiement && ' · ' + modes[s.mode_paiement]}
        {accountId && s.depense && ' · Dépense n° ' + s.depense.IdDepense}</Text>
    </View>}/>
  </View>;
}

export function MySalariesScreen() {
  const theme = useThemeColors();
  return <ScrollView style={{ backgroundColor: theme.background }}><Payroll /></ScrollView>;
}

