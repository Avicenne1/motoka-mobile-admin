import React, { useState, useEffect } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { usersApi, roleNames } from '../../api/users';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import SelectField from '../../components/forms/SelectField';
import { Action, ScopeFields, styles } from './shared';

export default function UserListScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Users'>) {
  const theme = useThemeColors();
  const { role, user } = useAuthStore();
  const [agency, setAgency] = useState(role === 'superAdmin' ? '' : String(user?.Idagence ?? ''));
  const [branch, setBranch] = useState('');
  const [job, setJob] = useState('');
  const [active, setActive] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const filters = { q, Idagence: Number(agency) || undefined, Idsuccursale: Number(branch) || undefined,
    role_enum: job || undefined, est_actif: active === '' ? undefined : Number(active) };
  const list = useInfiniteQuery({
    queryKey: ['users', 'list', filters], initialPageParam: 1,
    queryFn: ({ pageParam }) => usersApi.list(pageParam, filters),
    getNextPageParam: p => p.current_page < p.last_page ? p.current_page + 1 : undefined,
  });
  const count = [job, active, branch, role === 'superAdmin' && agency].filter(Boolean).length;
  return <FlatList style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
    keyboardShouldPersistTaps="handled" data={list.data?.pages.flatMap(p => p.data) ?? []}
    keyExtractor={item => String(item.id)} refreshing={list.isRefetching} onRefresh={list.refetch}
    onEndReached={() => { if (list.hasNextPage && !list.isFetching && !list.error) void list.fetchNextPage(); }}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <Action label="Créer un utilisateur" onPress={() => navigation.navigate('UserForm')} />
      <TextInput style={{ backgroundColor: theme.surface, color: theme.text, padding: 14, borderRadius: 10 }}
        placeholder="Nom, e-mail ou téléphone" placeholderTextColor={theme.textMuted}
        value={search} onChangeText={setSearch} maxLength={100} />
      <TouchableOpacity onPress={() => setExpanded(!expanded)} style={{ paddingVertical: 6 }}>
        <Text style={{ color: theme.primary, fontWeight: '600' }}>
          {expanded ? 'Masquer les filtres' : 'Filtres'} ({count}) · {list.data?.pages[0].total ?? '…'} comptes
        </Text>
      </TouchableOpacity>
      {expanded && <View>
        <SelectField label="Rôle" value={job} onSelect={setJob} options={[{ value: '', label: 'Tous les rôles' },
          ...Object.entries(roleNames).filter(([key]) => role === 'superAdmin' || key !== 'superAdmin').map(([value, label]) => ({ value, label }))]} />
        <SelectField label="Statut" value={active} onSelect={setActive} options={[
          { value: '', label: 'Tous les statuts' }, { value: '1', label: 'Actifs' }, { value: '0', label: 'Désactivés' }]} />
        <ScopeFields filter agency={agency} branch={branch} onAgency={v => { setAgency(v); setBranch(''); }} onBranch={setBranch} />
      </View>}
    </View>}
    ListEmptyComponent={!list.isFetching && !list.error ? <Text style={{ color: theme.textSecondary }}>Aucun compte trouvé.</Text> : null}
    ListFooterComponent={list.isFetching ? <ActivityIndicator color={theme.primary} /> :
      list.error ? <Action label={list.error.message + ' · Réessayer'} onPress={() => list.refetch()} /> : null}
    renderItem={({ item }) => <TouchableOpacity style={[styles.card, { backgroundColor: theme.surface }]}
      onPress={() => navigation.navigate('UserDetail', { id: item.id })}>
      <Text style={[styles.heading, { color: theme.text }]}>{item.name} {item.prenom}</Text>
      <Text style={{ color: theme.textSecondary }}>{item.email}</Text>
      <Text style={{ color: theme.text }}>{roleNames[item.role_enum] ?? item.role_enum} · {item.est_actif ? 'Actif' : 'Désactivé'}</Text>
      {item.agence && <Text style={{ color: theme.textSecondary }}>{item.agence.nom} {item.succursale?.nom}</Text>}
    </TouchableOpacity>} />;
}
