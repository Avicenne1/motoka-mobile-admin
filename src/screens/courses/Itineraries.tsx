import { uniqueRows } from '../../api/listPolicy';
import { ListSkeleton } from '../../components/ListHeader';
import EmptyState from '../../components/list/EmptyState';
import { MapButton } from './RouteGuide';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import type { Itineraire } from '../../types/models';
import { can } from '../../navigation/access';
import { itinerariesApi } from '../../api/itineraries';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import { Action, ScopeFields, styles } from '../users/shared';

function amount(value: string | number | null, unit: string) {
  return value == null ? 'Non renseigné' : Number(value).toLocaleString('fr-FR') + ' ' + unit;
}

export function ItineraryList({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Itineraries'>) {
  const theme = useThemeColors();
  const { role, user } = useAuthStore();
  const manage = can(role, 'ItineraryForm');
  const [agency, setAgency] = useState(role === 'superAdmin' ? '' : String(user?.Idagence ?? ''));
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useInfiniteQuery({
    queryKey: ['itineraries', 'list', agency, q],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => itinerariesApi.getAll(pageParam, Number(agency), q),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ padding: 16, gap: 8 }}>
      {manage && <Action label="Nouvelle ligne" onPress={() => navigation.navigate('ItineraryForm')} />}
      {role === 'superAdmin' && <ScopeFields agency={agency} onAgency={setAgency} filter hideBranch branch="" onBranch={() => {}} />}
      <TextInput value={search} onChangeText={setSearch} placeholder="Nom, départ ou arrivée" maxLength={100}
        placeholderTextColor={theme.textMuted} style={{ backgroundColor: theme.surface, color: theme.text, borderRadius: 12, padding: 12 }} />
      {list.error && <Text onPress={() => list.refetch()} style={{ color: theme.error }}>{list.error.message} · Réessayer</Text>}
    </View>
    <FlatList contentContainerStyle={styles.page} data={uniqueRows(list.data?.pages, row => row.Iditinerary)}
      refreshing={list.isRefetching} onRefresh={() => list.refetch()} keyExtractor={item => String(item.Iditinerary)}
      onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage(); }}
      ListEmptyComponent={list.isLoading ? <ListSkeleton/> : list.error ? null : <EmptyState icon="map-marker-path" title="Aucun itinéraire trouvé" />}
      ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator /> : null}
      renderItem={({ item }) => <View style={[styles.card, { backgroundColor: theme.surface }]}>
        <Text style={[styles.heading, { color: theme.text }]}>{item.nom}</Text>
        <Text style={{ color: theme.textSecondary }}>{item.agence?.nom} · {item.courses_count} course(s)</Text>
        <Text style={{ color: theme.text }}>Départ · {[item.branch_depart?.nom, item.adresse_depart].filter(Boolean).join(' · ')}</Text>
        {item.etapes?.map((stop, i) => <Text key={stop.Idsuccursale} style={{ color: theme.textSecondary }}>{i+1} · {stop.nom}, {stop.ville}</Text>)}
        <MapButton line={item} />
        <Text style={{ color: theme.text }}>Arrivée · {[item.branch_arrivee?.nom, item.adresse_arrivee].filter(Boolean).join(' · ')}</Text>
        <Text style={{ color: theme.text }}>Distance · {amount(item.distance_km_estimee, 'km')}</Text>
        <Text style={{ color: theme.text }}>Trajet · {amount(item.prix_estime, 'CDF')}</Text>
        <Text style={{ color: theme.text }}>Par passager · {amount(item.prix_base_passager, 'CDF')}</Text>
        {manage && (role !== 'adminSuccursale' || (item.Idsuccursale ?? item.Idsuccursale_depart) === user?.Idsuccursale) && <Action label="Modifier" onPress={() => navigation.navigate('ItineraryForm', { id: item.Iditinerary })} />}
      </View>} />
  </View>;
}

export function ItineraryForm({ route, navigation }: NativeStackScreenProps<MoreStackParamList, 'ItineraryForm'>) {
  const id = route.params?.id;
  const line = useQuery({ queryKey: ['itineraries', 'detail', id], queryFn: () => itinerariesApi.getById(id!), enabled: !!id });
  if (id && line.error) return <Action label="Réessayer le chargement" onPress={() => line.refetch()} />;
  if (id && !line.data) return <ActivityIndicator />;
  return <Editor line={line.data} done={() => navigation.goBack()} />;
}

