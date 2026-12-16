
// src/screens/agences/AgenceListScreen.tsx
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
  ScrollView,
} from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { agencesApi } from '../../api/agences';
import { Agence } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {useNavigation} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AgenceStackParamList } from '../../navigation/AppNavigator'; 

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const AgenceItem = ({ 
  agence,
  onPress 
}: { 
  agence: Agence; 
  onPress: () => void;
}) => {
  const theme = useThemeColors();
  
  const statusColors = {
    actif: theme.success,
    suspendu: theme.warning,
    ferme: theme.error,
  };

  const planLabels = {
    starter: 'Starter',
    business: 'Business',
    enterprise: 'Enterprise',
  };

  return (
    <TouchableOpacity
      style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.itemHeader}>
        <View style={[styles.iconContainer, { backgroundColor: theme.primary + '20' }]}>
          <MaterialCommunityIcons name="office-building" size={20} color={theme.primary} />
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
            {agence.nom}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.textSecondary }]}>
            {agence.email}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: statusColors[agence.statut_enum] + '20' }]}>
          <Text style={[styles.badgeText, { color: statusColors[agence.statut_enum] }]}>
            {agence.statut_enum}
          </Text>
        </View>
      </View>
      <View style={styles.itemFooter}>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="phone" size={12} /> {agence.telephone || 'N/A'}
        </Text>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="map-marker" size={12} /> {agence.adresse || 'N/A'}
        </Text>
        <View style={[styles.planBadge, { backgroundColor: theme.info + '20' }]}>
          <Text style={[styles.planText, { color: theme.info }]}>
            {planLabels[agence.plan_enum]}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const AgenceListScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<AgenceStackParamList>>();
  const theme = useThemeColors();
  const [filterStatus, setFilterStatus] = useState<string>();
  const [plan, setPlan] = useState<string>();
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading, isRefetching, refetch, error, isFetching, hasNextPage,
    fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['agences', 'liste', filterStatus, term, plan],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => agencesApi.getAll(pageParam, filterStatus, term, plan),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  const agences = data?.pages.flatMap(page => page.data) ?? [];
  const loadMore = () => {
    if (!isFetching && hasNextPage && !error) void fetchNextPage();
  };

  const filterButtons = [
    { label: 'Toutes', value: undefined },
    { label: 'Actives', value: 'actif' },
    { label: 'Suspendues', value: 'suspendu' },
    { label: 'Fermées', value: 'ferme' },
  ];

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name="office-building-outline" size={64} color={theme.textMuted} />
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        Aucune agence trouvée
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Agences ({data?.pages[0]?.total ?? '…'})</Text>
        <TouchableOpacity 
          style={[styles.addButton, { backgroundColor: theme.primary }]} 
          onPress={() => navigation.navigate('AgenceForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <TextInput
        accessibilityLabel="Rechercher une agence"
        placeholder="Nom, e-mail ou téléphone"
        placeholderTextColor={theme.textMuted}
        value={search} onChangeText={setSearch} maxLength={100}
        style={{ flex: 1, color: theme.text, backgroundColor: theme.surface, padding: 12, margin: 12, borderRadius: 12 }}
      />
      {!!search && <TouchableOpacity accessibilityLabel="Effacer la recherche"
        onPress={() => { setSearch(''); setTerm(''); }} style={{ padding: 12 }}>
        <MaterialCommunityIcons name="close-circle" size={22} color={theme.textMuted} />
      </TouchableOpacity>}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {['', 'starter', 'business', 'enterprise'].map(value => (
          <TouchableOpacity key={value} onPress={() => setPlan(value || undefined)} style={{ paddingVertical: 8 }}>
            <Text style={{ color: (plan ?? '') === value ? theme.primary : theme.textSecondary, fontWeight: '600' }}>
              {value ? value[0].toUpperCase() + value.slice(1) : 'Tous les plans'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {error && <TouchableOpacity onPress={() => hasNextPage ? fetchNextPage() : refetch()}>
        <Text style={{ color: theme.error, padding: 12 }}>{error.message} · Réessayer</Text>
      </TouchableOpacity>}
      <ScrollView
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={[styles.filterContainer, {minHeight: 60}]}
        contentContainerStyle={styles.filterContent}
      >
        {filterButtons.map((btn) => (
          <TouchableOpacity
            key={btn.label}
            style={[
              styles.filterButton,
              { 
                backgroundColor: filterStatus === btn.value ? theme.primary : theme.surfaceVariant,
                borderColor: theme.border,
              },
            ]}
            onPress={() => {
              setFilterStatus(btn.value);
            }}
          >
            <Text style={[
              styles.filterText,
              { color: filterStatus === btn.value ? '#fff' : theme.textSecondary },
            ]}>
              {btn.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
        
      {isLoading ? (
        <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
      ) : (
        
        <FlatList<Agence>
          
          data= {agences}
          keyExtractor={(item) => item.Idagence.toString()}
          renderItem={({ item }) => (
            <AgenceItem
              agence={item}
              onPress={() => navigation.navigate('AgenceDetail', { agenceId: item.Idagence })}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={error ? null : renderEmpty}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={theme.primary} /> : null}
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
  filterContainer: { maxHeight: 50 },
  filterContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  filterButton: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  filterText: { fontSize: 12, fontWeight: '500' },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 12, borderWidth: 1, elevation: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '500', textTransform: 'capitalize' },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemMeta: { fontSize: 12 },
  planBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  planText: { fontSize: 10, fontWeight: '500' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
  loader: { flex: 1, justifyContent: 'center' },
  label: { fontSize: 14, marginBottom: 6, marginTop: 12 },
  input: { height: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
  submitButton: { height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default AgenceListScreen;
