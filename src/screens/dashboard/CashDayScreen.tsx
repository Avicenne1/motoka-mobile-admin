import { uniqueRows } from '../../api/listPolicy';
import DriverAccounts from './DriverAccounts';
import { CashTransfers } from './CashTransfers';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import type { PaginatedResponse } from '../../types/models';
import { pretty } from '../../components/forms/calendar';
import ChoiceRow from '../../components/ChoiceRow';
import { cashDifference } from './financeDisplay';
import { DocumentActions } from '../../components/DocumentActions';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import DateField from '../../components/forms/DateField';
import FormField from '../../components/forms/FormField';

import { Action, ScopeFields, styles } from '../users/shared';
import { cents, methods } from '../courses/payments';

type Totals = { avance:number; versement:number; restitution:number; envoyes:number; recus:number; retours:number; colis:number; colis_rembourses:number; billets: number; rembourses: number; autres: number; depenses: number;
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
      keyboardType="decimal-pad" value={value} onChangeText={enter} required
      error={value && !valid?'Montant positif ou nul, avec deux décimales maximum.':undefined} />
    {closing && valid && <Text style={{ color: delta ? theme.error : theme.success }}>{cashDifference(delta)} {delta ? fmt(Math.abs(delta))+' '+params.devise : ''}</Text>}
    {closing && valid && delta !== 0 && <FormField label="Justification de l’écart" value={note}
      onChangeText={explain} maxLength={255} required />}
    <Action label={title} disabled={mutation.isPending || !valid || (closing && delta !== 0 && !note.trim())}
      onPress={() => Alert.alert(title + ' ?', row.nom + ' · ' + params.jour + ' · ' + fmt(amount) + ' ' + params.devise +
        (closing ? '\nÉcart · ' + fmt(delta) + '\nLa clôture bloque les écritures de cette journée et de cette devise.' : ''),
        [{ text: 'Retour' }, { text: 'Confirmer', onPress: () => mutation.mutate() }])} />
  </View>;
}

type ClosedDay = {id:number; jour:string; nom:string; Idsuccursale:number; compte:number; ecart:number};
function History({params,open}:{params:Filters;open:(row:ClosedDay)=>void}) {
  const t = useThemeColors();
  const q = useInfiniteQuery({
    queryKey:['cashDay','history',params],initialPageParam:1,
    queryFn:async({pageParam})=>(await apiClient.get<{data:PaginatedResponse<ClosedDay>}>(url+'/historique',
      {params:{...params,page:pageParam}})).data.data,
    getNextPageParam:p=>p.current_page<p.last_page?p.current_page+1:undefined,
  });
  const rows = uniqueRows(q.data?.pages, row => row.id);
  return <View style={{gap:10}}>
    <Text style={{color:t.textSecondary}}>Clôtures jusqu’au {pretty(params.jour)} · {params.devise}</Text>
    {!q.isLoading && !q.error && !rows.length && <Text style={{color:t.text}}>Aucune clôture sur cette sélection.</Text>}
    {rows.map(row=><TouchableOpacity key={row.id} accessibilityRole="button" onPress={()=>open(row)}
        style={[styles.card,{backgroundColor:t.surface}]}>
      <Text style={{color:t.textSecondary}}>{pretty(row.jour)} · {row.nom}</Text>
      <Text style={[styles.heading,{color:t.text}]}>Compté · {fmt(row.compte)} {params.devise}</Text>
      <Text style={{color:row.ecart?t.error:t.success}}>{cashDifference(row.ecart)} {row.ecart?fmt(Math.abs(row.ecart))+' '+params.devise:''}</Text>
      <Text style={{color:t.primary,fontWeight:'600'}}>Consulter la clôture →</Text>
    </TouchableOpacity>)}
    {q.isFetching ? <ActivityIndicator/> : q.error ? <Action label="Réessayer" onPress={()=>q.isFetchNextPageError?q.fetchNextPage():q.refetch()}/>
      : q.hasNextPage && <Action label="Clôtures précédentes" onPress={()=>q.fetchNextPage()}/>}
  </View>;
}

