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
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { useThemeColors } from '../../stores/themeStore';
import { agencesApi } from '../../api/agences';
import { AgenceDetail, CreateAdminAgenceRequest, PlanEnum } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AgenceStackParamList } from '../../navigation/AppNavigator';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];


const PlanBadge = ({ plan }: { plan: PlanEnum }) => {
  const theme = useThemeColors();
  const planConfig = {
    starter: { color: '#F59E0B', bg: '#FEF3C7', label: 'Starter' },
    business: { color: '#3B82F6', bg: '#DBEAFE', label: 'Business' },
    enterprise: { color: '#8B5CF6', bg: '#EDE9FE', label: 'Enterprise' },
  };
  const config = planConfig[plan];

  return (
    <View style={[styles.planBadge, { backgroundColor: config.bg }]}>
      <Text style={[styles.planText, { color: config.color }]}>
        {config.label}
      </Text>
    </View>
  );
};

const StatRow = ({ icon, label, value, color }: { icon: IconName; label: string; value: string; color: string }) => {
  const theme = useThemeColors();
  return (
    <View style={[styles.statRow, { backgroundColor: theme.surfaceVariant }]}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <View style={styles.statContent}>
        <Text style={[styles.statValue, { color: theme.text }]}>{value}</Text>
        <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{label}</Text>
      </View>
    </View>
  );
};

