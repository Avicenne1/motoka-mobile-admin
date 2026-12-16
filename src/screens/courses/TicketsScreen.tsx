import React, { useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CourseStackParamList } from '../../navigation/AppNavigator';
import type { CourseDetail, Passager } from '../../types/models';
import { coursesApi } from '../../api/courses';
import { passagersApi } from '../../api/passagers';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import { Action, styles } from '../users/shared';
import { ticketCents, ticketSummary, ticketText } from './tickets';

type Props = NativeStackScreenProps<CourseStackParamList, 'Tickets'>;
type Operation = 'save' | 'cancel' | 'issue' | 'price';

export default function TicketsScreen({ route }: Props) {
  const id = route.params.courseId;
  const query = useQuery({ queryKey: ['course', id], queryFn: () => coursesApi.getById(id) });
  if (query.isLoading) return <ActivityIndicator />;
  if (!query.data || query.error) return <Action label="Réessayer le chargement" onPress={() => query.refetch()} />;
  return <Bookings course={query.data} refresh={() => query.refetch()} refreshing={query.isRefetching} />;
}

function Bookings({ course, refresh, refreshing }: { course: CourseDetail; refresh: () => void; refreshing: boolean }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [editor, setEditor] = useState<Passager | 'new' | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [count, setCount] = useState('1');
  const [unit, setUnit] = useState('');
  const [reference, setReference] = useState('');
  const summary = ticketSummary(course);
  const open = course.statut_enum === 'en_attente' && course.type_course !== 'colis';
  const limit = summary.remaining + (editor && editor !== 'new' ? editor.nombre_sieges : 0);
  const validCount = /^\d+$/.test(count) && Number(count) > 0 && Number(count) <= limit;
  const validFare = /^\d+([.,]\d{1,2})?$/.test(unit);
  const price = Number(unit.replace(',', '.'));
  const card = [styles.card, { backgroundColor: theme.surface }];
  const text = { color: theme.text };
  const secondary = { color: theme.textSecondary };

  function edit(row?: Passager) {
    setEditor(row ?? 'new');
    setName(row?.nomPassager ?? '');
    setPhone(row?.telephone ?? '');
    setCount(String(row?.nombre_sieges ?? 1));
    setUnit(String(row?.tarif_unitaire ?? course.itinerary?.prix_base_passager ?? ''));
    setReference(Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  }
  const mutation = useMutation({
    mutationFn: async ({ action, id }: { action: Operation; id?: number }) => {
      if (action === 'issue' && id) await passagersApi.issue(id);
      if (action === 'cancel' && id) await passagersApi.delete(id);
      if (action === 'price') await coursesApi.update(course.Idcource, { PrixReel: summary.total, appliquer_billets: true });
      if (action === 'save' && editor) {
        const data = { nomPassager: name.trim(), telephone: phone.trim(), nombre_sieges: Number(count), tarif_unitaire: price };
        if (editor === 'new') await passagersApi.create({ ...data, reference, Idcource: course.Idcource, devise: 'CDF' });
        else await passagersApi.update(editor.Idpassager, data);
      }
    },
    onSuccess: async () => {
      setEditor(null);
      await Promise.all(['course', 'courses', 'passagers', 'chauffeur-courses'].map(key => client.invalidateQueries({ queryKey: [key] })));
    },
    onError: e => { Alert.alert('Opération impossible', e.message); refresh(); },
  });
  const busy = mutation.isPending || refreshing;
  function confirm(action: Operation, title: string, message: string, id?: number) {
    Alert.alert(title, message, [{ text: 'Retour' }, { text: 'Confirmer', onPress: () => mutation.mutate({ action, id }) }]);
  }
  return <ScrollView contentContainerStyle={styles.page} style={{ backgroundColor: theme.background }}
    keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
    <View style={card}>
      <Text style={[styles.heading, text]}>{course.nomCourse}</Text>
      <Text style={text}>{course.AdresseDepart} → {course.AdresseArrive}</Text>
      <Text style={secondary}>{summary.seats} places réservées · {summary.issuedSeats} avec billet</Text>
      {open && <Text style={text}>{course.capacite_sieges ? summary.remaining + ' places disponibles' : 'Définissez une capacité dans la course.'}</Text>}
      <Text style={text}>Billets émis en CDF · {summary.total.toLocaleString('fr-FR')}</Text>
      <Text style={text}>Prix réel de la course · {course.PrixReel} CDF</Text>
      {open && <Text style={secondary}>L’émission ne déclenche aucun encaissement. La caisse est mise à jour à la clôture.</Text>}
      {open && !editor && summary.allIssued && course.type_course === 'passager' && Number(course.PrixReel) !== summary.total &&
        <Action label="Appliquer le total des billets" disabled={busy} onPress={() =>
          confirm('price', 'Remplacer le prix réel ?', 'Nouveau prix · ' + summary.total + ' CDF')} />}
    </View>
    {open && !editor && <Action label="Réserver des places" disabled={busy || !summary.remaining} onPress={() => edit()} />}
    {open && editor && <View style={card}>
      <FormField label="Nom du passager" required value={name} maxLength={255} onChangeText={setName} />
      <FormField label="Téléphone" value={phone} maxLength={20} keyboardType="phone-pad" onChangeText={setPhone} />
      <FormField label="Nombre de places" required value={count} keyboardType="number-pad" onChangeText={setCount}
        error={!validCount ? 'De 1 à ' + limit + ' places' : undefined} />
      <FormField label="Tarif par place (CDF)" value={unit} required keyboardType="decimal-pad" onChangeText={setUnit}
        error={unit && !validFare ? 'Montant positif ou nul, deux décimales maximum.' : undefined} />
      {validCount && validFare && <Text style={text}>Total · {(Math.round(price * 100) * Number(count) / 100).toFixed(2)} CDF</Text>}
      <Action label="Enregistrer la réservation" disabled={busy || !validCount || !validFare || !name.trim()} onPress={() => mutation.mutate({ action: 'save' })} />
      <Action label="Retour" disabled={busy} onPress={() => setEditor(null)} />
    </View>}
    {!course.passagers?.length && <Text style={secondary}>Aucune réservation</Text>}
    {(!editor || !open) && course.passagers?.map(row => {
      const cancelled = !!row.annule_le || course.statut_enum === 'annulee';
      const message = ticketText(course, row);
      const editable = open && !cancelled && row.tarif_unitaire != null && !row.colis?.length;
      return <View key={row.Idpassager} style={card}>
        <Text style={[styles.heading, text]}>{row.nomPassager}</Text>
        {!!row.telephone && <Text style={secondary}>{row.telephone}</Text>}
        <Text style={text}>{row.nombre_sieges} place(s) · {(ticketCents(row) / 100).toFixed(2)} {row.devise}</Text>
        <Text selectable style={cancelled ? { color: theme.error } : text}>{cancelled ? 'Annulée' : row.billet || 'Réservée'}</Text>
        {editable && !row.billet && <Action label="Modifier" disabled={busy} onPress={() => edit(row)} />}
        {open && !cancelled && !row.billet && <Action label="Émettre le billet" disabled={busy} onPress={() =>
          confirm('issue', 'Émettre le billet ?', row.nomPassager + ' · ' + row.nombre_sieges + ' place(s). La réservation sera verrouillée.', row.Idpassager)} />}
        {!!message && <Action label="Partager le billet" disabled={busy} onPress={async () => {
          try {
            const fresh = await coursesApi.getById(course.Idcource);
            const current = fresh.passagers?.find(p => p.Idpassager === row.Idpassager);
            const ticket = current && ticketText(fresh, current);
            if (!ticket) { refresh(); return Alert.alert('Billet indisponible'); }
            await Share.share({ message: ticket });
          } catch { Alert.alert('Impossible de vérifier ou de partager le billet.'); }
        }} />}
        {editable && <Action danger label="Annuler la réservation" disabled={busy} onPress={() =>
          confirm('cancel', 'Libérer les places ?', 'Le billet éventuel sera invalidé.', row.Idpassager)} />}
      </View>;
    })}
  </ScrollView>;
}
