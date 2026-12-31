import { useSubmitMutation } from '../../hooks/useSubmitMutation';
import { FeedbackScroll, FieldError } from '../../components/forms/FeedbackScroll';
// src/screens/succursales/SuccursaleFormScreen.tsx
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
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { succursalesApi } from '../../api/succursales';
import { Succursale } from '../../types/models';
import FormField from '../../components/forms/FormField';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { RouteProp } from '@react-navigation/native';
import { SuccursaleStackParamList } from '../../navigation/AppNavigator';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import SelectField from '../../components/forms/SelectField';
import { agencesApi } from '../../api/agences';
import { useAuthStore } from '../../stores/authStore';

interface FormErrors {
  ville?: string;
  agency?: string;
  nom?: string;
  adresse?: string;
  telephone?: string;
}

const SuccursaleFormScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation<NativeStackNavigationProp<SuccursaleStackParamList>>();
  const route = useRoute<RouteProp<SuccursaleStackParamList, 'SuccursaleForm'>>();
  const queryClient = useQueryClient();

  const editingSuccursale = route.params?.succursale as Succursale | undefined;
  const isEditing = !!editingSuccursale;
  const [errors, setErrors] = useState<FormErrors>({});

  const { user, role } = useAuthStore();
  const agencies = useQuery({
    queryKey: ['agences', 'all'], queryFn: agencesApi.getAllAgences, enabled: role === 'superAdmin' && !isEditing,
  });
  const [formData, setFormData] = useState({
    nom: editingSuccursale?.nom || '',
    ville: editingSuccursale?.ville || '',
    adresse: editingSuccursale?.adresse || '',
    telephone: editingSuccursale?.telephone || '',
    manager: editingSuccursale?.Idmanager?.toString() ?? '',
    agency: String(editingSuccursale?.Idagence ?? (role === 'adminAgence' ? user?.Idagence ?? '' : '')),
  });

  const managers = useQuery({
    queryKey: ['responsables', formData.agency, editingSuccursale?.Idsuccursale],
    queryFn: () => succursalesApi.managers(Number(formData.agency), editingSuccursale?.Idsuccursale),
    enabled: !!formData.agency,
  });

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.nom.trim()) {
      newErrors.nom = 'Le nom est obligatoire';
    }

    if (!formData.adresse.trim()) {
      newErrors.adresse = "L'adresse est obligatoire";
    }

    if (!formData.telephone.trim()) {
      newErrors.telephone = 'Le téléphone est obligatoire';
    }

    if (!formData.agency) newErrors.agency = 'Sélectionnez une agence';
    if (!formData.ville.trim()) newErrors.ville = 'La ville est obligatoire';
    if (formData.ville.trim().length > 100) newErrors.ville = '100 caractères maximum';
    if (formData.nom.trim().length > 100) newErrors.nom = '100 caractères maximum';
    if (formData.adresse.trim().length > 255) newErrors.adresse = '255 caractères maximum';
    if (formData.telephone.trim().length > 50) newErrors.telephone = '50 caractères maximum';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const save = useSubmitMutation({
    mutationFn: () => {
      const fields = {
        nom: formData.nom.trim(), ville: formData.ville.trim(),
        adresse: formData.adresse.trim(), telephone: formData.telephone.trim(),
        Idmanager: formData.manager ? Number(formData.manager) : null,
      };
      return editingSuccursale
        ? succursalesApi.update(editingSuccursale.Idsuccursale, fields)
        : succursalesApi.create({ ...fields, Idagence: Number(formData.agency) });
    },
    onSuccess: branch => {
      for (const queryKey of [['succursales'], ['succursale', branch.Idsuccursale], ['responsables'],
        ['abonnements', 'agence', branch.Idagence], ['agence', branch.Idagence]]) {
        queryClient.invalidateQueries({ queryKey });
      }
      if (isEditing) navigation.goBack();
      else navigation.replace('SuccursaleDetail', { succursaleId: branch.Idsuccursale });
    },
  });

  const handleSubmit = () => {
    if (isPending) return;
    if (!save.isPending && validate()) save.mutate();
  };
  const isPending = save.isPending;
  const errorMessage = save.error?.message ?? agencies.error?.message ?? managers.error?.message;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <FeedbackScroll errors={errors} style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.header, { backgroundColor: theme.surface }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {isEditing ? 'Modifier la succursale' : 'Nouvelle succursale'}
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
            Informations générales
          </Text>

          {role === 'superAdmin' && !isEditing && <SelectField label="Agence" required
            value={formData.agency} error={errors.agency}
            options={(agencies.data ?? []).map(a => ({ value: String(a.Idagence), label: a.nom }))}
            onSelect={agency => setFormData({ ...formData, agency, manager: '' })} />}
          <FormField label="Ville" icon="city" value={formData.ville} required
            onChangeText={ville => setFormData({ ...formData, ville })} placeholder="Butembo" error={errors.ville} />
          <FormField
            label="Nom de la succursale"
            icon="domain"
            value={formData.nom}
            onChangeText={(text) => setFormData({ ...formData, nom: text })}
            placeholder="Succursale de Butembo"
            required
            error={errors.nom}
          />

          <FormField
            label="Adresse"
            icon="map-marker"
            value={formData.adresse}
            onChangeText={(text) => setFormData({ ...formData, adresse: text })}
            placeholder="Boulevard Président de la République, Butembo"
            required
            error={errors.adresse}
          />

          <FormField
            label="Téléphone"
            icon="phone"
            value={formData.telephone}
            onChangeText={(text) => setFormData({ ...formData, telephone: text })}
            placeholder="+243 97 000 00 00"
            keyboardType="phone-pad"
            required
            error={errors.telephone}
          />

          {!!formData.agency && <SelectField label="Responsable" value={formData.manager}
            options={[{ value: '', label: 'Sans responsable' }, ...(managers.data ?? []).map(m => ({
              value: String(m.id), label: m.name + ' · ' + m.email,
            }))]} onSelect={manager => setFormData({ ...formData, manager })} />}
          {managers.isLoading && <ActivityIndicator color={theme.primary} />}
          {managers.data?.length === 0 && <Text style={{ color: theme.textSecondary }}>
            Aucun administrateur de succursale disponible. Vous pourrez en affecter un ultérieurement.
          </Text>}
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
              {isEditing ? 'Enregistrer les modifications' : 'Créer la succursale'}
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

export default SuccursaleFormScreen;
