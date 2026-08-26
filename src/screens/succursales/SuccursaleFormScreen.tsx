// src/screens/succursales/SuccursaleFormScreen.tsx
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
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { succursalesApi } from '../../api/succursales';
import { Succursale } from '../../types/models';
import FormField from '../../components/forms/FormField';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { RouteProp } from '@react-navigation/native';
import { SuccursaleStackParamList } from '../../navigation/AppNavigator';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface FormErrors {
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

  const [formData, setFormData] = useState({
    nom: editingSuccursale?.nom || '',
    adresse: editingSuccursale?.adresse || '',
    telephone: editingSuccursale?.telephone || '',
    manager_id: editingSuccursale?.Idmanager?.toString() || '',
    agence_id: editingSuccursale?.Idagence?.toString() || '',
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
      newErrors.telephone = 'Le telephone est obligatoire';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const createMutation = useMutation({
    mutationFn: succursalesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['succursales'] });
      navigation.goBack();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Succursale>) => succursalesApi.update(editingSuccursale!.Idsuccursale, data),
  });

  const handleSubmit = () => {
    if (!validate()) return;

    const data = {
      nom: formData.nom.trim(),
      adresse: formData.adresse.trim(),
      telephone: formData.telephone.trim(),
      manager_id: formData.manager_id ? parseInt(formData.manager_id) : undefined,
      agence_id: parseInt(formData.agence_id),
    };

    if (isEditing) {
      updateMutation.mutate(data, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['succursales'] });
          queryClient.invalidateQueries({ queryKey: ['succursale', editingSuccursale!.Idsuccursale] });
          navigation.goBack();
        },
      });
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['succursales'] });
          navigation.goBack();
        },
      });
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
            Informations generales
          </Text>

          <FormField
            label="Nom de la succursale"
            icon="domain"
            value={formData.nom}
            onChangeText={(text) => setFormData({ ...formData, nom: text })}
            placeholder="Succursale Thies"
            required
            error={errors.nom}
          />

          <FormField
            label="Adresse"
            icon="map-marker"
            value={formData.adresse}
            onChangeText={(text) => setFormData({ ...formData, adresse: text })}
            placeholder="Avenue Lamine Gueye"
            required
            error={errors.adresse}
          />

          <FormField
            label="Telephone"
            icon="phone"
            value={formData.telephone}
            onChangeText={(text) => setFormData({ ...formData, telephone: text })}
            placeholder="771234567"
            keyboardType="phone-pad"
            required
            error={errors.telephone}
          />

          <FormField
            label="ID Manager (optionnel)"
            icon="account"
            value={formData.manager_id}
            onChangeText={(text) => setFormData({ ...formData, manager_id: text })}
            placeholder="3"
            keyboardType="numeric"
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
              {isEditing ? 'Enregistrer les modifications' : 'Creer la succursale'}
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

export default SuccursaleFormScreen;
