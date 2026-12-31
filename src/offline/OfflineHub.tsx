import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { can } from '../navigation/access';
import { draftKey, listDrafts, type DraftEntry } from './drafts';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../stores/authStore';
import { useThemeColors } from '../stores/themeStore';
import { Action, styles } from '../screens/users/shared';
import FormField from '../components/forms/FormField';
import ChoiceRow from '../components/ChoiceRow';
import type { CourseDetail } from '../types/models';
import { apiClient } from '../api/client';
import { installOfflineGuard, discard, expense, removeTrip, saveTrip, signal, synchronize, unavailable, useJournal, type Copy } from './journal';

const open = () => useJournal.setState({ visible: true });
const close = () => useJournal.setState({ visible: false });
const stamp = (value: string | number) => new Date(value).toLocaleString('fr-FR');
const failure = (e: unknown) => Alert.alert('Opération impossible', e instanceof Error ? e.message : 'Stockage indisponible.');
const steps: Record<string,string> = { en_attente: 'En attente', en_cours: 'En cours', termine: 'Terminée', annulee: 'Annulée' };

export function BookLink() {
  const t = useThemeColors();
  const count = useJournal(s => s.operations.length);
  return <Pressable accessibilityRole="button" onPress={open} style={{ marginHorizontal: 16, marginVertical: 8, padding: 15,
    backgroundColor: t.surface, borderRadius: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
    <MaterialCommunityIcons name="cloud-sync-outline" color={t.primary} size={24}/>
    <Text style={{ color: t.text, fontWeight: '600', flex: 1 }}>Centre de synchronisation</Text>
    {!!count && <Text style={{ color: t.warning }}>{count} à traiter</Text>}
    <MaterialCommunityIcons name="chevron-right" size={20} color={t.textMuted}/>
  </Pressable>;
}

export function DownloadTrip({ trip }: { trip: CourseDetail }) {
  const t = useThemeColors();
  const saved = useJournal(s => s.copies.find(c => c.id === trip.Idcource));
  const offline = useJournal(s => s.offline);
  const [busy, setBusy] = useState(false);
  return <Pressable disabled={busy} accessibilityRole="button" onPress={async () => {
    if (offline) return open();
    setBusy(true);
    try {
      const viewer = useJournal.getState().owner;
      const response = await apiClient.get<{ data: CourseDetail }>('/courses/' + trip.Idcource);
      await saveTrip(response.data.data, viewer);
      Alert.alert('Course téléchargée', 'Retrouvez-la pendant 24 h dans Plus → Centre de synchronisation.', [
        { text: 'Fermer' }, { text: 'Voir', onPress: open },
      ]);
    } catch (e) { failure(e); } finally { setBusy(false); }
  }} style={{ flexDirection: 'row', gap: 8, paddingBottom: 15, justifyContent: 'center', alignItems: 'center' }}>
    <MaterialCommunityIcons name="download-outline" size={19} color={t.primary}/>
    <Text style={{ color: t.primary, fontWeight: '600' }}>{busy ? 'Téléchargement…' : offline ? 'Accéder aux copies locales' :
      saved ? 'Actualiser la copie hors connexion' : 'Télécharger pour le trajet'}</Text>
  </Pressable>;
}

function TripExpense({ trip }: { trip: Copy }) {
  const t = useThemeColors();
  const owner = useJournal(s => s.owner);
  const [expanded, expand] = useState(false);
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('CDF');
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState<'carburant'|'autre'>('autre');
  if (!owner?.Idagence || !['chauffeur','adminAgence','adminSuccursale'].includes(owner.role_enum) || trip.status === 'annulee') return null;
  const value = amount.replace(',', '.').trim();
  async function save() {
    if (!owner?.Idagence || busy) return;
    setBusy(true);
    try {
      const now = Date.now();
      const status = await expense({
        Idagence: owner.Idagence, Idsuccursale: owner.Idsuccursale || undefined, Idcource: trip.id, mode_paiement_Enum: 'especes',
        typeDepense_ENUM: type, Libelle: label.trim(), Montant: value, devise: currency,
        Date_Depense: new Date(now + 7200000).toISOString().slice(0,10),
        reference_saisie: 'local-' + owner.id + '-' + now + '-' + Math.random().toString(36).slice(2),
      });
      setLabel(''); setAmount(''); expand(false);
      Alert.alert(status === 'sent' ? 'Dépense synchronisée' : status === 'queued' ? 'Dépense conservée sur cet appareil' : 'Dépense à vérifier dans le suivi');
    } catch (e) { failure(e); } finally { setBusy(false); }
  }
  return <>
    <Pressable onPress={() => expand(!expanded)} style={{ paddingVertical: 10 }}>
      <Text style={{ color: t.primary, fontWeight: '700' }}>{expanded ? 'Masquer le formulaire' : '+ Dépense en espèces'}</Text>
    </Pressable>
    {expanded && <>
      <Text style={{ color: t.textSecondary }}>Aujourd’hui · Course n° {trip.id}</Text>
      <ChoiceRow label="Catégorie" selected={type} select={setType} options={[{ label: 'Autre', value: 'autre' }, { label: 'Carburant', value: 'carburant' }]}/>
      <FormField label="Libellé" value={label} onChangeText={setLabel} maxLength={50}/>
      <FormField label="Montant" value={amount} onChangeText={setAmount} keyboardType="decimal-pad"/>
      <ChoiceRow label="Devise" selected={currency} select={setCurrency} options={['CDF','USD'].map(v => ({ label:v, value:v }))}/>
      <Action label="Enregistrer" disabled={busy || !label.trim() || !/^\d{1,13}(\.\d{1,2})?$/.test(value) || Number(value) <= 0}
        onPress={() => Alert.alert('Enregistrer cette dépense ?', label + ' · ' + value + ' ' + currency,
          [{ text: 'Annuler' },{ text: 'Confirmer', onPress: save }])}/>
    </>}
  </>;
}

function TripCard({ trip }: { trip: Copy }) {
  const t = useThemeColors();
  const [expanded, expand] = useState(false);
  const { owner, operations, busy, offline } = useJournal();
  const authenticated = useAuthStore(s => s.isAuthenticated);
  const [refreshing, refresh] = useState(false);
  async function reload() {
    refresh(true);
    try {
      const response = await apiClient.get<{ data: CourseDetail }>('/courses/' + trip.id);
      await saveTrip(response.data.data, owner);
    } catch (e) { failure(e); } finally { refresh(false); }
  }
  const step = trip.status === 'en_attente' ? 'depart' : trip.status === 'en_cours' ? 'arrivee' : null;
  const pending = operations.some(o => o.kind === 'signal' && o.trip === trip.id && o.step === step);
  return <View style={[styles.card, { backgroundColor: t.surface, gap: 10 }]}>
    <Pressable onPress={() => expand(!expanded)} accessibilityRole="button" accessibilityState={{ expanded }}>
      <Text style={[styles.heading, { color: t.text }]}>#{trip.id} · {trip.name}</Text>
      <Text style={{ color: t.text }}>{trip.route}</Text>
      <Text style={{ color: t.textSecondary }}>{steps[trip.status]} · Copie du {stamp(trip.saved)}</Text>
      <Text style={{ color: t.primary, marginTop: 8 }}>{expanded ? 'Réduire' : 'Consulter la copie'}</Text>
    </Pressable>
    {expanded && <>
      {!!trip.departure && <Text style={{ color: t.text }}>Départ prévu · {stamp(trip.departure)}</Text>}
      {owner?.role_enum === 'chauffeur' && step && (pending || trip[step] ?
        <Text style={{ color: t.warning }}>{pending ? 'Signalement à synchroniser' : 'Signalement transmis'} · Confirmation de la succursale requise</Text> :
        <Action disabled={busy || refreshing} label={step === 'depart' ? 'Signaler le départ' : 'Signaler l’arrivée'}
          onPress={() => Alert.alert('Signaler cette étape ?', 'L’heure du téléphone sera transmise au serveur.', [
            { text: 'Annuler' }, { text: 'Confirmer', onPress: () => signal(trip.id, step).catch(failure) },
          ])}/>)}
      {authenticated && !offline && <Pressable disabled={refreshing || busy} onPress={reload} style={{ paddingVertical: 8 }}>
        <Text style={{ color: t.primary }}>{refreshing ? 'Actualisation…' : 'Actualiser depuis le serveur'}</Text>
      </Pressable>}
      <TripExpense trip={trip}/>
      {[trip.passengers, trip.parcels].map((items, i) => items && <View key={i} style={{ gap: 6 }}>
        <Text style={{ color: t.text, fontWeight: '700' }}>{i ? 'Colis' : 'Réservations'} ({items.length})</Text>
        {items.map((entry, n) => <Text key={n} style={{ color: t.textSecondary }}>{entry}</Text>)}
      </View>)}
      <Pressable disabled={refreshing} style={{ paddingVertical: 8 }} onPress={() => removeTrip(trip.id).catch(failure)}>
        <Text style={{ color: t.error }}>Retirer la copie locale</Text>
      </Pressable>
    </>}
  </View>;
}

type HubProps = { navigationRef: NavigationContainerRefWithCurrent<RootStackParamList> };

function DraftList({ navigationRef }: HubProps) {
  const t = useThemeColors();
  const {user, role} = useAuthStore();
  const [result, setResult] = useState<Awaited<ReturnType<typeof listDrafts>>>();
  const [attempt, retry] = useState(0);
  const prefix = user && role ? draftKey(apiClient.defaults.baseURL ?? '',user.id,role,user.Idagence ?? 0,user.Idsuccursale ?? 0,'') : '';
  useEffect(() => {
    if (!prefix) return;
    let current = true;
    setResult(undefined);
    void listDrafts(prefix).then(data => { if (current) setResult(data); })
      .catch(() => { if (current) setResult({entries:[],incomplete:true}); });
    return () => { current = false; };
  }, [prefix,attempt]);
  if (!prefix || !can(role,'Parcels')) return null;
  const entries = result?.entries.filter(item => item.form !== 'course' || can(role,'CourseForm'));
  function resume({form,trip,at}: DraftEntry) {
    if (!navigationRef.isReady()) return;
    if (form === 'course') {
      navigationRef.navigate('Main',{screen:'Courses',params:{screen:'CourseForm',initial:false,params:{draftAt:at}}});
    } else if (trip) {
      navigationRef.navigate('Main',{screen:'Courses',params:{screen:'CourseDetail',initial:false,params:{courseId:trip,draftAt:at}}});
    } else {
      navigationRef.navigate('Main',{screen:'More',params:{screen:'Parcels',initial:false,params:{status:'',draftAt:at}}});
    }
    close();
  }
  return <>
    <Text style={[styles.heading,{color:t.text}]}>Brouillons locaux{entries ? ' (' + entries.length + ')' : '…'}</Text>
    {result?.incomplete && <Pressable accessibilityRole="button" onPress={()=>retry(n=>n+1)}>
      <Text style={{color:t.error}}>Lecture incomplète · Réessayer</Text>
    </Pressable>}
    {entries?.length === 0 && !result?.incomplete && <Text style={{color:t.textSecondary}}>Aucune saisie à reprendre.</Text>}
    {!!entries?.length && <Text style={{color:t.textSecondary}}>Seule votre confirmation envoie ces saisies au serveur.</Text>}
    {entries?.map(item => <Pressable key={item.form} accessibilityRole="button" onPress={()=>resume(item)}
      style={[styles.card,{backgroundColor:t.surface,flexDirection:'row',alignItems:'center',gap:12}]}>
      <MaterialCommunityIcons name={item.form==='course'?'map-marker-path':'package-variant-closed'} color={t.primary} size={24}/>
      <View style={{flex:1,gap:4}}>
        <Text style={{color:t.text,fontWeight:'600'}}>{item.form==='course'?'Nouvelle course':item.trip?'Colis · Course n° '+item.trip:'Nouveau colis'}</Text>
        <Text style={{color:t.textSecondary}}>{stamp(item.at)}</Text>
      </View>
      <Text style={{color:t.primary,fontWeight:'600'}}>Reprendre</Text>
    </Pressable>)}
  </>;
}

export function OfflineHub({ navigationRef }: HubProps) {
  const t = useThemeColors();
  const client = useQueryClient();
  const { owner, offline, operations, last, issue, busy, visible, copies } = useJournal();
  const { isAuthenticated, restoreError, restoreSession, restoring } = useAuthStore();
  const [tick, clock] = useState(Date.now);
  useEffect(() => {
    const removeGuard = installOfflineGuard();
    const interceptor = apiClient.interceptors.response.use(undefined, e => {
      if (unavailable(e) && useJournal.getState().owner) useJournal.setState({ offline: true });
      return Promise.reject(e);
    });
    const unsubscribe = useJournal.subscribe((s, prev) => {
      if ((s.last && s.last !== prev.last) || (prev.offline && !s.offline && !!s.owner)) {
        for (const key of ['courses','course','colis','reglements','chauffeur-courses','finance','depenses','cashDay']) {
          void client.invalidateQueries({ queryKey: [key] });
        }
      }
    });
    return () => { removeGuard(); apiClient.interceptors.response.eject(interceptor); unsubscribe(); };
  }, [client]);
  useEffect(() => {
    if (!owner) return;
    function check() {
      clock(Date.now());
      if (AppState.currentState !== 'active') return;
      if (isAuthenticated) void synchronize();
      else if (restoreError && !restoring) {
        void synchronize().then(() => {
          const book = useJournal.getState();
          if (!book.offline && !book.issue && !book.visible && !book.busy && book.owner === owner) void restoreSession();
        });
      }
    }
    if (isAuthenticated && useJournal.getState().operations.some(o => !o.error)) check();
    const timer = setInterval(check, 30000);
    const sub = AppState.addEventListener('change', next => { if (next === 'active') check(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [owner,isAuthenticated,restoreError,restoring,restoreSession]);
  const current = copies.filter(c => tick - c.saved < 86400000);
  const banner = offline || operations.length > 0 || issue;
  return <>
    {!!banner && <SafeAreaView edges={['top']} style={{ backgroundColor: t.surface }}>
      <Pressable onPress={open} style={{ padding: 12 }}>
        <Text style={{ color: t.warning, textAlign: 'center', fontWeight: '700' }}>
          {offline ? 'Hors connexion · Données non actualisées' : issue ? 'Synchronisation à vérifier' : 'Synchronisation'}{operations.length ? ` · ${operations.length} à traiter` : ''} ›
        </Text>
      </Pressable>
    </SafeAreaView>}
    <Modal visible={visible} onRequestClose={close} animationType="slide">
      <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[styles.heading, { color: t.text }]}>Centre de synchronisation</Text>
            <Pressable onPress={close} style={{ padding: 12 }}><Text style={{ color: t.primary }}>Fermer</Text></Pressable>
          </View>
          <Text style={{ color: t.textSecondary }}>{offline ? 'Serveur inaccessible' : 'Connexion disponible'} · {last ? 'Dernier envoi le ' + stamp(last) : 'Aucun envoi synchronisé'}</Text>
          {!!issue && <Text style={{ color: t.error }}>{issue}</Text>}
          <Action disabled={busy || restoring} label={busy ? 'Synchronisation…' : 'Synchroniser maintenant'}
            onPress={() => { if (isAuthenticated) void synchronize(); else { close(); void restoreSession(); } }}/>
          {visible && isAuthenticated && <DraftList key={[owner?.id,owner?.role_enum,owner?.Idagence,owner?.Idsuccursale].join(".")} navigationRef={navigationRef}/>}
          {!!operations.length && <Text style={[styles.heading,{color:t.text}]}>Opérations à traiter ({operations.length})</Text>}
          {!!operations.some(o=>o.error) && <Text style={{color:t.error}}>{operations.filter(o=>o.error).length} en erreur · Vérifiez les détails avant de réessayer.</Text>}
          {operations.map(o => <View key={o.key} style={[styles.card,{backgroundColor:t.surface}]}>
            <Text style={{ color:t.text }}>{o.kind === 'expense' ? o.body.Libelle + ' · ' + o.body.Montant + ' ' + o.body.devise :
              (o.step === 'depart' ? 'Départ' : 'Arrivée') + ' · Course n° ' + o.trip}</Text>
            <Text style={{ color:t.textSecondary }}>{stamp(o.at)}</Text>
            {o.error ? <>
              <Text style={{ color:t.error }}>{o.error}</Text>
              <Action label="Réessayer" disabled={busy} onPress={() => void synchronize(o.key)}/>
              <Action label="Retirer du suivi" danger disabled={busy} onPress={() => Alert.alert('Retirer cette opération ?', 'Vérifiez d’abord son état sur le serveur.', [
                { text:'Annuler' }, { text:'Retirer', onPress:()=>discard(o.key).catch(failure) },
              ])}/>
            </> : <Text style={{ color:t.warning }}>En attente de connexion</Text>}
          </View>)}
          <Text style={[styles.heading,{color:t.text}]}>Courses téléchargées ({current.length}/15)</Text>
          <Text style={{ color:t.textSecondary }}>Copies consultables pendant 24 h. Téléchargez-les depuis le détail d’une course et actualisez-les après confirmation du départ.</Text>
          {current.map(trip => <TripCard key={trip.id} trip={trip}/>)}
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  </>;
}
