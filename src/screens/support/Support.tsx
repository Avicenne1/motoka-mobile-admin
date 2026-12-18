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
  return <View style={[styles.card, { backgroundColor: theme.surface, gap: 6 }]}>
    <Text style={{ color: theme.primary }}>{levels[item.niveau]}{item.agence ? ' · ' + item.agence.nom : ''}</Text>
    <Text selectable style={{ color: theme.textSecondary }}>{item.numero_ticket} · {stamp(item.created_at)}</Text>
    <Text style={[styles.heading, { color: theme.text }]}>{item.sujet}</Text>
    <Text style={{ color: theme.text }}>{item.categorie} · Priorité {item.priorite_ENUM}</Text>
    <Text style={{ color: theme.primary }}>{labels[item.statut_ENUM]} · {item.responsable?.name ?? 'Non attribué'}</Text>
    <Text style={{ color: theme.textSecondary }}>Demande de {item.utilisateur?.name}</Text>
  </View>;
}

export function SupportList({ navigation }: Screen<'Support'>) {
  const theme = useThemeColors();
  const role = useAuthStore(s => s.role);
  const platform = role === 'superAdmin';
  const [level, setLevel] = useState<Level>(platform ? 'motoka' : 'interne');
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useInfiniteQuery({
    queryKey: ['support', 'list', level, q, status], initialPageParam: 1, refetchInterval: 30000,
    queryFn: ({ pageParam }) => supportApi.list(pageParam, q, status, level),
    getNextPageParam: p => p.current_page < p.last_page ? p.current_page + 1 : undefined,
  });
  return <FlatList style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}
    data={list.data?.pages.flatMap(page => page.data) ?? []} keyExtractor={t => String(t.IdTicketSupp)}
    onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage(); }}
    refreshing={list.isRefetching} onRefresh={() => list.refetch()} keyboardShouldPersistTaps="handled"
    ListHeaderComponent={<View style={{ gap: 10 }}>
      {can(role, 'SupportAdmin') && !platform && <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['interne', 'motoka'] as const).map(key => <Pressable key={key} accessibilityRole="tab"
          accessibilityState={{ selected: key === level }} onPress={() => { setLevel(key); setSearch(''); setQuery(''); setStatus(''); }}
          style={{ flex: 1, borderRadius: 12, padding: 12, backgroundColor: key === level ? theme.primary : theme.surface }}>
          <Text style={{ textAlign: 'center', color: key === level ? '#fff' : theme.text }}>{levels[key]}</Text>
        </Pressable>)}
      </View>}
      <Text style={{ color: theme.textSecondary }}>{platform ? 'Demandes techniques des agences' :
        level === 'motoka' ? 'Échangez avec l’équipe technique Motoka.' : 'Demandes traitées dans votre agence.'}</Text>
      {!platform && <Action label={level === 'motoka' ? 'Contacter Motoka' : 'Nouveau ticket interne'}
        onPress={() => navigation.navigate('NewTicket', { niveau: level })} />}
      <FormField label="Numéro, sujet ou catégorie" value={search} onChangeText={setSearch} maxLength={100} />
      <SelectField label="Statut" value={status} onSelect={setStatus} options={[{ value: '', label: 'Tous' }, ...options(labels)]} />
      {list.error && <Action label={list.error.message + ' · Réessayer'} onPress={() => list.refetch()} />}
    </View>}
    ListEmptyComponent={list.isLoading ? <ActivityIndicator /> : !list.error ? <Text style={{ color: theme.text }}>Aucun ticket trouvé</Text> : null}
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
      <FormField label="Sujet" value={subject} onChangeText={setSubject} required maxLength={50} />
      <SelectField label="Catégorie" value={category} onSelect={setCategory}
        options={(technical ? ['Application', 'Connexion', 'Abonnement', 'Synchronisation', 'Autre']
          : ['Courses', 'Colis', 'Véhicules', 'Finances', 'Compte', 'Autre']).map(value => ({ value, label: value }))} />
      <SelectField label="Priorité" value={priority} onSelect={setPriority} options={options(priorities)} />
      <FormField label="Description" value={message} onChangeText={setMessage} required multiline maxLength={3000} />
      <Action label="Envoyer" disabled={save.isPending || !message.trim() || !subject.trim()} onPress={() => save.mutate()} />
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
  const query = useQuery({ queryKey: ['support', id], queryFn: () => supportApi.detail(id), refetchInterval: 20000 });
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
    <View style={card}><Text selectable style={text}>{item.message}</Text></View>
    {item.messages.map(entry => <View key={entry.id} style={card}>
      <Text style={{ color: theme.textSecondary }}>{entry.auteur} · {stamp(entry.created_at)}</Text>
      <Text selectable style={{ color: entry.evenement ? theme.primary : theme.text }}>{entry.contenu}</Text>
    </View>)}
    {item.statut_ENUM !== 'ferme' && <>
      <View style={card}>
        <FormField label="Réponse" value={reply} onChangeText={setReply} multiline maxLength={3000} />
        <Action label="Répondre" disabled={busy || !reply.trim()} onPress={() => change.mutate('reply')} />
      </View>
      {item.peut_gerer && <View style={card}>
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
