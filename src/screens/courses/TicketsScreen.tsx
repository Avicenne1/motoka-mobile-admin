import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { SearchBar } from '../../components/ListHeader';
import { DocumentActions } from '../../components/DocumentActions';
import TicketPayments from './TicketPayments';
import { balance, money } from './payments';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type Svg from 'react-native-svg';
import QRCode from 'react-native-qrcode-svg';
import Boarding from './Boarding';
import { Pressable } from 'react-native';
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
import { manifest, individual, currentTicket, ticketCents, ticketSummary, ticketText } from './tickets';

type Props = NativeStackScreenProps<CourseStackParamList, 'Tickets'>;
type Operation = 'save' | 'cancel' | 'issue' | 'price';

function TicketQR({ row, courseId }: { row: Passager; courseId: number }) {
  const [visible,show] = useState(false);
  const [width,resize] = useState(0);
  const ref = React.useRef<Svg | null>(null);
  async function share() {
    try {
      const course = await coursesApi.getById(courseId);
      const current = currentTicket(course, row);
      if (!current || current.embarque_le || current.billet !== row.billet ||
          course.statut_enum !== 'en_attente' || !ticketText(course, current))
        return Alert.alert('Billet indisponible');
      if (!ref.current || !await Sharing.isAvailableAsync()) return Alert.alert('Partage indisponible');
      const png = await new Promise<string>(resolve => ref.current!.toDataURL(resolve));
      const file = new File(Paths.cache, 'motoka-billet-' + row.Idpassager + '-' + row.sieges?.[0] + '.png');
      file.write(png, { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Partager le QR du billet' });
    } catch { Alert.alert('Impossible de partager le QR du billet.'); }
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:visible}} onPress={()=>show(!visible)}
      style={{backgroundColor:'#1D4ED8',borderRadius:12,minHeight:46,flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center'}}>
      <Icon name="qrcode" color="white" size={22}/>
      <Text style={{color:'white',fontWeight:'700'}}>{visible?'Masquer le QR':'Présenter le QR'}</Text>
    </Pressable>
    {visible && <View onLayout={e=>resize(e.nativeEvent.layout.width)} style={{backgroundColor:'white',borderRadius:16,alignItems:'center',paddingVertical:8}}>
      {width>48 && <QRCode value={row.billet!} size={Math.min(220,width-48)} quietZone={20} getRef={node => { ref.current = node; }} />}
      <Pressable accessibilityRole="button" onPress={share} style={{padding:14}}>
        <Text style={{color:'#1D4ED8',fontWeight:'700'}}>Partager le QR</Text>
      </Pressable>
    </View>}
  </>;
}

export default function TicketsScreen({ route }: Props) {
  const id = route.params.courseId;
  const query = useQuery({ queryKey: ['course', id], queryFn: () => coursesApi.getById(id), refetchInterval: 20000 });
  if (query.isLoading) return <ActivityIndicator />;
  if (!query.data || query.error) return <Action label="Réessayer le chargement" onPress={() => query.refetch()} />;
  return <Bookings course={query.data} refresh={() => query.refetch()} refreshing={query.isRefetching} />;
}

function Bookings({ course, refresh, refreshing }: { course: CourseDetail; refresh: () => void; refreshing: boolean }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [editor, setEditor] = useState<Passager | 'new' | null>(null);
  const [others, setOthers] = useState<string[]>([]);
  const completing = !!(editor && editor !== 'new' && editor.billet);
  const { present, missing, people } = manifest(course);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [seats, choose] = useState<number[]>([]);
  const taken = new Set(course.passagers?.filter(p => !p.annule_le && (editor === 'new' || editor?.Idpassager !== p.Idpassager))
    .flatMap(p => p.sieges ?? []));
  const [count, setCount] = useState('1');
  const [unit, setUnit] = useState('');
  const [reference, setReference] = useState('');
  const summary = ticketSummary(course);
  const payments = (course.passagers ?? []).filter(p => !p.annule_le && p.billet && p.tarif_unitaire != null)
    .reduce((sum, p) => {
      const { paid, due } = balance(p);
      return { paid: sum.paid + paid, due: sum.due + due };
    }, { paid: 0, due: 0 });
  const open = course.statut_enum === 'en_attente' && course.type_course !== 'colis';
  const limit = summary.remaining + (editor && editor !== 'new' ? editor.nombre_sieges : 0);
  const validCount = /^\d+$/.test(count) && Number(count) > 0 && Number(count) <= limit;
  const companions = Array.from({ length: validCount ? Number(count) - 1 : 0 }, (_, i) => others[i]?.trim() ?? '');
  const validFare = /^\d+([.,]\d{1,2})?$/.test(unit);
  const price = Number(unit.replace(',', '.'));
  const [search,find] = useState('');
  const needle = search.trim().toLowerCase();
  const matches = (course.passagers ?? []).filter(row=>!needle ||
    [row.nomPassager,row.telephone,row.billet,...(row.voyageurs ?? []).flatMap(p=>[p.nom,p.billet,p.siege])]
      .some(value=>String(value ?? '').toLowerCase().includes(needle)));
  const card = [styles.card, { backgroundColor: theme.surface }];
  const text = { color: theme.text };
  const secondary = { color: theme.textSecondary };

  function edit(row?: Passager) {
    setEditor(row ?? 'new');
    setOthers(row?.voyageurs?.slice(1).map(v => v.nom ?? '') ?? []);
    setName(row?.nomPassager ?? '');
    setPhone(row?.telephone ?? '');
    choose(row?.sieges ?? []);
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
        const data = { accompagnants: companions, ...(seats.length ? { sieges: seats } : {}), nomPassager: name.trim(), telephone: phone.trim(), nombre_sieges: Number(count), tarif_unitaire: price };
        if (editor === 'new') await passagersApi.create({ ...data, reference, Idcource: course.Idcource, devise: 'CDF' });
        else await passagersApi.update(editor.Idpassager, completing ? { accompagnants: companions } : data);
      }
    },
    onSuccess: async () => {
      setEditor(null); find("");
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
      <View style={{gap:10,backgroundColor:theme.background,padding:14,borderRadius:14}}>
        <Text style={[styles.heading,text]}>Embarquement · {present} / {people.length}</Text>
        <View style={{backgroundColor:theme.surfaceVariant,height:7,borderRadius:5,overflow:'hidden'}}>
          <View style={{backgroundColor:theme.success,height:7,width:`${people.length ? 100*present/people.length : 0}%`}}/>
        </View>
        <Text style={secondary}>{missing ? missing + (open?' à embarquer':' sans contrôle') : people.length?'Tous les voyageurs sont embarqués':'Aucun voyageur'}</Text>
      </View>
      <Text style={secondary}>{summary.seats} {summary.seats===1?"place réservée":"places réservées"} · {summary.issuedSeats} avec billet</Text>
      {open && <Text style={text}>{course.capacite_sieges ? summary.remaining + (summary.remaining===1?' place disponible':' places disponibles') : 'Définissez une capacité dans la course.'}</Text>}
      <Text style={text}>Billets émis en CDF · {summary.total.toLocaleString('fr-FR')}</Text>
      <Text style={text}>Règlements nets · {money(payments.paid)} · À recevoir · {money(payments.due)}</Text>
      <Text style={text}>Prix réel de la course · {course.PrixReel == null ? '—' : Number(course.PrixReel).toLocaleString('fr-FR')+' CDF'}</Text>
      {open && <Text style={secondary}>Enregistrez les règlements après émission. La part agence est comptabilisée à la clôture.</Text>}
      {open && !editor && summary.allIssued && course.type_course === 'passager' && Number(course.PrixReel) !== summary.total &&
        <Action label="Appliquer le total des billets" disabled={busy} onPress={() =>
          confirm('price', 'Remplacer le prix réel ?', 'Nouveau prix · ' + summary.total + ' CDF')} />}
    </View>
    {!editor && <View style={card}>
      <Text style={text}>Exporter le manifeste</Text>
      <DocumentActions type="manifeste" id={course.Idcource} />
    </View>}
    {open && !editor && summary.issuedSeats > 0 && <Boarding people={people} bookings={course.passagers ?? []} id={course.Idcource} refresh={refresh} />}
    {open && !editor && <Action label="Réserver des places" disabled={busy || !summary.remaining} onPress={() => edit()} />}
    {open && editor && <View style={card}>
      {!completing && <>
      <FormField label={'Premier voyageur' + (seats.length ? ' · siège ' + seats[0] : '')} required value={name} maxLength={255} onChangeText={setName} />
      <FormField label="Téléphone" value={phone} maxLength={20} keyboardType="phone-pad" onChangeText={setPhone} />
      <FormField label="Nombre de places" required value={count} keyboardType="number-pad" onChangeText={n => { setCount(n); choose([]); }}
        error={!validCount ? 'De 1 à ' + limit + ' places' : undefined} />
      <Text style={text}>Sièges · {seats.length ? seats.join(', ') : 'Attribution automatique'}</Text>
      <Text style={secondary}>Touchez les places souhaitées. Les places grisées sont occupées.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {Array.from({ length: course.capacite_sieges ?? 0 }, (_, i) => i + 1).map(n =>
          <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: seats.includes(n), disabled: taken.has(n) }}
            disabled={taken.has(n) || busy} onPress={() => {
              const next = seats.includes(n) ? seats.filter(v => v !== n) : [...seats, n];
              choose(next);
              setCount(String(next.length || 1));
            }} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center',
              borderRadius: 10, opacity: taken.has(n) ? 0.3 : 1, backgroundColor: seats.includes(n) ? theme.primary : theme.background }}>
            <Text style={{ color: seats.includes(n) ? '#fff' : theme.text }}>{n}</Text>
          </Pressable>)}
      </View>
      <FormField label="Tarif par place (CDF)" value={unit} required keyboardType="decimal-pad" onChangeText={setUnit}
        error={unit && !validFare ? 'Montant positif ou nul, deux décimales maximum.' : undefined} />
      </>}
      {companions.map((_, i) => <FormField key={i} required maxLength={255}
        label={'Voyageur ' + (i + 2) + (seats[i+1] ? ' · siège ' + seats[i+1] : '')}
        value={others[i] ?? ''} onChangeText={v => setOthers(prev => {
          const next = [...prev]; next[i] = v; return next;
        })} />)}
      {!completing && validCount && validFare && <Text style={text}>Total · {(Math.round(price * 100) * Number(count) / 100).toFixed(2)} CDF</Text>}
      <Action label="Enregistrer la réservation" disabled={busy || !validCount || companions.some(n => !n) || (!completing && (!validFare || !name.trim()))} onPress={() => mutation.mutate({ action: 'save' })} />
      <Action label="Retour" disabled={busy} onPress={() => setEditor(null)} />
    </View>}
    {!editor && !!course.passagers?.length && <SearchBar value={search} change={find} hint="Voyageur, siège ou billet"/>}
    {!editor && !matches.length && <View style={card}>
      <Text style={secondary}>{needle ? 'Aucune réservation trouvée. Essayez le numéro du billet.' : open ? 'Aucune réservation. Réservez une place pour émettre le premier billet.' : 'Aucune réservation pour cette course.'}</Text>
    </View>}
    {(!editor || !open) && matches.map(row => {
      const cancelled = !!row.annule_le || course.statut_enum === 'annulee';
      const anyBoarded = row.voyageurs?.some(p => p.embarque_le);
      const editable = open && !cancelled && row.tarif_unitaire != null && !row.colis?.length;
      return <View key={row.Idpassager} style={card}>
        <Text style={[styles.heading, text]}>{row.nomPassager}</Text>
        {!!row.telephone && <Text style={secondary}>{row.telephone}</Text>}
        <Text style={text}>{row.nombre_sieges} place{row.nombre_sieges>1?'s':''} · {(ticketCents(row) / 100).toLocaleString('fr-FR')} {row.devise}</Text>
        {row.tarif_unitaire != null && !!row.billet && <TicketPayments row={row} />}
        {cancelled && <Text style={{ color: theme.error }}>Réservation annulée</Text>}
        {!cancelled && row.voyageurs?.map(person => {
          const ticket = individual(row, person);
          const shareable = open && !!person.nom && !!person.billet && !person.embarque_le;
          return <View key={person.id} style={{gap:10,padding:12,borderRadius:16,backgroundColor:theme.background,marginTop:8}}>
            <View style={{flexDirection:'row',gap:10,alignItems:'center'}}>
              <View style={{flex:1,gap:4}}>
                <Text style={[secondary,{fontSize:12,fontWeight:'700'}]}>{person.billet?'BILLET':'RÉSERVATION'} · Course #{course.Idcource}</Text>
                <Text style={[text,{fontWeight:'700',fontSize:18}]}>{ticket.nomPassager}</Text>
              </View>
              <View style={{backgroundColor:theme.primaryDark,borderRadius:12,padding:9,alignItems:'center'}}>
                <Text style={{color:'white',fontSize:12}}>Siège</Text>
                <Text style={{color:'white',fontWeight:'800',fontSize:20}}>{person.siege}</Text>
              </View>
            </View>
            <Text style={secondary}>{person.embarque_le ? 'Embarqué · ' + new Date(person.embarque_le).toLocaleString('fr-FR')
              : open ? 'En attente' : 'Sans contrôle'}</Text>
            {row.tarif_unitaire != null && !!person.billet && <Text style={secondary}>
              {balance(row, person).due === 0 ? 'Payé' : (balance(row, person).paid ? 'Partiel' : 'Impayé') + ' · Reste ' + money(balance(row, person).due)}
            </Text>}
            <View style={{borderTopWidth:1,borderStyle:'dashed',borderColor:theme.border}}/>
            <Text selectable style={[text,{fontWeight:'600',textAlign:'center'}]}>{person.billet || 'Réservé'}</Text>
            {!!person.billet && !!person.nom && <DocumentActions type="billet" id={course.Idcource} params={{ voyageur: person.id }} />}
            {shareable && <TicketQR row={ticket} courseId={course.Idcource} />}
            {shareable && <Action label="Partager par message" disabled={busy} onPress={async () => {
              try {
                const fresh = await coursesApi.getById(course.Idcource);
                const current = currentTicket(fresh, ticket);
                if (!current) { refresh(); return Alert.alert('Billet indisponible'); }
                await Share.share({ message: ticketText(fresh, current) });
              } catch { Alert.alert('Impossible de vérifier ou de partager le billet.'); }
            }} />}
          </View>;
        })}
        {open && !cancelled && !!row.billet && row.voyageurs?.some(p => !p.nom) &&
          <Action label="Compléter les noms" onPress={() => edit(row)} />}
        {editable && !row.billet && <Action label="Modifier" disabled={busy} onPress={() => edit(row)} />}
        {open && !cancelled && !row.billet && <Action label="Confirmer et émettre les billets" disabled={busy} onPress={() =>
          confirm('issue', 'Émettre un billet par voyageur ?', row.nomPassager + ' · ' + row.nombre_sieges + ' place(s). La réservation sera verrouillée.', row.Idpassager)} />}
        {editable && !anyBoarded && <Action danger label="Annuler la réservation" disabled={busy} onPress={() =>
          confirm('cancel', 'Libérer les places ?', 'Tous les billets de cette réservation seront invalidés.', row.Idpassager)} />}
      </View>;
    })}
  </ScrollView>;
}
