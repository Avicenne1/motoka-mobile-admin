import { uniqueItems } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import { ListSkeleton } from '../../components/ListHeader';
import React, { useState } from 'react';
import { FlatList, Platform, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import { Action } from '../users/shared';

type Vehicle = { id: number; nom: string; chauffeur: string | null; vehicule: string | null;
  latitude: number | null; longitude: number | null; le: string | null; alertes: string[] };
const maps = Platform.OS === 'web' ? null : require('react-native-maps') as typeof import('react-native-maps');

export default function Fleet() {
  const theme = useThemeColors();
  const focused = useIsFocused();
  const user = useAuthStore(s => s.user?.id);
  const [selected, select] = useState<number>();
  const query = useQuery({
    queryKey: ['fleet', user], enabled: focused, gcTime: 0, refetchInterval: focused ? 15000 : false,
    queryFn: async ({ signal }) => (await apiClient.get<{data: Vehicle[]}>('/flotte', { signal })).data.data,
  });
  const rows = query.error ? [] : uniqueItems(query.data ?? [], row => row.id);
  const pins = rows.flatMap(v => v.latitude == null || v.longitude == null ? [] :
    [{ ...v, latitude: v.latitude, longitude: v.longitude }]);
  const visible = pins.filter(p => p.id === selected);
  const bounds = visible.length ? visible : pins;
  const axis = (k: 'latitude' | 'longitude') => {
    const values = bounds.map(p => p[k]);
    const min = Math.min(...values), max = Math.max(...values);
    return { center: (min + max) / 2, span: Math.max(0.05, (max-min)*1.5) };
  };
  const lat = axis('latitude'), lon = axis('longitude');
  return <View style={{ flex: 1, padding: 14, gap: 10, backgroundColor: theme.background }}>
    <Text style={{ color: theme.text, fontWeight: '700' }}>{rows.length} courses · {pins.length} localisées · {rows.filter(v => v.alertes.length).length} avec alerte</Text>
    {!!pins.length && maps && <maps.default style={{ height: '39%' }} region={{ latitude: lat.center,
      longitude: lon.center, latitudeDelta: lat.span, longitudeDelta: lon.span }}>
      {pins.map(v => <maps.Marker key={v.id} coordinate={v} title={v.vehicule || v.nom}
        description={v.alertes.join(' · ') || v.chauffeur || v.nom} pinColor={v.alertes.length ? 'red' : 'green'}
        onPress={() => select(v.id)} />)}
    </maps.default>}
    {!!selected && <Action label="Voir toute la flotte" onPress={() => select(undefined)} />}
    {query.error && <Action label="Connexion interrompue · Réessayer" onPress={() => query.refetch()} />}
    <FlatList data={rows} keyExtractor={v => String(v.id)} onRefresh={() => query.refetch()} refreshing={query.isRefetching}
      ListEmptyComponent={query.isLoading ? <ListSkeleton/> : query.error ? null : <EmptyState icon="truck-outline" title="Aucune course en circulation" />}
      renderItem={({ item: v }) => <Pressable onPress={() => select(v.id)} style={{ padding: 14, marginBottom: 8,
        backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: selected === v.id ? theme.primary : 'transparent' }}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>{v.vehicule || 'Sans véhicule'} · {v.nom}</Text>
        <Text style={{ color: theme.textSecondary }}>{v.chauffeur || 'Sans chauffeur'} · {v.le ? new Date(v.le).toLocaleString('fr-FR') : 'Sans position'}</Text>
        {!!v.alertes.length && <Text style={{ color: theme.error }}>{v.alertes.join(' · ')}</Text>}
      </Pressable>} />
  </View>;
}
