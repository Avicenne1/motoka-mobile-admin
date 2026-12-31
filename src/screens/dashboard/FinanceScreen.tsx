import { uniqueRows } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import { expense as recordExpense, useJournal } from '../../offline/journal';
import { BalanceCard, Trend } from './FinanceOverview';
import { SearchBar } from '../../components/ListHeader';
import { journalDay } from './financeDisplay';
import { pretty } from '../../components/forms/calendar';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import ChoiceRow from '../../components/ChoiceRow';
import ProfitPanel from './ProfitPanel';
import { DocumentActions } from '../../components/DocumentActions';
import { period } from '../../api/documents';
import DateField from '../../components/forms/DateField';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { transactionsApi, type FinanceFilters, type Report } from '../../api/transactions';
import { depensesApi } from '../../api/depenses';
import type { Depense, ModePaiementEnum, PaginatedResponse, TransactionFinance, TypeTransactionEnum } from '../../types/models';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { can } from '../../navigation/access';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { Action, ScopeFields, styles } from '../users/shared';

const categories = {
  peage: 'Péage', stationnement: 'Stationnement', mission: 'Frais de mission', reparation: 'Réparation',
  course: 'Course', colis: 'Colis', abonnements: 'Abonnement', autre: 'Autre',
  carburant: 'Carburant', salaire: 'Salaire', maintenance: 'Maintenance', assurance: 'Assurance', taxe: 'Taxe',
};
const symbols:Record<string,React.ComponentProps<typeof Icon>['name']> = {
  carburant:'gas-station',peage:'road-variant',stationnement:'parking',mission:'briefcase-outline',
  reparation:'wrench',salaire:'account-cash',maintenance:'tools',assurance:'shield-check-outline',
  taxe:'bank',course:'bus',colis:'package-variant',abonnements:'calendar-check',autre:'cash',
};
const modes = { especes: 'Espèces', carte_bancaire: 'Carte bancaire', m_pesa: 'M-Pesa', orange_money: 'Orange Money', airtel_money: 'Airtel Money' };
const currencies = ['CDF', 'USD'].map(value => ({ value, label: value }));
const day = () => new Date(Date.now() + 7200000).toISOString().slice(0, 10);
const money = (n: number | string) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const localDate = journalDay;
const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
type Entry = TransactionFinance | Depense;
type Tab = 'Bilan' | 'Recettes' | 'Dépenses';

function Balance({ values }: { values: Report }) {
  const theme = useThemeColors();
  if (!Object.keys(values).length) return <Text style={{ color: theme.textSecondary }}>Aucune écriture active pour cette sélection.</Text>;
  return <>{Object.entries(values).map(([currency, row]) =>
    <BalanceCard key={currency} row={row} currency={currency}>
      {(['recettes', 'depenses'] as const).map(key => <View key={key} style={{ gap: 5, marginTop: 8 }}>
        <Text style={{ fontWeight: '700', color: key === 'recettes' ? theme.success : theme.error }}>
          {key === 'recettes' ? 'Recettes' : 'Dépenses'} · {money(row[key])} {currency}
        </Text>
        {Object.entries(row.categories[key]).map(([type, value]) => <Text key={type} style={{ color: theme.text }}>
          {categories[type as keyof typeof categories] ?? type} · {money(value)}
        </Text>)}
      </View>)}
      <Text style={{ color: theme.textSecondary }}>Dont commissions déjà comptées · {money(row.commissions)} {currency}</Text>
      {!!row.agences?.length && <Text style={{ color: theme.text, fontWeight: '700', marginTop: 8 }}>Résultat par agence</Text>}
      {row.agences?.map(a => <View key={a.Idagence} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.border }}>
        <Text style={{ color: theme.text }}>{a.nom} · {money(a.solde)} {currency}</Text>
        <Text style={{ color: theme.textSecondary }}>Recettes {money(a.recettes)} · Dépenses {money(a.depenses)}</Text>
      </View>)}
    </BalanceCard>)}
    <Text style={{ color: theme.textSecondary }}>Résultat = recettes enregistrées − dépenses enregistrées. Les opérations annulées sont exclues. Pour vérifier les espèces, ouvrez Caisse.</Text>
  </>;
}

