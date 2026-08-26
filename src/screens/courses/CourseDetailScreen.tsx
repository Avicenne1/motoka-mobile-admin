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
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useThemeColors } from '../../stores/themeStore';
import { coursesApi } from '../../api/courses';
import { chauffeursApi } from '../../api/chauffeurs';
import { vehiculesApi } from '../../api/vehicules';
import { CourseDetail, StatutCourseEnum, Chauffeur, Vehicule, VehiculeRead, ChauffeurUser } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const StatusBadge = ({ status }: { status: StatutCourseEnum }) => {
  const theme = useThemeColors();
  const config = {
    en_attente: { color: theme.warning, label: 'En attente' },
    en_cours: { color: theme.info, label: 'En cours' },
    termine: { color: theme.success, label: 'Terminée' },
    annulee: { color: theme.error, label: 'Annulée' },
  };
  const c = config[status];
  return (
    <View style={[styles.statusBadge, { backgroundColor: c.color + '20' }]}>
      <View style={[styles.statusDot, { backgroundColor: c.color }]} />
      <Text style={[styles.statusText, { color: c.color }]}>{c.label}</Text>
    </View>
  );
};

const CourseDetailScreen = () => {
  const theme = useThemeColors();
  const route = useRoute();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { courseId } = route.params as { courseId: number };

  const [activeTab, setActiveTab] = useState<'details' | 'colis' | 'paiement'>('details');
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [assignType, setAssignType] = useState<'chauffeur' | 'vehicule' | null>(null);

  const { data: course, isLoading } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.getById(courseId),
  });

  const { data: chauffeursDisponibles } = useQuery({
    queryKey: ['chauffeurs-dispo'],
    queryFn: () => chauffeursApi.getAll(1),
    enabled: assignModalVisible && assignType === 'chauffeur',
  });

  const { data: vehiculesDisponibles } = useQuery({
    queryKey: ['vehicules-dispo'],
    queryFn: () => vehiculesApi.getDisponibles(),
    enabled: assignModalVisible && assignType === 'vehicule',
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StatutCourseEnum }) =>
      coursesApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setStatusModalVisible(false);
    },
  });

  const assignChauffeurMutation = useMutation({
    mutationFn: ({ courseId, chauffeurId }: { courseId: number; chauffeurId: number }) =>
      coursesApi.assignChauffeur(courseId, chauffeurId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      setAssignModalVisible(false);
    },
  });

  const assignVehiculeMutation = useMutation({
    mutationFn: ({ courseId, vehiculeId }: { courseId: number; vehiculeId: number }) =>
      coursesApi.assignVehicule(courseId, vehiculeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      setAssignModalVisible(false);
    },
  });

  const handleStatusChange = (status: StatutCourseEnum) => {
    statusMutation.mutate({ id: courseId, status });
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!course) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialCommunityIcons name="routes" size={64} color={theme.textMuted} />
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Course non trouvée</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Header Card */}
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
          <View style={styles.headerTop}>
            <View style={[styles.routeIcon, { backgroundColor: theme.primary + '20' }]}>
              <MaterialCommunityIcons name="map-marker-path" size={28} color={theme.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.courseName, { color: theme.text }]} numberOfLines={1}>
                {course.nomCourse}
              </Text>
              <Text style={[styles.courseId, { color: theme.textMuted }]}>
                Course #{course.Idcource}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.statusButton, { backgroundColor: theme.surfaceVariant }]}
              onPress={() => setStatusModalVisible(true)}
            >
              <StatusBadge status={course.statut_enum} />
            </TouchableOpacity>
          </View>

          <View style={styles.routeInfo}>
            <View style={styles.routePoint}>
              <View style={[styles.routeDot, { backgroundColor: theme.success }]} />
              <View style={styles.routeContent}>
                <Text style={[styles.routeLabel, { color: theme.textSecondary }]}>Départ</Text>
                <Text style={[styles.routeValue, { color: theme.text }]}>{course.AdresseDepart || 'Non défini'}</Text>
              </View>
            </View>
            <View style={[styles.routeLine, { backgroundColor: theme.border }]} />
            <View style={styles.routePoint}>
              <View style={[styles.routeDot, { backgroundColor: theme.error }]} />
              <View style={styles.routeContent}>
                <Text style={[styles.routeLabel, { color: theme.textSecondary }]}>Arrivée</Text>
                <Text style={[styles.routeValue, { color: theme.text }]}>{course.AdresseArrive || 'Non défini'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.quickStats}>
            <QuickStat icon="map-marker-distance" label="Distance" value={`${course.Distance_Km || 'N/A'} km`} />
            <QuickStat icon="cash" label="Prix estimé" value={`${course.PrixEstime?.toLocaleString() || 'N/A'} FCFA`} />
            <QuickStat icon="cash-check" label="Prix réel" value={`${course.PrixReel?.toLocaleString() || 'N/A'} FCFA`} />
          </View>
        </View>

        {/* Assignation Cards */}
        <View style={styles.assignSection}>
          <TouchableOpacity
            style={[styles.assignCard, { backgroundColor: theme.surface }]}
            onPress={() => { setAssignType('chauffeur'); setAssignModalVisible(true); }}
          >
            <View style={styles.assignLeft}>
              <MaterialCommunityIcons name="account" size={24} color={course.chauffeur ? theme.success : theme.warning} />
              <View style={styles.assignInfo}>
                <Text style={[styles.assignLabel, { color: theme.textSecondary }]}>Chauffeur</Text>
                <Text style={[styles.assignValue, { color: theme.text }]}>
                  {course.chauffeur ? course.chauffeur.nomChauffeur : 'Non assigné'}
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={theme.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.assignCard, { backgroundColor: theme.surface }]}
            onPress={() => { setAssignType('vehicule'); setAssignModalVisible(true); }}
          >
            <View style={styles.assignLeft}>
              <MaterialCommunityIcons name="truck" size={24} color={course.vehicule ? theme.success : theme.warning} />
              <View style={styles.assignInfo}>
                <Text style={[styles.assignLabel, { color: theme.textSecondary }]}>Véhicule</Text>
                <Text style={[styles.assignValue, { color: theme.text }]}>
                  {course.vehicule ? course.vehicule.immatriculation : 'Non assigné'}
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={theme.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={[styles.tabBar, { backgroundColor: theme.surface }]}>
          {(['details', 'colis', 'paiement'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && { borderBottomWidth: 2, borderBottomColor: theme.primary }]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, { color: activeTab === tab ? theme.primary : theme.textSecondary }]}>
                {tab === 'details' ? 'Détails' : tab === 'colis' ? 'Colis' : 'Paiement'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        {activeTab === 'details' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Informations client</Text>
            {course.client ? (
              <View style={styles.clientCard}>
                <View style={[styles.clientAvatar, { backgroundColor: theme.primary }]}>
                  <Text style={styles.clientAvatarText}>{course.client.nomClient.charAt(0)}</Text>
                </View>
                <View style={styles.clientInfo}>
                  <Text style={[styles.clientName, { color: theme.text }]}>{course.client.nomClient}</Text>
                  <Text style={[styles.clientPhone, { color: theme.textSecondary }]}>
                    <MaterialCommunityIcons name="phone" size={12} /> {course.client.telephoneClient || 'N/A'}
                  </Text>
                  <Text style={[styles.clientAddress, { color: theme.textMuted }]}>
                    <MaterialCommunityIcons name="map-marker" size={12} /> {course.client.ville || 'N/A'}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucun client associé</Text>
            )}

            <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>Coordonnées GPS</Text>
            <InfoRow icon="latitude" label="Latitude départ" value={String(course.LatitudeDepart || 'N/A')} />
            <InfoRow icon="longitude" label="Longitude départ" value={String(course.LongitudeDepart || 'N/A')} />
            <InfoRow icon="latitude" label="Latitude arrivée" value={String(course.LatitudeArrivee || 'N/A')} />
            <InfoRow icon="longitude" label="Longitude arrivée" value={String(course.LongitudeArrive || 'N/A')} />
          </View>
        )}

        {activeTab === 'colis' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Colis transportés</Text>
            {course.colis && course.colis.length > 0 ? (
              course.colis.map((colis) => (
                <View key={colis.Idcolis} style={[styles.colisItem, { borderBottomColor: theme.border }]}>
                  <View style={styles.colisHeader}>
                    <View style={[styles.colisIcon, { backgroundColor: theme.info + '20' }]}>
                      <MaterialCommunityIcons name="package-variant" size={20} color={theme.info} />
                    </View>
                    <View style={styles.colisInfo}>
                      <Text style={[styles.colisCode, { color: theme.text }]}>{colis.CodeColis}</Text>
                      <Text style={[styles.colisStatus, { color: theme.textSecondary }]}>{colis.statut_enum}</Text>
                    </View>
                  </View>
                  <View style={styles.colisDetails}>
                    <Text style={[styles.colisExp, { color: theme.textSecondary }]}>
                      <MaterialCommunityIcons name="account-arrow-left" size={12} /> {colis.nomExpediteur}
                    </Text>
                    <Text style={[styles.colisDest, { color: theme.textSecondary }]}>
                      <MaterialCommunityIcons name="account-arrow-right" size={12} /> {colis.nomDestinateur}
                    </Text>
                    <Text style={[styles.colisPoids, { color: theme.textMuted }]}>
                      <MaterialCommunityIcons name="weight" size={12} /> {colis.Poids || 'N/A'} kg
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucun colis associé</Text>
            )}
          </View>
        )}

        {activeTab === 'paiement' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Transactions financières</Text>
            {course.transactions && course.transactions.length > 0 ? (
              course.transactions.map((tx) => (
                <View key={tx.IdTransactionFinance} style={[styles.transactionItem, { backgroundColor: theme.success + '10' }]}>
                  <View style={styles.transactionHeader}>
                    <MaterialCommunityIcons name="cash" size={20} color={theme.success} />
                    <View style={styles.transactionInfo}>
                      <Text style={[styles.transactionAmount, { color: theme.success }]}>
                        +{tx.montant.toLocaleString()} FCFA
                      </Text>
                      <Text style={[styles.transactionType, { color: theme.textSecondary }]}>
                        {tx.Type_Transaction_Enum ?? 'N/A'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.transactionMode, { color: theme.textMuted }]}>
                    <MaterialCommunityIcons name="credit-card" size={12} /> {tx.mode_paiement_Enum}
                  </Text>
                  <Text style={[styles.transactionDate, { color: theme.textMuted }]}>
                    {new Date(tx.Date_Paiement).toLocaleDateString('fr-FR')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucune transaction</Text>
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
            {(['en_attente', 'en_cours', 'termine', 'annulee'] as StatutCourseEnum[]).map((status) => (
              <TouchableOpacity
                key={status}
                style={[styles.statusOption, { borderBottomColor: theme.border }]}
                onPress={() => handleStatusChange(status)}
                disabled={statusMutation.isPending}
              >
                <StatusBadge status={status} />
                {course.statut_enum === status && <MaterialCommunityIcons name="check" size={20} color={theme.primary} />}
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

      {/* Assign Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={assignModalVisible}
        onRequestClose={() => setAssignModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Assigner {assignType === 'chauffeur' ? 'un chauffeur' : 'un véhicule'}
              </Text>
              <TouchableOpacity onPress={() => setAssignModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            {assignType === 'chauffeur' && chauffeursDisponibles?.data ? (
              chauffeursDisponibles.data.map((user: ChauffeurUser) => {
                const chauffeur = user.chauffeur;
                if (!chauffeur) return null; // si pas de chauffeur lié

                return (
                  <TouchableOpacity
                    key={chauffeur.Idchauffeur}
                    style={[styles.assignOption, { borderBottomColor: theme.border }]}
                    onPress={() => assignChauffeurMutation.mutate({ courseId, chauffeurId: chauffeur.Idchauffeur })}
                    disabled={assignChauffeurMutation.isPending}
                  >
                    <View style={[styles.assignOptionAvatar, { backgroundColor: theme.primary }]}>
                      <Text style={styles.assignOptionAvatarText}>{chauffeur.nomChauffeur.charAt(0)}</Text>
                    </View>
                    <View style={styles.assignOptionInfo}>
                      <Text style={[styles.assignOptionName, { color: theme.text }]}>{chauffeur.nomChauffeur}</Text>
                      <Text style={[styles.assignOptionMeta, { color: theme.textSecondary }]}>
                        {chauffeur.telephone} • {chauffeur.statut_Enum}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : assignType === 'vehicule' && vehiculesDisponibles ? (
              vehiculesDisponibles.map((vehicule: VehiculeRead) => (
                <TouchableOpacity
                  key={vehicule.Idvehicule}
                  style={[styles.assignOption, { borderBottomColor: theme.border }]}
                  onPress={() => assignVehiculeMutation.mutate({ courseId, vehiculeId: vehicule.Idvehicule })}
                  disabled={assignVehiculeMutation.isPending}
                >
                  <View style={[styles.assignOptionIcon, { backgroundColor: theme.primary + '20' }]}>
                    <MaterialCommunityIcons name="truck" size={20} color={theme.primary} />
                  </View>
                  <View style={styles.assignOptionInfo}>
                    <Text style={[styles.assignOptionName, { color: theme.text }]}>{vehicule.immatriculation}</Text>
                    <Text style={[styles.assignOptionMeta, { color: theme.textSecondary }]}>
                      {vehicule.marque} {vehicule.modele} • {vehicule.TypeVehicule}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 20 }} />
            )}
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
  routeIcon: { width: 56, height: 56, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  headerInfo: { flex: 1 },
  courseName: { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  courseId: { fontSize: 13 },
  statusButton: { padding: 8, borderRadius: 8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600' },
  routeInfo: { marginBottom: 16 },
  routePoint: { flexDirection: 'row', alignItems: 'center' },
  routeDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  routeContent: { flex: 1 },
  routeLabel: { fontSize: 11, marginBottom: 2 },
  routeValue: { fontSize: 14, fontWeight: '500' },
  routeLine: { width: 2, height: 24, marginLeft: 5, marginVertical: 4 },
  quickStats: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  quickStat: { alignItems: 'center' },
  quickStatValue: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  quickStatLabel: { fontSize: 11, marginTop: 2 },
  assignSection: { gap: 10, marginBottom: 16 },
  assignCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 12, elevation: 1 },
  assignLeft: { flexDirection: 'row', alignItems: 'center' },
  assignInfo: { marginLeft: 12 },
  assignLabel: { fontSize: 12, marginBottom: 2 },
  assignValue: { fontSize: 14, fontWeight: '600' },
  tabBar: { flexDirection: 'row', marginBottom: 16, borderRadius: 12, overflow: 'hidden' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '500' },
  section: { padding: 16, borderRadius: 16, marginBottom: 16, elevation: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  clientCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, backgroundColor: '#F1F5F9' },
  clientAvatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  clientAvatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  clientInfo: { flex: 1 },
  clientName: { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  clientPhone: { fontSize: 12, marginBottom: 2 },
  clientAddress: { fontSize: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  colisItem: { paddingVertical: 12, borderBottomWidth: 1 },
  colisHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  colisIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  colisInfo: { flex: 1 },
  colisCode: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  colisStatus: { fontSize: 12 },
  colisDetails: { marginLeft: 52 },
  colisExp: { fontSize: 12, marginBottom: 2 },
  colisDest: { fontSize: 12, marginBottom: 2 },
  colisPoids: { fontSize: 12 },
  transactionItem: { padding: 12, borderRadius: 10, marginBottom: 8 },
  transactionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  transactionInfo: { marginLeft: 12, flex: 1 },
  transactionAmount: { fontSize: 16, fontWeight: 'bold' },
  transactionType: { fontSize: 12, marginTop: 2 },
  transactionMode: { fontSize: 12, marginTop: 4 },
  transactionDate: { fontSize: 12, marginTop: 2 },
  emptyTabText: { textAlign: 'center', padding: 30, fontStyle: 'italic' },
  emptyText: { fontSize: 16, marginTop: 16 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: 'bold' },
  statusOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  cancelButton: { marginTop: 16, padding: 14, borderRadius: 10, alignItems: 'center' },
  cancelText: { fontSize: 16, fontWeight: '600' },
  assignOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  assignOptionAvatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  assignOptionAvatarText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  assignOptionIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  assignOptionInfo: { flex: 1 },
  assignOptionName: { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  assignOptionMeta: { fontSize: 12 },
});

export default CourseDetailScreen;