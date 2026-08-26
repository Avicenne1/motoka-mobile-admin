import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useThemeColors } from '../../stores/themeStore';
import { chauffeursApi } from '../../api/chauffeurs';
import { ChauffeurDetail, StatutChauffeurEnum, Chauffeur } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChauffeurStackParamList } from '../../navigation/AppNavigator';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const StatusBadge = ({ status }: { status: StatutChauffeurEnum }) => {
  const theme = useThemeColors();
  const config = {
    dispo: { color: theme.success, label: 'Disponible' },
    en_course: { color: theme.info, label: 'En course' },
    conge: { color: theme.warning, label: 'En congé' },
    suspendu: { color: theme.error, label: 'Suspendu' },
  };
  const c = config[status];
  return (
    <View style={[styles.statusBadge, { backgroundColor: c.color + '20' }]}>
      <View style={[styles.statusDot, { backgroundColor: c.color }]} />
      <Text style={[styles.statusText, { color: c.color }]}>{c.label}</Text>
    </View>
  );
};

const KpiCard = ({ icon, value, label, color }: { icon: IconName; value: string; label: string; color: string }) => {
  const theme = useThemeColors();
  return (
    <View style={[styles.kpiCard, { backgroundColor: theme.surfaceVariant }]}>
      <View style={[styles.kpiIcon, { backgroundColor: color + '20' }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.kpiValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
};

const ChauffeurDetailScreen = () => {
  const theme = useThemeColors();
  const route = useRoute();
  const navigation = useNavigation<NativeStackNavigationProp<ChauffeurStackParamList>>();
  const queryClient = useQueryClient();
  const { chauffeurId } = route.params as { chauffeurId: number };

  const [activeTab, setActiveTab] = useState<'profil' | 'courses' | 'salaires'>('profil');
  const [statusModalVisible, setStatusModalVisible] = useState(false);

  const { data: chauffeurData, isLoading, error } = useQuery({
    queryKey: ['chauffeur', chauffeurId],
    queryFn: () => chauffeursApi.getById(chauffeurId),
  });

  const { data: salaires } = useQuery({
    queryKey: ['chauffeur-salaires', chauffeurId],
    queryFn: () => chauffeursApi.getSalaires(chauffeurId),
    enabled: activeTab === 'salaires',
  });

  const { data: courses } = useQuery({
    queryKey: ['chauffeur-courses', chauffeurId],
    queryFn: () => chauffeursApi.getCourses(chauffeurId),
    enabled: activeTab === 'courses',
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StatutChauffeurEnum }) =>
      chauffeursApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chauffeur', chauffeurId] });
      queryClient.invalidateQueries({ queryKey: ['chauffeurs'] });
      setStatusModalVisible(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => chauffeursApi.delete(chauffeurId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chauffeurs'] });
      navigation.goBack();
    },
  });

  const handleStatusChange = (status: StatutChauffeurEnum) => {
    statusMutation.mutate({ id: chauffeurId, status });
  };

  const handleDelete = () => {
    Alert.alert(
      'Supprimer le chauffeur',
      'Cette action est irréversible. Voulez-vous continuer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => deleteMutation.mutate(),
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <MaterialCommunityIcons name="alert-circle" size={64} color={theme.error} />
        <Text style={[styles.emptyText, { color: theme.error, marginTop: 16 }]}>
          Erreur de chargement
        </Text>
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          {error.message}
        </Text>
      </View>
    );
  }

  // Le backend renvoie soit:
  // 1. Un objet avec user + chauffeur (profil complété)
  // 2. Un objet avec user seul (profil non complété)
  const user = chauffeurData
  const profil = chauffeurData?.chauffeur;
  const profilComplete = !!profil;

  // Écran profil incomplet
  if (!profilComplete) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ScrollView contentContainerStyle={{ padding: 20, alignItems: 'center' }}>
          <View style={[styles.incompleteCard, { backgroundColor: theme.surface }]}>
            <MaterialCommunityIcons name="account-alert" size={64} color={theme.warning} />
            
            <Text style={[styles.incompleteTitle, { color: theme.text }]}>
              Profil incomplet
            </Text>
            
            <Text style={[styles.incompleteDesc, { color: theme.textSecondary }]}>
              Ce chauffeur possède un compte utilisateur mais n'a pas encore complété son profil professionnel.
            </Text>

            <View style={[styles.userInfoBox, { backgroundColor: theme.surfaceVariant }]}>
              <InfoRow icon="account" label="Nom" value={user?.name || 'N/A'} />
              <InfoRow icon="email" label="Email" value={user?.email || 'N/A'} />
              <InfoRow icon="phone" label="Téléphone" value={user?.telephone || 'N/A'} />
              <InfoRow icon="shield-account" label="Rôle" value={user?.role_enum || 'N/A'} />
            </View>

            <TouchableOpacity
              style={[styles.completeButton, { backgroundColor: theme.primary }]}
              onPress={() =>{
                console.log('Compléter profil', user?.id)
                //navigation.navigate('ChauffeurForm', {userId: user?.id
              }}
            >
              <MaterialCommunityIcons name="account-edit" size={20} color="#fff" />
              <Text style={styles.completeButtonText}>Compléter le profil</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Profile Header */}
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
          <View style={styles.headerTop}>
            <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
              <Text style={styles.avatarText}>
                {user?.name?.charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.chauffeurName, { color: theme.text }]}>
                {user?.name || 'Nom inconnu'}
              </Text>
              <Text style={[styles.chauffeurPhone, { color: theme.textSecondary }]}>
                <MaterialCommunityIcons name="phone" size={12} /> {user?.telephone || 'N/A'}
              </Text>
              <Text style={[styles.chauffeurEmail, { color: theme.textMuted }]}>
                <MaterialCommunityIcons name="email" size={12} /> {user?.email || 'N/A'}
              </Text>
              <Text style={[styles.chauffeurAddress, { color: theme.textMuted }]}>
                <MaterialCommunityIcons name="map-marker" size={12} /> {profil?.adresse || 'N/A'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.statusButton, { backgroundColor: theme.surfaceVariant }]}
              onPress={() => setStatusModalVisible(true)}
            >
              <StatusBadge status={profil.statut_Enum} />
            </TouchableOpacity>
          </View>

          {/* KPI Grid */}
          <View style={styles.kpiGrid}>
            <KpiCard icon="routes" value={String(profil.NbreCourse || 0)} label="Courses" color={theme.primary} />
            <KpiCard icon="star" value={String(profil.NoteMoyenne || 'N/A')} label="Note" color={theme.warning} />
            <KpiCard icon="cash" value={`${(profil.revenu || 0).toLocaleString()} FCFA`} label="Revenus" color={theme.success} />
            <KpiCard icon="percent" value={`${profil.commission || 0}%`} label="Commission" color={theme.info} />
          </View>
        </View>

        {/* Agence Info
        {profil?.agence && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              <MaterialCommunityIcons name="office-building" size={16} color={theme.primary} /> Agence
            </Text>
            <View style={[styles.agenceCard, { backgroundColor: theme.surfaceVariant }]}>
              <View style={[styles.agenceIcon, { backgroundColor: theme.primary + '20' }]}>
                <MaterialCommunityIcons name="office-building" size={20} color={theme.primary} />
              </View>
              <View style={styles.agenceInfo}>
                <Text style={[styles.agenceName, { color: theme.text }]}>{profil.agence.nom}</Text>
                <Text style={[styles.agenceEmail, { color: theme.textSecondary }]}>{profil.agence.email}</Text>
              </View>
            </View>
          </View>
        )}
         */}
        {/* Tabs */}
        <View style={[styles.tabBar, { backgroundColor: theme.surface }]}>
          {(['profil', 'courses', 'salaires'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && { borderBottomWidth: 2, borderBottomColor: theme.primary }]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, { color: activeTab === tab ? theme.primary : theme.textSecondary }]}>
                {tab === 'profil' ? 'Profil' : tab === 'courses' ? 'Courses' : 'Salaires'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Actions */}
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="cog" size={18} color={theme.primary} /> Actions
          </Text>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.primary + '20' }]}
              onPress={() => navigation.navigate('ChauffeurForm', { chauffeur: chauffeurData })}
            >
              <MaterialCommunityIcons name="pencil" size={24} color={theme.primary} />
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Modifier</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.error + '20' }]}
              onPress={handleDelete}
            >
              <MaterialCommunityIcons name="delete" size={24} color={theme.error} />
              <Text style={[styles.actionLabel, { color: theme.error }]}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tab Content */}
        {activeTab === 'profil' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Informations professionnelles</Text>
            <InfoRow icon="card-account-details" label="Numéro permis" value={profil.numeroPermis || 'N/A'} />
            <InfoRow icon="calendar-check" label="Date validité permis" value={profil.DateValidite ? new Date(profil.DateValidite).toLocaleDateString('fr-FR') : 'N/A'} />
            <InfoRow icon="calendar" label="Date d'embauche" value={profil.DateEmbauche ? new Date(profil.DateEmbauche).toLocaleDateString('fr-FR') : 'N/A'} />
            <InfoRow icon="cash" label="Salaire base" value={profil.salaireBase ? `${profil.salaireBase.toLocaleString()} FCFA` : 'N/A'} />
            <InfoRow icon="percent" label="Commission" value={`${profil.commission || 0}%`} />

            <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>Documents</Text>
            <TouchableOpacity style={[styles.docButton, { backgroundColor: theme.primary + '15' }]}>
              <MaterialCommunityIcons name="file-document" size={20} color={theme.primary} />
              <Text style={[styles.docText, { color: theme.primary }]}>Voir le permis de conduire</Text>
            </TouchableOpacity>
            {profil.Url_Permis && (
              <TouchableOpacity style={[styles.docButton, { backgroundColor: theme.info + '15' }]}>
                <MaterialCommunityIcons name="camera" size={20} color={theme.info} />
                <Text style={[styles.docText, { color: theme.info }]}>Voir la photo</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {activeTab === 'courses' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Historique des courses</Text>
            {courses && courses.length > 0 ? (
              courses.map((course) => (
                <TouchableOpacity
                  key={course.Idcource}
                  style={[styles.courseItem, { borderBottomColor: theme.border }]}
                  onPress={() => {
              
                    // Navigation vers CourseDetail si dans le même stack, sinon alert
                   // try {
                   //   navigation.navigate('CourseDetail', { courseId: course.Idcource });
                   // } catch {
                      // Si pas dans le même stack, afficher un résumé
                  //  }
                  }}
                >
                  <View style={styles.courseHeader}>
                    <View style={[styles.courseIcon, { backgroundColor: theme.primary + '20' }]}>
                      <MaterialCommunityIcons name="map-marker-path" size={16} color={theme.primary} />
                    </View>
                    <View style={styles.courseInfo}>
                      <Text style={[styles.courseName, { color: theme.text }]} numberOfLines={1}>{course.nomCourse}</Text>
                      <Text style={[styles.courseDate, { color: theme.textMuted }]}>
                        {new Date(course.created_at).toLocaleDateString('fr-FR')}
                      </Text>
                    </View>
                    <Text style={[styles.coursePrice, { color: theme.success }]}>
                      {course.PrixReel?.toLocaleString() || 'N/A'} FC
                    </Text>
                  </View>
                  <View style={styles.courseStatus}>
                    <View style={[styles.statusDot, { backgroundColor: 
                      course.statut_enum === 'termine' ? theme.success : 
                      course.statut_enum === 'en_cours' ? theme.info : theme.warning 
                    }]} />
                    <Text style={[styles.courseStatusText, { color: theme.textSecondary }]}>{course.statut_enum}</Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucune course enregistrée</Text>
            )}
          </View>
        )}

        {activeTab === 'salaires' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Historique des salaires</Text>
            {salaires && salaires.length > 0 ? (
              salaires.map((salaire) => (
                <View key={salaire.IdSalaireChauffeur} style={[styles.salaireItem, { backgroundColor: salaire.Statut_Salaire_ENUM === 'paye' ? theme.success + '10' : theme.warning + '10' }]}>
                  <View style={styles.salaireHeader}>
                    <View style={[styles.salaireIcon, { backgroundColor: salaire.Statut_Salaire_ENUM === 'paye' ? theme.success + '20' : theme.warning + '20' }]}>
                      <MaterialCommunityIcons name="cash" size={20} color={salaire.Statut_Salaire_ENUM === 'paye' ? theme.success : theme.warning} />
                    </View>
                    <View style={styles.salaireInfo}>
                      <Text style={[styles.salaireMois, { color: theme.text }]}>
                        {salaire.Mois}/{salaire.Annee}
                      </Text>
                      <Text style={[styles.salaireStatut, { color: salaire.Statut_Salaire_ENUM === 'paye' ? theme.success : theme.warning }]}>
                        {salaire.Statut_Salaire_ENUM === 'paye' ? 'Payé' : 'En attente'}
                      </Text>
                    </View>
                    <Text style={[styles.salaireTotal, { color: theme.text }]}>
                      {salaire.Montant_total?.toLocaleString() || '0'} FCFA
                    </Text>
                  </View>
                  <View style={styles.salaireDetails}>
                    <Text style={[styles.salaireDetail, { color: theme.textSecondary }]}>
                      <MaterialCommunityIcons name="cash" size={12} /> Base: {salaire.Montant_base?.toLocaleString() || '0'} FCFA
                    </Text>
                    <Text style={[styles.salaireDetail, { color: theme.textSecondary }]}>
                      <MaterialCommunityIcons name="plus-circle" size={12} /> Commission: {salaire.Commission?.toLocaleString() || '0'} FCFA
                    </Text>
                    <Text style={[styles.salaireDetail, { color: theme.textSecondary }]}>
                      <MaterialCommunityIcons name="gift" size={12} /> Primes: {salaire.Primes?.toLocaleString() || '0'} FCFA
                    </Text>
                    <Text style={[styles.salaireDetail, { color: theme.textSecondary }]}>
                      <MaterialCommunityIcons name="minus-circle" size={12} /> Déduction: {salaire.Deduction?.toLocaleString() || '0'} FCFA
                    </Text>
                    <Text style={[styles.salaireDetail, { color: theme.textMuted }]}>
                      <MaterialCommunityIcons name="routes" size={12} /> {salaire.nbre_courses || 0} courses • Revenu: {salaire.revenu_course?.toLocaleString() || '0'} FCFA
                    </Text>
                    {salaire.Date_paiement && (
                      <Text style={[styles.salaireDetail, { color: theme.textMuted }]}>
                        <MaterialCommunityIcons name="calendar-check" size={12} /> Payé le {new Date(salaire.Date_paiement).toLocaleDateString('fr-FR')}
                      </Text>
                    )}
                  </View>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucun salaire enregistré</Text>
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
            {(['dispo', 'en_course', 'conge', 'suspendu'] as StatutChauffeurEnum[]).map((status) => (
              <TouchableOpacity
                key={status}
                style={[styles.statusOption, { borderBottomColor: theme.border }]}
                onPress={() => handleStatusChange(status)}
                disabled={statusMutation.isPending}
              >
                <StatusBadge status={status} />
                {profil?.statut_Enum === status && <MaterialCommunityIcons name="check" size={20} color={theme.primary} />}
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
  scrollView: { flex: 1 },
  headerCard: { padding: 20, borderRadius: 16, margin: 16, marginBottom: 16, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  headerInfo: { flex: 1 },
  chauffeurName: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  chauffeurPhone: { fontSize: 13, marginBottom: 2 },
  chauffeurEmail: { fontSize: 12, marginBottom: 2 },
  chauffeurAddress: { fontSize: 12 },
  statusButton: { padding: 8, borderRadius: 8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  kpiCard: { width: '48%', padding: 12, borderRadius: 12, marginBottom: 10, alignItems: 'center' },
  kpiIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  kpiValue: { fontSize: 16, fontWeight: 'bold', marginBottom: 2 },
  kpiLabel: { fontSize: 11 },
  section: { padding: 16, borderRadius: 16, margin: 16, marginBottom: 16, elevation: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  agenceCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10 },
  agenceIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  agenceInfo: { flex: 1 },
  agenceName: { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  agenceEmail: { fontSize: 12 },
  tabBar: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 16, borderRadius: 12, overflow: 'hidden' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '500' },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  docButton: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, marginBottom: 8 },
  docText: { fontSize: 14, marginLeft: 10, fontWeight: '500' },
  courseItem: { paddingVertical: 12, borderBottomWidth: 1 },
  courseHeader: { flexDirection: 'row', alignItems: 'center' },
  courseIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  courseInfo: { flex: 1 },
  courseName: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  courseDate: { fontSize: 11 },
  coursePrice: { fontSize: 14, fontWeight: '700' },
  courseStatus: { flexDirection: 'row', alignItems: 'center', marginTop: 6, marginLeft: 42 },
  courseStatusText: { fontSize: 12, marginLeft: 6 },
  salaireItem: { padding: 12, borderRadius: 10, marginBottom: 8 },
  salaireHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  salaireIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  salaireInfo: { flex: 1 },
  salaireMois: { fontSize: 14, fontWeight: '600' },
  salaireStatut: { fontSize: 12, marginTop: 2 },
  salaireTotal: { fontSize: 16, fontWeight: 'bold' },
  salaireDetails: { marginLeft: 46 },
  salaireDetail: { fontSize: 12, marginBottom: 2 },
  emptyTabText: { textAlign: 'center', padding: 30, fontStyle: 'italic' },
  emptyText: { fontSize: 16, marginTop: 16 },
  // Styles actions
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  actionButton: { flex: 1, alignItems: 'center', padding: 16, borderRadius: 12 },
  actionLabel: { fontSize: 12, fontWeight: '600', marginTop: 8 },
  // Styles profil incomplet
  incompleteCard: { 
    width: '100%', 
    padding: 24, 
    borderRadius: 20, 
    alignItems: 'center', 
    elevation: 2 
  },
  incompleteTitle: { fontSize: 22, fontWeight: 'bold', marginTop: 16 },
  incompleteDesc: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  userInfoBox: { 
    width: '100%', 
    padding: 16, 
    borderRadius: 12, 
    marginTop: 20, 
    marginBottom: 20 
  },
  completeButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 24, 
    paddingVertical: 14, 
    borderRadius: 12, 
    elevation: 2 
  },
  completeButtonText: { color: '#fff', fontSize: 16, fontWeight: '600', marginLeft: 10 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  statusOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  cancelButton: { marginTop: 16, padding: 14, borderRadius: 10, alignItems: 'center' },
  cancelText: { fontSize: 16, fontWeight: '600' },
});

export default ChauffeurDetailScreen;