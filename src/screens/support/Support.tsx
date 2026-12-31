import { uniqueRows } from '../../api/listPolicy';
import EmptyState from '../../components/list/EmptyState';
import ChoiceRow from '../../components/ChoiceRow';
import { ListSkeleton, SearchBar } from '../../components/ListHeader';
import { SectionHeading } from '../../components/forms/SectionGuide';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { can } from '../../navigation/access';
import { supportApi, type Level, type Status, type Ticket } from '../../api/support';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { Action, styles } from '../users/shared';

type Screen<T extends keyof MoreStackParamList> = NativeStackScreenProps<MoreStackParamList, T>;
const labels = { ouvert: 'Ouvert', en_cours: 'En cours', resolu: 'Résolu', ferme: 'Fermé' };
const levels = { interne: 'Support interne', motoka: 'Assistance Motoka' };
const priorities = { basse: 'Basse', moyenne: 'Moyenne', haute: 'Haute', urgente: 'Urgente' };
const options = (values: Record<string, string>) => Object.entries(values).map(([value, label]) => ({ value, label }));
const stamp = (date: string) => new Date(date).toLocaleString('fr-FR');
const failure = (error: Error) => Alert.alert('Support', error.message);

function Summary({ item }: { item: Ticket }) {
  const theme = useThemeColors();
  const statusColor = { ouvert: theme.info, en_cours: theme.warning, resolu: theme.success, ferme: theme.textSecondary }[item.statut_ENUM];
  const priorityColor = item.priorite_ENUM === 'urgente' ? theme.error : item.priorite_ENUM === 'haute' ? theme.warning : theme.textSecondary;
  return <View style={[styles.card, { backgroundColor: theme.surface, gap: 6 }]}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: statusColor + '18', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14 }}>
        <MaterialCommunityIcons size={16} color={statusColor} name={({ ouvert: 'ticket-outline', en_cours: 'clock-outline', resolu: 'check-circle-outline', ferme: 'lock-outline' } as const)[item.statut_ENUM]}/>
        <Text style={{ color: statusColor, fontWeight: '700' }}>{labels[item.statut_ENUM]}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <MaterialCommunityIcons name="flag" color={priorityColor} size={16}/>
        <Text style={{ color: priorityColor, fontWeight: '600' }}>Priorité {item.priorite_ENUM}</Text>
      </View>
    </View>
    <Text style={[styles.heading, { color: theme.text }]}>{item.sujet}</Text>
    <Text style={{ color: theme.textSecondary }}>{levels[item.niveau]} · {item.categorie}{item.agence ? ' · ' + item.agence.nom : ''}</Text>
    <Text style={{ color: theme.text }}>Responsable · {item.responsable?.name ?? 'Non attribué'}</Text>
    {!!item.utilisateur && <Text style={{ color: theme.textSecondary }}>Demande de {item.utilisateur.name}</Text>}
    <Text selectable style={{ color: theme.textSecondary }}>{item.numero_ticket} · {stamp(item.created_at)}</Text>
  </View>;
}

