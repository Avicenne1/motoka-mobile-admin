import { apiClient } from '../../api/client';
import type { Succursale } from '../../types/models';
import { roleNames, type AccountRole } from '../../api/users';
import type { MoreStackParamList, MainTabParamList } from '../../navigation/AppNavigator';
import { type NavigationProp, useFocusEffect } from '@react-navigation/native';
import ChoiceRow from '../../components/ChoiceRow';
import History, { CourseHistory } from '../../components/History';

type Dashboard = Succursale & {
  departs: Record<string, number>; arrivees: number; personnel_count: number; chauffeurs_count: number;
  vehicules_count: number; expedies: number; recus: number;
  finances: Record<string, { recettes?: number; depenses?: number }>;
};
type Person = { id: number; name: string; prenom?: string; role_enum: AccountRole };
type Vehicle = { Idvehicule: number; marque: string; immatriculation: string; statut_enum: string };
type Entry = { id: number; jour: string; categorie: string; montant: number | string; devise: string };
type Parcel = { Idcolis: number; CodeColis: string; statut_enum: string; recu_le?: string };
const statuses: Record<string,string> = { en_transit: 'En transit', livre: 'Remise validée', recupere: 'Retiré',
  disponible: 'Disponible', en_mission: 'En mission', maintenance: 'En entretien', hors_service: 'Hors service' };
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
    <View style={[styles.infoRow, { borderBottomColor: theme.border }]}>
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

  const [section, setSection] = React.useState('overview');
  const [sens, setSens] = React.useState('depart');
  const [ledger, setLedger] = React.useState('recettes');
  const [groupe, setGroupe] = React.useState('');
  const url = '/succursales/' + succursaleId;
  const tabs = useNavigation<NavigationProp<MainTabParamList>>();
  const card = [styles.section, { backgroundColor: theme.surface, gap: 10 }];
  const userId = useAuthStore(s => s.user?.id);
  const { data: succursale, isLoading, error, refetch } = useQuery({
    queryKey: ['succursale', succursaleId, 'apercu', userId],
    queryFn: async () => (await apiClient.get<Dashboard>(url, { params: { rubrique: 'apercu' } })).data,
  });

  useFocusEffect(React.useCallback(() => {
    void refetch({ cancelRefetch: false });
  }, [refetch]));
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
      <ScrollView contentContainerStyle={[styles.scrollView, { paddingBottom: 64 }]}>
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

        <View style={{ marginBottom: 14 }}>
          <ChoiceRow label="Rubrique" selected={section} select={setSection} options={[
            { value: 'overview', label: 'Aperçu' }, { value: 'courses', label: 'Courses' },
            { value: 'vehicules', label: 'Véhicules' }, { value: 'personnel', label: 'Personnel' },
            { value: 'colis', label: 'Colis' }, { value: 'finance', label: 'Finances' },
          ]}/>
        </View>
        {section === 'overview' && <>
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Courses au départ</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[
                ['Terminées', succursale.departs.termine ?? 0, theme.success],
                ['En cours', succursale.departs.en_cours ?? 0, theme.primary],
                ['En attente', succursale.departs.en_attente ?? 0, theme.warning],
                ['Annulées', succursale.departs.annulee ?? 0, theme.error],
              ].map(([label, count, color]) => <View key={label} style={{ flexGrow: 1, width: '46%', backgroundColor: theme.surfaceVariant, padding: 12, borderRadius: 14 }}>
                <Text style={{ fontWeight: '700', color: String(color), fontSize: 20 }}>{count}</Text>
                <Text style={{ color: theme.textSecondary }}>{label}</Text>
              </View>)}
            </View>
            <InfoRow icon="truck" label="Flotte et équipe" value={succursale.vehicules_count + ' véhicules · ' + succursale.chauffeurs_count + ' chauffeurs'}/>
            <InfoRow icon="package-variant" label="Colis" value={succursale.expedies + ' expédiés · ' + succursale.recus + ' reçus'}/>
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

        </>}
        {['courses','colis'].includes(section) && <View style={{ marginBottom: 12 }}>
          <ChoiceRow label="Sens" selected={sens} select={setSens} options={section === 'courses' ? [
            { value: 'depart', label: 'Départs' }, { value: 'arrivee', label: 'Arrivées (' + succursale.arrivees + ')' },
          ] : [{ value: 'depart', label: 'Expédiés' }, { value: 'arrivee', label: 'Reçus' }]}/>
        </View>}
        {section === 'courses' && <View style={card}>
          <CourseHistory url={url} group="courses" params={{ rubrique: 'courses', sens }}/>
        </View>}
        {section === 'colis' && <View style={card}>
          <History<Parcel> group="colis" title="Colis" url={url} params={{ rubrique: 'colis', sens }} identify={r => r.Idcolis}
            render={r => <InfoRow icon="package-variant" label={r.recu_le && r.statut_enum === 'en_transit' ? 'Reçu' : statuses[r.statut_enum] ?? r.statut_enum} value={r.CodeColis}/>}/>
        </View>}
        {section === 'vehicules' && <View style={card}>
          <History<Vehicle> group="vehicules" title="Véhicules" url={url} params={{ rubrique: 'vehicules' }} identify={r => r.Idvehicule}
            open={r => tabs.navigate('Vehicules', { screen: 'VehiculeDetail', params: { vehiculeId: r.Idvehicule }, initial: false })}
            render={r => <InfoRow icon="truck" label={statuses[r.statut_enum] ?? r.statut_enum} value={[r.immatriculation,r.marque].filter(Boolean).join(' · ')}/>}/>
        </View>}
        {section === 'personnel' && <View style={card}>
          <ChoiceRow label="Équipe" selected={groupe} select={setGroupe} options={[
            { value: '', label: 'Tous' }, { value: 'chauffeurs', label: 'Chauffeurs' }, { value: 'equipe', label: 'Administration' },
          ]}/>
          <History<Person> group="users" title="Personnel" url={url} params={{ rubrique: 'personnel', groupe }} identify={r => r.id}
            render={r => <InfoRow icon={r.role_enum === 'chauffeur' ? 'steering' : 'account'} label={roleNames[r.role_enum] ?? r.role_enum} value={[r.name,r.prenom].filter(Boolean).join(' ')}/>}/>
        </View>}
        {(section === 'finance' || section === 'overview') && <View style={card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Finances · Toutes périodes</Text>
          {!Object.keys(succursale.finances).length && <Text style={{ color: theme.textSecondary }}>Aucune écriture.</Text>}
          {Object.entries(succursale.finances).map(([currency, amounts]) => {
            const { recettes = 0, depenses = 0 } = amounts;
            const format = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' ' + currency;
            return <View key={currency} style={{ gap: 8, marginBottom: 12 }}>
              <Text style={{ color: theme.success }}>Recettes · {format(recettes)}</Text>
              <Text style={{ color: theme.error }}>Dépenses · {format(depenses)}</Text>
              <Text style={{ color: theme.text, fontWeight: '700' }}>Solde · {format(recettes - depenses)}</Text>
            </View>;
          })}
        </View>}
        {section === 'finance' && <View style={card}>
          <ChoiceRow label="Écritures" selected={ledger} select={setLedger} options={[
            { value: 'recettes', label: 'Recettes' }, { value: 'depenses', label: 'Dépenses' },
          ]}/>
          <History<Entry> group="finance" title={ledger === 'recettes' ? 'Recettes' : 'Dépenses'} url={url}
            params={{ rubrique: ledger }} identify={r => r.id} render={r => <>
              <Text style={{ color: theme.textSecondary }}>{r.jour?.slice(0, 10).split('-').reverse().join('/')} · {r.categorie?.replace(/_/g, ' ')}</Text>
              <Text style={{ color: ledger === 'recettes' ? theme.success : theme.error, fontWeight: '700' }}>{Number(r.montant).toLocaleString('fr-FR')} {r.devise ?? 'CDF'}</Text>
            </>}/>
        </View>}
        {section === 'overview' && can(role, 'SuccursaleForm') && <View style={[styles.section, { backgroundColor: theme.surface }]}>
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
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  infoContent: { marginLeft: 12, flex: 1 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '500' },
  actionsRow: { flexDirection: 'row', flexWrap:'wrap', justifyContent: 'space-between', gap: 10 },
  actionButton: { flexGrow:1, flexBasis:120, alignItems: 'center', padding: 12, borderRadius: 12 },
  actionLabel: { textAlign:'center', fontSize: 14, fontWeight: '600', marginTop: 8 },
  emptyText: { fontSize: 16, marginTop: 16 },
});

export default SuccursaleDetailScreen;
