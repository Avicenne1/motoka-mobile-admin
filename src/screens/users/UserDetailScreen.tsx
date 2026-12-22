import AccountIdentity from './AccountIdentity';
import { isManager, roleHelp } from './accounts';
import { ContactActions } from '../../components/DetailSummary';
import React from 'react';
import { ScrollView, RefreshControl, Text, View, Alert, ActivityIndicator } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import { usersApi } from '../../api/users';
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
  const editable = Number(id) !== Number(user?.id) && account.role_enum !== 'superAdmin' && (role === 'superAdmin' || account.role_enum !== 'adminAgence');
  const busy = update.isPending || detail.isFetching;
  const status = account.est_actif ? 'Désactiver' : 'Réactiver';
  return <ScrollView refreshControl={<RefreshControl refreshing={detail.isRefetching} onRefresh={detail.refetch}/>} style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <AccountIdentity account={account}/>
      {!!account.telephone && <Text style={{ color: theme.text }}>{account.telephone}</Text>}
      <ContactActions phone={account.telephone} email={account.email}/>
      {!!roleHelp[account.role_enum] && <Text style={{ color: theme.textSecondary }}>{roleHelp[account.role_enum]}</Text>}
    </View>
    {editable ? <>
      <Action label="Modifier le compte" disabled={busy} onPress={() => navigation.navigate('UserForm', { account })} />
      {isManager(account) ? <Text style={{ color: theme.textSecondary }}>Pour changer l’affectation, désactiver ou supprimer ce compte, retirez d’abord sa responsabilité dans la fiche de la succursale.</Text> : <>
      <Action label={status} disabled={busy} onPress={() => Alert.alert(status + ' ce compte ?', account.email, [
        { text: 'Annuler' }, { text: 'Confirmer', onPress: () => update.mutate(!account.est_actif) },
      ])} />
      <Action label="Supprimer le compte" danger disabled={busy} onPress={() => Alert.alert('Suppression définitive', account.email, [
        { text: 'Annuler' }, { text: 'Supprimer', style: 'destructive', onPress: () => update.mutate('delete') },
      ])} />
      </>}
    </> : <Text style={{ color: theme.textSecondary }}>{id === user?.id ? 'Vous pouvez modifier votre mot de passe dans Mon profil.' : 'Compte protégé.'}</Text>}
  </ScrollView>;
}
