import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { MainTabParamList } from '../navigation/AppNavigator';
import { apiClient } from '../api/client';
import { useAuthStore } from '../stores/authStore';
import { useThemeColors } from '../stores/themeStore';
import ChoiceRow from './ChoiceRow';
import DateField from './forms/DateField';
import { SearchBar } from './ListHeader';

type Filters = Record<string, string | number | undefined>;
type Page<T> = { data: T[]; total: number; current_page: number; last_page: number; cout_total?: number };
type Props<T> = {
  url: string; group: string; title: string; params?: Filters; courses?: boolean;
  identify: (item: T) => number; render: (item: T) => React.ReactNode;
  open?: (item: T) => void;
};

export async function historyPage<T>(url: string, params: Filters, page = 1, taille = 5) {
  const response = await apiClient.get<Page<T>>(url, { params: { ...params, page, taille } });
  if (!Array.isArray(response.data?.data) || response.data.total == null) {
    throw new Error('Historique indisponible. Vérifiez la version du serveur.');
  }
  return response.data;
}

export default function History<T>({ url, title, group, params = {}, identify, render, open, courses }: Props<T>) {
  const t = useThemeColors();
  const user = useAuthStore(s => s.user?.id);
  const [visible, show] = useState(false);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [statut, setStatus] = useState('');
  const [debut, from] = useState('');
  const [fin, to] = useState('');
  const [dates, toggleDates] = useState(false);
  const invalid = !!(debut && fin && debut > fin);
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  function reset() {
    setSearch(''); setQ(''); setStatus(''); from(''); to(''); toggleDates(false);
  }
  const key = [group, 'history', user, url, params];
  const preview = useQuery({ queryKey: [...key, 'preview'], queryFn: () => historyPage<T>(url, params) });
  const filters = courses ? { ...params, q, statut, debut, fin } : params;
  const list = useInfiniteQuery({
    queryKey: [...key, 'list', filters], enabled: visible && !invalid, initialPageParam: 1,
    queryFn: ({ pageParam }) => historyPage<T>(url, filters, pageParam, 20),
    getNextPageParam: last => last.current_page < last.last_page ? last.current_page + 1 : undefined,
  });
  const row = (item: T) => <Pressable key={identify(item)} disabled={!open} accessibilityRole={open ? 'button' : undefined}
    onPress={() => { show(false); open?.(item); }}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.border }}>
    <View style={{ flex: 1, gap: 5 }}>{render(item)}</View>
    {open && <MaterialCommunityIcons name="chevron-right" size={20} color={t.textMuted}/>}
  </Pressable>;
  const retry = (error: Error, reload: () => void) => <Pressable onPress={reload} style={{ paddingVertical: 12 }}>
    <Text style={{ color: t.error }}>{error.message} · Réessayer</Text>
  </Pressable>;
  const total = preview.data?.total;
  const rows = React.useMemo(() => {
    const unique = new Map<number, T>();
    for (const page of list.data?.pages ?? []) {
      for (const item of page.data) unique.set(identify(item), item);
    }
    return Array.from(unique.values());
  }, [list.data, identify]);
  return <View style={{ gap: 8 }}>
    <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{title}{total != null ? ' (' + total + ')' : ''}</Text>
    {preview.data?.cout_total != null && <Text style={{ color: t.textSecondary }}>Coût total · {Number(preview.data.cout_total).toLocaleString('fr-FR')} CDF</Text>}
    {preview.isLoading && <ActivityIndicator color={t.primary}/>}
    {preview.error && retry(preview.error, preview.refetch)}
    {total === 0 && <Text style={{ color: t.textSecondary }}>Aucun résultat.</Text>}
    {preview.data?.data.map(row)}
    {!!total && (total > 5 || courses) && <Pressable accessibilityRole="button" onPress={() => { reset(); show(true); }}
      style={{ backgroundColor: t.primary + '16', padding: 13, borderRadius: 12 }}>
      <Text style={{ textAlign: 'center', color: t.primary, fontWeight: '700' }}>{courses ? 'Voir toutes les courses' : 'Voir tout'}</Text>
    </Pressable>}
    {visible && <Modal visible animationType="slide" onRequestClose={() => show(false)}>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => show(false)} style={{ paddingVertical: 15 }}>
            <MaterialCommunityIcons name="arrow-left" size={25} color={t.text}/>
          </Pressable>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{title}</Text>
        </View>
        <FlatList contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled"
          data={rows} keyExtractor={r => String(identify(r))}
          renderItem={({ item }) => row(item)} refreshing={list.isRefetching} onRefresh={invalid ? undefined : list.refetch}
          onEndReachedThreshold={0.35} onEndReached={() => {
            if (list.hasNextPage && !list.isFetching && !list.error && !invalid) void list.fetchNextPage();
          }}
          ListHeaderComponent={<View style={{ gap: 12, paddingBottom: 12 }}>
            {courses && <>
              <SearchBar value={search} change={setSearch} hint="Nom, trajet ou numéro"/>
              <ChoiceRow label="Statut" selected={statut} select={setStatus} options={[
                { value: '', label: 'Toutes' }, { value: 'en_attente', label: 'En attente' }, { value: 'en_cours', label: 'En cours' },
                { value: 'termine', label: 'Terminées' }, { value: 'annulee', label: 'Annulées' },
              ]}/>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Pressable onPress={() => toggleDates(!dates)} style={{ paddingVertical: 10 }}>
                  <Text style={{ color: t.primary }}>{dates ? 'Masquer les dates' : 'Période'}{(debut || fin) ? ' •' : ''}</Text>
                </Pressable>
                <Pressable onPress={reset} style={{ paddingVertical: 10 }}><Text style={{ color: t.primary }}>Réinitialiser</Text></Pressable>
              </View>
              {dates && <>
                <DateField label="Du" value={debut} onSelect={from}/>
                <DateField label="Au" value={fin} onSelect={to}/>
              </>}
            </>}
            {invalid ? <Text style={{ color: t.error }}>La date de fin précède le début.</Text> :
              <Text style={{ color: t.textSecondary }}>Résultats · {list.data?.pages[0].total ?? '…'}</Text>}
          </View>}
          ListEmptyComponent={!invalid && !list.error && !list.isLoading ? <Text style={{ color: t.text }}>Aucun résultat.</Text> : null}
          ListFooterComponent={list.error ? retry(list.error, list.isFetchNextPageError ? list.fetchNextPage : list.refetch) :
            list.isLoading || list.isFetchingNextPage ? <ActivityIndicator color={t.primary}/> : null}/>
      </SafeAreaView>
    </Modal>}
  </View>;
}

