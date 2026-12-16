import React from 'react';
import { ScrollView, Text, View, Alert, ActivityIndicator } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import { roleNames, usersApi } from '../../api/users';
import { Action, refreshAccounts, styles } from './shared';

export default function UserDetailScreen({ route, navigation }: NativeStackScreenProps<MoreStackParamList, 'UserDetail'>) {
  const { id } = route.params;
  const { role, user } = useAuthStore();
  const theme = useThemeColors();
  const client = useQueryClient();
  const detail = useQuery({ queryKey: ['users', 'detail', id], queryFn: () => usersApi.get(id) });
  const account = detail.data;
  const update = useMutation({
    mutationFn: async (action: boolean | 'delete') => {
      if (action === 'delete') await usersApi.remove(id);
      else await usersApi.setActive(id, action);
    },
    onSuccess: (_, action) => {
      if (action === 'delete') navigation.goBack();
      refreshAccounts(client);
    },
    onError: e => Alert.alert('Opération refusée', e.message),
  });
  if (detail.isLoading) return <ActivityIndicator color={theme.primary} />;
  if (!account) return <Action label={(detail.error?.message ?? 'Compte introuvable') + ' · Réessayer'} onPress={() => detail.refetch()} />;
  const editable = id !== user?.id && account.role_enum !== 'superAdmin' && (role === 'superAdmin' || account.role_enum !== 'adminAgence');
  const busy = update.isPending || detail.isFetching;
  const status = account.est_actif ? 'Désactiver' : 'Réactiver';
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <Text style={[styles.heading, { color: theme.text }]}>{account.name} {account.prenom}</Text>
      <Text style={{ color: account.est_actif ? theme.success : theme.error }}>{account.est_actif ? 'Actif' : 'Désactivé'}</Text>
      {Object.entries({
        Rôle: roleNames[account.role_enum], Agence: account.agence?.nom, Succursale: account.succursale?.nom,
        'E-mail': account.email, Téléphone: account.telephone,
      }).map(([key, value]) => <View key={key} style={{ paddingVertical: 6 }}>
        <Text style={{ color: theme.textSecondary }}>{key}</Text>
        <Text style={{ color: theme.text, fontSize: 16 }}>{value ?? '—'}</Text>
      </View>)}
    </View>
    {editable ? <>
      <Action label="Modifier le compte" disabled={busy} onPress={() => navigation.navigate('UserForm', { account })} />
      <Action label={status} disabled={busy} onPress={() => Alert.alert(status + ' ce compte ?', account.email, [
        { text: 'Annuler' }, { text: 'Confirmer', onPress: () => update.mutate(!account.est_actif) },
      ])} />
      <Action label="Supprimer le compte" danger disabled={busy} onPress={() => Alert.alert('Suppression définitive', account.email, [
        { text: 'Annuler' }, { text: 'Supprimer', style: 'destructive', onPress: () => update.mutate('delete') },
      ])} />
    </> : <Text style={{ color: theme.textSecondary }}>{id === user?.id ? 'Vous pouvez modifier votre mot de passe dans Mon profil.' : 'Compte protégé.'}</Text>}
  </ScrollView>;
}