export default function CashDayScreen({route}:NativeStackScreenProps<MoreStackParamList,'CashDay'>) {
  const theme = useThemeColors();
  const { user, role } = useAuthStore();
  const focused = useIsFocused();
  const [agency, setAgency] = useState(String(route.params?.agency ?? (role === 'superAdmin' ? '' : user?.Idagence ?? '')));
  const [branch, setBranch] = useState(String(route.params?.branch ?? user?.Idsuccursale ?? ''));
  const [jour, setDay] = useState(today);
  const [devise, setCurrency] = useState(route.params?.devise ?? 'CDF');
  const [tab,select] = useState(route.params?.transfers?'Transferts':'Journée');
  const history = tab==='Clôtures';
  const drivers = tab==='Chauffeurs';
  const transfers = tab==='Transferts' || drivers;
  const params = { jour, devise, Idagence: Number(agency), Idsuccursale: Number(branch) || undefined };
  const query = useQuery({
    queryKey: ['cashDay', user?.id, params], enabled: !history && !transfers && focused && !!agency && !!jour && jour <= today(),
    queryFn: async () => (await apiClient.get<{ data: { total: Totals; succursales: Branch[] } }>(url, { params })).data.data,
    refetchInterval: focused && jour === today() ? 30000 : false, retry: false,
  });
  const data = history || transfers || query.error ? undefined : query.data;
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
      {line('Colis encaissés', row.colis)}
      {line('Colis remboursés', row.colis_rembourses)}
      {line('Autres entrées', row.autres)}
      {line('Dépenses', row.depenses)}
      {line('Net des opérations hors transferts', row.billets - row.rembourses + row.colis - row.colis_rembourses + row.autres - row.depenses)}
      {devise==='CDF' && <>
        {line('Avances aux chauffeurs',row.avance)}
        {line('Parts versées aux chauffeurs',row.versement)}
        {line('Restitutions des chauffeurs',row.restitution)}
      </>}
      {line('Transferts envoyés',row.envoyes)}
      {line('Transferts reçus',row.recus)}
      {line('Fonds retournés',row.retours)}
      {line('Espèces à l’ouverture', row.fond)}
      {line('Entrées moins sorties en espèces', row.especes)}

      {devise === 'CDF' && <>
        <Text style={heading}>Billets des départs du jour</Text>
        <Text style={muted}>Un billet payé hier pour un départ aujourd’hui figure ici. Son paiement apparaît dans la caisse d’hier.</Text>
        {line('Valeur des billets émis', row.attendu)}
        {line('Montant encore dû sur ces billets', row.creances)}
        <Text style={heading}>Courses terminées du jour</Text>
        {line('Part agence', row.agence)}
        {line('Part chauffeurs', row.chauffeur)}
        <Text style={muted}>Ces parts ne s’ajoutent pas aux encaissements.</Text>
      </>}
    </>;
  }
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled" refreshControl={history||transfers?undefined:<RefreshControl refreshing={query.isRefetching} onRefresh={() => { if (agency && jour) void query.refetch(); }} />}>
    <ChoiceRow label="Caisse" selected={tab} select={select} options={['Journée','Transferts','Chauffeurs','Clôtures'].map(value=>({value,label:value}))}/>
    <View style={card}>
      <ScopeFields agency={agency} branch={branch} filter onBranch={setBranch} onAgency={v => { setAgency(v); setBranch(''); }} />
      {!agency && <Text style={muted}>Sélectionnez une agence pour consolider ses succursales.</Text>}
      {!transfers && <DateField label="Journée de Lubumbashi" today={today()} max={today()} value={jour} onSelect={setDay} required
        error={!jour || jour > today() ? 'Choisissez une date au plus tard aujourd’hui.' : undefined} />}
      {!drivers && <ChoiceRow label="Devise" selected={devise} select={setCurrency} options={['CDF','USD'].map(value => ({ value, label: value }))} />}
    </View>
    {drivers && !!agency && <DriverAccounts key={[agency,branch,user?.id].join('-')} params={{...params,jour:today(),devise:'CDF'}} />}
    {!drivers && transfers && !!agency && <CashTransfers key={[agency,branch,devise].join('-')} params={{...params,jour:today()}}/>}
    {history && !!agency && !!jour && <History params={params} open={row=>{
      setDay(row.jour);setBranch(String(row.Idsuccursale));select('Journée');
    }}/>}
    {!transfers && !history && query.isLoading && <ActivityIndicator />}
    {!transfers && !history && query.error && <Action label={query.error.message + ' · Réessayer'} onPress={() => query.refetch()} />}
    {data && !branch && <View style={card}>
      <Text style={muted}>Espèces attendues · Toutes les succursales</Text>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:25}}>{fmt(data.total.theorique)} {devise}</Text>
      {summary(data.total)}
      <Text style={muted}>Sélectionnez une succursale pour consulter les détails et gérer sa caisse.</Text>
    </View>}
    {data?.succursales.map(row => <View key={row.id} style={card}>
      <Text style={heading}>{row.nom} · {devise}</Text>
      <Text style={muted}>{row.session?.ferme_le ? 'Clôturée · bilan figé' : row.session ? 'Ouverte · Agent #' + row.session.ouvert_par : 'Sans ouverture'}</Text>
      {branch || !row.id ? <>
        <View style={{backgroundColor:theme.background,padding:16,borderRadius:14,gap:6}}>
          <Icon name="cash-register" size={24} color={theme.primary}/>
          <Text style={muted}>Espèces attendues</Text>
          <Text style={{color:theme.text,fontSize:24,fontWeight:'800'}}>{fmt(row.theorique)} {devise}</Text>
          <Text style={muted}>Espèces à l’ouverture + entrées en espèces − sorties en espèces</Text>
        </View>
        {!!row.id && <Count key={[jour,devise,row.id,!!row.session].join('-')} row={row} params={params} />}
        <Text style={heading}>Détail des mouvements</Text>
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
      </> : <>
        {line('Espèces attendues', row.theorique)}
        {row.session?.ferme_le && line('Espèces comptées',row.session.compte)}
        {row.session?.ferme_le && line('Écart', row.session.ecart)}
        <Action label="Détail de la succursale" onPress={() => setBranch(String(row.id))} />
      </>}
    </View>)}
  </ScrollView>;
}
