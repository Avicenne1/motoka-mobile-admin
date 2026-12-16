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
  TextInput,
  ScrollView,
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
          <MaterialCommunityIcons name="gauge" size={12} /> {vehicule.kilometrage?.toLocaleString() || '0'} km
        </Text>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="seat-passenger" size={12} /> Cap: {vehicule.capacite.passagers || 'N/A'}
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
  const vehicules = data?.pages.flatMap(page => page.data) ?? [];
  const loadMore = () => { if (hasNextPage && !isFetching) void fetchNextPage(); };

  const filterButtons = [
    { label: 'Tous', value: undefined },
    { label: 'Dispo', value: 'disponible' },
    { label: 'Mission', value: 'en_mission' },
    { label: 'Maint.', value: 'maintenance' },
    {label:'Hors.', value: 'hors_service'}
  ];

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name="truck-delivery" size={64} color={theme.textMuted} />
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        Aucun véhicule trouvé
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background, flex: 1 }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Véhicules</Text>
        {can(role, 'VehiculeForm') && <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate('VehiculeForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>}
      </View>

      <TextInput placeholder="Plaque, marque ou modèle" value={search} onChangeText={setSearch} maxLength={100}
        placeholderTextColor={theme.textMuted} style={{ backgroundColor: theme.surface, color: theme.text, padding: 12, margin: 12, borderRadius: 12 }} />
      {error && <Text style={{ color: theme.error }} onPress={() => refetch()}>{error.message} · Réessayer</Text>}
      <View style={styles.filterWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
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
              if (filterStatus !== btn.value) {

              }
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
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
      ) : (
        <FlatList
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold' },
  addButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  filterWrapper: { paddingVertical: 8, backgroundColor: 'transparent' },
  filterContent: { paddingHorizontal: 12, gap: 8 },
  filterButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  filterText: { fontSize: 12, fontWeight: '500' },
  flatList: { flex: 1 },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 12, borderWidth: 1, elevation: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '500', textTransform: 'capitalize' },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  itemMeta: { fontSize: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
  loader: { flex: 1, justifyContent: 'center' },
});

export default VehiculeListScreen;


