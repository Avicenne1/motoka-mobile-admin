//src/screens/vehicules/VehiculeFormScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { vehiculesApi } from '../../api/vehicules';
import { chauffeursApi } from '../../api/chauffeurs';
import { ScopeFields } from '../users/shared';
import { Vehicule, TypeVehiculeEnum } from '../../types/models';
import { CreateVehiculeRequest } from '../../api/vehicules';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { RouteProp } from '@react-navigation/native';
import { VehiculeStackParamList } from '../../navigation/AppNavigator';
import { useAuthStore } from '../../stores/authStore';
import { Platform } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type VehiculeFormRouteParams = {
  params: { vehicule?: Vehicule };
};

interface FormErrors {
  annee?: string;
  immatriculation?: string;
  TypeVehicule?: string;
  marque?: string;
  Capacite?: string;
  CapacitePassagers?: string;
  CapacitePoids?: string;
  VolumeBagages?: string;
  Date_Expir_Assurance?: string;
  visiteTech?: string;
  kilometrage?: string;
  commission_fixe_course?: string;
  Idagence?: string;
  Idsuccursale?: string;
  Idchauffeur?: string;
}

type VehiculeFormState = {
  immatriculation: string;
  TypeVehicule: TypeVehiculeEnum;
  marque: string;
  modele: string;
  couleur: string;
  annee: string;
  Capacite: string;
  CapacitePassagers: string;
  CapacitePoids: string;
  VolumeBagages: string;
  Date_Expir_Assurance: string;
  visiteTech: string;
  kilometrage: string;
  proprietaire_type: 'agence' | 'chauffeur';
  Idchauffeur: string;
  Idagence: string;
  Idsuccursale: string;
  commission_fixe_course: string;
  statut_enum: 'disponible' | 'en_mission' | 'maintenance' | 'hors_service';
};

