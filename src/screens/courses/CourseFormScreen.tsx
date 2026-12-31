import { useSubmitMutation } from '../../hooks/useSubmitMutation';
import { FeedbackScroll, FieldError } from '../../components/forms/FeedbackScroll';
import { useDraft, useDraftScope } from '../../offline/useDraft';
import ChoiceRow from '../../components/ChoiceRow';
import { useSectionGuide } from '../../components/forms/SectionGuide';
import DateField from '../../components/forms/DateField';
import { Action, ScopeFields } from '../users/shared';
import { useAuthStore } from '../../stores/authStore';
import React, { useState } from 'react';
import {
  Alert, View, Switch,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CourseStackParamList } from '../../navigation/AppNavigator';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { coursesApi, CourseValidationError, type CreateCourseRequest } from '../../api/courses';
import { vehiculesApi } from '../../api/vehicules';
import { chauffeursApi } from '../../api/chauffeurs';
import { itinerariesApi } from '../../api/itineraries';
import { Course, StatutCourseEnum } from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { MaterialCommunityIcons} from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type CourseFormRouteProp = RouteProp<CourseStackParamList, 'CourseForm'>;
type CourseFormNavProp = NativeStackNavigationProp<CourseStackParamList, 'CourseForm'>;


const coordinates = [
  ['LatitudeDepart', 'Latitude de départ', 90], ['LongitudeDepart', 'Longitude de départ', 180],
  ['LatitudeArrivee', 'Latitude d’arrivée', 90], ['LongitudeArrive', 'Longitude d’arrivée', 180],
] as const;
const decimal = (value: string) => Number(value.trim().replace(',', '.'));
function localTime(value?: string | null) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');
}

interface FormErrors {
  [key: string]: string | undefined;
  nomCourse?: string;
  Idclient?: string;
  Idagence?: string;
  AdresseDepart?: string;
  AdresseArrive?: string;
  Idchauffeur?: string;
  PrixReel?: string;
  Distance_Km?: string;
  PrixEstime?: string;
}