export function SupportList({ navigation }: Screen<'Support'>) {
  const theme = useThemeColors();
  const role = useAuthStore(s => s.role);
  const platform = role === 'superAdmin';
  const [level, setLevel] = useState<Level>(platform ? 'motoka' : 'interne');
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const userId = useAuthStore(s => s.user?.id);
  const [priority, setPriority] = useState('');
  function reset() {
    setSearch(''); setQuery(''); setStatus(''); setPriority('');
  }
  const [status, setStatus] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useInfiniteQuery({
    queryKey: ['support', 'list', userId, level, q, status, priority], initialPageParam: 1, refetchInterval: 30000,
    queryFn: ({ pageParam }) => supportApi.list(pageParam, q, status, level, priority || undefined),
    getNextPageParam: p => p.current_page < p.last_page ? p.current_page + 1 : undefined,
  });
  return <FlatList style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
    data={uniqueRows(list.data?.pages, row => row.IdTicketSupp)} keyExtractor={t => String(t.IdTicketSupp)}
    onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage(); }}
    refreshing={list.isRefetching} onRefresh={() => list.refetch()} keyboardShouldPersistTaps="handled"
    ListHeaderComponent={<View style={{ gap: 10 }}>
      {can(role, 'SupportAdmin') && !platform && <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['interne', 'motoka'] as const).map(key => <Pressable key={key} accessibilityRole="tab"
          accessibilityState={{ selected: key === level }} onPress={() => { setLevel(key); reset(); }}
          style={{ flex: 1, borderRadius: 12, padding: 12, backgroundColor: key === level ? theme.primary : theme.surface }}>
          <Text style={{ textAlign: 'center', color: key === level ? '#fff' : theme.text }}>{levels[key]}</Text>
        </Pressable>)}
      </View>}
      <Text style={{ color: theme.textSecondary }}>{platform ? 'Demandes techniques des agences' :
        level === 'motoka' ? 'Échangez avec l’équipe technique Motoka.' : 'Demandes traitées dans votre agence.'}</Text>
      {!platform && <Action label={level === 'motoka' ? 'Contacter Motoka' : 'Nouveau ticket interne'}
        onPress={() => navigation.navigate('NewTicket', { niveau: level })} />}
      <SearchBar value={search} change={setSearch} hint="Numéro, sujet ou catégorie"/>
      <ChoiceRow label="Statut" selected={status} select={setStatus} options={[{ value: '', label: 'Tous' }, ...options(labels)]}/>
      <ChoiceRow label="Priorité" selected={priority} select={setPriority} options={[{ value: '', label: 'Toutes les priorités' }, ...options(priorities)]}/>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: theme.textSecondary }}>{list.data?.pages[0].total ?? '…'} ticket(s)</Text>
        {!!(status || priority || search) && <Pressable accessibilityRole="button" onPress={reset} style={{ paddingVertical: 10 }}>
          <Text style={{ color: theme.primary }}>Réinitialiser</Text>
        </Pressable>}
      </View>
      {list.error && <Action label={list.error.message + ' · Réessayer'} onPress={() => list.refetch()} />}
    </View>}
    ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={theme.primary}/> : null}
    ListEmptyComponent={list.isLoading ? <ListSkeleton/> : !list.error ? <EmptyState icon="message-outline" title="Aucun ticket trouvé" /> : null}
    renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => navigation.navigate('SupportDetail', { id: item.IdTicketSupp })}>
      <Summary item={item} />
    </Pressable>} />;
}

export function NewTicket({ navigation, route }: Screen<'NewTicket'>) {
  const niveau = route.params?.niveau ?? 'interne';
  const source = route.params?.source;
  const technical = niveau === 'motoka';
  const theme = useThemeColors();
  const client = useQueryClient();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState(technical ? 'Application' : 'Courses');
  const [priority, setPriority] = useState('moyenne');
  const save = useMutation({
    mutationFn: () => supportApi.create({ niveau, source_id: source, sujet: subject.trim(), message: message.trim(), categorie: category, priorite_ENUM: priority }),
    onError: failure,
    onSuccess: ticket => {
      void client.invalidateQueries({ queryKey: ['support'] });
      navigation.replace('SupportDetail', { id: ticket.IdTicketSupp });
    },
  });
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <Text style={[styles.heading, { color: theme.text }]}>{levels[niveau]}</Text>
      <Text style={{ color: theme.textSecondary, marginBottom: 12 }}>{source
        ? 'Résumez le problème pour Motoka. La discussion interne reste dans votre agence.'
        : technical ? 'Votre demande sera traitée par le support technique Motoka.' : 'Votre demande sera traitée par les responsables de votre agence.'}</Text>
      <SectionHeading index={1} title="Objet de la demande"/>
      <FormField label="Sujet" value={subject} onChangeText={setSubject} required maxLength={50} />
      <SelectField label="Catégorie" value={category} onSelect={setCategory}
        options={(technical ? ['Application', 'Connexion', 'Abonnement', 'Synchronisation', 'Autre']
          : ['Courses', 'Colis', 'Véhicules', 'Finances', 'Compte', 'Autre']).map(value => ({ value, label: value }))} />
    </View>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <SectionHeading index={2} title="Priorité et description"/>
      <ChoiceRow label="Priorité" selected={priority} select={setPriority} options={options(priorities)}/>
      <Text style={{ color: priority === 'urgente' ? theme.error : theme.textSecondary }}>
        {priority === 'urgente' ? 'Urgente · Activité bloquée, intervention immédiate nécessaire.' :
          priority === 'haute' ? 'Haute · Une opération importante est perturbée.' :
          priority === 'basse' ? 'Basse · Suggestion ou question sans impact immédiat.' : 'Moyenne · Difficulté avec une solution temporaire.'}
      </Text>
      <FormField label="Description" value={message} onChangeText={setMessage} required multiline maxLength={3000} />
      <Text style={{ color: theme.textSecondary, textAlign: 'right' }}>{message.length} / 3 000</Text>
      <Action label={save.isPending ? 'Envoi…' : 'Envoyer la demande'} disabled={save.isPending || !message.trim() || !subject.trim()} onPress={() => save.mutate()} />
    </View>
  </ScrollView>;
}

