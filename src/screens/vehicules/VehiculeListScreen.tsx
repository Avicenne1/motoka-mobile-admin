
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
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    bus: 'bus',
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
  const navigation = useNavigation<NativeStackNavigationProp<VehiculeStackParamList>>();
  const theme = useThemeColors();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState<string | undefined>(undefined);
  const [modalVisible, setModalVisible] = useState(false);
  const [newVehicule, setNewVehicule] = useState({
    immatriculation: '',
    TypeVehicule: 'taxi' as TypeVehiculeEnum,
    marque: '',
    modele: '',
    Capacite: '',
    Idagence: '',
  });

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['vehicules', page, filterStatus],
    queryFn: () => vehiculesApi.getAll(page, filterStatus),
  });


  const createMutation = useMutation({
    mutationFn: vehiculesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicules'] });
      setModalVisible(false);
      setNewVehicule({
        immatriculation: '',
        TypeVehicule: 'taxi',
        marque: '',
        modele: '',
        Capacite: '',
        Idagence: '',
      });
    },
  });

  const vehicules = data?.data || [];

  const loadMore = () => {
    if (data && page < data.last_page) {
      setPage(page + 1);
    }
  };

  const handleCreate = () => {
    createMutation.mutate({
      immatriculation: newVehicule.immatriculation,
      TypeVehicule: newVehicule.TypeVehicule,
      marque: newVehicule.marque || undefined,
      modele: newVehicule.modele || undefined,
      Capacite: newVehicule.Capacite ? parseInt(newVehicule.Capacite) : undefined,
      Idagence: parseInt(newVehicule.Idagence)
    });
  };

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
        <TouchableOpacity 
          style={[styles.addButton, { backgroundColor: theme.primary }]} 
          onPress={() => navigation.navigate('VehiculeForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Filters */}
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
                setPage(1);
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

      {(isLoading || isRefetching) ? (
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
          ListEmptyComponent={renderEmpty}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      {/* Create Modal */}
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
                Nouveau véhicule
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

              <ScrollView style={styles.modalBody}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Immatriculation *</Text>
                <TextInput
                  style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                  value={newVehicule.immatriculation}
                  onChangeText={(text) => setNewVehicule({ ...newVehicule, immatriculation: text })}
                  placeholder="AB-123-CD"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="characters"
                />

                <Text style={[styles.label, { color: theme.textSecondary }]}>Type *</Text>
                <View style={styles.typeSelector}>
                  {(['taxi', 'bus', 'camion', 'moto'] as TypeVehiculeEnum[]).map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.typeButton,
                        {
                          backgroundColor: newVehicule.TypeVehicule === type ? theme.primary : theme.background,
                          borderColor: theme.border,
                        },
                      ]}
                      onPress={() => setNewVehicule({ ...newVehicule, TypeVehicule: type })}
                    >
                      <Text style={[
                        styles.typeText,
                        { color: newVehicule.TypeVehicule === type ? '#fff' : theme.text },
                      ]}>
                        {type}
                      </Text>
                    </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { color: theme.textSecondary }]}>Marque</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newVehicule.marque}
                onChangeText={(text) => setNewVehicule({ ...newVehicule, marque: text })}
                placeholder="Mercedes"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Modèle</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newVehicule.modele}
                onChangeText={(text) => setNewVehicule({ ...newVehicule, modele: text })}
                placeholder="Sprinter"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Capacité</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newVehicule.Capacite}
                onChangeText={(text) => setNewVehicule({ ...newVehicule, Capacite: text })}
                placeholder="1500"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />
              <Text style={[styles.label, { color: theme.textSecondary }]}>Agence ID *</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newVehicule.Idagence}
                onChangeText={(text) => setNewVehicule({ ...newVehicule, Idagence: text })}
                placeholder="1"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />
            </ScrollView>

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: theme.primary }]}
              onPress={handleCreate}
              disabled={createMutation.isPending || !newVehicule.immatriculation}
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
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  modalBody: { marginBottom: 20 },
  label: { fontSize: 14, marginBottom: 6, marginTop: 12 },
  input: { 
    height: 48, 
    borderWidth: 1, 
    borderRadius: 10, 
    paddingHorizontal: 12, 
    fontSize: 16 
  },
  typeSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeButton: { 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 8, 
    borderWidth: 1,
    minWidth: 70,
    alignItems: 'center',
  },
  typeText: { fontSize: 14, fontWeight: '500' },
  submitButton: { 
    height: 50, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default VehiculeListScreen;


