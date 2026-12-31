import History, { CourseHistory } from '../../components/History';
import { apiClient } from '../../api/client';
import { ContactActions, Summary } from '../../components/DetailSummary';
import { pretty } from '../../components/forms/calendar';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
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
import { Agence, CreateAdminAgenceRequest, PlanEnum } from '../../types/models';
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

const AgenceDetailScreen = () => {
  const theme = useThemeColors();
  const route = useRoute<RouteProp<AgenceStackParamList, 'AgenceDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<AgenceStackParamList>>();
  const queryClient = useQueryClient();
  const { agenceId } = route.params as { agenceId: number };
   
  const [adminModalVisible, setAdminModalVisible] = useState(false);
  const [newAdmin, setNewAdmin] = useState<CreateAdminAgenceRequest>({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    telephone: '',
    Idagence: agenceId,
  });

  const { data: agence, isLoading, error, refetch } = useQuery({
    queryKey: ['agence', agenceId, 'apercu'],
    queryFn: async () => (await apiClient.get<Awaited<ReturnType<typeof agencesApi.getById>>>('/agences/' + agenceId, { params: { rubrique: 'apercu' } })).data,
  });

  const deletion = useMutation({
    mutationFn: () => agencesApi.delete(agenceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agences'] });
      navigation.popToTop();
    },
    onError: error => Alert.alert('Suppression impossible', error.message),
  });

  const statusMutation = useMutation({
    onError: error => Alert.alert('Statut inchangé', error.message),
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
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['abonnements', 'agence', agenceId] });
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
    if (newAdmin.password.length < 6 || newAdmin.password !== newAdmin.password_confirmation) {
      Alert.alert('Mot de passe', 'Saisissez deux mots de passe identiques de six caractères minimum.');
      return;
    }
    adminMutation.mutate({ ...newAdmin, name: newAdmin.name.trim(), email: newAdmin.email.trim(),
      telephone: newAdmin.telephone.trim() });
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
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{error?.message ?? 'Agence non trouvée'}</Text>
        <TouchableOpacity onPress={() => refetch()}><Text style={{ color: theme.primary }}>Réessayer</Text></TouchableOpacity>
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
              <Text style={[styles.agenceName, { color: theme.text }]} numberOfLines={2}>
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
          <Summary items={[
            ['Succursales',agence.succursales_count ?? '—','office-building'],
            ['Véhicules',agence.vehicules_count ?? '—','truck'],
            ['Chauffeurs',agence.chauffeurs_count ?? '—','account-group'],
            ['Courses',agence.courses_count ?? '—','routes'],
          ]}/>
          <ContactActions phone={agence.telephone} email={agence.email}/>
        </View>

        {/* Contact Info */}
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="card-account-phone" size={18} color={theme.primary} /> Contact
          </Text>
          <InfoRow icon="email" label="Email" value={agence.email} />
          <InfoRow icon="phone" label="Téléphone" value={agence.telephone || 'N/A'} />
          <InfoRow icon="map-marker" label="Adresse" value={agence.adresse || 'N/A'} />
        </View>

        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Abonnement</Text>
          <InfoRow icon="calendar" label="Expiration" value={agence.ExpirationDate ? pretty(agence.ExpirationDate.slice(0,10)) : 'Non définie'} />
          <TouchableOpacity style={{ paddingVertical: 12 }} onPress={() => navigation.navigate('Abonnements', { agenceId })}>
            <Text style={{ color: theme.primary, fontWeight: '600' }}>Quotas et renouvellement</Text>
          </TouchableOpacity>
          <TouchableOpacity style={{ paddingVertical: 12 }} onPress={() => navigation.navigate('AgenceForm', { agence })}>
            <Text style={{ color: theme.primary, fontWeight: '600' }}>Modifier l’agence et la formule</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Administrateurs</Text>
          <History<{ id: number; name: string; email: string }> title="Comptes" group="agence" url={'/agences/' + agenceId}
            params={{ rubrique: 'administrateurs' }} identify={r => r.id}
            render={r => <Text style={{ color: theme.text }}>{r.name} · {r.email}</Text>}/>
          <TouchableOpacity style={{ paddingVertical: 12 }} onPress={() => setAdminModalVisible(true)}>
            <Text style={{ color: theme.primary, fontWeight: '600' }}>Ajouter un administrateur</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <CourseHistory group="courses" url={'/agences/' + agenceId} params={{ rubrique: 'courses' }}/>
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
              disabled={statusMutation.isPending || deletion.isPending || agence.statut_enum === 'actif'}
            />
            <ActionButton
              icon="pause-circle"
              label="Suspendre"
              color={theme.warning}
              onPress={() => handleStatusChange('suspendu')}
              disabled={statusMutation.isPending || deletion.isPending || agence.statut_enum === 'suspendu'}
            />
            <ActionButton
              icon="close-circle"
              label="Fermer"
              color={theme.error}
              onPress={() => handleStatusChange('ferme')}
              disabled={statusMutation.isPending || deletion.isPending || agence.statut_enum === 'ferme'}
            />
          </View>
        </View>
        <TouchableOpacity disabled={deletion.isPending || statusMutation.isPending}
          style={{ padding: 20, alignItems: 'center' }}
          onPress={() => Alert.alert('Supprimer cette agence ?', agence.nom + ' sera supprimée définitivement.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: () => deletion.mutate() },
          ])}>
          <Text style={{ color: theme.error }}>Supprimer l’agence</Text>
        </TouchableOpacity>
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

            <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: theme.textSecondary }]}>Nom *</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={newAdmin.name}
              onChangeText={(text) => setNewAdmin({ ...newAdmin, name: text })}
              placeholder="Patrick Kambale"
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
              placeholder="+243 81 000 00 00"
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
              style={[styles.submitButton, { backgroundColor: theme.primaryDark }]}
              onPress={handleCreateAdmin}
              disabled={adminMutation.isPending || !newAdmin.name || !newAdmin.email || !newAdmin.password || !newAdmin.password_confirmation || !newAdmin.telephone}
            >
              {adminMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Créer l'admin</Text>
              )}
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const InfoRow = ({ icon, label, value }: { icon: IconName; label: string; value: string }) => {
  const theme = useThemeColors();
  return (
    <View style={[styles.infoRow,{borderBottomColor:theme.border}]}>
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
  headerCard: { padding: 16, borderRadius: 22, marginBottom: 16, elevation: 2 },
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
  section: { padding: 16, borderRadius: 18, marginBottom: 16, elevation: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  actionsGrid: { flexDirection: 'row', flexWrap:'wrap', justifyContent: 'space-between', gap: 10 },
  actionButton: { flexGrow:1, flexBasis:120, alignItems: 'center', padding: 12, borderRadius: 12 },
  actionLabel: { textAlign:"center", fontSize: 14, fontWeight: '600', marginTop: 8 },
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
adminCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10 },
  adminAvatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  adminAvatarText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  adminInfo: { flex: 1 },
  adminName: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  adminEmail: { fontSize: 12 },
  noAdminText: { fontSize: 14, textAlign: 'center', padding: 20, fontStyle: 'italic' },
  addAdminButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  addAdminText: { fontSize: 12, fontWeight: '600', marginLeft: 4 },

});

export default AgenceDetailScreen;