const CourseFormScreen = () => {
  const theme = useThemeColors();
  const guide = useSectionGuide(["Informations générales","Itinéraire","Assignation","Tarification"]);
  const navigation = useNavigation<CourseFormNavProp>();
  const route = useRoute<CourseFormRouteProp>();
  const queryClient = useQueryClient();

  const agency = useAuthStore(s => s.role === 'superAdmin' ? '' : String(s.user?.Idagence ?? ''));
  const editingCourse = route.params?.course as Course | undefined;
  const isEditing = !!editingCourse;
  const publisher = useAuthStore(s=>['adminAgence','adminSuccursale','superAdmin'].includes(s.role ?? ''));
  const [margin,setMargin] = useState(editingCourse?.marge_guichet ?? 120);
  const [publish,setPublish] = useState(!!editingCourse?.publiee);

  const [formData, setFormData] = useState({
    nomCourse: editingCourse?.nomCourse || '',
    type_course: (editingCourse?.type_course as 'passager' | 'colis' | 'mixte') || 'passager',
    Iditinerary: editingCourse?.Iditinerary ? String(editingCourse.Iditinerary) : '',
    Idclient: editingCourse?.Idclient ? String(editingCourse.Idclient) : '',
    Idagence: editingCourse?.Idagence ? String(editingCourse.Idagence) : agency,
    Idvehicule: editingCourse?.Idvehicule ? String(editingCourse.Idvehicule) : '',
    Idchauffeur: editingCourse?.Idchauffeur ? String(editingCourse.Idchauffeur) : '',
    AdresseDepart: editingCourse?.AdresseDepart || '',
    AdresseArrive: editingCourse?.AdresseArrive || '',
    Distance_Km: editingCourse?.Distance_Km ? String(editingCourse.Distance_Km) : '',
    PrixReel: String(editingCourse?.PrixReel ?? ''),
    PrixEstime: String(editingCourse?.PrixEstime ?? ''),
    passengers: editingCourse?.passengers ? String(editingCourse.passengers) : '',
    statut_enum: editingCourse?.statut_enum ?? ('en_attente' as StatutCourseEnum), 
    departureTime: localTime(editingCourse?.departureTime),
    arrivalTime: localTime(editingCourse?.arrivalTime),
    LatitudeDepart: String(editingCourse?.LatitudeDepart ?? ''),
    LongitudeDepart: String(editingCourse?.LongitudeDepart ?? ''),
    LatitudeArrivee: String(editingCourse?.LatitudeArrivee ?? ''),
    LongitudeArrive: String(editingCourse?.LongitudeArrive ?? ''),
    poids_total: String(editingCourse?.poids_total ?? ''),
    nomClient: '', telephoneClient: '',
    load: editingCourse?.load || '',
  });

  const localBranch = useAuthStore(s => s.role === 'adminSuccursale' ? s.user?.Idsuccursale : undefined);
  const [branch, setBranch] = useState(String(localBranch ?? editingCourse?.Idsuccursale ?? ''));
  const [arrival, setArrival] = useState(String(editingCourse?.Idsuccursale_arrivee ?? ''));
  const branches = useQuery({
    queryKey: ['succursales', 'course', formData.Idagence], enabled: !!formData.Idagence,
    queryFn: () => coursesApi.branches(Number(formData.Idagence)),
  });
  const options = (branches.data ?? []).map(b => ({ value: String(b.Idsuccursale), label: b.nom + ' · ' + b.ville }));
  const addClient = useSubmitMutation({
    mutationFn: () => coursesApi.createClient(Number(formData.Idagence), formData.nomClient.trim(), formData.telephoneClient.trim()),
    onError: e => Alert.alert('Client non enregistré', e.message),
    onSuccess: async client => {
      await queryClient.invalidateQueries({ queryKey: ['course-clients'] });
      setFormData(old => ({ ...old, Idclient: String(client.Idclient), nomClient: '', telephoneClient: '' }));
    },
  });
  const branchId = Number(branch) || undefined;
  const clients = useQuery({
    queryKey: ['course-clients', formData.Idagence], enabled: !!formData.Idagence,
    queryFn: () => coursesApi.clients(Number(formData.Idagence)),
  });
  const [errors, setErrors] = useState<FormErrors>({});

  // Fetch véhicules et chauffeurs disponibles
  const { data: vehiculesData, error: vehicleError, isLoading: vehiculesLoading } = useQuery({
    queryKey: ['vehicules', 'available', Number(formData.Idagence), branchId],
    queryFn: () => vehiculesApi.getDisponibles(Number(formData.Idagence), branchId),
    enabled: !!formData.Idagence,
  });




  const { data: chauffeursData, error: driverError, isLoading: chauffeursLoading } = useQuery({
    queryKey: ['chauffeurs', 'available', Number(formData.Idagence), branchId],
    queryFn: () => chauffeursApi.available(Number(formData.Idagence), branchId),
    enabled: !!formData.Idagence,
  });

  const { data: itinerairesData, error: lineError } = useQuery({
    queryKey: ['itineraries', 'options', formData.Idagence, branchId], enabled: !!formData.Idagence,
    queryFn: () => itinerariesApi.options(Number(formData.Idagence), branchId),
  });

  const vehiculeOptions = [
    { value: '', label: 'Aucun véhicule', icon: 'truck' as IconName },
    ...(Array.isArray(vehiculesData) ? vehiculesData.map(v => ({
      value: String(v.id),
      label: `${v.immatriculation} - ${v.marque ?? ''} ${v.modele ?? ''}`,
      icon: 'truck' as IconName,
    })) : []),
  ];

  const chauffeurOptions = [
    { value: '', label: 'Sélectionner un chauffeur', icon: 'account-off' as IconName },
    ...(chauffeursData ? chauffeursData.map(c => ({
      value: String(c.Idchauffeur),
      label: c.nomChauffeur,
      icon: 'account' as IconName,
    })) : []),
  ];

  const typeCourseOptions = [
    { value: 'passager', label: 'Passager', icon: 'account' as IconName },
    { value: 'colis', label: 'Colis', icon: 'package-variant' as IconName },
    { value: 'mixte', label: 'Mixte', icon: 'account-group' as IconName },
  ];

  const selected = itinerairesData?.find(it => String(it.Iditinerary) === formData.Iditinerary);
  const vehicle = vehiculesData?.find(v => String(v.id) === formData.Idvehicule);
  const seats = vehicle?.capacite?.passagers ?? vehicle?.capacite?.globale;
  const weight = Number(vehicle?.capacite?.poids);
  const perPerson = selected?.prix_base_passager;
  const itineraireOptions = [
    { value: '', label: 'Aucun itinéraire', icon: 'map-marker-path' as IconName },
    ...(itinerairesData ? itinerairesData.map((it) => ({
      value: String(it.Iditinerary),
      label: `${it.nom} (${it.adresse_depart} → ${it.adresse_arrivee})`,
      icon: 'map-marker-path' as IconName,
    })) : []),
  ];


 const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.nomCourse.trim()) {
      newErrors.nomCourse = 'Le nom de la course est obligatoire';
    }
    if (!formData.Idagence) newErrors.Idagence = 'Agence requise';
    if (!branchId) newErrors.branch = 'Choisissez la succursale de départ';
    if (!arrival || arrival === branch) newErrors.arrival = 'Choisissez une autre succursale pour l’arrivée';
    if (selected?.Idsuccursale_arrivee && Number(selected.Idsuccursale_arrivee) !== Number(arrival)) newErrors.arrival = 'Arrivée incompatible avec cet itinéraire';
    if (!formData.Idchauffeur) newErrors.Idchauffeur = 'Sélectionnez un chauffeur disponible';
    if (!formData.AdresseDepart.trim()) {
      newErrors.AdresseDepart = "L'adresse de départ est obligatoire";
    }
    if (!formData.AdresseArrive.trim()) {
      newErrors.AdresseArrive = "L'adresse d'arrivée est obligatoire";
    }
    for (const [key, label, max] of coordinates) {
      const value = decimal(formData[key]);
      if (!formData[key].trim() || !Number.isFinite(value) || Math.abs(value) > max) newErrors[key] = label + ' entre -' + max + ' et ' + max;
    }
    if (!Number.isFinite(decimal(formData.Distance_Km)) || decimal(formData.Distance_Km) < 0.01) newErrors.Distance_Km = 'Distance positive requise';
    for (const key of ['PrixEstime', 'PrixReel'] as const) {
      if ((key === 'PrixEstime' || formData[key]) && !/^\d+([.,]\d{1,2})?$/.test(formData[key])) newErrors[key] = key === 'PrixEstime' ? 'Indiquez un prix estimé valide en CDF' : 'Prix réel invalide';
    }
    if (formData.Idclient === 'new') {
      if (!formData.nomClient.trim()) newErrors.nomClient = 'Indiquez le nom du client.';
      if (!formData.telephoneClient.trim()) newErrors.telephoneClient = 'Indiquez le téléphone du client.';
    }
    if (isEditing && formData.Idclient === 'new') newErrors.Idclient = 'Enregistrez le nouveau client avant de modifier la course';
    if (formData.arrivalTime) {
      const arrivalDate = new Date(formData.arrivalTime.replace(' ', 'T'));
      if (isNaN(arrivalDate.getTime()) || localTime(arrivalDate.toISOString()) !== formData.arrivalTime)
        newErrors.arrivalTime = 'Choisissez une date et une heure valides.';
      else if (!formData.departureTime || arrivalDate <= new Date(formData.departureTime.replace(' ', 'T')))
        newErrors.arrivalTime = 'L’arrivée doit être postérieure au départ prévu.';
    }
    if (publisher && publish && formData.type_course !== 'colis' && (!formData.departureTime ||
        new Date(formData.departureTime.replace(' ', 'T')).getTime() <= Date.now())) {
      newErrors.departureTime = 'Choisissez un départ futur ou désactivez la publication.';
    }
    if (formData.departureTime) {
      const d = new Date(formData.departureTime.replace(' ', 'T'));
      if (isNaN(d.getTime()) || localTime(d.toISOString()) !== formData.departureTime) newErrors.departureTime = 'Choisissez une date et une heure valides.';
    }
    if (formData.passengers && !/^\d+$/.test(formData.passengers)) newErrors.passengers = 'Nombre entier requis';
    if (formData.poids_total && !/^\d+([.,]\d{1,2})?$/.test(formData.poids_total)) newErrors.poids_total = 'Poids invalide';
    if (seats && Number(formData.passengers) > seats) newErrors.passengers = 'Véhicule limité à ' + seats + ' passagers';
    if (weight > 0 && decimal(formData.poids_total) > weight) newErrors.poids_total = 'Charge maximale de ' + weight + ' kg';
    if (formData.nomCourse.trim().length > 50) newErrors.nomCourse = 'Nom de course limité à 50 caractères';
    if (formData.AdresseDepart.trim().length > 50) newErrors.AdresseDepart = 'Adresse de départ limitée à 50 caractères';
    if (formData.AdresseArrive.trim().length > 50) newErrors.AdresseArrive = 'Adresse d’arrivée limitée à 50 caractères';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const [creationRef, setCreationRef] = useState(() => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const draft = useDraft(isEditing ? null : 'course', { formData, branch, arrival, margin, publish, creationRef }, data => {
    setFormData(data.formData); setBranch(data.branch); setArrival(data.arrival);
    setMargin(data.margin); setPublish(data.publish); setCreationRef(data.creationRef);
  }, route.params?.draftAt);
  function failed(error: Error) {
    if (error instanceof CourseValidationError) {
      const aliases: Record<string,string> = {Idsuccursale:'branch', Idsuccursale_arrivee:'arrival'};
      setErrors(Object.fromEntries(Object.entries(error.fields).map(([name,value])=>[aliases[name] ?? name,value])));
    } else Alert.alert('Enregistrement impossible',error.message);
  }
  const createMutation = useSubmitMutation({
    mutationFn: (input: Parameters<typeof coursesApi.create>[0]) => {
      draft.flush();
      return coursesApi.create(input).then(course => {
        if (!course?.Idcource) throw new Error('Création non confirmée. Vérifiez la liste des courses avant de réessayer.');
        return course;
      });
    },
    onError: failed,
    onSuccess: async () => {
      await draft.finish();
      void queryClient.invalidateQueries({ queryKey: ['course-clients'] });
      for (const key of ['chauffeurs', 'chauffeur', 'chauffeur-courses', 'vehicules', 'vehicule']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      navigation.goBack();
    },
  });

  const updateMutation = useSubmitMutation({
    mutationFn: (data: CreateCourseRequest) => coursesApi.update(editingCourse!.Idcource, data),
    onError: failed,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['course-clients'] });
      for (const key of ['chauffeurs', 'chauffeur', 'chauffeur-courses', 'vehicules', 'vehicule']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course', editingCourse!.Idcource] });
      navigation.goBack();
    },
  });

  const handleSubmit = () => {
    if (isPending) return;
    if (!validate()) return;

    const baseData: CreateCourseRequest = {
      ...(publisher ? {publiee:publish && formData.type_course !== 'colis',marge_guichet:margin} : {}),
      nomCourse: formData.nomCourse.trim(), type_course: formData.type_course,
      Idclient: Number(formData.Idclient) || undefined,
      ...(formData.Idclient === 'new' ? { nomClient: formData.nomClient.trim(), telephoneClient: formData.telephoneClient.trim() } : {}),
      Idagence: Number(formData.Idagence), Idsuccursale: branchId, Idsuccursale_arrivee: Number(arrival),
      Idvehicule: Number(formData.Idvehicule) || null, Idchauffeur: Number(formData.Idchauffeur),
      Iditinerary: Number(formData.Iditinerary) || null,
      AdresseDepart: formData.AdresseDepart.trim(), AdresseArrive: formData.AdresseArrive.trim(),
      LatitudeDepart: decimal(formData.LatitudeDepart), LongitudeDepart: decimal(formData.LongitudeDepart),
      LatitudeArrivee: decimal(formData.LatitudeArrivee), LongitudeArrive: decimal(formData.LongitudeArrive),
      Distance_Km: decimal(formData.Distance_Km), PrixEstime: decimal(formData.PrixEstime),
      PrixReel: decimal(formData.PrixReel || formData.PrixEstime),
      passengers: Number(formData.passengers), load: formData.load.trim() || null,
      poids_total: formData.poids_total ? decimal(formData.poids_total) : null,
      departureTime: formData.departureTime ? new Date(formData.departureTime.replace(' ', 'T')).toISOString() : null,
      arrivalTime: formData.arrivalTime ? new Date(formData.arrivalTime.replace(' ', 'T')).toISOString() : null,
    };
    if (isEditing) updateMutation.mutate(baseData);
    else createMutation.mutate({ ...baseData, reference_creation: creationRef });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const errorMessage = createMutation.error?.message || updateMutation.error?.message;

  if (draft.prompt) return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={{padding:20}}>
    {draft.prompt}
    <TouchableOpacity onPress={()=>navigation.goBack()}><Text style={{color:theme.primary,padding:16}}>Retour</Text></TouchableOpacity>
  </ScrollView>;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <FeedbackScroll errors={errors} {...guide.scroll} style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.header, { backgroundColor: theme.surface }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {isEditing ? 'Modifier la course' : 'Nouvelle course'}
          </Text>
          <View style={{ width: 40 }} />
        </View>
        {guide.bar}
        {draft.notice}

        {errorMessage && (
          <View style={[styles.errorBanner, { backgroundColor: theme.error + '20' }]}>
            <MaterialCommunityIcons name="alert-circle" size={18} color={theme.error} />
            <Text style={[styles.errorBannerText, { color: theme.error }]}>{errorMessage}</Text>
          </View>
        )}

        {/* Section 1: Informations générales */}
        <View onLayout={guide.mark(0)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(0)}

          <FormField
            label="Nom de la course"
            icon="map-marker-path"
            value={formData.nomCourse}
            onChangeText={(text) => setFormData({ ...formData, nomCourse: text })}
            placeholder="Livraison Beni → Goma"
            required
            error={errors.nomCourse}
          />

          <SelectField
            label="Type de course"
            value={formData.type_course}
            options={typeCourseOptions}
            onSelect={(value) => setFormData({ ...formData, type_course: value as 'passager' | 'colis' | 'mixte' })}
            required
          />

          {!isEditing && <ScopeFields agency={formData.Idagence} branch={branch} hideBranch onBranch={setBranch}
            onAgency={Idagence => { setBranch(''); setArrival(''); setFormData(old => ({ ...old, Idagence, Idclient: '', Idchauffeur: '', Idvehicule: '', Iditinerary: '' })); }} />}
          {errors.Idagence && <FieldError message={errors.Idagence} />}
          {localBranch ? <Text style={{ color: theme.text }}>Départ · {options.find(b => b.value === branch)?.label ?? branch}</Text> :
            <SelectField label="Succursale de départ" required value={branch} options={options} error={errors.branch}
              onSelect={value => { setBranch(value); setArrival(''); setFormData(old => ({ ...old, Idvehicule: '', Idchauffeur: '', Iditinerary: '' })); }} />}
          <SelectField label="Succursale d’arrivée" required value={arrival} options={options.filter(b => b.value !== branch)}
            error={branches.error?.message || (branches.data && options.length < 2 ? 'Deux succursales sont nécessaires dans cette agence.' : errors.arrival)}
            onSelect={setArrival} />
          <SelectField label="Itinéraire" error={errors.Iditinerary || lineError?.message} value={formData.Iditinerary} options={itineraireOptions}
            onSelect={value => {
              const it = itinerairesData?.find(i => String(i.Iditinerary) === value);
              const origin = it?.Idsuccursale ?? it?.Idsuccursale_depart;
              if (it?.Idsuccursale_arrivee) setArrival(String(it.Idsuccursale_arrivee));
              if (origin && !branchId && !localBranch) setBranch(String(origin));
              setFormData(old => ({ ...old, Iditinerary: value, ...(origin && !branchId ? { Idchauffeur: '', Idvehicule: '' } : {}), ...(it ? {
                AdresseDepart: it.adresse_depart, AdresseArrive: it.adresse_arrivee,
                LatitudeDepart: String(it.latitude_depart ?? ''), LongitudeDepart: String(it.longitude_depart ?? ''),
                LatitudeArrivee: String(it.latitude_arrivee ?? ''), LongitudeArrive: String(it.longitude_arrivee ?? ''),
                Distance_Km: String(it.distance_km_estimee ?? ''), PrixEstime: String(it.prix_estime ?? ''), PrixReel: '',
              } : {}) }));
            }} />
          <SelectField label="Client" value={formData.Idclient} error={errors.Idclient || clients.error?.message}
            onSelect={Idclient => setFormData({ ...formData, Idclient })}
            options={[
              ...(!isEditing ? [{ value: '', label: 'Client comptoir' }] : []), { value: 'new', label: 'Nouveau client' },
              ...(clients.data ?? []).map(c => ({ value: String(c.Idclient), label: c.nomClient + ' · ' + c.telephoneClient })),
            ]} />
          {formData.Idclient === 'new' && <>
            <FormField label="Nom du client" required maxLength={50} value={formData.nomClient} error={errors.nomClient} onChangeText={nomClient => setFormData({ ...formData, nomClient })} />
            <FormField label="Téléphone du client" required maxLength={50} keyboardType="phone-pad" value={formData.telephoneClient} error={errors.telephoneClient} onChangeText={telephoneClient => setFormData({ ...formData, telephoneClient })} />
            <Action label="Enregistrer et sélectionner ce client" onPress={() => addClient.mutate()}
              disabled={!formData.Idagence || !formData.nomClient.trim() || !formData.telephoneClient.trim() || addClient.isPending} />
          </>}

          <FormField
            label="Nombre de passagers" error={errors.passengers}
            icon="account-group"
            value={formData.passengers}
            onChangeText={(text) => setFormData({ ...formData, passengers: text })}
            placeholder="2"
            keyboardType="numeric"
          />
          {publisher && formData.type_course !== 'colis' && <View style={{flexDirection:'row',alignItems:'center',gap:12,marginBottom:14}}>
            <View style={{flex:1,gap:4}}>
              <Text style={{fontWeight:'700',color:theme.text}}>Publier le voyage</Text>
              <Text style={{color:theme.textSecondary}}>Rendre visibles sans connexion l’agence, les villes, les horaires, le tarif par place et les disponibilités.</Text>
            </View>
            <Switch accessibilityLabel="Publier le voyage" value={publish} onValueChange={setPublish}
              trackColor={{true:theme.primary,false:theme.border}}/>
          </View>}
          <DateField label="Départ prévu · heure locale" mode="datetime" value={formData.departureTime}
            error={errors.departureTime} onSelect={departureTime => setFormData(prev => ({ ...prev, departureTime }))} />
          {publisher && publish && formData.type_course !== 'colis' && <View style={{gap:8,marginBottom:20}}>
            <Text style={{fontWeight:'700',color:theme.text}}>Paiement au guichet avant le départ</Text>
            <ChoiceRow<number> label="Marge avant le départ" selected={margin} select={setMargin}
              options={[30,60,120,360,1440].map(value=>({value,label:value===30?'30 min':value/60+' h'}))}/>
            <Text style={{color:theme.textSecondary}}>Les réservations en ligne ferment et les places non réglées sont libérées {
              formData.departureTime ? 'le '+new Date(new Date(formData.departureTime.replace(' ','T')).getTime()-margin*60000).toLocaleString('fr-FR')+' (heure locale).' : 'à cette échéance.'}</Text>
          </View>}
          <DateField label="Arrivée estimée · heure locale" mode="datetime" value={formData.arrivalTime}
            min={formData.departureTime.slice(0,10)} initial={formData.departureTime}
            error={errors.arrivalTime} onSelect={arrivalTime => setFormData(prev => ({ ...prev, arrivalTime }))} />
          <FormField label="Poids total (kg)" error={errors.poids_total} keyboardType="decimal-pad" value={formData.poids_total} onChangeText={poids_total => setFormData({ ...formData, poids_total })} />
          <FormField
            label="Chargement et colis" maxLength={255}
            icon="package-variant-closed"
            value={formData.load}
            onChangeText={(text) => setFormData({ ...formData, load: text })}
            placeholder="Colis fragile"
          />
        </View>

        {/* Section 2: Itinéraire */}
        <View onLayout={guide.mark(1)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(1)}

          <FormField
            label="Adresse de départ"
            icon="map-marker"
            value={formData.AdresseDepart} error={errors.AdresseDepart}
            onChangeText={(text) => setFormData({ ...formData, AdresseDepart: text })}
            placeholder="Rue 10, Beni"
          />

          <FormField
            label="Adresse d'arrivée"
            icon="map-marker-check"
            value={formData.AdresseArrive} error={errors.AdresseArrive}
            onChangeText={(text) => setFormData({ ...formData, AdresseArrive: text })}
            placeholder="Lyn Lusi 10, Goma"
          />

          {coordinates.map(([key, label]) => <FormField key={key} label={label} required
            value={formData[key]} error={errors[key]} keyboardType={Platform.OS === 'android' ? 'default' : 'numbers-and-punctuation'}
            onChangeText={value => setFormData({ ...formData, [key]: value })} />)}
          <FormField
            label="Distance (km)"
            icon="map-marker-distance"
            value={formData.Distance_Km}
            onChangeText={(text) => setFormData({ ...formData, Distance_Km: text })}
            placeholder="45.5"
            keyboardType="decimal-pad"
            error={errors.Distance_Km}
          />
        </View>

        {/* Section 3: Assignation */}
        <View onLayout={guide.mark(2)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(2)}

          {vehiculesLoading ? (
            <ActivityIndicator color={theme.primary} />
          ) : (
            <SelectField
              label="Véhicule"
              value={formData.Idvehicule} error={errors.Idvehicule || vehicleError?.message}
              options={vehiculeOptions}
              onSelect={(value) => setFormData({ ...formData, Idvehicule: value })}
            />
          )}

          {vehicle && <Text style={{ color: theme.textSecondary, marginBottom: 12 }}>
            {seats ? seats + ' places' : 'Capacité non renseignée'}{weight > 0 ? ' · ' + weight + ' kg maximum' : ''}
          </Text>}
          {chauffeursLoading ? (
            <ActivityIndicator color={theme.primary} />
          ) : (
            <SelectField
              label="Chauffeur"
              value={formData.Idchauffeur} error={driverError?.message || errors.Idchauffeur || (formData.Idagence && !chauffeursData?.length && !isEditing ? 'Aucun chauffeur disponible' : undefined)}
              options={chauffeurOptions}
              onSelect={(value) => setFormData({ ...formData, Idchauffeur: value })}
            />
          )}
        </View>

        {/* Section 4: Tarification */}
        <View onLayout={guide.mark(3)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(3)}

          {perPerson != null && formData.type_course !== 'colis' && <>
            <Text style={{ color: theme.text }}>Tarif par passager · {perPerson} CDF</Text>
            <Action label="Calculer le prix estimé par passager"
              disabled={!/^\d+$/.test(formData.passengers) || Number(formData.passengers) < 1}
              onPress={() => setFormData(old => ({ ...old, PrixEstime: (Math.round(Number(perPerson) * 100) * Number(old.passengers) / 100).toFixed(2) }))} />
          </>}
          <FormField
            label="Prix estimé (CDF)" required error={errors.PrixEstime}
            icon="cash-clock"
            value={formData.PrixEstime}
            onChangeText={(text) => setFormData({ ...formData, PrixEstime: text })}
            placeholder="25000"
            keyboardType="numeric"
          />

          <FormField
            label="Prix réel (FC)"
            icon="cash-check"
            value={formData.PrixReel}
            onChangeText={(text) => setFormData({ ...formData, PrixReel: text })}
            placeholder="Par défaut, prix estimé"
            keyboardType="numeric"
            error={errors.PrixReel}
          />

          
        </View>

        <TouchableOpacity
          style={[styles.submitButton, { backgroundColor: theme.primary }]}
          onPress={handleSubmit}
          disabled={isPending || addClient.isPending}
        >
          {isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>
              {isEditing ? 'Enregistrer les modifications' : 'Créer la course'}
            </Text>
          )}
        </TouchableOpacity>
      </FeedbackScroll>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 30 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    marginBottom: 16,
  },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 12,
    borderRadius: 10,
  },
  errorBannerText: { fontSize: 14, marginLeft: 8, flex: 1 },
  formCard: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    elevation: 1,
  },
  formTitle: { fontSize: 16, fontWeight: '600', marginBottom: 20 },
  rowFields: { flexDirection: 'row', justifyContent: 'space-between' },
  halfField: { width: '48%' },
  submitButton: {
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 16,
    elevation: 2,
  },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default function ScopedCourseForm() {
  const scope = useDraftScope();
  return <CourseFormScreen key={scope} />;
}