function EntryCard({ item, manage }: { item: Entry; manage: boolean }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const expense = 'IdDepense' in item;
  const cancel = useMutation({
    mutationFn: () => expense ? depensesApi.cancel(item.IdDepense, reason.trim()) :
      transactionsApi.cancel(item.IdTransactionFinance, reason.trim()),
    onSuccess: () => { setOpen(false); void client.invalidateQueries({queryKey:['cashDay']}); void client.invalidateQueries({ queryKey: ['finance'] }); },
    onError: e => Alert.alert('Annulation impossible', e.message),
  });
  const title = expense ? item.Libelle : item.description || item.course?.nomCourse || 'Recette';
  const agencyShare = !expense && !item.saisi_par && !!item.Idcource && /^Part agence/.test(title);
  const category = expense ? item.typeDepense_ENUM : item.Type_Transaction_Enum;
  const color = theme.textSecondary;
  return <View style={[styles.card, { backgroundColor: theme.surface }]}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <View style={{borderRadius:14,padding:11,backgroundColor:theme.background}}>
        <Icon name={symbols[expense ? item.poste || category : category] ?? 'cash'} size={23} color={item.annule_le?color:expense?theme.error:theme.success}/>
      </View>
      <View style={{flex:1,gap:4}}>
        <Text style={[styles.heading,{color:theme.text}]}>{title}</Text>
        <Text style={{color:item.annule_le?color:expense?theme.error:theme.success,fontWeight:'700',fontSize:17,
          textDecorationLine:item.annule_le?'line-through':'none'}}>
          {expense?'−':'+'}{money(expense ? item.Montant : item.montant)} {item.devise}
        </Text>
      </View>
    </View>
    {agencyShare && <Text style={{color}}>Montant attribué à l’agence à la clôture de la course. Consultez la caisse pour vérifier les paiements.</Text>}
    <Text style={{ color }}>{[categories[category] ?? category, item.agence?.nom, item.succursale?.nom].filter(Boolean).join(' · ')}</Text>
    <Text style={{ color }}>{!expense && item.ventilation?'Répartition de la course · hors caisse':item.mode_paiement_Enum ? modes[item.mode_paiement_Enum] : 'Mode non renseigné'}
      {expense && item.Idcource ? ' · Course n° ' + item.Idcource : ''}
      {expense && item.Idvehicule ? ' · Véhicule n° ' + item.Idvehicule : ''}
      {expense && item.litres ? ' · ' + item.litres + ' L' : ''}
      {expense && item.poste ? ' · ' + categories[item.poste as keyof typeof categories] : ''}
      {expense && item.IdMaintenance ? ' · Entretien n° ' + item.IdMaintenance : ''}
      {expense && item.IdSalaireChauffeur ? ' · Paie n° ' + item.IdSalaireChauffeur : ''}
      {!expense && item.Idcource ? ' · Course n° ' + item.Idcource : ''}
    </Text>
    {!expense && !!item.reference_paiement && <Text selectable style={{ color }}>{item.reference_paiement}</Text>}
    {item.annule_le ? <Text style={{ color: theme.error }}>Annulée le {localDate(item.annule_le)} · {item.motif_annulation}</Text> :
      manage && !!item.saisi_par && <>
        {open && <FormField label="Motif d’annulation" required value={reason} maxLength={255} onChangeText={setReason} />}
        {open && <Action label="Confirmer l’annulation" danger disabled={!reason.trim() || cancel.isPending} onPress={() => cancel.mutate()} />}
        <TouchableOpacity onPress={() => setOpen(!open)}><Text style={{ paddingVertical: 10, color: theme.primary }}>
          {open ? 'Conserver l’écriture' : 'Annuler cette écriture'}
        </Text></TouchableOpacity>
      </>}
  </View>;
}