function Editor({ line, done }: { line?: Itineraire; done: () => void }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const { user, role } = useAuthStore();
  const [agency, setAgency] = useState(String(line?.Idagence ?? (role === 'superAdmin' ? '' : user?.Idagence ?? '')));
  const [name, setName] = useState(line?.nom ?? '');
  const [departure, setDeparture] = useState(String(line?.Idsuccursale_depart ?? user?.Idsuccursale ?? ''));
  const [stops, setStops] = useState(() => (line?.etapes ?? []).map(s => String(s.Idsuccursale)));
  function move(i: number, target: number) {
    const next = [...stops];
    [next[i], next[target]] = [next[target], next[i]];
    setStops(next);
  }
  const [arrival, setArrival] = useState(String(line?.Idsuccursale_arrivee ?? ''));
  const [from, setFrom] = useState(line?.adresse_depart ?? '');
  const [to, setTo] = useState(line?.adresse_arrivee ?? '');
  const [values, setValues] = useState({
    latitude_depart: String(line?.latitude_depart ?? ''), longitude_depart: String(line?.longitude_depart ?? ''),
    latitude_arrivee: String(line?.latitude_arrivee ?? ''), longitude_arrivee: String(line?.longitude_arrivee ?? ''),
    distance_km_estimee: String(line?.distance_km_estimee ?? ''), prix_estime: String(line?.prix_estime ?? ''),
    prix_base_passager: String(line?.prix_base_passager ?? ''),
  });
  const numeric = (key: keyof typeof values) => values[key].trim() ? Number(values[key].replace(',', '.')) : null;
  const field = (key: keyof typeof values, label: string) => <FormField label={label} value={values[key]}
    onChangeText={value => setValues(old => ({ ...old, [key]: value }))} keyboardType={key.startsWith('l') ? 'default' : 'decimal-pad'} />;
  const change = useMutation({
    mutationFn: async (action: 'save' | 'delete') => {
      if (action === 'delete' && line) return itinerariesApi.delete(line.Iditinerary);
      for (const [key, value] of Object.entries(values)) {
        if (!value.trim()) continue;
        const gps = key.startsWith('l');
        const pattern = gps ? /^-?\d+([.,]\d{1,8})?$/ : /^\d+([.,]\d{1,2})?$/;
        if (!pattern.test(value.trim())) throw new Error(gps ? 'Vérifiez les coordonnées GPS.' : 'Vérifiez la distance et les tarifs.');
      }
      const points = [departure, ...stops, arrival];
      if (stops.length && (points.includes('') || new Set(points).size !== points.length))
        throw new Error('Choisissez un départ, des étapes et une arrivée distincts.');
      const data = {
        etapes: stops.map(Number),
        Idagence: Number(agency), nom: name.trim(), adresse_depart: from.trim(), adresse_arrivee: to.trim(),
        Idsuccursale_depart: Number(departure) || null, Idsuccursale_arrivee: Number(arrival) || null,
        latitude_depart: numeric('latitude_depart'), longitude_depart: numeric('longitude_depart'),
        latitude_arrivee: numeric('latitude_arrivee'), longitude_arrivee: numeric('longitude_arrivee'),
        distance_km_estimee: numeric('distance_km_estimee'), prix_estime: numeric('prix_estime'),
        prix_base_passager: numeric('prix_base_passager'),
      };
      if (line) await itinerariesApi.update(line.Iditinerary, data);
      else await itinerariesApi.create(data);
    },
    onSuccess: () => {
      done();
      void client.invalidateQueries({ queryKey: ['itineraries'] });
    },
    onError: e => Alert.alert('Opération impossible', e.message),
  });
  const locked = !!line?.courses_count;
  return <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" style={{ backgroundColor: theme.background }}>
    <FormField label="Nom de la ligne" required maxLength={255} value={name} onChangeText={setName} />
    {line && <Text style={{ color: theme.text }}>{line.agence?.nom}</Text>}
    {!line && <ScopeFields hideBranch agency={agency} branch="" onBranch={() => {}} onAgency={value => {
      setAgency(value); setDeparture(''); setArrival(''); setStops([]);
    }} />}
    {locked && <Text style={{ color: theme.textSecondary }}>Des courses utilisent cette ligne. Ses succursales sont verrouillées.</Text>}
    {locked ? <Text style={{ color: theme.text }}>Départ · {line?.branch_depart?.nom ?? 'Sans succursale'}</Text> :
      <ScopeFields lockAgency agency={agency} branch={departure} branchLabel="Succursale de départ" onAgency={setAgency} onBranch={setDeparture} />}
    <FormField label="Adresse de départ" required maxLength={50} value={from} onChangeText={setFrom} />
    {field('latitude_depart', 'Latitude de départ')}
    {field('longitude_depart', 'Longitude de départ')}
    <Text style={[styles.heading, { color: theme.text }]}>Étapes intermédiaires · {stops.length}/3</Text>
    {stops.map((value, i) => locked ?
      <Text key={i} style={{ color: theme.text }}>{i+1} · {line?.etapes?.[i].nom}</Text> :
      <View key={i} style={{ gap: 6 }}>
        <ScopeFields lockAgency arrival agency={agency} branch={value} branchLabel={'Étape ' + (i+1)}
          onAgency={setAgency} onBranch={v => setStops(stops.map((s,j) => j === i ? v : s))} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {i > 0 && <Action label="Monter" onPress={() => move(i,i-1)} />}
          {i < stops.length-1 && <Action label="Descendre" onPress={() => move(i,i+1)} />}
          <Action danger label="Retirer" onPress={() => setStops(stops.filter((_,j) => i !== j))} />
        </View>
      </View>)}
    {!locked && stops.length < 3 && <Action label="Ajouter une étape" disabled={!agency} onPress={() => setStops([...stops, ''])} />}
    {locked ? <Text style={{ color: theme.text }}>Arrivée · {line?.branch_arrivee?.nom ?? 'Sans succursale'}</Text> :
      <ScopeFields lockAgency agency={agency} branch={arrival} arrival branchLabel="Succursale d’arrivée" onAgency={setAgency} onBranch={setArrival} />}
    <FormField label="Adresse d’arrivée" required maxLength={50} value={to} onChangeText={setTo} />
    {field('latitude_arrivee', 'Latitude d’arrivée')}
    {field('longitude_arrivee', 'Longitude d’arrivée')}
    {field('distance_km_estimee', 'Distance estimée (km)')}
    {field('prix_estime', 'Prix du trajet (CDF)')}
    {field('prix_base_passager', 'Tarif par passager (CDF)')}
    <Action label="Enregistrer" disabled={change.isPending || !agency || !name.trim() || !from.trim() || !to.trim()} onPress={() => change.mutate('save')} />
    {line && !locked && <Action label="Supprimer la ligne" danger disabled={change.isPending} onPress={() =>
      Alert.alert('Supprimer cette ligne ?', line.nom, [{ text: 'Annuler' },
        { text: 'Supprimer', style: 'destructive', onPress: () => change.mutate('delete') }])} />}
  </ScrollView>;
}
