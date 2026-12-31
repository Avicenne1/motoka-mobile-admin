import { uniqueRows } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import ListHeader, { ListSkeleton } from '../../components/ListHeader';
// src/screens/succursales/SuccursaleListScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,

} from 'react-native';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { succursalesApi } from '../../api/succursales';
import { Succursale } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SuccursaleStackParamList } from '../../navigation/AppNavigator';

import { useAuthStore } from '../../stores/authStore';
import { can } from '../../navigation/access';
import { agencesApi } from '../../api/agences';
import SelectField from '../../components/forms/SelectField';

const SuccursaleItem = ({
  succursale,
  onPress,
}: {
  succursale: Succursale;
  onPress: () => void;
}) => {
  const theme = useThemeColors();

  return (
    <TouchableOpacity
      style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.itemHeader}>
        <View style={[styles.iconContainer, { backgroundColor: theme.primary + '20' }]}>
          <MaterialCommunityIcons name="domain" size={20} color={theme.primary} />
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
            {succursale.nom}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.textSecondary }]}>
            {succursale.agence?.nom} · {succursale.adresse}
          </Text>
        </View>
      </View>
      <View style={styles.itemFooter}>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="phone" size={12} /> {succursale.telephone || 'N/A'}
        </Text>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="map-marker" size={12} /> {succursale.ville}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const SuccursaleListScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<SuccursaleStackParamList>>();
  const theme = useThemeColors();
  const role = useAuthStore(state => state.role);
  const [agency, setAgency] = useState('');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const agencies = useQuery({
    queryKey: ['agences', 'all'], queryFn: agencesApi.getAllAgences, enabled: role === 'superAdmin',
  });
  const { data, isLoading, isRefetching, refetch, hasNextPage, fetchNextPage, isFetching, error } = useInfiniteQuery({
    queryKey: ['succursales', 'liste', agency, term],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => succursalesApi.getAll(pageParam, Number(agency) || undefined, term),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  const succursales = uniqueRows(data?.pages, row => row.Idsuccursale);
  const loadMore = () => {
    if (!isFetching && hasNextPage && !error) void fetchNextPage();
  };

  const renderEmpty = () => <EmptyState icon="office-building-outline" title="Aucune succursale trouvée"
    subtitle={search ? 'Essayez un autre terme ou effacez la recherche.' : undefined}
    actionLabel={search ? 'Effacer la recherche' : undefined} onAction={()=>setSearch('')} />;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ListHeader back={()=>navigation.goBack()} title="Succursales" action="Nouvelle"
        add={can(role, 'SuccursaleForm') ? () => navigation.navigate('SuccursaleForm') : undefined}
        total={data?.pages[0]?.total} query={search} change={setSearch} hint="Nom, ville ou téléphone"

      >{role === 'superAdmin' && <SelectField label="Agence" value={agency}
          options={[{ value: '', label: 'Toutes les agences' }, ...(agencies.data ?? []).map(a => ({
            value: String(a.Idagence), label: a.nom,
          }))]} onSelect={setAgency} error={agencies.error?.message} />}
        </ListHeader>
      {error && <Text style={{color:theme.error,padding:12}} onPress={() => refetch()}>{error.message} · Réessayer</Text>}
      {isLoading ? (
        <ListSkeleton/>
      ) : (
        <FlatList
          ListFooterComponent={isFetching && !isRefetching ? <ActivityIndicator color={theme.primary}/> : null}
          data={succursales}
          keyExtractor={(item) => item.Idsuccursale.toString()}
          renderItem={({ item }) => (
            <SuccursaleItem
              succursale={item}
              onPress={() => navigation.navigate('SuccursaleDetail', { succursaleId: item.Idsuccursale })}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={error ? null : renderEmpty}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 18, borderWidth: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  itemFooter: { gap: 8, flexWrap: 'wrap', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemMeta: { fontSize: 13, flexShrink: 1 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
});

export default SuccursaleListScreen;
