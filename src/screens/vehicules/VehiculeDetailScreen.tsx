import VehicleSeats from './VehicleSeats';
import History, { CourseHistory } from '../../components/History';
import type { Maintenance } from '../../types/models';
import { DetailActions } from '../../components/DetailActions';
import FormField from '../../components/forms/FormField';
import ChoiceRow from '../../components/ChoiceRow';
import MaintenanceForm from './MaintenanceForm';
import { Alert } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { can } from '../../navigation/access';
import { useAuthStore } from '../../stores/authStore';
import { Action } from '../users/shared';
// src/screens/vehicules/VehiculeDetailScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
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
  const { vehiculeId, alerts } = route.params as VehiculeStackParamList['VehiculeDetail'];

  const navigation = useNavigation<NativeStackNavigationProp<VehiculeStackParamList>>();
  const manage = useAuthStore(s => can(s.role, 'VehiculeForm'));
  const queryClient = useQueryClient();
  
  //const { vehiculeId } = route.params as { vehiculeId: number };

  const [activeTab, setActiveTab] = useState<'info' | 'seats' | 'maintenance' | 'alertes' | 'courses'>(alerts ? 'alertes' : 'info');
  React.useEffect(() => {
    if (alerts) setActiveTab('alertes');
  }, [alerts, vehiculeId]);
  const [reading, setReading] = useState('');
  const record = useMutation({
    mutationFn: () => vehiculesApi.recordMileage(vehiculeId, Number(reading)),
    onError: e => Alert.alert('Relevé refusé', e.message),
    onSuccess: () => {
      setReading('');
      for (const key of ['vehicule', 'vehicules', 'vehicule-alertes']) void queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  const { data: vehicule, isLoading } = useQuery({
    queryKey: ['vehicule', vehiculeId],
    queryFn: () => vehiculesApi.getById(vehiculeId),
  });



  const { data: alertes, error: alertesError, isLoading: alertesLoading } = useQuery({
    queryKey: ['vehicule-alertes', vehiculeId],
    queryFn: () => vehiculesApi.getAlertes(vehiculeId),
    refetchOnMount: 'always',
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StatutVehiculeEnum }) =>
      vehiculesApi.updateStatus(id, status),
    onError: e => Alert.alert('Statut inchangé', e.message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicule', vehiculeId] });
      queryClient.invalidateQueries({ queryKey: ['vehicules'] });
    },
  });

  const remove = useMutation({
    mutationFn: () => vehiculesApi.delete(vehiculeId),
    onError: e => Alert.alert('Suppression impossible', e.message),
    onSuccess: () => {
      navigation.goBack();
      for (const key of ['vehicules', 'agences', 'abonnements']) void queryClient.invalidateQueries({ queryKey: [key] });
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

  const pending = Number(vehicule.km_estimes ?? 0);
  const actual = Number(vehicule.kilometrage ?? 0);
  const estimated = (actual + pending).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const typeIcons : Record<string, IconName>= {
    taxi: 'taxi',
    bus: 'bus', minibus: 'bus',
    camion: 'truck-delivery',
    moto: 'motorbike',
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={[styles.scrollView, { paddingBottom: 72 }]} keyboardShouldPersistTaps="handled">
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

          <View style={[styles.quickStats,{borderTopColor:theme.border,gap:6}]}>
            <QuickStat
              icon="gauge"
              label={pending ? "Km estimés" : "Km"}
              value={estimated}
            />

            <QuickStat
              icon="account-group"
              label="Places"
              value={String(
                vehicule.capacite?.passagers ?? '—'
              )}
            />

            <QuickStat
              icon="palette"
              label="Couleur"
              value={vehicule.couleur || '-'}
            />
          </View>
        </View>
        {manage && <DetailActions items={[
          { label: 'Modifier', icon: 'pencil-outline', run: () => navigation.navigate('VehiculeForm', { vehicule }) },
          vehicule.statut !== 'en_mission' && { label: 'Supprimer', icon: 'trash-can-outline', danger: true, disabled: remove.isPending,
            run: () => Alert.alert('Supprimer ce véhicule ?', vehicule.immatriculation, [
              { text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate() },
            ]) },
        ]}/>}
        {/* Tabs */}
        <View style={{marginBottom:16,marginHorizontal:0}}>
          <ChoiceRow label="Rubrique" selected={activeTab} select={setActiveTab}
            options={(['info', 'seats', 'maintenance', 'alertes', 'courses'] as const).map(tab=>({value:tab,label:tab === 'info' ? 'Infos' : tab === 'seats' ? 'Sièges' : tab === 'maintenance' ? 'Entretiens' : tab === 'courses' ? 'Courses' : alertes?.length ? 'Alertes (' + alertes.length + ')' : 'Alertes'}))}/>
        </View>

        {activeTab === 'seats' && <VehicleSeats key={vehiculeId} id={vehiculeId} manage={manage}
          capacity={Number(vehicule.capacite?.passagers ?? vehicule.capacite?.globale ?? 0)} plan={vehicule.plan_sieges}/>}
        {activeTab === 'info' && <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Suivi du véhicule</Text>
          <Text style={{ color: theme.textSecondary, marginBottom: 10 }}>{[vehicule.agence?.nom, vehicule.succursale?.nom, vehicule.proprietaire?.nomChauffeur].filter(Boolean).join(' · ')}</Text>
          <Text style={{ color: theme.text, fontWeight: '600' }}>Dernier relevé · {actual.toLocaleString("fr-FR")} km</Text>
          {pending > 0 && <Text style={{ color: theme.primary, marginVertical: 8 }}>Estimation · {estimated} km (+{pending} km de courses confirmées)</Text>}
          {manage && <>
            <FormField label="Relevé réel du compteur (km)" keyboardType="number-pad" value={reading} onChangeText={setReading}
              error={reading && (!/^\d+$/.test(reading) || Number(reading) < actual) ? 'Minimum ' + actual + ' km' : undefined}/>
            {!!reading && <Action label="Valider le relevé" disabled={record.isPending || !/^\d+$/.test(reading) || Number(reading) < actual}
              onPress={() => Alert.alert('Confirmer ' + reading + ' km ?', 'Ce relevé devient la nouvelle référence et remplace l’estimation.', [
                { text: 'Annuler' }, { text: 'Valider', onPress: () => record.mutate() },
              ])}/>}
          </>}
          {manage && vehicule.statut !== 'en_mission' && <View style={{ marginTop: 12 }}>
            <Text style={{ color: theme.textSecondary, marginBottom: 8 }}>Changer le statut</Text>
            <ChoiceRow<StatutVehiculeEnum> label="Statut" selected={vehicule.statut}
              select={v => { if (!statusMutation.isPending && v !== vehicule.statut) handleStatusChange(v); }}
              options={[{ value: 'disponible', label: 'Disponible' }, { value: 'maintenance', label: 'Entretien' }, { value: 'hors_service', label: 'Hors service' }]}/>
          </View>}
        </View>}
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

        {activeTab === 'courses' && <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <CourseHistory url={'/vehicules/' + vehiculeId} params={{ rubrique: 'courses' }} group="courses"/>
        </View>}
        {activeTab === 'maintenance' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            {manage && (vehicule.statut === 'en_mission'
              ? <Text style={{ color: theme.text }}>Saisie disponible après la mission.</Text>
              : <MaintenanceForm vehicle={vehicule} />)}
            <History<Maintenance> title="Historique des entretiens" group="vehicule-maintenances"
              url={'/vehicules/' + vehiculeId + '/maintenances'} identify={m => m.IdMaintenance} render={m => (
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
                      {Number(m.CoutMaintenance).toLocaleString('fr-FR')} FC
                    </Text>
                  </View>
                  {m.depense && <Text style={{ color: theme.textSecondary }}>Dépense n° {m.depense.IdDepense}</Text>}
                  {!!m.prochain_km && <Text style={{ color: theme.text }}>Prochain entretien à {m.prochain_km.toLocaleString('fr-FR')} km</Text>}
                  <Text style={[styles.maintenanceDesc, { color: theme.textSecondary }]}>{m.Description}</Text>
                  <Text style={[styles.maintenanceKm, { color: theme.textMuted }]}>
                    <MaterialCommunityIcons name="gauge" size={12} /> {m.Kilometrage.toLocaleString()} km
                  </Text>
                </View>
              )}/>
          </View>
        )}

        {activeTab === 'alertes' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Documents et entretien</Text>
            {alertesLoading ? <ActivityIndicator /> : alertesError ? <Text style={{ color: theme.error }}>{alertesError.message}</Text> : alertes && alertes.length > 0 ? (
              alertes.map((a) => (
                <View key={a.IdAlertemaintenance} style={[styles.alerteItem, { backgroundColor: theme.error + '10', borderColor: theme.error + '30' }]}>
                  <View style={styles.alerteHeader}>
                    <MaterialCommunityIcons name="alert-circle" size={20} color={theme.error} />
                    <Text style={[styles.alerteType, { color: theme.error }]}>{a.type_alerte}</Text>
                  </View>
                  <Text style={[styles.alerteMessage, { color: theme.textSecondary }]}>{a.message}</Text>
                  {a.seuil_valeur != null && <Text style={[styles.alerteSeuil, { color: theme.textMuted }]}>
                    Seuil · {Number(a.seuil_valeur).toLocaleString("fr-FR")} km
                  </Text>}
                  <Text style={[styles.alerteDate, { color: theme.textMuted }]}>
                    {a.date_alerte ? new Date(a.date_alerte).toLocaleDateString('fr-FR') : 'Rappel automatique'}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucune alerte active</Text>
            )}
          </View>
        )}
      </ScrollView>

    </View>
  );
};

const QuickStat = ({ icon, label, value }: { icon: IconName; label: string; value: string }) => {
  const theme = useThemeColors();
  return (
    <View style={[styles.quickStat,{backgroundColor:theme.background,borderRadius:12,paddingVertical:10,flex:1}]}>
      <MaterialCommunityIcons name={icon} size={16} color={theme.primary} />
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
  headerCard: { padding: 16, borderRadius: 22, marginBottom: 16, elevation: 2 },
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
  section: { padding: 16, borderRadius: 18, marginBottom: 16, elevation: 1 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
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
  statusOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  cancelButton: { marginTop: 16, padding: 14, borderRadius: 10, alignItems: 'center' },
  cancelText: { fontSize: 16, fontWeight: '600' },
  vehicleType: {
  fontSize: 12,
  marginTop: 4,
  fontWeight: '600',
  letterSpacing: 1,
},

});

export default VehiculeDetailScreen;