// src/screens/succursales/SuccursaleDetailScreen.tsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { useThemeColors } from '../../stores/themeStore';
import { succursalesApi } from '../../api/succursales';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SuccursaleStackParamList } from '../../navigation/AppNavigator';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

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

import { can } from '../../navigation/access';
import { useAuthStore } from '../../stores/authStore';

const SuccursaleDetailScreen = () => {
  const role = useAuthStore(state => state.role);
  const theme = useThemeColors();
  const route = useRoute<RouteProp<SuccursaleStackParamList, 'SuccursaleDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<SuccursaleStackParamList>>();
  const queryClient = useQueryClient();
  const { succursaleId } = route.params;

  const { data: succursale, isLoading, error, refetch } = useQuery({
    queryKey: ['succursale', succursaleId],
    queryFn: () => succursalesApi.getById(succursaleId),
  });

  const deleteMutation = useMutation({
    mutationFn: () => succursalesApi.delete(succursaleId),
    onError: failure => Alert.alert('Suppression impossible', failure.message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['succursales'] });
      queryClient.invalidateQueries({ queryKey: ['abonnements', 'agence', succursale?.Idagence] });
      queryClient.invalidateQueries({ queryKey: ['agence', succursale?.Idagence] });
      navigation.goBack();
    },
  });

  const handleDelete = () => {
    Alert.alert(
      'Supprimer la succursale',
      'Voulez-vous vraiment supprimer cette succursale ?',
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

  if (!succursale) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialCommunityIcons name="alert-circle" size={64} color={theme.textMuted} />
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{error?.message ?? 'Succursale introuvable'}</Text>
        <TouchableOpacity onPress={() => refetch()}><Text style={{ color: theme.primary }}>Réessayer</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView style={styles.scrollView}>
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
          <View style={styles.headerTop}>
            <View style={[styles.logoPlaceholder, { backgroundColor: theme.primary }]}>
              <Text style={styles.logoText}>{succursale.nom.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.succursaleName, { color: theme.text }]} numberOfLines={1}>
                {succursale.nom}
              </Text>
              <Text style={[styles.succursaleVille, { color: theme.textMuted }]}>
                {succursale.ville}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="card-account-details" size={18} color={theme.primary} /> Informations
          </Text>
          <InfoRow icon="map-marker" label="Adresse" value={succursale.adresse || 'N/A'} />
          <InfoRow icon="phone" label="Téléphone" value={succursale.telephone || 'N/A'} />
          <InfoRow icon="account" label="Responsable" value={succursale.manager?.name ?? 'Non affecté'} />
          <InfoRow icon="domain" label="Agence" value={succursale.agence?.nom ?? 'Non renseignée'} />
        </View>
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Personnel administratif ({succursale.users?.filter(u => u.role_enum !== 'chauffeur').length ?? 0})</Text>
          {succursale.users?.filter(u => u.role_enum !== 'chauffeur').map(person => <InfoRow key={person.id} icon="account" label={person.role_enum} value={person.name} />)}
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Chauffeurs ({succursale.users?.filter(u => u.role_enum === 'chauffeur').length ?? 0})</Text>
          {succursale.users?.filter(u => u.role_enum === 'chauffeur').map(driver =>
            <InfoRow key={driver.id} icon="steering" label="Chauffeur" value={driver.name} />)}
        </View>
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Véhicules ({succursale.vehicules?.length ?? 0})</Text>
          {succursale.vehicules?.map(v => <InfoRow key={v.Idvehicule} icon="truck" label={v.statut_enum} value={v.immatriculation} />)}
        </View>
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Courses ({succursale.courses_count ?? 0})</Text>
          {(succursale.courses_count ?? 0) > 10 && <Text style={{ color: theme.textMuted }}>10 dernières courses</Text>}
          {succursale.courses?.map(c => <InfoRow key={c.Idcource} icon="routes" label={c.statut_enum} value={c.nomCourse} />)}
        </View>
        {can(role, 'SuccursaleForm') && <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            <MaterialCommunityIcons name="cog" size={18} color={theme.primary} /> Actions
          </Text>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.primary + '20' }]}
              onPress={() => navigation.navigate('SuccursaleForm', { succursale })}
            >
              <MaterialCommunityIcons name="pencil" size={24} color={theme.primary} />
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Modifier</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.error + '20' }]}
              disabled={deleteMutation.isPending}
              onPress={handleDelete}
            >
              <MaterialCommunityIcons name="delete" size={24} color={theme.error} />
              <Text style={[styles.actionLabel, { color: theme.error }]}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        </View>}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { padding: 16 },
  headerCard: { padding: 20, borderRadius: 16, marginBottom: 16, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center' },
  logoPlaceholder: { width: 56, height: 56, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  logoText: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  headerInfo: { flex: 1 },
  succursaleName: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  succursaleVille: { fontSize: 13 },
  section: { padding: 16, borderRadius: 16, marginBottom: 16, elevation: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  actionButton: { flex: 1, alignItems: 'center', padding: 16, borderRadius: 12 },
  actionLabel: { fontSize: 12, fontWeight: '600', marginTop: 8 },
  emptyText: { fontSize: 16, marginTop: 16 },
});

export default SuccursaleDetailScreen;