type Trip = { Idcource: number; nomCourse: string; statut_enum: string; departureTime?: string; created_at?: string;
  AdresseDepart?: string; AdresseArrive?: string; PrixReel?: number | string };
const states: Record<string, string> = { en_attente: 'En attente', en_cours: 'En cours', termine: 'Terminée', annulee: 'Annulée' };

export function CourseHistory(props: Pick<Props<Trip>, 'url' | 'params' | 'group'>) {
  const nav = useNavigation<NavigationProp<MainTabParamList>>();
  const t = useThemeColors();
  return <History<Trip> {...props} title="Courses" courses identify={r => r.Idcource}
    open={r => nav.navigate('Courses', { screen: 'CourseDetail', params: { courseId: r.Idcource }, initial: false })}
    render={r => <>
      <Text style={{ color: t.text, fontWeight: '700' }}>#{r.Idcource} · {r.nomCourse}</Text>
      <Text style={{ color: t.textSecondary }}>{r.AdresseDepart} → {r.AdresseArrive}</Text>
      <Text style={{ color: t.textSecondary }}>{(r.departureTime || r.created_at)?.slice(0,10).split('-').reverse().join('/')}{r.PrixReel != null ? ' · ' + Number(r.PrixReel).toLocaleString('fr-FR') + ' CDF' : ''}</Text>
      <Text style={{ color: r.statut_enum === 'termine' ? t.success : r.statut_enum === 'annulee' ? t.error : t.primary }}>{states[r.statut_enum] ?? r.statut_enum}</Text>
    </>}/>;
}
