import { MaterialCommunityIcons } from '@expo/vector-icons';
import ChoiceRow from '../../components/ChoiceRow';
import { ListSkeleton } from '../../components/ListHeader';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { MainTabParamList, MoreStackParamList } from '../../navigation/AppNavigator';
import { notificationsApi } from '../../api/notifications';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import type { Notification } from '../../types/models';
import { Action, styles } from '../users/shared';

export function useUnreadCount() {
  const id = useAuthStore(s => s.user?.id);
  return useQuery({
    queryKey: ['notifications', 'count', id], queryFn: notificationsApi.count,
    enabled: !!id, staleTime: 10000, refetchInterval: 20000,
  }).data ?? 0;
}

export default function NotificationScreen({ navigation }: NativeStackScreenProps<MoreStackParamList, 'Notifications'>) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const id = useAuthStore(s => s.user?.id);
  const [unread, setUnread] = useState(false);
  const [kind, setKind] = useState<Notification['type'] | ''>('');
  const count = useUnreadCount();
  const categories = {
    vehicule: { label: 'Véhicules', icon: 'car-info', color: theme.error },
    course: { label: 'Courses', icon: 'bus', color: theme.primary },
    colis: { label: 'Colis', icon: 'package-variant', color: theme.warning },
    retrait: { label: 'Retraits', icon: 'package-variant-closed-check', color: theme.success },
    support: { label: 'Support', icon: 'headset', color: theme.info },
    salaire: { label: 'Salaires', icon: 'wallet', color: theme.success },
  } as const;
  const focused = useIsFocused();
  const list = useInfiniteQuery({
    queryKey: ['notifications', 'list', id, unread, kind], initialPageParam: 1,
    enabled: !!id && focused, refetchInterval: 20000,
    queryFn: ({ pageParam }) => notificationsApi.getAll(pageParam, unread, kind || undefined),
    getNextPageParam: p => p.current_page < p.last_page ? p.current_page + 1 : undefined,
  });
  const rows = list.data?.pages.flatMap(p => p.data) ?? [];
  const refresh = () => client.invalidateQueries({ queryKey: ['notifications'] });
  const read = useMutation({
    mutationFn: (row: Notification | number) => typeof row === 'number'
      ? notificationsApi.markAll(row) : notificationsApi.markAsRead(row.IdNotification),
    onError: e => Alert.alert('Lecture impossible', e.message),
    onSettled: refresh,
  });
  function open(row: Notification) {
    if (!row.isRead) read.mutate(row);
    if (row.type === 'support') navigation.navigate('SupportDetail', { id: row.resource_id });
    if (row.type === 'salaire') navigation.navigate('MySalaries');
    if (row.type === 'colis') navigation.push('Parcels', { status: 'recu' });
    if (row.type === 'retrait') navigation.push('Parcels', { status: 'recupere', code: row.message });
    if (row.type === 'vehicule') {
      navigation.getParent<BottomTabNavigationProp<MainTabParamList>>().navigate('Vehicules', {
        screen: 'VehiculeDetail', params: { vehiculeId: row.resource_id, alerts: true }, initial: false,
      });
    }
    if (row.type === 'course') {
      navigation.getParent<BottomTabNavigationProp<MainTabParamList>>().navigate('Courses', {
        screen: 'CourseDetail', params: { courseId: row.resource_id }, initial: false,
      });
    }
  }
  return <FlatList style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={styles.page}
    data={rows} keyExtractor={row => String(row.IdNotification)}
    refreshing={list.isRefetching} onRefresh={refresh}
    onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage(); }}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <ChoiceRow<boolean> label="Lecture" selected={unread} select={setUnread}
        options={[{ value: false, label: 'Toutes' }, { value: true, label: 'Non lues' }]}/>
      <ChoiceRow<Notification['type'] | ''> label="Catégorie" selected={kind} select={setKind}
        options={[{ value: '', label: 'Tous les types' }, ...Object.entries(categories).map(([key, item]) =>
          ({ value: key as Notification['type'], label: item.label }))]}/>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Text style={{ color: theme.textSecondary }}>{count} non lue{count === 1 ? '' : 's'} au total</Text>
        {!kind && count > 0 && !!rows.length && <Pressable accessibilityRole="button" disabled={read.isPending}
          style={{ paddingVertical: 12 }} onPress={() => Alert.alert('Tout marquer comme lu ?', 'Toutes les catégories sont concernées.', [
            { text: 'Annuler' }, { text: 'Confirmer', onPress: () => read.mutate(rows[0].IdNotification) },
          ])}><Text style={{ color: theme.primary, fontWeight: '600' }}>Tout marquer comme lu</Text></Pressable>}
      </View>
      {list.error && <Action label={list.error.message + ' · Réessayer'} onPress={refresh} />}
    </View>}
    ListEmptyComponent={list.isLoading ? <ListSkeleton/> : list.error ? null :
      <Text style={{ color: theme.textSecondary }}>{kind ? 'Aucune notification pour ces filtres.' : unread ? 'Tout est lu' : 'Aucune notification'}</Text>}
    ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={theme.primary}/> : null}
    renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => open(item)}
      style={[styles.card, { backgroundColor: theme.surface, gap: 6 }, !item.isRead && { borderLeftWidth: 4, borderLeftColor: theme.primary }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialCommunityIcons name={categories[item.type]?.icon ?? 'bell'} size={21} color={categories[item.type]?.color ?? theme.primary}/>
        <Text style={{ color: theme.textSecondary }}>{categories[item.type]?.label ?? 'Notification'}</Text>
        {!item.isRead && <Text style={{ marginLeft: 'auto', color: theme.primary, fontWeight: '700' }}>● Non lue</Text>}
      </View>
      <Text style={[styles.heading, { color: theme.text }]}>{item.titre}</Text>
      <Text style={{ color: theme.text }}>{item.message}</Text>
      <Text style={{ color: theme.textSecondary }}>{new Date(item.created_at).toLocaleString('fr-FR')}</Text>
    </Pressable>} />;
}
