import { FeedbackScroll } from '../../components/forms/FeedbackScroll';
import { useScreenActive } from '../../hooks/useScreenActive';
import {ArchivedReport,TripReportCard,cash} from './TripReportCard';
import { DownloadTrip } from '../../offline/OfflineHub';
import { DetailActions } from '../../components/DetailActions';
import DriverSignal from './DriverSignal';
import { Summary } from '../../components/DetailSummary';
import ChoiceRow from '../../components/ChoiceRow';
import { manifest } from './tickets';
import Tracking from './Tracking';
import { RouteGuide } from './RouteGuide';
import { CourseParcels, ParcelForm } from './Parcels';
import FormField from '../../components/forms/FormField';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { CourseStackParamList } from '../../navigation/AppNavigator';
import type { ModePaiementEnum } from '../../types/models';
import { Action } from '../users/shared';
import SelectField from '../../components/forms/SelectField';
import { useAuthStore } from '../../stores/authStore';
import { can, canSellTickets, courseKey } from '../../navigation/access';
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
import { coursesApi, CourseUnavailable, retryCourse } from '../../api/courses';
import { chauffeursApi } from '../../api/chauffeurs';
import { vehiculesApi } from '../../api/vehicules';
import { CourseDetail, StatutCourseEnum, Chauffeur, Vehicule, ChauffeurUser } from '../../types/models';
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
  const currentUser = useAuthStore(s => s.user);
  const branch = currentUser?.Idsuccursale;
  const role = useAuthStore(state => state.role);
  const theme = useThemeColors();
  const route = useRoute();
  const navigation = useNavigation<NativeStackNavigationProp<CourseStackParamList>>();
  const [method, setMethod] = useState<ModePaiementEnum>('especes');
  const queryClient = useQueryClient();
  const { courseId, draftAt } = route.params as { courseId: number; draftAt?: number };

  const [activeTab, setActiveTab] = useState<'details' | 'suivi' | 'colis' | 'paiement'>('details');
  const [review,setReview]=useState<CourseDetail['bilan_actuel']>();
  const [reason,setReason]=useState('');
  const [checking,setChecking]=useState(false);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [assignType, setAssignType] = useState<'chauffeur' | 'vehicule' | null>(null);

  const { active, offline } = useScreenActive();
  const { data: course, isLoading, error: courseError, refetch } = useQuery({
    retry:retryCourse, queryKey: courseKey(courseId,currentUser,role), enabled: active, gcTime: 30 * 60 * 1000, staleTime: 10000, refetchInterval: active ? 20000 : false,
    queryFn: ({ signal }) => coursesApi.getById(courseId, signal),
  });

  const { data: chauffeursDisponibles, error: driverError, isLoading: loadingDrivers } = useQuery({
    queryKey: ['chauffeurs', 'available', course?.Idagence, course?.Idsuccursale],
    queryFn: () => chauffeursApi.available(Number(course?.Idagence), course?.Idsuccursale),
    enabled: !!course?.Idagence && assignModalVisible && assignType === 'chauffeur',
  });

  const { data: vehiculesDisponibles, error: vehicleError, isLoading: loadingVehicles } = useQuery({
    queryKey: ['vehicules', 'available', course?.Idagence, course?.Idsuccursale],
    queryFn: () => vehiculesApi.getDisponibles(course?.Idagence ?? undefined, course?.Idsuccursale),
    enabled: !!course?.Idagence && assignModalVisible && assignType === 'vehicule',
  });

  const [price, setPrice] = useState('');
  const fare = useMutation({
    mutationFn: () => coursesApi.update(courseId, { PrixReel: Number(price.replace(',', '.')) }),
    onSuccess: async () => {
      await Promise.all(['course', 'courses', 'chauffeur-courses', 'chauffeur-salaires', 'finance'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
      setPrice('');
    },
    onError: e => Alert.alert('Tarif inchangé', e.message),
  });

  const openStatus=async()=>{
    if(checking) return;
    setReview(undefined);
    setReason('');
    if(course?.statut_enum==='en_cours') {
      setChecking(true);
      try {
        const latest=await coursesApi.getById(courseId);
        queryClient.setQueryData(courseKey(courseId,currentUser,role),latest);
        if(latest.statut_enum!=='en_cours'||!latest.bilan_actuel) {
          Alert.alert('Clôture indisponible','Actualisez la course et vérifiez son statut.');
          return;
        }
        setReview(latest.bilan_actuel);
      } catch(e) {
        Alert.alert('Bilan indisponible',e instanceof Error?e.message:'Réessayez.');
        return;
      } finally {setChecking(false);}
    }
    setStatusModalVisible(true);
  };
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StatutCourseEnum }) =>
      coursesApi.update(id, { statut_enum: status, mode_paiement: status === 'termine' && !review?.ventilation ? method : undefined,
        version_bilan:status==='termine'?review?.version:undefined,
        motif_ecart:status==='termine' && review?.justifier?reason.trim():undefined,
        part_confirmee: status === 'termine' && review ? review.agence_cdf/100 : undefined }),
    onError: e => {
      setStatusModalVisible(false);
      void queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      Alert.alert('Changement impossible', e.message);
    },
    onSuccess: () => {
      for (const key of ['chauffeurs', 'chauffeur', 'chauffeur-courses', 'chauffeur-salaires', 'vehicules', 'vehicule', 'vehicule-alertes', 'colis', 'finance', 'cashDay']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setStatusModalVisible(false);
    },
  });

  const assignChauffeurMutation = useMutation({
    onError: e => Alert.alert('Affectation impossible', e.message),
    mutationFn: ({ courseId, chauffeurId }: { courseId: number; chauffeurId: number }) =>
      coursesApi.assignChauffeur(courseId, chauffeurId),
    onSuccess: () => {
      for (const key of ['chauffeurs', 'chauffeur', 'chauffeur-courses', 'vehicules', 'vehicule', 'colis', 'finance']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      setAssignModalVisible(false);
    },
  });

  const assignVehiculeMutation = useMutation({
    onError: e => Alert.alert('Affectation impossible', e.message),
    mutationFn: ({ courseId, vehiculeId }: { courseId: number; vehiculeId: number }) =>
      coursesApi.assignVehicule(courseId, vehiculeId),
    onSuccess: () => {
      for (const key of ['chauffeurs', 'chauffeur', 'chauffeur-courses', 'vehicules', 'vehicule', 'colis', 'finance']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
      setAssignModalVisible(false);
    },
  });

  const handleStatusChange = async (status: StatutCourseEnum) => {
    const submit = () => statusMutation.mutate({ id: courseId, status });
    if (status === 'en_cours') {
      try {
        const fresh = await coursesApi.getById(courseId);
        const { missing, present } = manifest(fresh);
        if (!missing) return submit();
        Alert.alert('Départ avec des voyageurs manquants ?',
          present + ' embarqué(s) · ' + missing + ' sans contrôle. Confirmer le départ malgré les absences ?',
          [{ text: 'Retour', style: 'cancel' }, { text: 'Confirmer le départ', onPress: submit }]);
      } catch { Alert.alert('Impossible de vérifier le manifeste. Réessayez.'); }
      return;
    }
    Alert.alert(status === 'termine' ? 'Confirmer la clôture' : 'Annuler cette course ?',
      status === 'termine' && review ? (review.ventilation?
        'Les montants encore dus resteront à percevoir. Aucun paiement supplémentaire ne sera enregistré.':
        'Confirmez le règlement de la part agence de '+cash(review.agence_cdf)+'.') : 'Cette action est définitive.',
      [{ text: 'Retour', style: 'cancel' }, { text: 'Confirmer', onPress: submit }]);
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!course || courseError instanceof CourseUnavailable) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialCommunityIcons name="map-marker-path" size={64} color={theme.textMuted} />
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{courseError?.message ?? (offline ? 'Cette course n’est pas disponible hors connexion.' : 'Course non trouvée')}</Text>
        <Action label="Réessayer" onPress={() => refetch()} />
      </View>
    );
  }

  const driver = role === 'chauffeur';
  const origin = !driver && (role !== 'adminSuccursale' || branch === course.Idsuccursale);
  const destination = !driver && (role !== 'adminSuccursale' || branch === (course.Idsuccursale_arrivee ?? course.Idsuccursale));
  const waiting = course.statut_enum === 'en_attente';
  if (draftAt) {
    return <FeedbackScroll style={{backgroundColor:theme.background}} contentContainerStyle={{padding:16,gap:12}} keyboardShouldPersistTaps="handled">
      {origin && waiting && can(role,'Parcels') ?
        <ParcelForm course={course} draftAt={draftAt} close={()=>navigation.goBack()} /> :
        <Text style={{color:theme.text}}>Cette course ne permet plus l’ajout de colis. Le brouillon reste sur cet appareil.</Text>}
    </FeedbackScroll>;
  }
  const live = waiting || course.statut_enum === 'en_cours';
  const manage = role !== 'dispatcher' && live && (waiting ? origin : destination);
  const reported = waiting ? course.depart_signale_le : course.arrivee_signale_le;
  const title = waiting ? 'le départ' : 'l’arrivée';
  const stamp = (value: string) => new Date(value).toLocaleString('fr-FR');
  const amount = (n:unknown,unit:string) => n == null || n === '' ? '—' : Number(n).toLocaleString('fr-FR') + ' ' + unit;
  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FeedbackScroll contentContainerStyle={[styles.scrollView, { paddingBottom: 72 }]}>
        {/* Header Card */}
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
          <View style={styles.headerTop}>
            <View style={[styles.routeIcon, { backgroundColor: theme.primary + '20' }]}>
              <MaterialCommunityIcons name="map-marker-path" size={28} color={theme.primary} />
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.courseName, { color: theme.text }]} numberOfLines={2}>
                {course.nomCourse}
              </Text>
              <Text style={[styles.courseId, { color: theme.textMuted }]}>
                Course #{course.Idcource}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.statusButton, { backgroundColor: theme.surfaceVariant }]}
              disabled={!manage || checking}
              onPress={openStatus}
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

          <Summary items={[
            [course.depart_confirme_le ? 'Départ confirmé' : 'Départ prévu',course.depart_confirme_le ? stamp(course.depart_confirme_le) : course.departureTime ? stamp(course.departureTime) : 'Non planifié','clock-start'],
            [course.arrivee_confirme_le ? 'Arrivée confirmée' : 'Arrivée prévue',course.arrivee_confirme_le ? stamp(course.arrivee_confirme_le) : course.arrivalTime ? stamp(course.arrivalTime) : 'Non précisée','clock-end'],
          ]}/>
          {!!course.depart_confirme_le && !!course.departureTime && <Text style={{color:theme.textSecondary}}>Départ prévu · {stamp(course.departureTime)}</Text>}
          {!!course.arrivee_confirme_le && !!course.arrivalTime && <Text style={{color:theme.textSecondary}}>Arrivée prévue · {stamp(course.arrivalTime)}</Text>}
          <Text style={{color:theme.textSecondary,marginVertical:6}}>{course.passengers ?? 0} passagers prévus</Text>
          <Text style={{ color: theme.textSecondary }}><MaterialCommunityIcons name="package-variant-closed" size={16} color={theme.textSecondary} /> {course.type_course} · {course.poids_total ?? 0} kg {course.load}</Text>
          <View style={[styles.quickStats,{borderTopColor:theme.border}]}>
            <QuickStat icon="map-marker-distance" label="Distance" value={amount(course.Distance_Km,'km')} />
            <QuickStat icon="cash" label="Prix estimé" value={amount(course.PrixEstime,'CDF')} />
            <QuickStat icon="cash-check" label="Prix réel" value={amount(course.PrixReel,'CDF')} />
          </View>
        </View>

        <DownloadTrip trip={course}/>
        {driver && live && <View style={{ marginBottom: 12 }}><DriverSignal key={courseId} trip={course}/></View>}
        <DetailActions items={[
          canSellTickets(role,branch,course.Idsuccursale) && course.type_course !== 'colis' && { label: 'Passagers et billets', icon: 'ticket-outline', run: () => navigation.navigate('Tickets', { courseId }) },
          origin && waiting && !reported && can(role, 'CourseForm') && { label: 'Modifier', icon: 'pencil-outline', run: () => navigation.navigate('CourseForm', { course }) },
        ]}/>
        {manage && <View style={{ marginBottom: 14 }}>
          <Action label={(reported ? 'Confirmer ' : 'Enregistrer ') + title} disabled={fare.isPending || checking} onPress={openStatus} />
        </View>}
        {/* Tabs */}
        <View style={{marginBottom:16,marginHorizontal:0}}>
          <ChoiceRow label="Rubrique" selected={activeTab} select={setActiveTab}
            options={(['details', 'suivi', 'colis', 'paiement'] as const).filter(tab => tab === 'details' || tab === 'suivi' || (tab === 'colis' ? (origin || (destination && course.statut_enum === 'termine')) : !driver)).map(tab=>({value:tab,label:tab === 'details' ? 'Détails' : tab === 'suivi' ? 'Suivi et GPS' : tab === 'colis' ? 'Colis' : 'Paiement'}))}/>
        </View>

        {activeTab === 'details' && <View style={styles.assignSection}>
          <TouchableOpacity
            style={[styles.assignCard, { backgroundColor: theme.surface }]}
            disabled={!origin || !waiting || !!reported}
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
            {origin && waiting && !reported && <MaterialCommunityIcons name="chevron-right" size={16} color={theme.textMuted} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.assignCard, { backgroundColor: theme.surface }]}
            disabled={!origin || !waiting || !!reported}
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
            {origin && waiting && !reported && <MaterialCommunityIcons name="chevron-right" size={16} color={theme.textMuted} />}
          </TouchableOpacity>
        </View>}
        <View style={[styles.headerCard, { backgroundColor: theme.surface, gap: 8, display: activeTab === "suivi" ? "flex" : "none" }]}>
          <Text style={{ color: theme.text, fontWeight: 'bold' }}>{course.origine?.nom ?? course.AdresseDepart} → {course.destination?.nom ?? course.AdresseArrive}</Text>
          {([['Départ', course.depart_signale_le, course.depart_confirme_le], ['Arrivée', course.arrivee_signale_le, course.arrivee_confirme_le]] as const)
            .map(([name, sent, confirmed]) => <Text key={name} style={{ color: theme.text }}>{name}
              {sent ? ' · Signalement du chauffeur ' + stamp(sent) : ''}
              {confirmed ? ' · Confirmation ' + stamp(confirmed) : sent && live ? ' · En attente de confirmation' : ' · Non renseigné'}</Text>)}
          {role !== 'dispatcher' && course.statut_enum !== 'en_attente' &&
            <Tracking key={course.Idcource} trip={course} driver={driver} />}
          <RouteGuide trip={course} driver={driver} />
        </View>

        {activeTab === 'details' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Informations client</Text>
            {course.client ? (
              <View style={[styles.clientCard,{backgroundColor:theme.background}]}>
                <View style={[styles.clientAvatar, { backgroundColor: theme.primary }]}>
                  <Text style={styles.clientAvatarText}>{course.client.nomClient.charAt(0)}</Text>
                </View>
                <View style={styles.clientInfo}>
                  <Text style={[styles.clientName, { color: theme.text }]}>{course.client.nomClient}</Text>
                  <Text style={[styles.clientPhone, { color: theme.textSecondary }]}>
                    <MaterialCommunityIcons name="phone" size={12} /> {course.client.telephoneClient ?? 'N/A'}
                  </Text>
                  <Text style={[styles.clientAddress, { color: theme.textMuted }]}>
                    <MaterialCommunityIcons name="map-marker" size={12} /> {course.client.ville ?? 'N/A'}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[styles.emptyTabText, { color: theme.textMuted }]}>Aucun client associé</Text>
            )}

            <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>Coordonnées GPS</Text>
            <InfoRow icon="map-marker" label="Latitude départ" value={String(course.LatitudeDepart ?? 'N/A')} />
            <InfoRow icon="crosshairs-gps" label="Longitude départ" value={String(course.LongitudeDepart ?? 'N/A')} />
            <InfoRow icon="map-marker" label="Latitude arrivée" value={String(course.LatitudeArrivee ?? 'N/A')} />
            <InfoRow icon="crosshairs-gps" label="Longitude arrivée" value={String(course.LongitudeArrive ?? 'N/A')} />
          </View>
        )}

        {activeTab === 'colis' && <CourseParcels course={course} />}

        {activeTab === 'paiement' && (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            {course.bilan_actuel && <TripReportCard report={course.bilan_actuel} title="Bilan actuel"/>}
            <ArchivedReport course={course}/>
            <Text style={{ color: theme.text }}>Commission incluse · {course.frais_fret} CDF</Text>
            {origin && course.statut_enum === 'en_cours' && <View style={{ marginVertical: 12 }}>
              {!!course.bilan_actuel?.ecart_cdf && !!course.bilan_actuel.devises.CDF && !course.bilan_actuel.devises.USD && !course.bilan_actuel.devises.CDF.a_verifier &&
                <Action label="Reprendre le total des tarifs CDF" onPress={()=>setPrice(String((course.bilan_actuel?.devises.CDF.attendu??0)/100))}/>}
              <FormField label="Nouveau prix réel (CDF)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
              <Action label="Actualiser le tarif" onPress={() => fare.mutate()} disabled={fare.isPending || !/^\d+([.,]\d{1,2})?$/.test(price)} />
            </View>}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Journal de l’agence</Text>
            {course.transactions && course.transactions.length > 0 ? (
              course.transactions.map((tx) => (
                <View key={tx.IdTransactionFinance} style={[styles.transactionItem, { backgroundColor: theme.success + '10' }]}>
                  <View style={styles.transactionHeader}>
                    <MaterialCommunityIcons name="cash" size={20} color={theme.success} />
                    <View style={styles.transactionInfo}>
                      <Text style={[styles.transactionAmount, { color: theme.success }]}>
                        +{tx.montant.toLocaleString()} {tx.devise || 'CDF'}
                      </Text>
                      <Text style={[styles.transactionType, { color: theme.textSecondary }]}>
                        {tx.Type_Transaction_Enum ?? 'N/A'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.transactionMode, { color: theme.textMuted }]}>
                    <MaterialCommunityIcons name="credit-card" size={12} /> {tx.ventilation?'Répartition de la course':tx.mode_paiement_Enum}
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
      </FeedbackScroll>

      {/* Status Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={statusModalVisible}
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <ScrollView style={{maxHeight:'90%',flexGrow:0,backgroundColor:theme.surface,borderTopLeftRadius:24,borderTopRightRadius:24}}
            keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,paddingBottom:38}}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{(reported ? 'Confirmer ' : 'Enregistrer ') + title}</Text>
            {review && <TripReportCard report={review} title="Vérifier avant la clôture"/>}
            {review?.justifier && <>
              <Text style={{color:theme.warning,marginBottom:8}}>Vérifiez le prix avec le guichet de départ. Pour le conserver, expliquez l’écart, les devises ou les tarifs à vérifier.</Text>
              <FormField label="Justification de la clôture" value={reason} onChangeText={setReason} maxLength={255} required
                error={reason.trim().length<5?'Indiquez au moins 5 caractères.':undefined}/>
            </>}
            {review && !review.ventilation && <SelectField label="Règlement à la clôture" value={method}
              onSelect={value => setMethod(value as ModePaiementEnum)} options={[
                { value: 'especes', label: 'Espèces' }, { value: 'carte_bancaire', label: 'Carte bancaire' },
                { value: 'm_pesa', label: 'M-Pesa' }, { value: 'orange_money', label: 'Orange Money' },
                { value: 'airtel_money', label: 'Airtel Money' },
              ]} />}
            {([course.statut_enum === 'en_attente' ? 'en_cours' : 'termine', ...(origin ? ['annulee'] : [])] as StatutCourseEnum[]).map((status) => (
              <TouchableOpacity
                key={status}
                style={[styles.statusOption, { borderBottomColor: theme.border }]}
                onPress={() => handleStatusChange(status)}
                disabled={statusMutation.isPending || (status==='termine' && (!review || (review.justifier && reason.trim().length<5)))}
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
          </ScrollView>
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

            <ScrollView>
            {assignType === 'chauffeur' ? (
              loadingDrivers ? <ActivityIndicator /> : driverError || !chauffeursDisponibles?.length
                ? <Text style={{ color: theme.text }}>{driverError?.message ?? 'Aucun chauffeur disponible'}</Text>
                : chauffeursDisponibles.map(chauffeur => {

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
                        {chauffeur.telephone}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : assignType === 'vehicule' ? (
              loadingVehicles ? <ActivityIndicator /> : vehicleError || !vehiculesDisponibles?.length
                ? <Text style={{ color: theme.text }}>{vehicleError?.message ?? 'Aucun véhicule disponible'}</Text>
                : vehiculesDisponibles.map((vehicule: Vehicule) => (
                <TouchableOpacity
                  key={vehicule.id}
                  style={[styles.assignOption, { borderBottomColor: theme.border }]}
                  onPress={() => assignVehiculeMutation.mutate({ courseId, vehiculeId: vehicule.id })}
                  disabled={assignVehiculeMutation.isPending}
                >
                  <View style={[styles.assignOptionIcon, { backgroundColor: theme.primary + '20' }]}>
                    <MaterialCommunityIcons name="truck" size={20} color={theme.primary} />
                  </View>
                  <View style={styles.assignOptionInfo}>
                    <Text style={[styles.assignOptionName, { color: theme.text }]}>{vehicule.immatriculation}</Text>
                    <Text style={[styles.assignOptionMeta, { color: theme.textSecondary }]}>
                      {vehicule.marque} {vehicule.modele} • {vehicule.type}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 20 }} />
            )}
            </ScrollView>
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
  headerCard: { padding: 16, borderRadius: 22, marginBottom: 16, elevation: 2 },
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
  assignSection: { flexDirection: "row", gap: 10, marginBottom: 16 },
  assignCard: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 12, elevation: 1 },
  assignLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  assignInfo: { flexShrink: 1, marginLeft: 12 },
  assignLabel: { fontSize: 12, marginBottom: 2 },
  assignValue: { fontSize: 14, fontWeight: '600' },
  tabBar: { flexDirection: 'row', marginBottom: 16, borderRadius: 12, overflow: 'hidden' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '500' },
  section: { padding: 16, borderRadius: 18, marginBottom: 16, elevation: 1 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  clientCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10 },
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