export function SupportDetail({ route, navigation }: Screen<'SupportDetail'>) {
  const { id } = route.params;
  const theme = useThemeColors();
  const client = useQueryClient();
  const [reply, setReply] = useState('');
  const [resolution, setResolution] = useState('');
  const [agent, setAgent] = useState('');
  const userId = useAuthStore(s => s.user?.id);
  const query = useQuery({ queryKey: ['support', id, userId], queryFn: () => supportApi.detail(id), refetchInterval: 20000 });
  const change = useMutation({
    mutationFn: (action: Status | 'reply' | 'assign') => {
      if (action === 'reply') return supportApi.reply(id, reply.trim());
      if (action === 'assign') return supportApi.update(id, { responsable_id: Number(agent) });
      return supportApi.update(id, { statut_ENUM: action, resolution: action === 'resolu' ? resolution.trim() : undefined });
    },
    onSuccess: (_, action) => {
      if (action === 'reply') setReply('');
      if (action === 'assign') setAgent('');
    },
    onError: failure,
    onSettled: () => client.invalidateQueries({ queryKey: ['support'] }),
  });
  const item = query.data;
  if (!item) return query.error ? <Action label={query.error.message + ' · Réessayer'} onPress={() => query.refetch()} /> : <ActivityIndicator />;
  const busy = change.isPending;
  const card = [styles.card, { backgroundColor: theme.surface, gap: 8 }];
  const text = { color: theme.text };
  return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <Summary item={item} />
    {item.peut_gerer && item.niveau === 'interne' && (item.technique
      ? <Action label={item.technique.numero_ticket + ' · ' + labels[item.technique.statut_ENUM]}
          onPress={() => navigation.push('SupportDetail', { id: item.technique!.IdTicketSupp })} />
      : ['ouvert', 'en_cours'].includes(item.statut_ENUM) && <Action label="Transmettre à Motoka"
          onPress={() => navigation.navigate('NewTicket', { niveau: 'motoka', source: id })} />)}
    {query.error && <Action label="Actualisation impossible · Réessayer" onPress={() => query.refetch()}/>}
    <View style={card}><Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Demande initiale</Text><Text selectable style={text}>{item.message}</Text></View>
    <Text style={[styles.heading, text]}>Suivi de la demande</Text>
    {!item.messages.length && <Text style={{ color: theme.textSecondary }}>Aucune réponse pour le moment.</Text>}
    {item.messages.map(entry => <View key={entry.id} style={[...card, entry.evenement && {
      backgroundColor: theme.primary + '10', borderLeftColor: theme.primary, borderLeftWidth: 3,
    }]}>
      <Text style={{ color: theme.textSecondary }}>{entry.auteur} · {stamp(entry.created_at)}</Text>
      <Text selectable style={{ color: entry.evenement ? theme.primary : theme.text }}>{entry.contenu}</Text>
    </View>)}
    {item.statut_ENUM === 'ferme' && <Text style={{ color: theme.textSecondary }}>Ticket fermé · La discussion reste consultable.</Text>}
    {item.statut_ENUM !== 'ferme' && <>
      <View style={card}>
        <FormField label="Réponse" value={reply} onChangeText={setReply} multiline maxLength={3000} />
        <Action label="Répondre" disabled={busy || !reply.trim()} onPress={() => change.mutate('reply')} />
      </View>
      {item.peut_gerer && <View style={card}>
        <Text style={[styles.heading, text]}>Traitement du ticket</Text>
        <SelectField label="Responsable" value={agent || String(item.responsable?.id ?? '')} onSelect={setAgent}
          options={item.responsables.map(p => ({ label: p.name, value: String(p.id) }))} />
        <Action label="Attribuer" disabled={busy || !agent || Number(agent) === item.responsable?.id} onPress={() => change.mutate('assign')} />
        {item.statut_ENUM === 'ouvert' && <Action label="Commencer le traitement" disabled={busy} onPress={() => change.mutate('en_cours')} />}
        {item.statut_ENUM === 'en_cours' && <>
          <FormField label="Solution apportée" value={resolution} onChangeText={setResolution} multiline required maxLength={3000} />
          <Action label="Marquer comme résolu" disabled={busy || !resolution.trim()} onPress={() => change.mutate('resolu')} />
        </>}
        {item.statut_ENUM === 'resolu' && <Action label="Fermer le ticket" disabled={busy} onPress={() =>
          Alert.alert('Fermer le ticket ?', 'Les réponses ne seront plus possibles.', [
            { text: 'Annuler' }, { text: 'Fermer', onPress: () => change.mutate('ferme') },
          ])} />}
      </View>}
    </>}
  </ScrollView>;
}