export function FinanceScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Finance'>) {
  const theme = useThemeColors();
  const { user, role } = useAuthStore();
  const manage = can(role, 'FinanceForm');
  const [tab, setTab] = useState<Tab>('Bilan');
  const [agency, setAgency] = useState(role === 'superAdmin' ? '' : String(user?.Idagence ?? ''));
  const [branch, setBranch] = useState(String(user?.Idsuccursale ?? ''));
  const [du, setStart] = useState('');
  const [au, setEnd] = useState('');
  const periods = (['Jour','Mois','Année'] as const).map(value=>({value,label:value+' en cours',range:period(day(),value)}));
  const [currency, setCurrency] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [filters, setFilters] = useState<FinanceFilters>({});
  const focused = useIsFocused();
  const [search,find] = useState('');
  const [term,setTerm] = useState('');
  React.useEffect(()=>{
    const timer=setTimeout(()=>setTerm(search.trim()),300);
    return ()=>clearTimeout(timer);
  },[search]);
  const journal = {...filters,q:term || undefined};
  const report = useQuery({ queryKey: ['finance', 'report', 'agencies', filters], queryFn: () => transactionsApi.report(filters), enabled: focused && tab === 'Bilan', refetchInterval:focused?60000:false });
  const ledger = useInfiniteQuery({
    queryKey: ['finance', tab, journal], enabled: focused && tab !== 'Bilan', initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<PaginatedResponse<Entry>> => tab === 'Recettes'
      ? transactionsApi.getAll(pageParam, journal) : depensesApi.getAll(pageParam, journal),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  const entries = tab === 'Bilan' ? [] : uniqueRows(ledger.data?.pages, row => 'IdDepense' in row ? 'd' + row.IdDepense : 'r' + row.IdTransactionFinance);
  const entryDate = (row:Entry)=>journalDay('IdDepense' in row ? row.Date_Depense : row.Date_Paiement);
  const query = tab === 'Bilan' ? report : ledger;
  const create = (expense: boolean) => navigation.navigate('FinanceForm', { expense, agency: filters.Idagence, branch: filters.Idsuccursale, devise: filters.devise });
  if (expanded) return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      {manage && <ScopeFields filter agency={agency} branch={branch} onAgency={v => { setAgency(v); setBranch(''); }} onBranch={setBranch} />}
      <SelectField label="Devise" value={currency} onSelect={setCurrency} options={[{ value: '', label: 'Toutes les devises' }, ...currencies]} />
      <ChoiceRow label="Période" options={periods}
        selected={periods.find(p=>p.range.du===du && p.range.au===au)?.value}
        select={kind=>{const range=period(day(),kind); setStart(range.du); setEnd(range.au);}}/>
      <DateField label="Du" value={du} max={day()} today={day()} onSelect={value => { setStart(value); if (au && au < value) setEnd(''); }} />
      <DateField label="Au" value={au} min={du} max={day()} today={day()} onSelect={setEnd} />
      <Text style={{ color: theme.textSecondary }}>Dates incluses, heure de Lubumbashi. Laissez les dates vides pour tout l’historique.</Text>
    </View>
    <Action label="Appliquer les filtres" onPress={() => {
      if ((du && !validDate(du)) || (au && !validDate(au)) || (du && au && au < du)) return Alert.alert('Vérifiez la période');
      setFilters({ Idagence: Number(agency) || undefined, Idsuccursale: Number(branch) || undefined,
        du: du || undefined, au: au || undefined, devise: currency || undefined });
      setExpanded(false);
    }} />
    <TouchableOpacity accessibilityRole="button" onPress={()=>{
      setAgency(String(filters.Idagence ?? (role==='superAdmin'?'':user?.Idagence ?? '')));
      setBranch(String(filters.Idsuccursale ?? user?.Idsuccursale ?? ''));
      setCurrency(filters.devise ?? '');setStart(filters.du ?? '');setEnd(filters.au ?? '');setExpanded(false);
    }} style={{padding:12}}><Text style={{color:theme.text,textAlign:'center'}}>Annuler</Text></TouchableOpacity>
    <Action label="Réinitialiser" onPress={() => {
      setStart(''); setEnd(''); setCurrency(''); setAgency(role === 'superAdmin' ? '' : String(user?.Idagence ?? ''));
      setBranch(String(user?.Idsuccursale ?? '')); setFilters({}); find(''); setTerm(''); setExpanded(false);
    }} />
  </ScrollView>;
  return <FlatList style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
    data={entries} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    refreshing={query.isRefetching} onRefresh={() => query.refetch()}
    keyExtractor={item => 'IdDepense' in item ? 'd' + item.IdDepense : 'r' + item.IdTransactionFinance}
    onEndReached={() => { if (tab !== 'Bilan' && ledger.hasNextPage && !ledger.isFetching && !ledger.error) void ledger.fetchNextPage(); }}
    renderItem={({item,index})=><View style={{gap:10}}>
      {(!index || entryDate(entries[index-1])!==entryDate(item)) && <Text style={{color:theme.textSecondary,fontWeight:'700'}}>{pretty(entryDate(item))}</Text>}
      <EntryCard item={item} manage={manage}/>
    </View>}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <ChoiceRow label="Journal" selected={tab} select={v=>{setTab(v);find('');setTerm('');}}
        options={(['Bilan','Recettes','Dépenses'] as const).map(value=>({value,label:value}))}/>
      {tab!=='Bilan' && <SearchBar value={search} change={find} hint={tab==='Recettes'?'Libellé, référence ou course':'Libellé ou course'}/>}
      <View style={{flexDirection:'row',gap:10}}>
        <TouchableOpacity accessibilityRole="button" onPress={()=>setExpanded(true)}
          style={[styles.card,{flex:1,backgroundColor:theme.surface,padding:12}]}>
          <Text style={{color:theme.text,fontWeight:'700'}}><Icon name="tune-variant" size={18} color={theme.primary}/> Filtres · {filters.devise || 'CDF / USD'}</Text>
          <Text style={{color:theme.textSecondary}}>{!filters.du&&!filters.au?'Tout l’historique':
            (filters.du?pretty(filters.du):'Début')+' → '+(filters.au?pretty(filters.au):'Aujourd’hui')}</Text>
          <Text style={{color:theme.textSecondary}}>{filters.Idagence?'Agence n° '+filters.Idagence:role==='superAdmin'?'Toutes les agences':'Mon agence'}
            {filters.Idsuccursale?' · Succursale n° '+filters.Idsuccursale:role==='adminSuccursale'?' · Ma succursale':''}</Text>
        </TouchableOpacity>
        {can(role,'CashDay') && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Caisse journalière"
          onPress={()=>navigation.navigate('CashDay',{agency:filters.Idagence,branch:filters.Idsuccursale,devise:filters.devise})}
          style={[styles.card,{backgroundColor:theme.surface,alignItems:'center',justifyContent:'center',paddingHorizontal:20}]}>
          <Icon name="cash-register" size={24} color={theme.primary}/>
          <Text style={{color:theme.text,fontWeight:'700'}}>Caisse</Text>
        </TouchableOpacity>}
      </View>
      {tab==='Bilan' && report.data && !report.error && <Balance values={report.data}/>}
      {manage && <View style={{ flexDirection: 'row', gap: 8 }}>
        {tab !== 'Dépenses' && <View style={{ flex: 1 }}><Action label="+ Recette" onPress={() => create(false)} /></View>}
        {tab !== 'Recettes' && <View style={{ flex: 1 }}><Action label="+ Dépense" onPress={() => create(true)} /></View>}
      </View>}
      {query.error && <Text style={{ color: theme.error }} onPress={() => query.refetch()}>{query.error.message} · Réessayer</Text>}
      {query.isLoading && <ActivityIndicator />}
      {tab==='Bilan' && can(role,'CashDay') && <View style={{flexDirection:'row',gap:8}}>
        {([
          ['Contrôle financier','shield-check-outline',theme.primary,()=>navigation.navigate('Control',{agency:filters.Idagence,devise:filters.devise})],
          ['Créances et dettes','calendar-clock','#C07820',()=>navigation.navigate('Dues',{agency:filters.Idagence,branch:filters.Idsuccursale,devise:filters.devise})],
          ['Budgets mensuels','chart-pie','#138778',()=>navigation.navigate('Budgets',{agency:filters.Idagence,branch:filters.Idsuccursale,devise:filters.devise})],
        ] as const).map(([label,icon,color,go])=><TouchableOpacity accessibilityRole="button" key={label} onPress={go}
          style={{flex:1,alignItems:'center',gap:7,paddingHorizontal:4,paddingVertical:14,borderRadius:14,backgroundColor:theme.surface}}>
          <Icon name={icon} size={25} color={color}/>
          <Text style={{color:theme.text,fontWeight:'600',textAlign:'center'}}>{label}</Text>
        </TouchableOpacity>)}
      </View>}
      {tab==='Bilan' && report.data && !report.error && <Trend filters={filters}/>}
      {tab === 'Bilan' && report.data && !report.error && <View style={[styles.card, { backgroundColor: theme.surface }]}>
        <Text style={[styles.heading, { color: theme.text }]}>Rapport financier</Text>
        <DocumentActions type="finances" params={filters} />
        {can(role,'Branding') && <Action label="Logo et couleurs de l’agence"
          onPress={()=>navigation.navigate('Branding',{agency:filters.Idagence})}/>}
      </View>}
      {tab === 'Bilan' && report.data && !report.error && <ProfitPanel filters={filters} />}

    </View>}
    ListEmptyComponent={tab !== 'Bilan' && !query.isLoading && !query.error ? <EmptyState icon="receipt" title="Aucune écriture" /> : null} />;
}

