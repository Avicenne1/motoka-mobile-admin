
// src/screens/agences/AgenceListScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState<string | undefined>(undefined);
  const [modalVisible, setModalVisible] = useState(false);
  const [newAgence, setNewAgence] = useState({
    nom: '',
    email: '',
    telephone: '',
    adresse: '',
    ville: '',
  });

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['agences', page, filterStatus],
    queryFn: () => agencesApi.getAll(page, filterStatus),
  });

  const createMutation = useMutation({
    mutationFn: agencesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agences'] });
      setModalVisible(false);
      setNewAgence({ nom: '', email: '', telephone: '', adresse: '', ville: '' });
    },
  });

  //const agences = data || [];
  // Si ton backend renvoie { data: Agence[], last_page: number, ... }
  //const agences: Agence[] = data?.data ?? [];
  // Typage explicite
  const agences: Agence[] = Array.isArray(data) ? data : (data?.data ?? []);



  const loadMore = () => {
    if (data && page < data.last_page) {
      setPage(page + 1);
    }
  };

  const handleCreate = () => {
    createMutation.mutate({
      nom: newAgence.nom,
      email: newAgence.email,
      telephone: newAgence.telephone || undefined,
      adresse: newAgence.adresse || undefined,
      ville: newAgence.ville || undefined,
    });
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
        <Text style={[styles.headerTitle, { color: theme.text }]}>Agences</Text>
        <TouchableOpacity 
          style={[styles.addButton, { backgroundColor: theme.primary }]} 
          onPress={() => navigation.navigate('AgenceForm')}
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
        
        <FlatList<Agence>
          
          data={agences}
          keyExtractor={(item) => item.Idagence.toString()}
          renderItem={({ item }) => (
            <AgenceItem
              agence={item}
              onPress={() => navigation.navigate('AgenceForm', { agence: item })}
            />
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

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Nouvelle agence
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Nom *</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newAgence.nom}
                onChangeText={(text) => setNewAgence({ ...newAgence, nom: text })}
                placeholder="Agence Dakar"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Email *</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newAgence.email}
                onChangeText={(text) => setNewAgence({ ...newAgence, email: text })}
                placeholder="contact@dakar-transport.com"
                placeholderTextColor={theme.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Téléphone</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newAgence.telephone}
                onChangeText={(text) => setNewAgence({ ...newAgence, telephone: text })}
                placeholder="771234567"
                placeholderTextColor={theme.textMuted}
                keyboardType="phone-pad"
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Adresse</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newAgence.adresse}
                onChangeText={(text) => setNewAgence({ ...newAgence, adresse: text })}
                placeholder="Rue 10, Dakar"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Ville</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newAgence.ville}
                onChangeText={(text) => setNewAgence({ ...newAgence, ville: text })}
                placeholder="Dakar"
                placeholderTextColor={theme.textMuted}
              />
            </ScrollView>

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: theme.primary }]}
              onPress={handleCreate}
              disabled={createMutation.isPending || !newAgence.nom || !newAgence.email}
            >
              {createMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Créer</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  modalBody: { marginBottom: 20 },
  label: { fontSize: 14, marginBottom: 6, marginTop: 12 },
  input: { height: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
  submitButton: { height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default AgenceListScreen;





