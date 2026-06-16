// src/screens/vehicules/VehiculeDetailScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useThemeColors } from '../../stores/themeStore';
import { vehiculesApi } from '../../api/vehicules';
import { VehiculeDetail, StatutVehiculeEnum } from '../../types/models';
import { RouteProp } from '@react-navigation/native';
import { VehiculeStackParamList } from '../../navigation/AppNavigator';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const StatusBadge = ({ status }: { status: StatutVehiculeEnum }) => {
  const theme = useThemeColors();
  const config = {
    disponible: { color: theme.success, label: 'Disponible' },
    en_mission: { color: theme.info, label: 'En mission' },
    maintenance: { color: theme.warning, label: 'Maintenance' },
    hors_service: { color: theme.error, label: 'Hors service' },
  };
  const c = config[status];
  return (
    <View style={[styles.statusBadge, { backgroundColor: c.color + '20' }]}>
      <View style={[styles.statusDot, { backgroundColor: c.color }]} />
      <Text style={[styles.statusText, { color: c.color }]}>{c.label}</Text>
    </View>
  );
};

const VehiculeDetailScreen = () => {
  const theme = useThemeColors();
  const route = useRoute<RouteProp<VehiculeStackParamList, 'VehiculeDetail'>>();
  const { vehiculeId } = route.params as { vehiculeId: number };

  const navigation = useNavigation();
  const queryClient = useQueryClient();
  
  //const { vehiculeId } = route.params as { vehiculeId: number };

  const [activeTab, setActiveTab] = useState<'info' | 'maintenance' | 'alertes'>('info');
  const [statusModalVisible, setStatusModalVisible] = useState(false);

  const { data: vehicule, isLoading } = useQuery({
    queryKey: ['vehicule', vehiculeId],
    queryFn: () => vehiculesApi.getById(vehiculeId),
  });

  const { data: maintenances } = useQuery({
    queryKey: ['vehicule-maintenances', vehiculeId],
    queryFn: () => vehiculesApi.getMaintenances(vehiculeId),
    enabled: activeTab === 'maintenance',
  });

  const { data: alertes } = useQuery({
    queryKey: ['vehicule-alertes', vehiculeId],
    queryFn: () => vehiculesApi.getAlertes(vehiculeId),
    enabled: activeTab === 'alertes',
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StatutVehiculeEnum }) =>
      vehiculesApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicule', vehiculeId] });
      queryClient.invalidateQueries({ queryKey: ['vehicules'] });
      setStatusModalVisible(false);
    },
  });

  const handleStatusChange = (status: StatutVehiculeEnum) => {
    statusMutation.mutate({ id: vehiculeId, status });
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!vehicule) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialCommunityIcons name="truck-delivery" size={64} color={theme.textMuted} />
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Véhicule non trouvé</Text>
      </View>
    );
  }

  const typeIcons : Record<string, IconName>= {
    bus: 'bus',
    taxi: 'taxi',
    camion: 'truck-delivery',
    moto: 'motorbike',
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Header Card */}
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
          <View style={styles.headerTop}>
            <View
              style={[
                styles.typeIcon,
                { backgroundColor: theme.primary + '20' },
              ]}
            >
              <MaterialCommunityIcons
                name={typeIcons[vehicule.type]}
                size={34}
                color={theme.primary}
              />
            </View>

            <View style={styles.headerInfo}>
              <Text
                style={[
                  styles.immatriculation,
                  { color: theme.text },
                ]}
              >
                {vehicule.immatriculation}
              </Text>

              <Text
                style={[
                  styles.marque,
                  { color: theme.textSecondary },
                ]}
              >
                {vehicule.marque} {vehicule.modele}
              </Text>

              <Text
                style={[
                  styles.vehicleType,
                  { color: theme.textMuted },
                ]}
              >
                {vehicule.type.toUpperCase()}
              </Text>
            </View>

            <StatusBadge status={vehicule.statut} />
          </View>

          <View style={styles.quickStats}>
            <QuickStat
              icon="gauge"
              label="Km"
              value={`${vehicule.kilometrage ?? 0}`}
            />

            <QuickStat
              icon="account-group"
              label="Places"
              value={String(
                vehicule.capacite?.passagers ?? '0'
              )}
            />

            <QuickStat
              icon="palette"
              label="Couleur"
              value={vehicule.couleur || '-'}
            />
          </View>
        </View>
        {/* Bouton d'actions*/}
        <View
          style={[
            styles.section,
            { backgroundColor: theme.surface },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: theme.text },
            ]}
          >
            Changer le statut
          </Text>

          <View style={styles.statusActions}>
            {(
              [
                'disponible',
                'en_mission',
                'maintenance',
                'hors_service',
              ] as StatutVehiculeEnum[]
            ).map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.statusActionButton,
                  {
                    backgroundColor:
                      vehicule.statut === status
                        ? theme.primary + '15'
                        : theme.surfaceVariant,
                    borderColor:
                      vehicule.statut === status
                        ? theme.primary
                        : 'transparent',
                  },
                ]}
                onPress={() =>
                  handleStatusChange(status)
                }
              >
                <StatusBadge status={status} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        {/* Tabs */}
        <View style={[styles.tabBar, { backgroundColor: theme.surface }]}>
          {(['info', 'maintenance', 'alertes'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && { borderBottomWidth: 2, borderBottomColor: theme.primary }]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, { color: activeTab === tab ? theme.primary : theme.textSecondary }]}>
                {tab === 'info' ? 'Infos' : tab === 'maintenance' ? 'Entretiens' : 'Alertes'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        {activeTab === 'info' && (
          <View
            style={[
              styles.section,
              { backgroundColor: theme.surface },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                { color: theme.text },
              ]}
            >
              Identification
            </Text>

            <InfoRow
              icon="identifier"
              label="Immatriculation"
              value={vehicule.immatriculation}
            />

            <InfoRow
              icon="car-info"
              label="Type"
              value={vehicule.type}
            />

            <InfoRow
              icon="car"
              label="Marque"
              value={vehicule.marque || 'N/A'}
            />

            <InfoRow
              icon="car-shift-pattern"
              label="Modèle"
              value={vehicule.modele || 'N/A'}
            />

            <InfoRow
              icon="palette"
              label="Couleur"
              value={vehicule.couleur || 'N/A'}
            />

            <InfoRow
              icon="account-tie"
              label="Propriétaire"
              value={vehicule.proprietaire_type}
            />
          </View>
          
        )}
        {activeTab === 'info' &&(
          <View
            style={[
              styles.section,
              { backgroundColor: theme.surface },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                { color: theme.text },
              ]}
            >
              Capacités
            </Text>

            <InfoRow
              icon="account-group"
              label="Passagers"
              value={String(
                vehicule.capacite?.passagers ?? 'N/A'
              )}
            />

            <InfoRow
              icon="weight"
              label="Charge"
              value={`${vehicule.capacite?.poids ?? 'N/A'} kg`}
            />

            <InfoRow
              icon="bag-suitcase"
              label="Bagages"
              value={`${vehicule.capacite?.volume_bagages ?? 'N/A'} L`}
            />

            <InfoRow
              icon="car-multiple"
              label="Capacité globale"
              value={String(
                vehicule.capacite?.globale ?? 'N/A'
              )}
            />
          </View>
        )}
        {activeTab === 'info' && (
          <View
            style={[
              styles.section,
              { backgroundColor: theme.surface },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                { color: theme.text },
              ]}
            >
              Documents & conformité
            </Text>

            <InfoRow
              icon="shield-car"
              label="Assurance"
              value={
                vehicule.dates_importantes
                  ?.expiration_assurance
                  ? new Date(
                      vehicule.dates_importantes
                        .expiration_assurance
                    ).toLocaleDateString('fr-FR')
                  : 'N/A'
              }
            />

            <InfoRow
              icon="clipboard-check"
              label="Visite technique"
              value={
                vehicule.dates_importantes
                  ?.visite_technique
                  ? new Date(
                      vehicule.dates_importantes
                        .visite_technique
                    ).toLocaleDateString('fr-FR')
                  : 'N/A'
              }
            />

            <InfoRow
              icon="gauge"
              label="Kilométrage"
              value={`${vehicule.kilometrage ?? 0} km`}
            />
          </View>
        )}

        {activeTab === 'maintenance' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Historique entretiens</Text>
            {maintenances && maintenances.length > 0 ? (
              maintenances.map((m) => (
                <View key={m.IdMaintenance} style={[styles.maintenanceItem, { borderBottomColor: theme.border }]}>
                  <View style={styles.maintenanceHeader}>
                    <View style={[styles.maintenanceIcon, { backgroundColor: theme.warning + '20' }]}>
                      <MaterialCommunityIcons   name="wrench" size={16} color={theme.warning} />
                    </View>
                    <View style={styles.maintenanceInfo}>
                      <Text style={[styles.maintenanceType, { color: theme.text }]}>{m.Type_Enum}</Text>
                      <Text style={[styles.maintenanceDate, { color: theme.textMuted }]}>
                        {new Date(m.Date_maintenance).toLocaleDateString('fr-FR')}
                      </Text>
                    </View>
                    <Text style={[styles.maintenanceCost, { color: theme.success }]}>
                      {m.CoutMaintenance.toLocaleString()} FC
                    </Text>
                  </View>
                  <Text style={[styles.maintenanceDesc, { color: theme.textSecondary }]}>{m.Description}</Text>
                  <Text style={[styles.maintenanceKm, { color: theme.textMuted }]}>
                    <MaterialCommunityIcons name="gauge" size={12} /> {m.Kilometrage.toLocaleString()} km
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucun entretien enregistré</Text>
            )}
          </View>
        )}

        {activeTab === 'alertes' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Alertes maintenance</Text>
            {alertes && alertes.length > 0 ? (
              alertes.map((a) => (
                <View key={a.IdAlertemaintenance} style={[styles.alerteItem, { backgroundColor: theme.error + '10', borderColor: theme.error + '30' }]}>
                  <View style={styles.alerteHeader}>
                    <MaterialCommunityIcons name="alert-circle" size={20} color={theme.error} />
                    <Text style={[styles.alerteType, { color: theme.error }]}>{a.type_alerte}</Text>
                  </View>
                  <Text style={[styles.alerteMessage, { color: theme.textSecondary }]}>{a.message}</Text>
                  <Text style={[styles.alerteSeuil, { color: theme.textMuted }]}>
                    Seuil: {a.seuil_valeur} km
                  </Text>
                  <Text style={[styles.alerteDate, { color: theme.textMuted }]}>
                    {new Date(a.date_alerte).toLocaleDateString('fr-FR')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucune alerte active</Text>
            )}
          </View>
        )}
      </ScrollView>

      {/* Status Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={statusModalVisible}
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Changer le statut</Text>
            {(['disponible', 'en_mission', 'maintenance', 'hors_service'] as StatutVehiculeEnum[]).map((status) => (
              <TouchableOpacity
                key={status}
                style={[styles.statusOption, { borderBottomColor: theme.border }]}
                onPress={() => handleStatusChange(status)}
                disabled={statusMutation.isPending}
              >
                <StatusBadge status={status} />
                {vehicule.statut === status && (
                  <MaterialCommunityIcons name="check" size={20} color={theme.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.cancelButton, { backgroundColor: theme.surfaceVariant }]}
              onPress={() => setStatusModalVisible(false)}
            >
              <Text style={[styles.cancelText, { color: theme.text }]}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const QuickStat = ({ icon, label, value }: { icon: IconName; label: string; value: string }) => {
  const theme = useThemeColors();
  return (
    <View style={styles.quickStat}>
      <MaterialCommunityIcons name={icon} size={16} color={theme.textMuted} />
      <Text style={[styles.quickStatValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.quickStatLabel, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
};

const InfoRow = ({ icon, label, value }: { icon: IconName; label: string; value: string }) => {
  const theme = useThemeColors();
  return (
    <View style={[styles.infoRow, { borderBottomColor: theme.border }]}>
      <MaterialCommunityIcons name={icon} size={18} color={theme.textMuted} />
      <View style={styles.infoContent}>
        <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: theme.text }]}>{value}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { padding: 16 },
  headerCard: { padding: 20, borderRadius: 16, marginBottom: 16, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  typeIcon: { width: 56, height: 56, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  headerInfo: { flex: 1 },
  immatriculation: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  marque: { fontSize: 14 },
  statusButton: { padding: 8, borderRadius: 8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600' },
  quickStats: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  quickStat: { alignItems: 'center' },
  quickStatValue: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  quickStatLabel: { fontSize: 11, marginTop: 2 },
  tabBar: { flexDirection: 'row', marginBottom: 16, borderRadius: 12, overflow: 'hidden' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '500' },
  section: { padding: 16, borderRadius: 16, marginBottom: 16, elevation: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  agenceCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, marginTop: 12 },
  agenceInfo: { marginLeft: 12, flex: 1 },
  agenceLabel: { fontSize: 12, marginBottom: 2 },
  agenceName: { fontSize: 14, fontWeight: '600' },
  chauffeurCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, marginTop: 8 },
  chauffeurInfo: { marginLeft: 12, flex: 1 },
  chauffeurLabel: { fontSize: 12, marginBottom: 2 },
  chauffeurName: { fontSize: 14, fontWeight: '600' },
  maintenanceItem: { paddingVertical: 12, borderBottomWidth: 1 },
  maintenanceHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  maintenanceIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  maintenanceInfo: { flex: 1 },
  maintenanceType: { fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  maintenanceDate: { fontSize: 12, marginTop: 2 },
  maintenanceCost: { fontSize: 14, fontWeight: '700' },
  maintenanceDesc: { fontSize: 13, marginTop: 4 },
  maintenanceKm: { fontSize: 12, marginTop: 4 },
  alerteItem: { padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 8 },
  alerteHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  alerteType: { fontSize: 14, fontWeight: '600', marginLeft: 8 },
  alerteMessage: { fontSize: 13, marginBottom: 4 },
  alerteSeuil: { fontSize: 12 },
  alerteDate: { fontSize: 12, marginTop: 2 },
  emptyTabText: { textAlign: 'center', padding: 30, fontStyle: 'italic' },
  emptyText: { fontSize: 16, marginTop: 16 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  statusOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  cancelButton: { marginTop: 16, padding: 14, borderRadius: 10, alignItems: 'center' },
  cancelText: { fontSize: 16, fontWeight: '600' },
  vehicleType: {
  fontSize: 12,
  marginTop: 4,
  fontWeight: '600',
  letterSpacing: 1,
},

statusActions: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
},

statusActionButton: {
  width: '48%',
  marginBottom: 10,
  borderRadius: 12,
  padding: 12,
  borderWidth: 1,
},
});

export default VehiculeDetailScreen;