export function FinanceForm({ navigation, route }: NativeStackScreenProps<MoreStackParamList, 'FinanceForm'>) {
  const { role, user } = useAuthStore();
  const expense = role === 'chauffeur' || route.params.expense;
  const theme = useThemeColors();
  const client = useQueryClient();
  const [agency, setAgency] = useState(String(route.params.agency ?? (role === 'superAdmin' ? '' : user?.Idagence ?? '')));
  const [branch, setBranch] = useState(String(route.params.branch ?? user?.Idsuccursale ?? ''));
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(day);
  const [currency, setCurrency] = useState(route.params.devise ?? 'CDF');
  const [mode, setMode] = useState('especes');
  const [type, setType] = useState('autre');
  const [trip, setTrip] = useState(String(route.params.courseId ?? ''));
  const [vehicle, setVehicle] = useState('');
  const [litres, setLitres] = useState('');
  const links = useQuery({
    queryKey: ['expense-links', user?.id, agency, branch], enabled: expense && !!agency,
    queryFn: () => depensesApi.links(Number(agency), Number(branch) || undefined),
  });
  const missingTrip = !!trip && !links.data?.courses.some(t=>String(t.Idcource)===trip);
  const special = ['peage','stationnement','mission','reparation'].includes(type);
  const category = special ? (type === 'reparation' ? 'maintenance' : 'autre') : type;
  const volume = type === 'carburant' ? litres.trim().replace(',', '.') : '';
  const validVolume = !volume || (/^\d{1,8}([.]\d{1,2})?$/.test(volume) && Number(volume) > 0);
  const clearLinks = () => { setTrip(''); setVehicle(''); };
  const [reference, setReference] = useState('');
  const [key] = useState(() => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const save = useMutation({
    mutationFn: async () => {
      const base = { Idagence: Number(agency), Idsuccursale: Number(branch) || undefined, devise: currency,
        reference_saisie: key, mode_paiement_Enum: mode as ModePaiementEnum };
      if (expense) return recordExpense({ ...base, Libelle: label.trim(), Montant: amount, Date_Depense: date, Idcource: Number(trip) || undefined,
        Idvehicule: Number(vehicle) || undefined, poste: special ? type : undefined, litres: volume || undefined,
        typeDepense_ENUM: category as Depense['typeDepense_ENUM'] });
      else await transactionsApi.create({ ...base, description: label.trim(), montant: amount, Date_Paiement: date,
        Type_Transaction_Enum: type as TypeTransactionEnum, reference_paiement: reference.trim() || undefined });
    },
    onSuccess: result => {
      if (result === 'approval') Alert.alert('Validation demandée','Le plafond est dépassé. La dépense attend la décision de l’agence et ne débite pas encore la caisse.');
      if (result === 'queued') Alert.alert('Dépense conservée sur cet appareil', 'En attente de synchronisation. Ne la saisissez pas une deuxième fois.');
      if (result === 'rejected') useJournal.setState({ visible: true });
      void client.invalidateQueries({ queryKey: ['finance'] });
      void client.invalidateQueries({ queryKey: ['cashDay'] });
      navigation.goBack();
    },
    onError: e => Alert.alert('Enregistrement impossible', e.message),
  });
  const valid = /^\d+([.]\d{1,2})?$/.test(amount) && Number(amount) > 0;
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <Text style={{ color: theme.textSecondary }}>Saisissez uniquement les opérations qui ne figurent pas déjà dans le journal.</Text>
      <ScopeFields agency={agency} branch={branch} onAgency={v => { setAgency(v); setBranch(''); clearLinks(); }}
        onBranch={v => { setBranch(v); clearLinks(); }} />
      {expense && !!agency && <>
        <SelectField label="Course concernée" value={trip} onSelect={v => { setTrip(v); setVehicle(''); }}
          error={links.error?.message ?? (missingTrip && !links.isLoading ? 'Course indisponible. Vérifiez votre affectation.' : undefined)} options={[{ value: '', label: 'Sans course' }, ...(links.data?.courses ?? []).map(t =>
            ({ value: String(t.Idcource), label: '#' + t.Idcource + ' · ' + t.nomCourse }))]} />
        {!!trip && <Text style={{ color: theme.textSecondary }}>Le véhicule et la succursale de départ sont repris de la course.</Text>}
        {!trip && role !== 'chauffeur' && <SelectField label="Véhicule concerné" value={vehicle} onSelect={setVehicle}
          options={[{ value: '', label: 'Sans véhicule' }, ...(links.data?.vehicules ?? []).map(v =>
            ({ value: String(v.Idvehicule), label: v.immatriculation }))]} />}
        {links.error && <Action label="Recharger les affectations" onPress={() => links.refetch()} />}
      </>}
      <FormField label="Libellé" required value={label} maxLength={expense ? 50 : 255} onChangeText={setLabel} />
      <SelectField label="Catégorie" value={type} onSelect={setType}
        options={(expense ? ['carburant', 'peage', 'stationnement', 'mission', 'reparation', 'salaire', 'maintenance', 'assurance', 'taxe', 'autre'].filter(t => role !== 'chauffeur' || t !== 'salaire') : ['autre', 'abonnements', 'course', 'colis'])
          .map(value => ({ value, icon:symbols[value], label: categories[value as keyof typeof categories] }))} />
      {expense && type === 'carburant' && <FormField label="Volume acheté (litres)" keyboardType="decimal-pad"
        value={litres} onChangeText={setLitres} error={validVolume ? undefined : 'Volume positif avec deux décimales maximum.'} />}
      <FormField label={'Montant en '+currency} required value={amount} onChangeText={v => setAmount(v.replace(',', '.'))} keyboardType="decimal-pad"
        error={amount && !valid ? 'Montant positif avec deux décimales maximum.' : undefined} />
      <ChoiceRow label="Devise" selected={currency} select={setCurrency} options={currencies} />
      {expense && type === 'salaire' && <Text style={{ color: theme.text }}>Les paiements enregistrés dans la fiche chauffeur sont déjà comptabilisés.</Text>}
      <SelectField label="Paiement" value={mode} onSelect={setMode} options={Object.entries(modes).map(([value, label]) => ({ value, label }))} />
      {!expense && <FormField label="Référence de paiement" value={reference} maxLength={50} onChangeText={setReference} />}
      <DateField label="Date" required today={day()} max={day()} value={date} onSelect={setDate}
        error={!validDate(date) || date > day() ? 'Indiquez une date valide au plus tard aujourd’hui.' : undefined} />
    </View>
    {(!agency || !label.trim() || !valid) && <Text style={{color:theme.textSecondary}}>
      {!agency?'Choisissez une agence.':!label.trim()?'Renseignez le libellé.':'Saisissez un montant supérieur à zéro.'}
    </Text>}
    <Action label={save.isPending?'Enregistrement…':'Enregistrer'} disabled={save.isPending || missingTrip || !validVolume || !agency || !label.trim() || !valid || !validDate(date) || date > day()}
      onPress={() => Alert.alert(expense ? 'Enregistrer cette dépense ?' : 'Enregistrer cette recette ?', label + ' · ' + amount + ' ' + currency,
        [{ text: 'Retour' }, { text: 'Confirmer', onPress: () => save.mutate() }])} />
  </ScrollView>;
}
