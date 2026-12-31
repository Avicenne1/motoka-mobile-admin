import { uniqueRows } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import ListHeader, { ListSkeleton } from '../../components/ListHeader';
import { can } from '../../navigation/access';
import { useAuthStore } from '../../stores/authStore';

// src/screens/vehicules/VehiculeListScreen.tsx
import React, { useState } from 'react';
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
import { vehiculesApi } from '../../api/vehicules';
import { Vehicule, TypeVehiculeEnum } from '../../types/models';
//import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { VehiculeStackParamList } from '../../navigation/AppNavigator';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];


const VehiculeItem = ({
  vehicule,
  onPress
}: {
  vehicule: Vehicule;
  onPress: () => void;
}) => {
  const theme = useThemeColors();

  const statusColors = {
    disponible: theme.success,
    en_mission: theme.info,
    maintenance: theme.warning,
    hors_service: theme.error,
  };

  const typeIcons: Record<TypeVehiculeEnum, IconName>= {
    taxi: 'taxi',
    bus: 'bus', minibus: 'bus',
    camion: 'truck-delivery',
    moto: 'motorbike',

  };


  return (
    <TouchableOpacity
      style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.itemHeader}>
        <View style={[styles.iconContainer, { backgroundColor: theme.primary + '20' }]}>
          <MaterialCommunityIcons name={typeIcons[vehicule.type]} size={20} color={theme.primary} />
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
            {vehicule.immatriculation}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.textSecondary }]}>
            {vehicule.marque} {vehicule.modele}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: statusColors[vehicule.statut] + '20' }]}>
          <Text style={[styles.badgeText, { color: statusColors[vehicule.statut] }]}>
            {vehicule.statut}
          </Text>
        </View>
      </View>
      <View style={styles.itemFooter}>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="gauge" size={12} /> {vehicule.km_estimes ? '≈ ' + (Number(vehicule.kilometrage ?? 0) + vehicule.km_estimes).toLocaleString('fr-FR') : Number(vehicule.kilometrage ?? 0).toLocaleString('fr-FR')} km
        </Text>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="seat-passenger" size={12} /> {vehicule.capacite?.passagers != null ? vehicule.capacite.passagers + ' places' : 'Places non précisées'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const VehiculeListScreen = () => {
  const role = useAuthStore(state => state.role);
  const navigation = useNavigation<NativeStackNavigationProp<VehiculeStackParamList>>();
  const theme = useThemeColors();
  const [filterStatus, setFilterStatus] = useState<string>();
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const { data, isLoading, error, refetch, isRefetching, isFetching, hasNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ['vehicules', 'list', filterStatus, q],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => vehiculesApi.getAll(pageParam, filterStatus, q),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  const vehicules = uniqueRows(data?.pages, row => row.id);
  const loadMore = () => { if (hasNextPage && !isFetching) void fetchNextPage(); };

  const filterButtons = [
    { label: 'Tous', value: undefined },
    { label: 'Dispo', value: 'disponible' },
    { label: 'Mission', value: 'en_mission' },
    { label: 'Entretien', value: 'maintenance' },
    {label:'Hors service', value: 'hors_service'}
  ];

  const renderEmpty = () => <EmptyState icon="truck-delivery" title="Aucun véhicule trouvé"
    subtitle={search ? 'Essayez un autre terme ou effacez la recherche.' : undefined}
    actionLabel={search ? 'Effacer la recherche' : undefined} onAction={()=>setSearch('')} />;

  return (
    <View style={[styles.container, { backgroundColor: theme.background, flex: 1 }]}>
      {/* Header */}
      <ListHeader title="Véhicules" action="Nouveau"
        add={can(role, 'VehiculeForm') ? () => navigation.navigate('VehiculeForm') : undefined}
        total={data?.pages[0]?.total} query={search} change={setSearch} hint="Plaque, marque ou modèle"
        options={filterButtons} selected={filterStatus} select={setFilterStatus}
      />
      {error && <Text style={{color:theme.error,padding:12}} onPress={() => refetch()}>{error.message} · Réessayer</Text>}
      {isLoading ? (
        <ListSkeleton/>
      ) : (
        <FlatList
          ListFooterComponent={isFetching && !isRefetching ? <ActivityIndicator color={theme.primary}/> : null}
          data={vehicules}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <VehiculeItem vehicule={item} onPress={() =>
              navigation.navigate('VehiculeDetail', { vehiculeId: item.id})
            } />
          )}
          contentContainerStyle={styles.list}
          style={styles.flatList}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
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
  flatList: { flex: 1 },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 18, borderWidth: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  badgeText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  itemFooter: { gap: 8, flexWrap: 'wrap', flexDirection: 'row', justifyContent: 'space-between' },
  itemMeta: { fontSize: 13, flexShrink: 1 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
});

export default VehiculeListScreen;


