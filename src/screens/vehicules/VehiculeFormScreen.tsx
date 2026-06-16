//src/screens/vehicules/VehiculeFormScreen.tsx
import React, { useState } from 'react';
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
import { useRoute, useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { vehiculesApi } from '../../api/vehicules';
import { Vehicule, TypeVehiculeEnum } from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {RouteProp} from '@react-navigation/native';
import { VehiculeStackParamList } from '../../navigation/AppNavigator';
import { useAuthStore} from '../../stores/authStore'



type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

type VehiculeFormRouteParams = {
  params: { vehicule?: Vehicule };
};

interface FormErrors {
  immatriculation?: string;
  TypeVehicule?: string;
  marque?: string;
  Capacite?: string;
  kilometrage?: string;
  CapacitePassagers?: string;
  visiteTech?:string;
  Date_Expir_Assurance?:string
}

const VehiculeFormScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const route = useRoute<RouteProp<VehiculeStackParamList, 'VehiculeForm'>>()
  const editingVehicule = route.params?.vehicule as Vehicule;
  const isEditing = !!editingVehicule;
  const { user } = useAuthStore();
  const [formData, setFormData] = useState({
    immatriculation: editingVehicule?.immatriculation || '',
    TypeVehicule: editingVehicule?.type ?? ('taxi' as TypeVehiculeEnum),
    marque: editingVehicule?.marque || '',
    modele: editingVehicule?.modele || '',
    couleur: editingVehicule?.couleur || '',
    annee: editingVehicule?.annee || '',
    Capacite: editingVehicule?.capacite.globale? String(editingVehicule.capacite.globale) : '',
    CapacitePassagers: editingVehicule?.capacite.passagers? String(editingVehicule.capacite.passagers) : '',
    CapacitePoids: editingVehicule?.capacite.poids ? String(editingVehicule.capacite.poids) : '',
    VolumeBagages: editingVehicule?.capacite.volume_bagages ? String(editingVehicule.capacite.volume_bagages) : '',
    statut_enum: editingVehicule?.statut || 'disponible',
    Date_Expir_Assurance: editingVehicule?.dates_importantes.expiration_assurance || '',
    visiteTech: editingVehicule?.dates_importantes.visite_technique || '',
    kilometrage: editingVehicule?.kilometrage ? String(editingVehicule.kilometrage) : '',
    proprietaire_type: editingVehicule?.proprietaire_type || 'agence',
    Idchauffeur: editingVehicule?.Idchauffeur ? String(editingVehicule.Idchauffeur) : '',
    Idagence: editingVehicule?.Idagence ? String(editingVehicule.Idagence) : '',
});

  const [errors, setErrors] = useState<FormErrors>({});

  const typeOptions = [
    { value: 'bus', label: 'Bus', icon: 'bus' as IconName },
    { value: 'taxi', label: 'Taxi', icon: 'taxi' as IconName},
    { value: 'camion', label: 'Camion', icon: 'truck-delivery' as IconName },
    { value: 'moto', label: 'Moto', icon: 'motorbike' as IconName },
  ];

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.immatriculation.trim()) {
      newErrors.immatriculation = 'L\'immatriculation est obligatoire';
    }

    if (!formData.TypeVehicule) {
      newErrors.TypeVehicule = 'Le type est obligatoire';
    }

    if (!formData.marque.trim()) {
      newErrors.marque = 'La marque est obligatoire';
    }

    if (formData.Capacite && isNaN(Number(formData.Capacite))) {
      newErrors.Capacite = 'La capacité doit être un nombre';
    }

    if (formData.kilometrage && isNaN(Number(formData.kilometrage))) {
      newErrors.kilometrage = 'Le kilométrage doit être un nombre';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const createMutation = useMutation({
    mutationFn: vehiculesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicules'] });
      navigation.goBack();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Parameters<typeof vehiculesApi.update>[1]) =>
      vehiculesApi.update(editingVehicule!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicules'] });
      queryClient.invalidateQueries({ queryKey: ['vehicule', editingVehicule!.id] });
      navigation.goBack();
    },
  });

  const handleSubmit = () => {
    if (!validate()) return;

    const data = {
        // Champs obligatoires
        immatriculation: formData.immatriculation.trim().toUpperCase(), 
        TypeVehicule: formData.TypeVehicule as TypeVehiculeEnum,        
        marque: formData.marque.trim() || undefined,                    
        Capacite: formData.Capacite ? parseInt(formData.Capacite) : undefined, 
        CapacitePassagers: formData.CapacitePassagers ? parseInt(formData.CapacitePassagers) : undefined, 
        Date_Expir_Assurance: formData.Date_Expir_Assurance,            
        visiteTech: formData.visiteTech,                              
        kilometrage: formData.kilometrage ? parseInt(formData.kilometrage) : undefined,

        // Champs optionnels
        modele: formData.modele.trim() || undefined,                    
        couleur: formData.couleur.trim() || undefined,                  
        annee: formData.annee || undefined,                             
        CapacitePoids: formData.CapacitePoids ? parseFloat(formData.CapacitePoids) : undefined,
        VolumeBagages: formData.VolumeBagages ? parseFloat(formData.VolumeBagages) : undefined, 
        statut_enum: formData.statut_enum,                              
        proprietaire_type: formData.proprietaire_type,                  
        Idchauffeur: formData.proprietaire_type === 'chauffeur'
        ? (formData.Idchauffeur ? parseInt(formData.Idchauffeur) : undefined)
        : undefined,                                                 

        // Champ conditionnel (superAdmin uniquement)
        Idagence: user?.role_enum === 'superAdmin'
        ? (formData.Idagence ? parseInt(formData.Idagence) : undefined)
        : undefined,                                                  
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
          <Text style={[styles.formTitle, { color: theme.text }]}>
            Informations du véhicule
          </Text>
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
            placeholder="2024"
          />
           <Text style={[styles.formTitle, { color: theme.text }]}></Text>
           <Text style={[styles.formTitle, { color: theme.text }]}>Dates importantes</Text>
           <FormField
            label="Date expiration assurance"
            icon="calendar"
            value={formData.Date_Expir_Assurance}
            onChangeText={(text) => setFormData({ ...formData, Date_Expir_Assurance: text })}
            placeholder="2026-12-31"
            required
            error={errors.Date_Expir_Assurance}
          />
          <FormField
            label="Date visite technique"
            icon="calendar-check"
            value={formData.visiteTech}
            onChangeText={(text) => setFormData({ ...formData, visiteTech: text })}
            placeholder="2026-11-30"
            required
            error={errors.visiteTech}
          />
          <Text style={[styles.formTitle, { color: theme.text }]}></Text>
          <Text style={[styles.formTitle, { color: theme.text }]}>Capacité</Text>
          <FormField
            label="Capacité places"
            icon="weight"
            value={formData.Capacite}
            onChangeText={(text) => setFormData({ ...formData, Capacite: text })}
            placeholder="18"
            keyboardType="numeric"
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
          />
            <FormField
                label="Volume bagages (L)"
                icon="bag-suitcase"
                value={formData.VolumeBagages}
                onChangeText={(text) => setFormData({ ...formData, VolumeBagages: text })}
                placeholder="300"
                keyboardType="numeric"
            />
            <Text style={[styles.formTitle, { color: theme.text }]}></Text>
            <Text style={[styles.formTitle, { color: theme.text }]}>Kilométrages et statut</Text>
            <FormField
                label="Kilométrage actuel"
                icon="gauge"
                value={formData.kilometrage}
                onChangeText={(text) => setFormData({ ...formData, kilometrage: text })}
                placeholder="12500"
                keyboardType="numeric"
                error={errors.kilometrage}
            />
            <SelectField
                label="Propriétaire"
                value={formData.proprietaire_type}
                options={[
                    { value: 'agence', label: 'Agence', icon: 'office-building' as IconName },
                    { value: 'chauffeur', label: 'Chauffeur', icon: 'account' as IconName },
                ]}
                onSelect={(value) => setFormData({ ...formData, proprietaire_type: value })}
            />
            {formData.proprietaire_type === 'chauffeur' && (
                <FormField
                    label="ID Chauffeur"
                    icon="account"
                    value={formData.Idchauffeur}
                    onChangeText={(text) => setFormData({ ...formData, Idchauffeur: text })}
                    placeholder="12"
                    keyboardType="numeric"
                />
            )}
            {user?.role_enum === 'superAdmin' && (
                <FormField
                    label="ID Agence"
                    icon="office-building"
                    value={formData.Idagence}
                    onChangeText={(text) => setFormData({ ...formData, Idagence: text })}
                    placeholder="1"
                    keyboardType="numeric"
                    required
                />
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
});

export default VehiculeFormScreen