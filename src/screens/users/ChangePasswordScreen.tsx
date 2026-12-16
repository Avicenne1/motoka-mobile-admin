import React, { useState } from 'react';
import { ScrollView, Text, Alert } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { usersApi } from '../../api/users';
import FormField from '../../components/forms/FormField';
import { useThemeColors } from '../../stores/themeStore';
import { Action, styles } from './shared';

export default function ChangePasswordScreen() {
  const navigation = useNavigation();
  const theme = useThemeColors();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const save = useMutation({
    mutationFn: () => usersApi.changePassword(current, password, confirm),
    onSuccess: () => {
      navigation.goBack();
      Alert.alert('Mot de passe modifié', 'Les autres sessions ont été fermées.');
    },
  });
  const valid = !!current && password.length >= 6 && password !== current && password === confirm;
  return <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}>
    <Text style={{ color: theme.textSecondary }}>Choisissez un mot de passe différent d’au moins six caractères. Vos autres sessions seront fermées.</Text>
    <FormField label="Mot de passe actuel" secureTextEntry value={current} onChangeText={setCurrent} autoCapitalize="none" />
    <FormField label="Nouveau mot de passe" secureTextEntry value={password} onChangeText={setPassword} autoCapitalize="none" />
    <FormField label="Confirmation" secureTextEntry value={confirm} onChangeText={setConfirm} autoCapitalize="none"
      error={confirm && password !== confirm ? 'Les mots de passe ne correspondent pas.' : undefined} />
    {save.error && <Text style={{ color: theme.error }}>{save.error.message}</Text>}
    <Action label="Modifier le mot de passe" disabled={!valid || save.isPending} onPress={() => save.mutate()} />
  </ScrollView>;
}
