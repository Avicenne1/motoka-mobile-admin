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
  ScrollView,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { succursalesApi } from '../../api/succursales';
import { Succursale } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SuccursaleStackParamList } from '../../navigation/AppNavigator';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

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
            {succursale.adresse || 'N/A'}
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
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [succursales, setSuccursales] = useState<Succursale[]>([]);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['succursales', page],
    queryFn: () => succursalesApi.getAll(page),
  });

  useEffect(() => {
    if (data?.data) {
      if (page === 1) {
        setSuccursales(data.data);
      } else {
        setSuccursales((prev) => {
          const merged = [...prev, ...data.data];
          return merged.filter(
            (s, index, self) => index === self.findIndex((x) => x.Idsuccursale === s.Idsuccursale)
          );
        });
      }
    }
  }, [data, page]);

  const loadMore = () => {
    if (data && page < data.last_page) {
      setPage(page + 1);
    }
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name={"domain-outline" as any} size={64} color={theme.textMuted} />
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        Aucune succursale trouvee
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Succursales</Text>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate('SuccursaleForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>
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
          ListEmptyComponent={renderEmpty}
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
