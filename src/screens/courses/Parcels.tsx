import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { colisApi } from '../../api/colis';
import { coursesApi } from '../../api/courses';
import { can } from '../../navigation/access';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import type { Colis, CourseDetail } from '../../types/models';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { Action, ScopeFields, styles } from '../users/shared';

const labels = { enregistre: 'En attente d’envoi', en_transit: 'En transit', recu: 'Reçus à destination', livre: 'Code validé', recupere: 'Retiré' };
function showCode(code: string, otp: string) {
  Alert.alert(code, 'Code de remise · ' + otp + '\nTransmettez-le au destinataire. Il ne sera plus affiché. Validité de 7 jours.');
}

function useParcelChange<T>(operation: (input: T) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: operation,
    onSuccess: async () => {
      await Promise.all(['colis', 'course', 'courses', 'course-clients', 'chauffeur-courses'].map(key =>
        client.invalidateQueries({ queryKey: [key] })));
    },
    onError: e => Alert.alert('Opération impossible', e.message),
  });
}

function ParcelForm({ course, close }: { course?: CourseDetail; close: () => void }) {
  const { user, role } = useAuthStore();
  const theme = useThemeColors();
  const [reference] = useState(() => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const [agency, setAgency] = useState(String(course?.Idagence ?? (role === 'superAdmin' ? '' : user?.Idagence ?? '')));
  const [branch, setBranch] = useState(String(course?.Idsuccursale ?? user?.Idsuccursale ?? ''));
  const [passenger, setPassenger] = useState('');
  const [sender, setSender] = useState('');
  const [phone, setPhone] = useState('');
  const [recipient, setRecipient] = useState('');
  const [contact, setContact] = useState('');
  const [description, setDescription] = useState('');
  const [weight, setWeight] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('manuel');
  const [currency, setCurrency] = useState('CDF');
  const kg = Number(weight.replace(',', '.'));
  const price = Number(amount.replace(',', '.'));
  const byWeight = mode === 'poids';
  const valid = /^\d+([.,]\d{1,2})?$/;
  const eligible = course?.passagers?.filter(p => !p.annule_le) ?? [];
  const save = useParcelChange(async () => {
    const result = await colisApi.create({
      reference, Idagence: Number(agency), Idsuccursale: Number(branch) || undefined,
      Idcource: course?.Idcource, Idpassager: Number(passenger) || undefined,
      nomExpediteur: sender.trim(), TelephoneExpedit: phone.trim(), nomDestinateur: recipient.trim(),
      telephone_destinataire: contact.trim() || undefined, Description: description.trim() || undefined,
      Poids: kg, devise: currency === 'USD' ? 'USD' : 'CDF',
      ...(byWeight ? { methode_calcul_prix: 'poids', tarif_kg: price } : { methode_calcul_prix: 'manuel', prix: price }),
    });
    close();
    showCode(result.data.CodeColis, result.otp);
  });
  return <>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <Text style={[styles.heading, { color: theme.text }]}>Nouveau colis</Text>
    {!course && (role === 'adminAgence' || role === 'superAdmin' || role === 'adminSuccursale') &&
      <ScopeFields agency={agency} branch={branch} onAgency={value => { setAgency(value); setBranch(''); }} onBranch={setBranch} />}
    {course && <SelectField label="Passager accompagnateur" value={passenger}
      options={[{ value: '', label: 'Sans accompagnateur' }, ...eligible.map(p => ({ value: String(p.Idpassager), label: p.nomPassager }))]}
      onSelect={value => {
        const person = eligible.find(p => String(p.Idpassager) === value);
        setPassenger(value); setSender(person?.nomPassager ?? ''); setPhone(person?.telephone ?? '');
      }} />}
    <FormField label="Expéditeur" required value={sender} maxLength={50} onChangeText={setSender} />
    <FormField label="Téléphone expéditeur" required keyboardType="phone-pad" value={phone} maxLength={50} onChangeText={setPhone} />
    <FormField label="Destinataire" required value={recipient} maxLength={50} onChangeText={setRecipient} />
    <FormField label="Téléphone destinataire" keyboardType="phone-pad" value={contact} maxLength={50} onChangeText={setContact} />
    </View>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <Text style={[styles.heading, { color: theme.text }]}>Poids et tarif</Text>
    <FormField label="Description" value={description} maxLength={50} onChangeText={setDescription} />
    <FormField label="Poids (kg)" required keyboardType="decimal-pad" value={weight} onChangeText={setWeight}
      error={weight && (!valid.test(weight) || kg < 0.1) ? 'Minimum 0,1 kg, deux décimales maximum.' : undefined} />
    <SelectField label="Tarification" value={mode} onSelect={value => { setMode(value); setAmount(''); }}
      options={[{ value: 'manuel', label: 'Forfait' }, { value: 'poids', label: 'Au kilo' }]} />
    <SelectField label="Devise" value={currency} onSelect={setCurrency} options={['CDF', 'USD'].map(value => ({ value, label: value }))} />
    <FormField label={byWeight ? 'Tarif par kg' : 'Prix du colis'} required keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
      error={amount && !valid.test(amount) ? 'Montant positif ou nul, deux décimales maximum.' : undefined} />
    {valid.test(amount) && valid.test(weight) && <Text style={{ color: theme.text }}>Total · {(byWeight ?
      Math.round(Math.round(kg * 100) * Math.round(price * 100) / 100) / 100 : price).toFixed(2)} {currency}</Text>}
    <Text style={{ color: theme.textSecondary }}>Ce tarif ne modifie pas le prix de la course. Vérifiez le prix réel avant la clôture.</Text>
    </View>
    <Action label="Enregistrer le colis" onPress={() => save.mutate(undefined)}
      disabled={save.isPending || !agency || !sender.trim() || !phone.trim() || !recipient.trim() || !valid.test(weight) || kg < 0.1 || !valid.test(amount)} />
    <Action label="Annuler" disabled={save.isPending} onPress={close} />
  </>;
}

function ParcelCard({ item, course, attach }: { item: Colis; course?: CourseDetail; attach?: number }) {
  const theme = useThemeColors();
  const manage = useAuthStore(s => can(s.role, 'ParcelAdmin'));
  const [code, setCode] = useState('');
  const id = item.Idcolis;
  const { user, role } = useAuthStore();
  const state = item.statut_enum;
  const trip = course ?? item.courses?.find(c => c.statut_enum !== 'annulee');
  const pickup = item.Idsuccursale_reception
    ? role === 'adminSuccursale' && user?.Idsuccursale === item.Idsuccursale_reception
    : role !== 'adminSuccursale' && !trip?.Idsuccursale_arrivee;
  const change = useParcelChange(async (action: 'renew' | 'deliver' | 'collect' | 'delete' | 'attach') => {
    if (action === 'renew') showCode(item.CodeColis, await colisApi.renew(id));
    if (action === 'deliver') {
      await colisApi.update(id, { statut_enum: 'livre', otp_saisi: code });
      setCode('');
    }
    if (action === 'collect') await colisApi.update(id, { statut_enum: 'recupere' });
    if (action === 'delete') await colisApi.delete(id);
    if (action === 'attach' && attach) await coursesApi.attachColis(attach, [id]);
  });
  const confirm = (action: 'renew' | 'delete' | 'collect' | 'attach', title: string) =>
    Alert.alert(title, item.CodeColis, [{ text: 'Annuler' }, { text: 'Confirmer', onPress: () => change.mutate(action) }]);
  const busy = change.isPending;
  const color = theme.text;
  const person = item.passager ?? course?.passagers?.find(p => p.Idpassager === item.Idpassager);
  return <View style={[styles.card, { backgroundColor: theme.surface }]}>
    <Text selectable style={[styles.heading, { color }]}>{item.CodeColis}</Text>
    <Text style={{ color: theme.primary }}>{state === 'en_transit' && item.recu_le ? 'Reçu · À retirer' : labels[state]} {trip && '· ' + trip.nomCourse}</Text>
    <Text style={{ color }}>{item.nomExpediteur} · {item.TelephoneExpedit}</Text>
    <Text style={{ color }}>→ {item.nomDestinateur} {item.telephone_destinataire}</Text>
    {!!person && <Text style={{ color }}>Accompagné par {person.nomPassager}</Text>}
    {!!item.Description && <Text style={{ color }}>{item.Description}</Text>}
    <Text style={{ color }}>{item.Poids} kg · {item.prix ?? '—'} {item.devise} {item.tarif_kg != null && '(' + item.tarif_kg + ' / kg)'}</Text>
    {!!trip?.origine && !!trip.destination && <Text style={{ color }}>{trip.origine.nom} → {trip.destination.nom}</Text>}
    {!!item.recu_le && <Text style={{ color }}>Reçu le {new Date(item.recu_le).toLocaleString('fr-FR')}</Text>}
    {!!item.livre_le && <Text style={{ color }}>Code validé le {new Date(item.livre_le).toLocaleString('fr-FR')}</Text>}
    {!!item.recupere_le && <Text style={{ color }}>Récupéré le {new Date(item.recupere_le).toLocaleString('fr-FR')}</Text>}
    {attach ? <Action label="Affecter à la course" disabled={busy} onPress={() => confirm('attach', 'Affecter ce colis ?')} /> :
      course?.statut_enum !== 'annulee' && <>
        {pickup && state === 'en_transit' && trip?.statut_enum === 'termine' && <>
          <FormField label="Code de remise" secureTextEntry keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
          <Action label="Valider le code de retrait" disabled={busy || !/^\d{4,6}$/.test(code)} onPress={() => change.mutate('deliver')} />
        </>}
        {pickup && state === 'livre' && <Action label="Confirmer le retrait" disabled={busy} onPress={() => confirm('collect', 'Colis récupéré ?')} />}
        {manage && (!item.recu_le || pickup) && ['enregistre', 'en_transit'].includes(state) && <Action label="Renouveler le code" disabled={busy}
          onPress={() => confirm('renew', 'Invalider le code précédent ?')} />}
        {manage && !course && !item.courses?.length && state === 'enregistre' && <Action danger label="Supprimer" disabled={busy}
          onPress={() => confirm('delete', 'Supprimer ce colis ?')} />}
      </>}
  </View>;
}

function useParcels(course?: number, status?: string) {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useInfiniteQuery({
    queryKey: ['colis', course, status, q], refetchInterval: 20000, initialPageParam: 1,
    queryFn: ({ pageParam }) => colisApi.getAll(pageParam, undefined, q, status, course),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  const theme = useThemeColors();
  const input = <TextInput placeholder="Code, expéditeur ou destinataire" placeholderTextColor={theme.textMuted} maxLength={50}
    style={{ color: theme.text, backgroundColor: theme.surface, padding: 12, borderRadius: 12 }} value={search} onChangeText={setSearch} />;
  const rows = list.data?.pages.flatMap(page => page.data) ?? [];
  const notice = list.error ? <Text style={{ color: theme.error }} onPress={() => list.refetch()}>{list.error.message} · Réessayer</Text>
    : list.isLoading ? <ActivityIndicator /> : !rows.length ? <Text style={{ color: theme.text }}>Aucun colis trouvé</Text> : null;
  return { list, input, rows, notice };
}

function Available({ id }: { id: number }) {
  const { list, input, rows, notice } = useParcels(id);
  return <>{input}{notice}
    {rows.map(item => <ParcelCard key={item.Idcolis} item={item} attach={id} />)}
    {list.hasNextPage && <Action label="Voir plus" disabled={list.isFetching} onPress={() => list.fetchNextPage()} />}
  </>;
}

export function CourseParcels({ course }: { course: CourseDetail }) {
  const [mode, setMode] = useState<'new' | 'attach' | null>(null);
  const theme = useThemeColors();
  const rows = course.colis ?? [];
  const freight = rows.reduce((sum, row) => sum + Math.round(Number(row.prix) * 100), 0) / 100;
  const apply = useParcelChange(async () => {
    await coursesApi.update(course.Idcource, { PrixReel: freight, appliquer_fret: true });
  });
  return <View style={styles.page}>
    {course.statut_enum === 'en_attente' && <>
      {mode === 'new' ? <ParcelForm course={course} close={() => setMode(null)} /> :
        <Action label="Nouveau colis" onPress={() => setMode('new')} />}
      <Action label={mode === 'attach' ? 'Fermer la sélection' : 'Ajouter un colis existant'} onPress={() => setMode(mode === 'attach' ? null : 'attach')} />
      {mode === 'attach' && <Available id={course.Idcource} />}
    </>}
    <Text style={[styles.heading, { color: theme.text }]}>{rows.length} colis · {rows.reduce((sum, row) => sum + Number(row.Poids), 0).toFixed(2)} kg</Text>
    {['CDF', 'USD'].map(currency => {
      const items = rows.filter(r => r.devise === currency);
      return items.length ? <Text key={currency} style={{ color: theme.text }}>Fret · {(items.reduce((sum, row) => sum + Math.round(Number(row.prix) * 100), 0) / 100).toFixed(2)} {currency}</Text> : null;
    })}
    {course.type_course === 'colis' && course.statut_enum === 'en_attente' && rows.length > 0 &&
      rows.every(row => row.devise === 'CDF' && row.prix != null) && Number(course.PrixReel) !== freight &&
      <Action label="Appliquer le total du fret" disabled={apply.isPending}
        onPress={() => Alert.alert('Remplacer le prix réel ?', 'Nouveau prix · ' + freight + ' CDF', [
          { text: 'Retour' }, { text: 'Confirmer', onPress: () => apply.mutate(undefined) },
        ])} />}
    {rows.map(item => <ParcelCard key={item.Idcolis} item={item} course={course} />)}
  </View>;
}

export function ParcelList() {
  const local = useAuthStore(s => s.role === 'adminSuccursale');
  const [status, setStatus] = useState(local ? 'recu' : '');
  const [create, setCreate] = useState(false);
  const theme = useThemeColors();
  const { list, input, rows, notice } = useParcels(undefined, status);
  if (create) return <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled"><ParcelForm close={() => setCreate(false)} /></ScrollView>;
  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ padding: 16, gap: 8 }}>
      <Action label="Nouveau colis" onPress={() => setCreate(true)} />
      {input}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[
          ['recu', 'Reçus'], ['enregistre', 'À envoyer'], ['en_transit', 'En transit'],
          ['recupere', 'Retirés'], ['', 'Tous'],
        ].map(([value, title]) =>
          <Pressable key={title} accessibilityRole="button" accessibilityState={{ selected: status === value }}
            onPress={() => setStatus(value)} style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12,
              backgroundColor: status === value ? theme.primary : theme.surface }}>
            <Text style={{ fontWeight: '600', color: status === value ? '#fff' : theme.text }}>{title}</Text>
          </Pressable>)}
      </ScrollView>
      {notice}
    </View>
    <FlatList data={rows} keyExtractor={item => String(item.Idcolis)} contentContainerStyle={styles.page}
      onRefresh={() => list.refetch()} refreshing={list.isRefetching}
      onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage(); }}
      renderItem={({ item }) => <ParcelCard item={item} />} />
  </View>;
}
