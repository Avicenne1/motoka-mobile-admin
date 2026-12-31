import { uniqueRows } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import { ListSkeleton, SearchBar } from '../../components/ListHeader';
import React, { useState, useEffect } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { usersApi, roleNames } from '../../api/users';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import ChoiceRow from '../../components/ChoiceRow';
import AccountIdentity from './AccountIdentity';
import { visibleRole } from './accounts';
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
    queryKey: ['users', 'list', user?.id, role, filters], initialPageParam: 1,
    queryFn: ({ pageParam }) => usersApi.list(pageParam, filters),
    getNextPageParam: p => p.current_page < p.last_page ? p.current_page + 1 : undefined,
  });
  const count = [search, job, active, branch, role === 'superAdmin' && agency].filter(Boolean).length;
  return <FlatList style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
    keyboardShouldPersistTaps="handled" data={uniqueRows(list.data?.pages, row => row.id)}
    keyExtractor={item => String(item.id)} refreshing={list.isRefetching} onRefresh={list.refetch}
    onEndReached={() => { if (list.hasNextPage && !list.isFetching && !list.error) void list.fetchNextPage(); }}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <Action label="Créer un utilisateur" onPress={() => navigation.navigate('UserForm')} />
      <SearchBar value={search} change={setSearch} hint="Nom, e-mail ou téléphone"/>
      <ChoiceRow label="Statut" selected={active} select={setActive} options={[
        { value: '', label: 'Tous' }, { value: '1', label: 'Actifs' }, { value: '0', label: 'Désactivés' }]}/>
      <ChoiceRow label="Rôle" selected={job} select={setJob} options={[{ value: '', label: 'Tous les rôles' },
        ...Object.entries(roleNames).filter(([key]) => visibleRole(role, key)).map(([value, label]) => ({ value, label }))]}/>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Text style={{ color: theme.textSecondary }}>{list.data?.pages[0].total ?? '…'} comptes</Text>
        {role !== 'adminSuccursale' && <TouchableOpacity onPress={() => setExpanded(!expanded)} style={{ paddingVertical: 10 }}>
          <Text style={{ color: theme.primary }}>{expanded ? 'Masquer' : 'Affectation'}{(branch || (role === 'superAdmin' && agency)) ? ' •' : ''}</Text>
        </TouchableOpacity>}
        {count > 0 && <TouchableOpacity style={{ paddingVertical: 10 }} onPress={() => {
          setSearch(''); setQ(''); setActive(''); setJob(''); setBranch('');
          if (role === 'superAdmin') setAgency('');
        }}><Text style={{ color: theme.primary }}>Réinitialiser</Text></TouchableOpacity>}
      </View>
      {expanded && <View>
        <ScopeFields filter agency={agency} branch={branch} onAgency={v => { setAgency(v); setBranch(''); }} onBranch={setBranch} />
      </View>}
    </View>}
    ListEmptyComponent={!list.isFetching && !list.error ? <EmptyState icon="account-search-outline" title="Aucun compte trouvé." /> : null}
    ListFooterComponent={list.isLoading ? <ListSkeleton/> : list.isFetching ? <ActivityIndicator color={theme.primary} /> :
      list.error ? <Action label={list.error.message + ' · Réessayer'} onPress={() => list.refetch()} /> : null}
    renderItem={({ item }) => <TouchableOpacity style={[styles.card, { backgroundColor: theme.surface }]}
      onPress={() => navigation.navigate('UserDetail', { id: item.id })}>
      <AccountIdentity account={item}/>
    </TouchableOpacity>} />;
}
