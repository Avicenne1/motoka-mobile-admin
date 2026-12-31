import { uniqueRows } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import ChoiceRow from '../../components/ChoiceRow';
import ListHeader, { ListSkeleton } from '../../components/ListHeader';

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
  const agences = uniqueRows(data?.pages, row => row.Idagence);
  const loadMore = () => {
    if (!isFetching && hasNextPage && !error) void fetchNextPage();
  };

  const filterButtons = [
    { label: 'Toutes', value: undefined },
    { label: 'Actives', value: 'actif' },
    { label: 'Suspendues', value: 'suspendu' },
    { label: 'Fermées', value: 'ferme' },
  ];

  const renderEmpty = () => <EmptyState icon="office-building-outline" title="Aucune agence trouvée"
    subtitle={search ? 'Essayez un autre terme ou effacez la recherche.' : undefined}
    actionLabel={search ? 'Effacer la recherche' : undefined} onAction={()=>setSearch('')} />;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ListHeader title="Agences" action="Nouvelle"
        add={() => navigation.navigate('AgenceForm')}
        total={data?.pages[0]?.total} query={search} change={setSearch} hint="Nom, e-mail ou téléphone"
      >
        <ChoiceRow label="Statut" options={filterButtons} selected={filterStatus} select={setFilterStatus}/>
        <ChoiceRow label="Formule" selected={plan ?? ''} select={v=>setPlan(v || undefined)}
          options={['','starter','business','enterprise'].map(value=>({value,label:value ? value[0].toUpperCase()+value.slice(1) : 'Tous les plans'}))}/>
      </ListHeader>
      {error && <Text style={{color:theme.error,padding:12}} onPress={() => hasNextPage ? fetchNextPage() : refetch()}>{error.message} · Réessayer</Text>}
      {isLoading ? (
        <ListSkeleton/>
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
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 18, borderWidth: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  badgeText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  itemFooter: { gap: 8, flexWrap: 'wrap', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemMeta: { fontSize: 13, flexShrink: 1 },
  planBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  planText: { fontSize: 12, fontWeight: '500' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
});

export default AgenceListScreen;