function localDay(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

const VehiculeFormScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const route = useRoute<RouteProp<VehiculeStackParamList, 'VehiculeForm'>>();
  const editingVehicule = route.params?.vehicule as Vehicule | undefined;
  const isEditing = !!editingVehicule;
  const { user } = useAuthStore();

  const [formData, setFormData] = useState<VehiculeFormState>({
    immatriculation: editingVehicule?.immatriculation || '',
    TypeVehicule: editingVehicule?.type ?? 'taxi',
    marque: editingVehicule?.marque || '',
    modele: editingVehicule?.modele || '',
    couleur: editingVehicule?.couleur || '',
    annee: editingVehicule?.annee || '',
    Capacite: editingVehicule?.capacite.globale ? String(editingVehicule.capacite.globale) : '',
    CapacitePassagers: editingVehicule?.capacite.passagers ? String(editingVehicule.capacite.passagers) : '',
    CapacitePoids: editingVehicule?.capacite.poids ? String(editingVehicule.capacite.poids) : '',
    VolumeBagages: editingVehicule?.capacite.volume_bagages ? String(editingVehicule.capacite.volume_bagages) : '',
    Date_Expir_Assurance: editingVehicule?.dates_importantes.expiration_assurance || '',
    visiteTech: editingVehicule?.dates_importantes.visite_technique || '',
    kilometrage: String(editingVehicule?.kilometrage ?? ''),
    proprietaire_type: editingVehicule?.proprietaire_type === 'chauffeur' ? 'chauffeur' : 'agence',
    Idchauffeur: editingVehicule?.Idchauffeur ? String(editingVehicule.Idchauffeur) : '',
    Idagence: String(editingVehicule?.agence_id ?? (user?.role_enum === 'superAdmin' ? '' : user?.Idagence ?? '')),
    Idsuccursale: String(editingVehicule?.succursale_id ?? ''),
    commission_fixe_course: String(editingVehicule?.commission_fixe_course ?? ''),
    statut_enum: editingVehicule?.statut || 'disponible',
  });

  const [errors, setErrors] = useState<FormErrors>({});

  const [showAssuranceDate, setShowAssuranceDate] = useState(false);
  const [showVisiteDate, setShowVisiteDate] = useState(false);

  const owners = useQuery({
    queryKey: ['chauffeurs', 'owners', formData.Idagence],
    enabled: !!formData.Idagence && formData.proprietaire_type === 'chauffeur',
    queryFn: async () => {
      const options = [];
      for (let page = 1; ; page++) {
        const result = await chauffeursApi.getAll(page, undefined, undefined, Number(formData.Idagence));
        for (const { chauffeur } of result.data) {
          if (chauffeur) options.push({ value: String(chauffeur.Idchauffeur), label: chauffeur.nomChauffeur });
        }
        if (page >= result.last_page) return options;
      }
    },
  });

  const openAssuranceDate = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: formData.Date_Expir_Assurance ? new Date(formData.Date_Expir_Assurance + 'T12:00:00') : new Date(),
        onChange: (_event: any, date?: Date) => {
          if (!date || _event.type === 'dismissed') return;
          const formatted = localDay(date);
          setFormData({ ...formData, Date_Expir_Assurance: formatted });
        },
        mode: 'date',
      });
    } else {
      setShowAssuranceDate(true);
    }
  };

  const openVisiteDate = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: formData.visiteTech ? new Date(formData.visiteTech + 'T12:00:00') : new Date(),
        onChange: (_event: any, date?: Date) => {
          if (!date || _event.type === 'dismissed') return;
          const formatted = localDay(date);
          setFormData({ ...formData, visiteTech: formatted });
        },
        mode: 'date',
      });
    } else {
      setShowVisiteDate(true);
    }
  };

  const typeOptions = [
    { value: 'minibus', label: 'Minibus', icon: 'bus' as IconName },
    { value: 'taxi', label: 'Taxi', icon: 'taxi' as IconName },
    { value: 'bus', label: 'Bus', icon: 'bus' as IconName },
    { value: 'camion', label: 'Camion', icon: 'truck-delivery' as IconName },
    { value: 'moto', label: 'Moto', icon: 'motorbike' as IconName },
  ];

  const proprietaireOptions = [
    { value: 'agence', label: 'Agence', icon: 'office-building' as IconName },
    { value: 'chauffeur', label: 'Chauffeur', icon: 'account' as IconName },
  ];

  const statutOptions = [
    { value: 'disponible', label: 'Disponible' },
    { value: 'maintenance', label: 'Maintenance' },
    { value: 'hors_service', label: 'Hors service' },
  ];

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.immatriculation.trim()) {
      newErrors.immatriculation = "L'immatriculation est obligatoire";
    }

    if (!formData.TypeVehicule) {
      newErrors.TypeVehicule = 'Le type est obligatoire';
    }

    if (!formData.marque.trim()) {
      newErrors.marque = 'La marque est obligatoire';
    }

    if (!/^\d{4}$/.test(formData.annee) && formData.annee) newErrors.annee = 'Indiquez une année sur quatre chiffres';
    const max = { taxi: 4, moto: 1, bus: 60, minibus: 15, camion: 60 }[formData.TypeVehicule];
    for (const key of ['Capacite', 'CapacitePassagers'] as const) {
      const limit = key === 'Capacite' ? 60 : max;
      const count = Number(formData[key]);
      if (!Number.isInteger(count) || count < 1 || count > limit) newErrors[key] = 'De 1 à ' + limit;
    }
    if (!formData.kilometrage.trim() || !Number.isInteger(Number(formData.kilometrage)) ||
        Number(formData.kilometrage) < (editingVehicule?.kilometrage ?? 0)) newErrors.kilometrage = 'Vérifiez le relevé kilométrique';
    if (!formData.Date_Expir_Assurance || (formData.Date_Expir_Assurance !== editingVehicule?.dates_importantes.expiration_assurance &&
        formData.Date_Expir_Assurance <= localDay(new Date()))) newErrors.Date_Expir_Assurance = 'Sélectionnez une date future';
    if (!formData.visiteTech || (formData.visiteTech !== editingVehicule?.dates_importantes.visite_technique &&
        formData.visiteTech <= localDay(new Date()))) newErrors.visiteTech = 'Sélectionnez une date future';
    if (formData.proprietaire_type === 'chauffeur' && !formData.Idchauffeur) newErrors.Idchauffeur = 'Choisissez le propriétaire';

    if (formData.CapacitePoids && isNaN(Number(formData.CapacitePoids))) {
      newErrors.CapacitePoids = 'La capacité poids doit être un nombre';
    }

    if (formData.VolumeBagages && isNaN(Number(formData.VolumeBagages))) {
      newErrors.VolumeBagages = 'Le volume bagages doit être un nombre';
    }

    if (formData.kilometrage && isNaN(Number(formData.kilometrage))) {
      newErrors.kilometrage = 'Le kilométrage doit être un nombre';
    }

    if (formData.commission_fixe_course && isNaN(Number(formData.commission_fixe_course))) {
      newErrors.commission_fixe_course = 'La commission doit être un nombre';
    }

    if (user?.role_enum === 'superAdmin' && !formData.Idagence) {
      newErrors.Idagence = "L'ID agence est obligatoire";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const buildPayload = () => {
    const base: any = {
      immatriculation: formData.immatriculation.trim().toUpperCase(),
      TypeVehicule: formData.TypeVehicule,
      marque: formData.marque.trim() || undefined,
      modele: formData.modele.trim() || undefined,
      couleur: formData.couleur.trim() || undefined,
      annee: formData.annee ? formData.annee + '-01-01' : null,
      Capacite: formData.Capacite ? Number(formData.Capacite) : undefined,
      CapacitePassagers: formData.CapacitePassagers ? Number(formData.CapacitePassagers) : undefined,
      CapacitePoids: formData.CapacitePoids ? Number(formData.CapacitePoids) : undefined,
      VolumeBagages: formData.VolumeBagages ? Number(formData.VolumeBagages) : undefined,
      Date_Expir_Assurance: formData.Date_Expir_Assurance.trim() || undefined,
      visiteTech: formData.visiteTech.trim() || undefined,
      kilometrage: formData.kilometrage ? Number(formData.kilometrage) : undefined,
      proprietaire_type: formData.proprietaire_type,
      statut_enum: formData.statut_enum === editingVehicule?.statut ? undefined : formData.statut_enum,
      Idsuccursale: Number(formData.Idsuccursale) || null,
      Idchauffeur: formData.proprietaire_type === 'chauffeur' ? Number(formData.Idchauffeur) : null,
      commission_fixe_course: formData.commission_fixe_course ? Number(formData.commission_fixe_course) : null,
    };

    if (formData.Idagence) {
      base.Idagence = Number(formData.Idagence);
    }
    if (formData.Date_Expir_Assurance === editingVehicule?.dates_importantes.expiration_assurance) delete base.Date_Expir_Assurance;
    if (formData.visiteTech === editingVehicule?.dates_importantes.visite_technique) delete base.visiteTech;
    return base;
  };

  const createMutation = useMutation({
    mutationFn: (data: CreateVehiculeRequest) => vehiculesApi.create(data),
    onSuccess: () => {
      for (const key of ['vehicules', 'agences', 'abonnements']) void queryClient.invalidateQueries({ queryKey: [key] });
      navigation.goBack();
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || error?.message || "Impossible de créer le véhicule";
      Alert.alert('Erreur', message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Parameters<typeof vehiculesApi.update>[1]) =>
      vehiculesApi.update(editingVehicule!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicules'] });
      queryClient.invalidateQueries({ queryKey: ['vehicule', editingVehicule!.id] });
      queryClient.invalidateQueries({ queryKey: ['vehicule-alertes', editingVehicule!.id] });
      navigation.goBack();
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || error?.message || "Impossible de modifier le véhicule";
      Alert.alert('Erreur', message);
    },
  });

  const handleSubmit = () => {
    if (!validate()) return;

    const payload = buildPayload();

    if (isEditing) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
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
            {isEditing ? 'Modifier le véhicule' : 'Nouveau véhicule'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {errorMessage && (
          <View style={[styles.errorBanner, { backgroundColor: theme.error + '20' }]}>
            <MaterialCommunityIcons name="alert-circle" size={18} color={theme.error} />
            <Text style={[styles.errorBannerText, { color: theme.error }]}>{errorMessage}</Text>
          </View>
        )}

        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Informations générales</Text>

          <FormField
            label="Immatriculation"
            icon="card-text"
            value={formData.immatriculation}
            onChangeText={(text) => setFormData({ ...formData, immatriculation: text })}
            placeholder="AB-123-CD"
            autoCapitalize="characters"
            required
            error={errors.immatriculation}
          />
          <SelectField
            label="Type de véhicule"
            value={formData.TypeVehicule}
            options={typeOptions}
            onSelect={(value) => setFormData({ ...formData, TypeVehicule: value as TypeVehiculeEnum })}
            required
            error={errors.TypeVehicule}
          />
          <FormField
            label="Marque"
            icon="car"
            value={formData.marque}
            onChangeText={(text) => setFormData({ ...formData, marque: text })}
            placeholder="Mercedes"
            required
            error={errors.marque}
          />
          <FormField
            label="Modèle"
            icon="car-shift-pattern"
            value={formData.modele}
            onChangeText={(text) => setFormData({ ...formData, modele: text })}
            placeholder="Sprinter"
          />
          <FormField
            label="Couleur"
            icon="palette"
            value={formData.couleur}
            onChangeText={(text) => setFormData({ ...formData, couleur: text })}
            placeholder="Blanc"
          />
          <FormField
            label="Année"
            icon="calendar-range"
            value={formData.annee}
            onChangeText={(text) => setFormData({ ...formData, annee: text })}
            placeholder="2024" error={errors.annee} maxLength={4}
            keyboardType="numeric"
          />
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Dates importantes</Text>

          <TouchableOpacity
            style={[
              styles.dateButton,
              { backgroundColor: theme.background, borderColor: errors.Date_Expir_Assurance ? theme.error : theme.border },
              errors.Date_Expir_Assurance && { borderWidth: 2 },
            ]}
            onPress={openAssuranceDate}
          >
            <MaterialCommunityIcons name="calendar" size={18} color={theme.textMuted} />
            <Text style={[styles.dateButtonText, { color: formData.Date_Expir_Assurance ? theme.text : theme.textMuted }]}>
              {formData.Date_Expir_Assurance || 'Date expiration assurance'}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={theme.textMuted} />
          </TouchableOpacity>
          {Platform.OS === 'ios' && showAssuranceDate && (
            <DateTimePicker
              value={formData.Date_Expir_Assurance ? new Date(formData.Date_Expir_Assurance + 'T12:00:00') : new Date()}
              mode="date"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (event.type === 'dismissed') {
                  setShowAssuranceDate(false);
                  return;
                }
                if (selectedDate) {
                  const formatted = localDay(selectedDate);
                  setFormData({ ...formData, Date_Expir_Assurance: formatted });
                }
              }}
            />
          )}
          {errors.Date_Expir_Assurance && (
            <Text style={[styles.errorText, { color: theme.error }]}>
              <MaterialCommunityIcons name="alert-circle" size={12} /> {errors.Date_Expir_Assurance}
            </Text>
          )}

          <TouchableOpacity
            style={[
              styles.dateButton,
              { backgroundColor: theme.background, borderColor: errors.visiteTech ? theme.error : theme.border },
              errors.visiteTech && { borderWidth: 2 },
            ]}
            onPress={openVisiteDate}
          >
            <MaterialCommunityIcons name="calendar-check" size={18} color={theme.textMuted} />
            <Text style={[styles.dateButtonText, { color: formData.visiteTech ? theme.text : theme.textMuted }]}>
              {formData.visiteTech || 'Date visite technique'}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={theme.textMuted} />
          </TouchableOpacity>
          {Platform.OS === 'ios' && showVisiteDate && (
            <DateTimePicker
              value={formData.visiteTech ? new Date(formData.visiteTech + 'T12:00:00') : new Date()}
              mode="date"
              display="spinner"
              onChange={(event, selectedDate) => {
                if (event.type === 'dismissed') {
                  setShowVisiteDate(false);
                  return;
                }
                if (selectedDate) {
                  const formatted = localDay(selectedDate);
                  setFormData({ ...formData, visiteTech: formatted });
                }
              }}
            />
          )}
          {errors.visiteTech && (
            <Text style={[styles.errorText, { color: theme.error }]}>
              <MaterialCommunityIcons name="alert-circle" size={12} /> {errors.visiteTech}
            </Text>
          )}
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Capacité</Text>

          <FormField
            label="Capacité globale"
            icon="weight"
            value={formData.Capacite}
            onChangeText={(text) => setFormData({ ...formData, Capacite: text })}
            placeholder="4"
            keyboardType="numeric"
            required
            error={errors.Capacite}
          />
          <FormField
            label="Capacité passagers"
            icon="seat-passenger"
            value={formData.CapacitePassagers}
            onChangeText={(text) => setFormData({ ...formData, CapacitePassagers: text })}
            placeholder="16"
            keyboardType="numeric"
            required
            error={errors.CapacitePassagers}
          />
          <FormField
            label="Capacité poids (kg)"
            icon="weight-kilogram"
            value={formData.CapacitePoids}
            onChangeText={(text) => setFormData({ ...formData, CapacitePoids: text })}
            placeholder="200"
            keyboardType="numeric"
            error={errors.CapacitePoids}
          />
          <FormField
            label="Volume bagages (L)"
            icon="bag-suitcase"
            value={formData.VolumeBagages}
            onChangeText={(text) => setFormData({ ...formData, VolumeBagages: text })}
            placeholder="300"
            keyboardType="numeric"
            error={errors.VolumeBagages}
          />
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Kilométrages, statut et commission</Text>

          <FormField
            label="Kilométrage actuel"
            icon="gauge"
            value={formData.kilometrage}
            onChangeText={(text) => setFormData({ ...formData, kilometrage: text })}
            placeholder="12500"
            keyboardType="numeric"
            required
            error={errors.kilometrage}
          />
          <FormField
            label="Commission fixe par course"
            icon="cash"
            value={formData.commission_fixe_course}
            onChangeText={(text) => setFormData({ ...formData, commission_fixe_course: text })}
            placeholder="500"
            keyboardType="numeric"
            error={errors.commission_fixe_course}
          />
          {editingVehicule?.statut !== 'en_mission' && <SelectField label="Statut"
            value={formData.statut_enum}
            options={statutOptions}
            onSelect={(value) => setFormData({ ...formData, statut_enum: value as VehiculeFormState['statut_enum'] })}
          />}
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.surface }]}>
          <Text style={[styles.formTitle, { color: theme.text }]}>Affectation</Text>

          <ScopeFields agency={formData.Idagence} branch={formData.Idsuccursale} lockAgency={isEditing}
            onAgency={Idagence => setFormData(old => ({ ...old, Idagence, Idchauffeur: '', Idsuccursale: '' }))}
            onBranch={Idsuccursale => setFormData(old => ({ ...old, Idsuccursale }))} />
          {errors.Idagence && <Text style={{ color: theme.error }}>Choisissez une agence</Text>}
          <SelectField
            label="Propriétaire"
            value={formData.proprietaire_type}
            options={proprietaireOptions}
            onSelect={(value) => setFormData({ ...formData, proprietaire_type: value as VehiculeFormState['proprietaire_type'] })}
          />
          {formData.proprietaire_type === 'chauffeur' && (
            <SelectField label="Chauffeur propriétaire" value={formData.Idchauffeur} required
              options={owners.data ?? []} onSelect={Idchauffeur => setFormData({ ...formData, Idchauffeur })}
              error={owners.error?.message || errors.Idchauffeur || (owners.data?.length === 0 ? 'Aucun profil chauffeur dans cette agence' : undefined)} />
          )}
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
              {isEditing ? 'Enregistrer' : 'Créer le véhicule'}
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
  submitButton: {
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 16,
    elevation: 2,
  },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
    marginBottom: 16,
  },
  dateButtonText: { flex: 1, fontSize: 16, marginLeft: 8 },
  errorText: { fontSize: 12, marginTop: 4 },
});

export default VehiculeFormScreen;
