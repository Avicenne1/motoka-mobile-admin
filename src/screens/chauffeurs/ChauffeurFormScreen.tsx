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
  Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { chauffeursApi, CreateChauffeurRequest, UpdateChauffeurRequest} from '../../api/chauffeurs';
import { Chauffeur, StatutChauffeurEnum } from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { RouteProp } from '@react-navigation/native';
import { ChauffeurStackParamList } from '../../navigation/AppNavigator';
import { useAuthStore } from '../../stores/authStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];



interface FormErrors {
  nomChauffeur?: string;
  telephone?: string;
  numeroPermis?: string;
  salaireBase?: string;
  commission?: string;
}



const ChauffeurFormScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<ChauffeurStackParamList, 'ChauffeurForm'>>();
  const queryClient = useQueryClient();

  const editingChauffeur = route.params?.chauffeur as Chauffeur | undefined;
  const isEditing = !!editingChauffeur;
  const {user} = useAuthStore();
  const isSuperAdmin = user?.role_enum === 'superAdmin';
  

  const [formData, setFormData] = useState({
    name: '',
    prenom: '',
    email: '',
    telephone: '',
    password: '',
    password_confirmation: '',
    Idagence: '',
  });

  const [errors, setErrors] = useState<FormErrors>({});

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.nomChauffeur = 'Le nom est obligatoire';
    }

    if (!formData.telephone.trim()) {
      newErrors.telephone = 'Le téléphone est obligatoire';
    } else if (!/^[0-9\s+]{8,}$/.test(formData.telephone)) {
      newErrors.telephone = 'Le téléphone n\'est pas valide';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const createMutation = useMutation({
    mutationFn: (data: CreateChauffeurRequest) => chauffeursApi.create(data),
    onSuccess: (response) => {
        Alert.alert(
            'Compte créé',
            `Email : ${response.email}\nMot de passe : ${response.temp_password}`
        );

        queryClient.invalidateQueries({
            queryKey: ['chauffeurs'],
        });

        navigation.goBack();
        },
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateChauffeurRequest) => chauffeursApi.update(editingChauffeur!.Idchauffeur, data),
    onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['chauffeurs'] });
        queryClient.invalidateQueries({ queryKey: ['chauffeur', editingChauffeur!.Idchauffeur] });
        navigation.goBack();
    },
 });


  const handleSubmit = () => {
  if (!validate()) return;

  const data: CreateChauffeurRequest = {
    name: formData.name.trim(),
    prenom: formData.prenom.trim(),
    email: formData.email.trim(),
    telephone: formData.telephone.trim(),
    password: formData.password,
    password_confirmation:
      formData.password_confirmation,
  };
  
  if (isSuperAdmin) {
    data.Idagence = Number(formData.Idagence);
  }

  createMutation.mutate(data);

  console.log('DATA_ENVOYE =', data)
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
            {isEditing ? 'Modifier le chauffeur' : 'Nouveau chauffeur'}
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
          <Text style={[styles.formTitle, { color: theme.text }]}>Informations personnelles</Text>

          <FormField
            label="Nom complet"
            icon="account"
            value={formData.name}
            onChangeText={(text) => setFormData({ ...formData, name: text })}
            placeholder="Papa Diop"
            required
            error={errors.nomChauffeur}
          />
          <FormField
            label="Email"
            icon="email"
            value={formData.email}
            onChangeText={(text) =>
                setFormData({ ...formData, email: text })
            }
            keyboardType="email-address"
            autoCapitalize="none"
            required
          />

          <FormField
            label="Téléphone"
            icon="phone"
            value={formData.telephone}
            onChangeText={(text) => setFormData({ ...formData, telephone: text })}
            placeholder="771234567"
            keyboardType="phone-pad"
            required
            error={errors.telephone}
          />
          <FormField
            label="Mot de passe"
            icon="lock"
            value={formData.password}
            onChangeText={(text) =>
                setFormData({ ...formData, password: text })
            }
            secureTextEntry
            required
          />

          <FormField
            label="Confirmer le mot de passe"
            icon="lock-check"
            value={formData.password_confirmation}
            onChangeText={(text) =>
                setFormData({
                ...formData,
                password_confirmation: text,
                })
            }
            secureTextEntry
            required
          />
          {isSuperAdmin && (
            <FormField
                label="ID Agence"
                icon="office-building"
                value={formData.Idagence}
                onChangeText={(text) =>
                setFormData({
                    ...formData,
                    Idagence: text,
                })
                }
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
              {isEditing ? 'Enregistrer' : 'Créer le chauffeur'}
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

export default ChauffeurFormScreen;