const AgenceDetailScreen = () => {
  const theme = useThemeColors();
  const route = useRoute<RouteProp<AgenceStackParamList, 'AgenceDetail'>>();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { agenceId, ville } = route.params as { agenceId: number; ville?: string };
  
  const [adminModalVisible, setAdminModalVisible] = useState(false);
  const [newAdmin, setNewAdmin] = useState<CreateAdminAgenceRequest>({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    telephone: '',
    Idagence: agenceId,
});

  const { data: agence, isLoading } = useQuery({
    queryKey: ['agence', agenceId],
    queryFn: () => agencesApi.getByIdDetail(agenceId),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'actif' | 'suspendu' | 'ferme' }) =>
      agencesApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agence', agenceId] });
      queryClient.invalidateQueries({ queryKey: ['agences'] });
    },
  });

  const adminMutation = useMutation({
    mutationFn: agencesApi.createAdminAgence,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agence', agenceId] });
      setAdminModalVisible(false);
      setNewAdmin({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        telephone: '',
        Idagence: agenceId,
      });
    },
    onError: (error: any) => {
      Alert.alert("Erreur", error.message || "Impossible de créer l'admin");
    }
  });

  const handleStatusChange = (status: 'actif' | 'suspendu' | 'ferme') => {
    Alert.alert(
      'Changer le statut',
      `Voulez-vous vraiment mettre cette agence ${status} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: () => statusMutation.mutate({ id: agenceId, status }),
        },
      ]
    );
  };

  const handleCreateAdmin = () => {
    adminMutation.mutate(newAdmin);
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!agence) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialCommunityIcons name="alert-circle" size={64} color={theme.textMuted} />
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Agence non trouvée</Text>
      </View>
    );
  }

  const statusColors = {
    actif: theme.success,
    suspendu: theme.warning,
    ferme: theme.error,
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Header Card */}
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
          <View style={styles.headerTop}>
            <View style={[styles.logoPlaceholder, { backgroundColor: theme.primary }]}>
              <Text style={styles.logoText}>{agence.nom.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.agenceName, { color: theme.text }]} numberOfLines={1}>
                {agence.nom}
              </Text>
              <Text style={[styles.agenceSlug, { color: theme.textMuted }]}>
                @{agence.slug}
              </Text>
            </View>
            <PlanBadge plan={agence.plan_enum} />
          </View>

          <View style={[styles.statusBar, { backgroundColor: statusColors[agence.statut_enum] + '20' }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColors[agence.statut_enum] }]} />
            <Text style={[styles.statusText, { color: statusColors[agence.statut_enum] }]}>
              {agence.statut_enum.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Abonnement Info */}
        {agence.abonnement && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              <MaterialCommunityIcons name="crown" size={18} color={theme.warning} /> Abonnement
            </Text>
            <View style={styles.abonnementRow}>
              <View style={styles.abonnementItem}>
                <Text style={[styles.abonnementLabel, { color: theme.textSecondary }]}>Formule</Text>
                <PlanBadge plan={agence.plan_enum} />
              </View>
              <View style={styles.abonnementItem}>
                <Text style={[styles.abonnementLabel, { color: theme.textSecondary }]}>Prix mensuel</Text>
                <Text style={[styles.abonnementValue, { color: theme.text }]}>
                  {agence.abonnement.prix_mensuel.toLocaleString()} {agence.abonnement.devise}
                </Text>
              </View>
              <View style={styles.abonnementItem}>
                <Text style={[styles.abonnementLabel, { color: theme.textSecondary }]}>Prix annuel</Text>
                <Text style={[styles.abonnementValue, { color: theme.text }]}>
                  {agence.abonnement.prix_annuel.toLocaleString()} {agence.abonnement.devise}
                </Text>
              </View>
            </View>
            {agence.ExpirationDate && (
              <View style={[styles.expirationBadge, { backgroundColor: theme.warning + '15' }]}>
                <MaterialCommunityIcons name="calendar-clock" size={14} color={theme.warning} />
                <Text style={[styles.expirationText, { color: theme.warning }]}>
                  Expire le {new Date(agence.ExpirationDate).toLocaleDateString('fr-FR')}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Contact Info */}
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="card-account-phone" size={18} color={theme.primary} /> Contact
          </Text>
          <InfoRow icon="email" label="Email" value={agence.email} />
          <InfoRow icon="phone" label="Téléphone" value={agence.telephone || 'N/A'} />
          <InfoRow icon="map-marker" label="Adresse" value={agence.adresse || 'N/A'} />
          <InfoRow icon="city" label="Ville" value={agence.ville || ville || 'N/A'} />
        </View>

        {/* KPI Stats */}
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="chart-bar" size={18} color={theme.primary} /> Statistiques
          </Text>
          <View style={styles.statsGrid}>
            <StatRow icon="office-building" label="Succursales" value={String(agence.nombreSuccursales || 0)} color={theme.primary} />
            <StatRow icon="truck" label="Véhicules" value={String(agence.nombreVehicules || 0)} color={theme.success} />
            <StatRow icon="account-group" label="Chauffeurs" value={String(agence.nombreChauffeurs || 0)} color={theme.info} />
            <StatRow icon="routes" label="Courses" value={String(agence.nombreCourses || 0)} color={theme.warning} />
            <StatRow icon="cash" label="Revenus" value={`${(agence.revenusTotal || 0).toLocaleString()} FCFA`} color={theme.success} />
          </View>
        </View>

        {/* Admin Agence */}
        <View style={[styles.section, { backgroundColor: theme.surface} ]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              <MaterialCommunityIcons name="shield-account" size={18} color={theme.primary} /> Administrateur
            </Text>
            <TouchableOpacity
              style={[styles.addAdminButton, { backgroundColor: theme.primary + '20' }]}
              onPress={() => setAdminModalVisible(true)}
            >
              <MaterialCommunityIcons name="plus" size={16} color={theme.primary} />
              <Text style={[styles.addAdminText, { color: theme.primary }]}>Ajouter</Text>
            </TouchableOpacity>
          </View>
          {agence.admin_agence ? (
            <View style={[styles.adminCard, {backgroundColor: theme.surfaceVariant, borderRadius: 12}]}>
              <View style={[styles.adminAvatar, { backgroundColor: theme.primary }]}>
                <Text style={styles.adminAvatarText}>{agence.admin_agence.name.charAt(0)}</Text>
              </View>
              <View style={styles.adminInfo}>
                <Text style={[styles.adminName, { color: theme.text }]}>{agence.admin_agence.name}</Text>
                <Text style={[styles.adminPhone, { color: theme.textSecondary }]}>{agence.admin_agence.telephone}</Text>
                <Text style={[styles.adminEmail, { color: theme.secondary }]}>{agence.admin_agence.email}</Text>
              </View>
            </View>
          ) : (
            <Text style={[styles.noAdminText, { color: theme.textMuted }]}>
              Aucun administrateur assigné
            </Text>
          )}
        </View>

        {/* Actions */}
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="cog" size={18} color={theme.primary} /> Actions
          </Text>
          <View style={styles.actionsGrid}>
            <ActionButton
              icon="check-circle"
              label="Activer"
              color={theme.success}
              onPress={() => handleStatusChange('actif')}
              disabled={agence.statut_enum === 'actif'}
            />
            <ActionButton
              icon="pause-circle"
              label="Suspendre"
              color={theme.warning}
              onPress={() => handleStatusChange('suspendu')}
              disabled={agence.statut_enum === 'suspendu'}
            />
            <ActionButton
              icon="close-circle"
              label="Fermer"
              color={theme.error}
              onPress={() => handleStatusChange('ferme')}
              disabled={agence.statut_enum === 'ferme'}
            />
          </View>
        </View>
      </ScrollView>

      {/* Admin Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={adminModalVisible}
        onRequestClose={() => setAdminModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Nouvel admin agence</Text>
              <TouchableOpacity onPress={() => setAdminModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: theme.textSecondary }]}>Nom *</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={newAdmin.name}
              onChangeText={(text) => setNewAdmin({ ...newAdmin, name: text })}
              placeholder="michael owen"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>Email *</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={newAdmin.email}
              onChangeText={(text) => setNewAdmin({ ...newAdmin, email: text })}
              placeholder="admin@beni-express.com"
              placeholderTextColor={theme.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Text style={[styles.label, { color: theme.textSecondary }]}>Téléphone *</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={newAdmin.telephone}
              onChangeText={(text) => setNewAdmin({ ...newAdmin, telephone: text })}
              placeholder="770112233"
              placeholderTextColor={theme.textMuted}
              keyboardType="phone-pad"
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>Mot de passe *</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={newAdmin.password}
              onChangeText={(text) => setNewAdmin({ ...newAdmin, password: text })}
              placeholder="secret123"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>Confirmer le mot de passe *</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={newAdmin.password_confirmation}
              onChangeText={(text) => setNewAdmin({ ...newAdmin, password_confirmation: text })}
              placeholder="secret123"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
            />

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: theme.primary }]}
              onPress={handleCreateAdmin}
              disabled={adminMutation.isPending || !newAdmin.name || !newAdmin.email || !newAdmin.password || !newAdmin.password_confirmation || !newAdmin.telephone}
            >
              {adminMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Créer l'admin</Text>
              )}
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
    <View style={styles.infoRow}>
      <MaterialCommunityIcons name={icon} size={18} color={theme.textMuted} />
      <View style={styles.infoContent}>
        <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: theme.text }]}>{value}</Text>
      </View>
    </View>
  );
};

const ActionButton = ({ icon, label, color, onPress, disabled }: { icon: IconName; label: string; color: string; onPress: () => void; disabled: boolean }) => {
  const theme = useThemeColors();
  return (
    <TouchableOpacity
      style={[styles.actionButton, { backgroundColor: disabled ? theme.border : color + '20', opacity: disabled ? 0.5 : 1 }]}
      onPress={onPress}
      disabled={disabled}
    >
      <MaterialCommunityIcons name={icon} size={24} color={disabled ? theme.textMuted : color} />
      <Text style={[styles.actionLabel, { color: disabled ? theme.textMuted : color }]}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { padding: 16 },
  headerCard: { padding: 20, borderRadius: 16, marginBottom: 16, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  logoPlaceholder: { width: 56, height: 56, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  logoText: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  headerInfo: { flex: 1 },
  agenceName: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  agenceSlug: { fontSize: 13 },
  planBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  planText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  statusBar: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  statusText: { fontSize: 12, fontWeight: '600' },
  section: { padding: 16, borderRadius: 16, marginBottom: 16, elevation: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  abonnementRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  abonnementItem: { alignItems: 'center', flex: 1 },
  abonnementLabel: { fontSize: 12, marginBottom: 4 },
  abonnementValue: { fontSize: 14, fontWeight: '600' },
  expirationBadge: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 8 },
  expirationText: { fontSize: 12, marginLeft: 6, fontWeight: '500' },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  statsGrid: { gap: 10 },
  statRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10 },
  statIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  statContent: { flex: 1 },
  statValue: { fontSize: 16, fontWeight: 'bold', marginBottom: 2 },
  statLabel: { fontSize: 12 },
  adminCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10 },
  adminAvatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  adminAvatarText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  adminInfo: { flex: 1 },
  adminName: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  adminEmail: { fontSize: 12 },
  noAdminText: { fontSize: 14, textAlign: 'center', padding: 20, fontStyle: 'italic' },
  addAdminButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  addAdminText: { fontSize: 12, fontWeight: '600', marginLeft: 4 },
  actionsGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  actionButton: { flex: 1, alignItems: 'center', padding: 16, borderRadius: 12 },
  actionLabel: { fontSize: 12, fontWeight: '600', marginTop: 8 },
  emptyText: { fontSize: 16, marginTop: 16 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  label: { fontSize: 14, marginBottom: 6, marginTop: 12 },
  input: { height: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
  submitButton: { height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  adminPhone: {
  fontSize: 12,
  marginTop: 2,
},

});

export default AgenceDetailScreen;