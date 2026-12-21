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
  const focused = useIsFocused();
  const list = useInfiniteQuery({
    queryKey: ['notifications', 'list', id, unread], initialPageParam: 1,
    enabled: !!id && focused, refetchInterval: 20000,
    queryFn: ({ pageParam }) => notificationsApi.getAll(pageParam, unread),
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
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[false, true].map(value => <Pressable key={String(value)} accessibilityRole="tab"
          accessibilityState={{ selected: unread === value }} onPress={() => setUnread(value)}
          style={{ flex: 1, borderRadius: 12, padding: 14, backgroundColor: unread === value ? theme.primary : theme.surface }}>
          <Text style={{ color: unread === value ? '#fff' : theme.text, textAlign: 'center' }}>{value ? 'Non lues' : 'Toutes'}</Text>
        </Pressable>)}
      </View>
      {!!rows.length && <Action label="Tout marquer comme lu" disabled={read.isPending}
        onPress={() => read.mutate(rows[0].IdNotification)} />}
      {list.error && <Action label={list.error.message + ' · Réessayer'} onPress={refresh} />}
    </View>}
    ListEmptyComponent={list.isLoading ? <ActivityIndicator /> : list.error ? null :
      <Text style={{ color: theme.textSecondary }}>{unread ? 'Tout est lu' : 'Aucune notification'}</Text>}
    renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => open(item)}
      style={[styles.card, { backgroundColor: theme.surface, gap: 6 }, !item.isRead && { borderLeftWidth: 4, borderLeftColor: theme.primary }]}>
      <Text style={[styles.heading, { color: theme.text }]}>{item.titre}</Text>
      <Text style={{ color: theme.text }}>{item.message}</Text>
      <Text style={{ color: theme.textSecondary }}>{!item.isRead && 'Non lue · '}{new Date(item.created_at).toLocaleString('fr-FR')}</Text>
    </Pressable>} />;
}
