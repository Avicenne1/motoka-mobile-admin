import { useSubmitMutation } from '../../hooks/useSubmitMutation';
import { FeedbackScroll, FieldError } from '../../components/forms/FeedbackScroll';
import { useSectionGuide } from '../../components/forms/SectionGuide';
import DateField from '../../components/forms/DateField';
// src/screens/agences/AgenceFormScreen.tsx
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
import { useRoute, useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { agencesApi } from '../../api/agences';
import { Agence, PlanEnum} from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {RouteProp} from '@react-navigation/native';
import { AgenceStackParamList } from '../../navigation/AppNavigator';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface FormErrors {
  nom?: string;
  slug?: string;
  ExpirationDate?: string;
  email?: string;
  telephone?: string;
  adresse?: string;
  plan_enum?: string;
}

const AgenceFormScreen = () => {
  const theme = useThemeColors();
  const guide = useSectionGuide(["Identité","Coordonnées","Abonnement"]);
  const navigation = useNavigation<NativeStackNavigationProp<AgenceStackParamList>>();
  const route = useRoute<RouteProp<AgenceStackParamList, 'AgenceForm'>>();
  const queryClient = useQueryClient();

  // Mode édition si agence passée en paramètre
  const editingAgence = route.params?.agence as Agence | undefined;
  const isEditing = !!editingAgence;
   const [errors, setErrors] = useState<FormErrors>({});

  const [formData, setFormData] = useState({
    nom: editingAgence?.nom || '',
    email: editingAgence?.email || '',
    telephone: editingAgence?.telephone || '',
    adresse: editingAgence?.adresse || '',
    plan_enum: editingAgence?.plan_enum ?? 'starter',
    slug: editingAgence?.slug ?? '',
    expiration: editingAgence?.ExpirationDate?.slice(0, 10) ?? '',
  });

  const planOptions : {value: PlanEnum, label:string; icon?: IconName}[]= [
    { value: 'starter', label: 'Starter', icon: 'star-outline' },
    { value: 'business', label: 'Business', icon: 'star-half-full' },
    { value: 'enterprise', label: 'Enterprise', icon: 'star' },
  ];

  const generateSlug = (nom: string) =>
  nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');


  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.nom.trim()) {
      newErrors.nom = 'Le nom est obligatoire';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'L\'email est obligatoire';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'L\'email n\'est pas valide';
    }

    if (!/^\+?\d{8,19}$/.test(formData.telephone.replace(/\s/g, ''))) {
      newErrors.telephone = 'Le téléphone n\'est pas valide';
    }

    if (formData.nom.trim().length > 50) newErrors.nom = '50 caractères maximum';
    if (formData.adresse.trim().length > 50) newErrors.adresse = '50 caractères maximum';
    const slug = formData.slug.trim() || generateSlug(formData.nom.trim());
    if (!/^[a-z0-9_-]{1,50}$/.test(slug)) newErrors.slug = 'Utilisez des lettres minuscules, chiffres, tirets ou _';
    const date = formData.expiration.trim();
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date)) newErrors.ExpirationDate = 'Date invalide';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const save = useSubmitMutation({
    mutationFn: (data: Parameters<typeof agencesApi.create>[0]) =>
      editingAgence ? agencesApi.update(editingAgence.Idagence, data) : agencesApi.create(data),
    onSuccess: agency => {
      queryClient.invalidateQueries({ queryKey: ['agences'] });
      queryClient.invalidateQueries({ queryKey: ['abonnements', 'agence', agency.Idagence] });
      queryClient.invalidateQueries({ queryKey: ['agence', agency.Idagence] });
      if (editingAgence) navigation.goBack();
      else navigation.replace('AgenceDetail', { agenceId: agency.Idagence });
    },
  });

  const handleSubmit = () => {
    if (isPending) return;
    if (!validate()) return;

    const data = {
      nom: formData.nom.trim(),
      slug: formData.slug.trim() || generateSlug(formData.nom.trim()),
      email: formData.email.trim(),
      telephone: formData.telephone.replace(/\s/g, ''),
      ExpirationDate: formData.expiration.trim() || null,
      adresse: formData.adresse.trim() || null,
      plan_enum: formData.plan_enum as PlanEnum,
    };

    save.mutate(data);
  };

  const isPending = save.isPending;
  const errorMessage = save.error?.message;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <FeedbackScroll errors={errors} {...guide.scroll} style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.surface }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {isEditing ? 'Modifier l\'agence' : 'Nouvelle agence'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {guide.bar}
        {/* Error global */}
        {errorMessage && (
          <View style={[styles.errorBanner, { backgroundColor: theme.error + '20' }]}>
            <MaterialCommunityIcons name="alert-circle" size={18} color={theme.error} />
            <Text style={[styles.errorBannerText, { color: theme.error }]}>{errorMessage}</Text>
          </View>
        )}

        {/* Form */}
        <View onLayout={guide.mark(0)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(0)}

          <FormField
            label="Nom de l'agence"
            icon="office-building"
            value={formData.nom}
            onChangeText={(text) => setFormData({ ...formData, nom: text })}
            placeholder="Agence Beni"
            required
            error={errors.nom}
          />

          <FormField label="Identifiant" icon="link" value={formData.slug}
            placeholder={generateSlug(formData.nom) || 'Généré à partir du nom'} autoCapitalize="none"
            onChangeText={slug => setFormData({ ...formData, slug })} error={errors.slug} />
          </View>
        <View onLayout={guide.mark(1)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(1)}
          <FormField
            label="Email"
            icon="email"
            value={formData.email}
            onChangeText={(text) => setFormData({ ...formData, email: text })}
            placeholder="contact@beni-transport.com"
            keyboardType="email-address"
            autoCapitalize="none"
            required
            error={errors.email}
          />

          <FormField
            label="Téléphone"
            icon="phone"
            value={formData.telephone}
            onChangeText={(text) => setFormData({ ...formData, telephone: text })}
            placeholder="+243 99 000 00 00"
            keyboardType="phone-pad" required
            error={errors.telephone}
          />

          <FormField
            label="Adresse"
            icon="map-marker"
            value={formData.adresse}
            onChangeText={(text) => setFormData({ ...formData, adresse: text })}
            placeholder="Rue 10, Beni"
            error={errors.adresse}
          />
          </View>
        <View onLayout={guide.mark(2)} style={[styles.formCard, { backgroundColor: theme.surface }]}>
          {guide.heading(2)}
          <DateField label="Expiration de l’abonnement" value={formData.expiration} onSelect={expiration => setFormData({ ...formData, expiration })}
            error={errors.ExpirationDate} />
          <SelectField
            label="Formule d'abonnement"
            value={formData.plan_enum}
            options={planOptions}
            onSelect={(value) => setFormData({ ...formData, plan_enum: value as PlanEnum })}
            required
            error={errors.plan_enum}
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
              {isEditing ? 'Enregistrer les modifications' : 'Créer l\'agence'}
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

export default AgenceFormScreen;