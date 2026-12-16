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
  TextInput,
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
  const succursales = data?.pages.flatMap(page => page.data) ?? [];
  const loadMore = () => {
    if (!isFetching && hasNextPage && !error) void fetchNextPage();
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name={"domain-outline" as any} size={64} color={theme.textMuted} />
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        Aucune succursale trouvée
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{data?.pages[0].total ?? '…'} succursale(s)</Text>
        {can(role, 'SuccursaleForm') && <TouchableOpacity accessibilityLabel="Ajouter une succursale"
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate('SuccursaleForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>}
      </View>
      <View style={{ padding: 12, backgroundColor: theme.surface }}>
        {role === 'superAdmin' && <SelectField label="Agence" value={agency}
          options={[{ value: '', label: 'Toutes les agences' }, ...(agencies.data ?? []).map(a => ({
            value: String(a.Idagence), label: a.nom,
          }))]} onSelect={setAgency} error={agencies.error?.message} />}
        <TextInput accessibilityLabel="Rechercher une succursale" placeholder="Nom, ville ou téléphone"
          placeholderTextColor={theme.textMuted} value={search} onChangeText={setSearch} maxLength={100}
          style={{ backgroundColor: theme.background, color: theme.text, padding: 12, borderRadius: 10 }} />
        {error && <TouchableOpacity onPress={() => refetch()}>
          <Text style={{ color: theme.error }}>{error.message} · Réessayer</Text>
        </TouchableOpacity>}
      </View>
      {isLoading ? (
        <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
      ) : (
        <FlatList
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: 'bold' },
  addButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 12, borderWidth: 1, elevation: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemMeta: { fontSize: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
  loader: { flex: 1, justifyContent: 'center' },
});

export default SuccursaleListScreen;
