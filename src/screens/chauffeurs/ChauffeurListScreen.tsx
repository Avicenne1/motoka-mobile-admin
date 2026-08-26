// src/screens/chauffeurs/ChauffeurListScreen.tsx
import React, { useState } from 'react';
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
import { useQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { chauffeursApi } from '../../api/chauffeurs';
import { Chauffeur, ChauffeurUser, StatutChauffeurEnum } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {ChauffeurStackParamList} from '../../navigation/AppNavigator';

const ChauffeurItem = ({ 
  chauffeur, 
  onPress 
}: { 
  chauffeur: ChauffeurUser; 
  onPress: () => void;
}) => {
  const theme = useThemeColors();
    
  const statusColors = {
    dispo: theme.success,
    en_course: theme.info,
    conge: theme.warning,
    suspendu: theme.error,
  };

  const statusLabels = {
    dispo: 'Disponible',
    en_course: 'En course',
    conge: 'En congé',
    suspendu: 'Suspendu',
  };

  const profilComplete = chauffeur.chauffeur !== null;


  return (
    <TouchableOpacity
      style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.itemHeader}>
        <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.avatarText}>
            {chauffeur.name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
            {chauffeur.name}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.textSecondary }]}>
            {chauffeur.telephone || 'N/A'}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.textSecondary }]}>
            {chauffeur.email|| 'N/A'}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: profilComplete? theme.success + '20' : theme.warning + '20' }]}>
          <Text style={[styles.badgeText, { color: profilComplete?theme.success: theme.warning  }]}>
            {profilComplete?'Profil completé':'Profil incomplet'}
          </Text>
        </View>
      </View>
      {chauffeur.chauffeur ? (
      <View style={styles.itemFooter}>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="routes" size={12} />{' '}
          {chauffeur.chauffeur.NbreCourse || 0} courses
        </Text>

        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="star" size={12} />{' '}
          {chauffeur.chauffeur.NoteMoyenne || 'N/A'}
        </Text>

        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="cash" size={12} />{' '}
          {Number(chauffeur.chauffeur.revenu || 0).toLocaleString()} FCFA
        </Text>
      </View>
    ) : (
      <Text style={[styles.itemMeta, { color: theme.warning }]}>
        Profil chauffeur non complété
  </Text>
)}
      
    </TouchableOpacity>
  );
};

const ChauffeurListScreen = () => {
  const theme = useThemeColors();
  const [page, setPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState<StatutChauffeurEnum | undefined>(undefined);
  const navigation = useNavigation<NativeStackNavigationProp<ChauffeurStackParamList>>(); 

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['chauffeurs', page, filterStatus],
    queryFn: () => chauffeursApi.getAll(page, filterStatus),
  });

  const chauffeurs = data?.data || [];

  const loadMore = () => {
    if (data && page < data.last_page) {
      setPage(page + 1);
    }
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name="account-group" size={64} color={theme.textMuted} />
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        Aucun chauffeur trouvé
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Chauffeurs</Text>
        <View style={[styles.countBadge, { backgroundColor: theme.primary + '20' }]}>
          <Text style={[styles.countText, { color: theme.primary }]}>
            {data?.total || 0}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate('ChauffeurForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={styles.filterContainer}
        contentContainerStyle={styles.filterContent}
      >
        {[
        { label: 'Tous', value: undefined as StatutChauffeurEnum | undefined },
        { label: 'Disponibles', value: 'dispo' as StatutChauffeurEnum | undefined },
        { label: 'En course', value: 'en_course' as StatutChauffeurEnum | undefined },
        { label: 'En congé', value: 'conge' as StatutChauffeurEnum | undefined },
        { label: 'Suspendus', value: 'suspendu' as StatutChauffeurEnum | undefined },
      ].map((btn) => (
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
              setPage(1);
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
        <FlatList
          data={chauffeurs}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <ChauffeurItem chauffeur={item} onPress={() =>{ 
              navigation.navigate('ChauffeurDetail', { chauffeurId: item.id });} }/>
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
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
  countBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  countText: { fontSize: 14, fontWeight: '600' },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 12, borderWidth: 1, elevation: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '500' },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  itemMeta: { fontSize: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
  loader: { flex: 1, justifyContent: 'center' },
  addButton: {
    marginLeft: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterContainer: { maxHeight: 50 },
  filterContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  filterButton: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  filterText: { fontSize: 12, fontWeight: '500' },

});

export default ChauffeurListScreen;