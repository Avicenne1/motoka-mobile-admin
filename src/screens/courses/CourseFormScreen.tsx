import React, { useState, useEffect } from 'react';
import {
  View,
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
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { coursesApi } from '../../api/courses';
import { vehiculesApi } from '../../api/vehicules';
import { chauffeursApi } from '../../api/chauffeurs';
import { Course, StatutCourseEnum } from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { MaterialCommunityIcons} from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type CourseFormRouteProp = RouteProp<CourseStackParamList, 'CourseForm'>;
type CourseFormNavProp = NativeStackNavigationProp<CourseStackParamList, 'CourseForm'>;


interface FormErrors {
  nomCourse?: string;
  Idclient?: string;
  Idagence?: string;
  PrixReel?: string;
  Distance_Km?: string;
  PrixEstime?: string;
}

const CourseFormScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation<CourseFormNavProp>();
  const route = useRoute<CourseFormRouteProp>();
  const queryClient = useQueryClient();

  const editingCourse = route.params?.course as Course | undefined;
  const isEditing = !!editingCourse;

  const [formData, setFormData] = useState({
    nomCourse: editingCourse?.nomCourse || '',
    Idclient: editingCourse?.Idclient ? String(editingCourse.Idclient) : '',
    Idagence: editingCourse?.Idagence ? String(editingCourse.Idagence) : '',
    Idvehicule: editingCourse?.Idvehicule ? String(editingCourse.Idvehicule) : '',
    Idchauffeur: editingCourse?.Idchauffeur ? String(editingCourse.Idchauffeur) : '',
    AdresseDepart: editingCourse?.AdresseDepart || '',
    AdresseArrive: editingCourse?.AdresseArrive || '',
    LatitudeDepart: editingCourse?.LatitudeDepart ? String(editingCourse.LatitudeDepart) : '',
    LongitudeDepart: editingCourse?.LongitudeDepart ? String(editingCourse.LongitudeDepart) : '',
    LatitudeArrivee: editingCourse?.LatitudeArrivee ? String(editingCourse.LatitudeArrivee) : '',
    LongitudeArrive: editingCourse?.LongitudeArrive ? String(editingCourse.LongitudeArrive) : '',
    Distance_Km: editingCourse?.Distance_Km ? String(editingCourse.Distance_Km) : '',
    PrixReel: editingCourse?.PrixReel ? String(editingCourse.PrixReel) : '',
    PrixEstime: editingCourse?.PrixEstime ? String(editingCourse.PrixEstime) : '',
    passengers: editingCourse?.passengers ? String(editingCourse.passengers) : '',
    statut_enum: editingCourse?.statut_enum ?? ('en_attente' as StatutCourseEnum), 
    departureTime: editingCourse?.departureTime || '',
    load: editingCourse?.load || '',
  });

  const [errors, setErrors] = useState<FormErrors>({});

  // Fetch véhicules et chauffeurs disponibles
  const { data: vehiculesData, isLoading: vehiculesLoading } = useQuery({
    queryKey: ['vehicules-disponibles-form'],
    queryFn: () => vehiculesApi.getDisponibles(),
  });

 useEffect(() => {
  if (vehiculesData) {
    console.log("🚗 Véhicules disponibles JSON =", JSON.stringify(vehiculesData, null, 2));
  }
}, [vehiculesData]);


  const { data: chauffeursData, isLoading: chauffeursLoading } = useQuery({
    queryKey: ['chauffeurs-disponibles-form'],
    queryFn: () => chauffeursApi.getAll(1),
  });

  const vehiculeOptions = [
    { value: '', label: 'Aucun véhicule', icon: 'truck' as IconName },
    ...(vehiculesData?.map(v => ({
      value: String(v.Idvehicule),
      label: `${v.immatriculation} - ${v.marque} ${v.modele}`,
      icon: 'truck' as IconName, 
    })) || []),
  ];

  const chauffeurOptions = [
    { value: '', label: 'Aucun chauffeur', icon: 'account-off' as IconName },
    ...(chauffeursData?.data?.map(c => ({
      value: String(c.id),
      label: c.name,
      icon: 'account' as IconName,
    })) || []),
  ];

  const statusOptions   = [
    { value: 'en_attente', label: 'En attente', icon: 'clock-outline' as IconName},
    { value: 'en_cours', label: 'En cours', icon: 'routes' as IconName },
    { value: 'termine', label: 'Terminée', icon: 'check-circle' as IconName },
    { value: 'annulee', label: 'Annulée', icon: 'close-circle' as IconName},
  ];


 const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.nomCourse.trim()) {
      newErrors.nomCourse = 'Le nom de la course est obligatoire';
    }
    if (!formData.AdresseDepart.trim()) {
      newErrors.Idagence = "L'adresse de départ est obligatoire";
    }
    if (!formData.AdresseArrive.trim()) {
      newErrors.Idagence = "L'adresse d'arrivée est obligatoire";
    }
    if (!formData.PrixEstime.trim()) {
      newErrors.PrixEstime = 'Le prix estimé est obligatoire';
    } else if (isNaN(Number(formData.PrixEstime))) {
      newErrors.PrixEstime = 'Le prix estimé doit être un nombre';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const createMutation = useMutation({
    mutationFn: coursesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      navigation.goBack();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => coursesApi.update(editingCourse!.Idcource, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course', editingCourse!.Idcource] });
      navigation.goBack();
    },
  });

  const handleSubmit = () => {
    if (!validate()) return;

   const data = {
      nomCourse: formData.nomCourse.trim(),
      Idclient: parseInt(formData.Idclient),
      Idagence: formData.Idagence ? parseInt(formData.Idagence) : undefined,
      Idvehicule: formData.Idvehicule ? parseInt(formData.Idvehicule) : undefined,
      Idchauffeur: parseInt(formData.Idchauffeur),
      AdresseDepart: formData.AdresseDepart.trim(),
      AdresseArrive: formData.AdresseArrive.trim(),
      LatitudeDepart: formData.LatitudeDepart ? parseFloat(formData.LatitudeDepart) : undefined,
      LongitudeDepart: formData.LongitudeDepart ? parseFloat(formData.LongitudeDepart) : undefined,
      LatitudeArrivee: formData.LatitudeArrivee ? parseFloat(formData.LatitudeArrivee) : undefined,
      LongitudeArrive: formData.LongitudeArrive ? parseFloat(formData.LongitudeArrive) : undefined,
      Distance_Km: formData.Distance_Km ? parseFloat(formData.Distance_Km) : undefined,
      PrixReel: formData.PrixReel ? parseFloat(formData.PrixReel) : undefined,
      PrixEstime: parseFloat(formData.PrixEstime),
      passengers: formData.passengers ? parseInt(formData.passengers) : undefined,
      statut_enum: formData.statut_enum,
      departureTime: formData.departureTime || undefined,
      load: formData.load || undefined,
    };

    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const errorMessage = createMutation.error?.message || updateMutation.error?.message;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.header, { backgroundColor: theme.surface }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {isEditing ? 'Modifier la course' : 'Nouvelle course'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {errorMessage && (
          <View style={[styles.errorBanner, { backgroundColor: theme.error + '20' }]}>
            <MaterialCommunityIcons name="alert-circle" size={18} color={theme.error} />
            <Text style={[styles.errorBannerText, { color: theme.error }]}>{errorMessage}</Text>
          </View>
        )}

        {/* Section 1: Informations générales */}
        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Informations générales</Text>

          <FormField
            label="Nom de la course"
            icon="routes"
            value={formData.nomCourse}
            onChangeText={(text) => setFormData({ ...formData, nomCourse: text })}
            placeholder="Livraison Dakar - Thiès"
            required
            error={errors.nomCourse}
          />

          <FormField
            label="ID Client *"
            icon="account"
            value={formData.Idclient }
            onChangeText={(text) => setFormData({ ...formData, Idclient: text })}
            placeholder="5"
            keyboardType="numeric"
            error={errors.Idclient}
          />

          <FormField
            label="ID Agence *"
            icon="office-building"
            value={formData.Idagence}
            onChangeText={(text) => setFormData({ ...formData, Idagence: text })}
            placeholder="1"
            keyboardType="numeric"
            required
            error={errors.Idagence}
          />

          <FormField
            label="Nombre de passagers"
            icon="account-group"
            value={formData.passengers}
            onChangeText={(text) => setFormData({ ...formData, passengers: text })}
            placeholder="2"
            keyboardType="numeric"
          />
          <FormField
            label="Heure de départ"
            icon="clock-outline"
            value={formData.departureTime}
            onChangeText={(text) => setFormData({ ...formData, departureTime: text })}
            placeholder="2026-06-20 14:00"
          />
          <FormField
            label="Charge/Colis"
            icon="package-variant"
            value={formData.load}
            onChangeText={(text) => setFormData({ ...formData, load: text })}
            placeholder="Colis fragile"
          />
        </View>

        {/* Section 2: Itinéraire */}
        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Itinéraire</Text>

          <FormField
            label="Adresse de départ"
            icon="map-marker"
            value={formData.AdresseDepart}
            onChangeText={(text) => setFormData({ ...formData, AdresseDepart: text })}
            placeholder="Rue 10, Beni"
          />

          <FormField
            label="Adresse d'arrivée"
            icon="map-marker-check"
            value={formData.AdresseArrive}
            onChangeText={(text) => setFormData({ ...formData, AdresseArrive: text })}
            placeholder="Lyn Lusi 10, Goma"
          />

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="Lat. départ"
                icon="latitude"
                value={formData.LatitudeDepart}
                onChangeText={(text) => setFormData({ ...formData, LatitudeDepart: text })}
                placeholder="14.7167"
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Long. départ"
                icon="longitude"
                value={formData.LongitudeDepart}
                onChangeText={(text) => setFormData({ ...formData, LongitudeDepart: text })}
                placeholder="-17.4677"
                keyboardType="decimal-pad"
              />
            </View>
          </View>

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="Lat. arrivée"
                icon="latitude"
                value={formData.LatitudeArrivee}
                onChangeText={(text) => setFormData({ ...formData, LatitudeArrivee: text })}
                placeholder="14.7901"
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Long. arrivée"
                icon="longitude"
                value={formData.LongitudeArrive}
                onChangeText={(text) => setFormData({ ...formData, LongitudeArrive: text })}
                placeholder="-16.9256"
                keyboardType="decimal-pad"
              />
            </View>
          </View>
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
        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Assignation</Text>

          {vehiculesLoading ? (
            <ActivityIndicator color={theme.primary} />
          ) : (
            <SelectField
              label="Véhicule"
              value={formData.Idvehicule}
              options={vehiculeOptions}
              onSelect={(value) => setFormData({ ...formData, Idvehicule: value })}
            />
          )}

          {chauffeursLoading ? (
            <ActivityIndicator color={theme.primary} />
          ) : (
            <SelectField
              label="Chauffeur"
              value={formData.Idchauffeur}
              options={chauffeurOptions}
              onSelect={(value) => setFormData({ ...formData, Idchauffeur: value })}
            />
          )}
        </View>

        {/* Section 4: Tarification */}
        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Tarification</Text>

          <FormField
            label="Prix estimé (FC)"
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
            placeholder="28000"
            keyboardType="numeric"
            error={errors.PrixReel}
          />

          
        </View>

        <TouchableOpacity
          style={[styles.submitButton, { backgroundColor: theme.primary }]}
          onPress={handleSubmit}
          disabled={isPending}
        >
          {isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>
              {isEditing ? 'Enregistrer les modifications' : 'Créer la course'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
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

export default CourseFormScreen