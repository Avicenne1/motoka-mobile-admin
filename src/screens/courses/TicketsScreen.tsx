import { useScreenActive } from '../../hooks/useScreenActive';
import {courseKey,canSellTickets} from '../../navigation/access';
import {useAuthStore} from '../../stores/authStore';
import {minimum} from '../../api/salesRules';
import ChoiceRow from '../../components/ChoiceRow';
import SeatMap from '../../components/SeatMap';
import { seatStates } from './seatStates';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { SearchBar } from '../../components/ListHeader';
import { DocumentActions } from '../../components/DocumentActions';
import TicketPayments from './TicketPayments';
import { balance, money, cents } from './payments';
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
import { coursesApi, CourseUnavailable, retryCourse } from '../../api/courses';
import { passagersApi } from '../../api/passagers';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import { Action, styles } from '../users/shared';
import { manifest, individual, currentTicket, ticketCents, ticketSummary, ticketText } from './tickets';

type Props = NativeStackScreenProps<CourseStackParamList, 'Tickets'>;
type Operation = 'counter' | 'save' | 'cancel' | 'issue' | 'price';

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
  const {user,role}=useAuthStore();
  const { active, offline } = useScreenActive();
  const query = useQuery({ retry:retryCourse, queryKey: courseKey(id,user,role), queryFn: ({ signal }) => coursesApi.getById(id, signal), enabled: active, gcTime: 30 * 60 * 1000, staleTime: 10000, refetchInterval: active ? 20000 : false });
  if (query.isLoading) return <ActivityIndicator />;
  if (query.error instanceof CourseUnavailable) return <Action label="Course indisponible · Actualiser" onPress={()=>query.refetch()}/>;
  if (!query.data && offline) return <Text style={{padding:20}}>Billetterie indisponible hors connexion.</Text>;
  if (!query.data) return <Action label="Réessayer le chargement" onPress={() => query.refetch()} />;
  if (!canSellTickets(role,user?.Idsuccursale,query.data.Idsuccursale)) {
    return <Text style={{padding:20}}>La billetterie est gérée par la succursale de départ.</Text>;
  }
  return <Bookings key={id} reserve={!!route.params.reserve} course={query.data} refresh={() => query.refetch()} refreshing={query.isRefetching} />;
}

function Bookings({ course, refresh, refreshing, reserve }: { reserve: boolean; course: CourseDetail; refresh: () => void; refreshing: boolean }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const [editor, setEditor] = useState<Passager | 'new' | null>(null);
  const [duration,setDuration] = useState<0|15|30|60|120>(30);
  const [details,setDetails] = useState(false);
  const selecting = editor === 'new' && !details;
  const [others, setOthers] = useState<string[]>([]);
  const completing = !!(editor && editor !== 'new' && editor.billet);
  const { present, missing, people } = manifest(course);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [seats, choose] = useState<number[]>([]);
  const occupied = seatStates(course.passagers ?? [], editor && editor !== 'new' ? editor.Idpassager : undefined);
  const conflict = seats.some(n => occupied.has(n) || course.plan_sieges?.bloques?.includes(n) || n > (course.capacite_sieges ?? 0));
  const [preview, showPlan] = useState(false);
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
  const [received,enter]=useState<Record<number,string>>({});
  const [counterOnly,setCounterOnly] = useState(false);
  const pendingCounter = (row:Passager) => row.au_guichet && !row.annule_le && !row.billet;
  const counterCount = (course.passagers ?? []).filter(pendingCounter).length;
  const matches = (course.passagers ?? []).filter(row=>!counterOnly || pendingCounter(row)).filter(row=>!needle ||
    ['#'+row.Idpassager,row.nomPassager,row.telephone,row.billet,...(row.voyageurs ?? []).flatMap(p=>[p.nom,p.billet,p.siege])]
      .some(value=>String(value ?? '').toLowerCase().includes(needle)));
  const card = [styles.card, { backgroundColor: theme.surface }];
  const text = { color: theme.text };
  const secondary = { color: theme.textSecondary };

  const started = React.useRef(false);
  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (reserve && open && summary.remaining) edit();
  }, [reserve,open,summary.remaining]);
  function edit(row?: Passager) {
    setDetails(false);
    setDuration(30);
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
    mutationFn: async ({ action, id, collected }: { action: Operation; id?: number; collected?:number }) => {
      if (action === 'counter' && id) {
        const booking=course.passagers?.find(p=>p.Idpassager===id);
        if(!booking) throw new Error('Actualisez la liste des réservations.');
        await passagersApi.collectAtCounter(id,collected??ticketCents(booking),ticketCents(booking));
        Alert.alert('Encaissement enregistré','Les billets sont disponibles dans Mes voyages.');
        setCounterOnly(false);
      }
      if (action === 'issue' && id) await passagersApi.issue(id);
      if (action === 'cancel' && id) await passagersApi.delete(id);
      if (action === 'price') await coursesApi.update(course.Idcource, { PrixReel: summary.total, appliquer_billets: true });
      if (action === 'save' && editor) {
        const data = { accompagnants: companions, ...(seats.length ? { sieges: seats } : {}), nomPassager: name.trim(), telephone: phone.trim(), nombre_sieges: Number(count), tarif_unitaire: price };
        if (editor === 'new') return passagersApi.create({ ...data, duree_minutes: duration || undefined, reference, Idcource: course.Idcource, devise: 'CDF' });
        else await passagersApi.update(editor.Idpassager, completing ? { accompagnants: companions } : data);
      }
    },
    onSuccess: async result => {
      if (result) Alert.alert('Réservation enregistrée', 'Sièges · ' + result.sieges?.join(', ') +
        (result.echeance_le ? '\nÉmettez les billets avant le ' + new Date(result.echeance_le).toLocaleString('fr-FR') : '\nSans expiration automatique.'));
      setEditor(null); find("");
      await Promise.all(['course', 'courses', 'passagers', 'chauffeur-courses', 'finance', 'cashDay'].map(key => client.invalidateQueries({ queryKey: [key] })));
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
      {course.departureTime && <Text style={secondary}>Départ prévu · {new Date(course.departureTime).toLocaleString('fr-FR')}</Text>}
      {editor === 'new' && <Text style={{color:theme.primary,fontWeight:'700'}}>{selecting?'1 / 2   Choisir les sièges':'2 / 2   Voyageurs et délai'}</Text>}
      {!editor && <>
      <View style={{gap:10,backgroundColor:theme.background,padding:14,borderRadius:14}}>
        <Text style={[styles.heading,text]}>Embarquement · {present} / {people.length}</Text>
        <View style={{backgroundColor:theme.surfaceVariant,height:7,borderRadius:5,overflow:'hidden'}}>
          <View style={{backgroundColor:theme.success,height:7,width:`${people.length ? 100*present/people.length : 0}%`}}/>
        </View>
        <Text style={secondary}>{missing ? missing + (open?' à embarquer':' sans contrôle') : people.length?'Tous les voyageurs sont embarqués':'Aucun voyageur'}</Text>
      </View>
      <Text style={secondary}>{summary.seats} {summary.seats===1?"place réservée":"places réservées"} · {summary.issuedSeats} avec billet</Text>
      </>}
      {open && <Text style={text}>{course.capacite_sieges ? summary.remaining + (summary.remaining===1?' place disponible':' places disponibles') : 'Définissez une capacité dans la course.'}</Text>}
      {!editor && <>
      <Text style={text}>Billets émis en CDF · {summary.total.toLocaleString('fr-FR')}</Text>
      <Text style={text}>Règlements nets · {money(payments.paid)} · À recevoir · {money(payments.due)}</Text>
      <Text style={text}>Prix réel de la course · {course.PrixReel == null ? '—' : Number(course.PrixReel).toLocaleString('fr-FR')+' CDF'}</Text>
      {open && <Text style={secondary}>Pour une réservation en ligne, confirmez les espèces reçues pour émettre les billets. La part agence est comptabilisée à la clôture.</Text>}
      </>}
      {open && !editor && summary.allIssued && course.type_course === 'passager' && Number(course.PrixReel) !== summary.total &&
        <Action label="Appliquer le total des billets" disabled={busy} onPress={() =>
          confirm('price', 'Remplacer le prix réel ?', 'Nouveau prix · ' + summary.total + ' CDF')} />}
    </View>
    {!editor && <View style={card}>
      <Text style={text}>Exporter le manifeste</Text>
      <DocumentActions type="manifeste" id={course.Idcource} />
    </View>}
    {open && !editor && summary.issuedSeats > 0 && <Boarding people={people} bookings={course.passagers ?? []} id={course.Idcource} refresh={refresh} />}
    {!editor && course.type_course !== 'colis' && course.statut_enum !== 'annulee' && !!course.capacite_sieges && <View style={card}>
      <Action label={preview?'Masquer le plan':'Voir le plan des sièges'} onPress={()=>showPlan(!preview)}/>
      {preview && <SeatMap capacity={course.capacite_sieges} plan={course.plan_sieges} occupied={occupied}/>}
    </View>}
    {open && !editor && <Action label="Réserver des places" disabled={busy || !summary.remaining} onPress={() => edit()} />}
    {open && editor && <View style={card}>
      {!completing && <>
      {(editor !== 'new' || selecting) && <>
      <FormField label="Nombre de places" required value={count} keyboardType="number-pad" onChangeText={n => { setCount(n); choose([]); }}
        error={!validCount ? 'De 1 à ' + limit + ' places' : undefined} />
      <Text style={text}>Sièges · {seats.length ? seats.join(', ') : 'Attribution automatique'}</Text>
      <Text style={secondary}>Touchez les places dans l’ordre des voyageurs.</Text>
      {conflict && <Action label="Places indisponibles · réinitialiser le choix" onPress={()=>choose([])}/>}
      <SeatMap capacity={course.capacite_sieges ?? 0} plan={course.plan_sieges} occupied={occupied} selected={seats}
        toggle={busy ? undefined : n => {
          const next = seats.includes(n) ? seats.filter(v => v !== n) : [...seats,n];
          choose(next);
          setCount(String(next.length || 1));
        }}/>
      </>}
      {!selecting && <>
      {editor === 'new' && <Text style={text}>{count} {Number(count) === 1 ? 'place' : 'places'} · {seats.length ? 'Siège' + (seats.length > 1 ? 's ' : ' ') + seats.join(', ') : 'Attribution automatique'}</Text>}
      <FormField label={'Premier voyageur' + (seats.length ? ' · siège ' + seats[0] : '')} required value={name} maxLength={255} onChangeText={setName} />
      <FormField label="Téléphone" value={phone} maxLength={20} keyboardType="phone-pad" onChangeText={setPhone} />
      <FormField label="Tarif par place (CDF)" value={unit} required keyboardType="decimal-pad" onChangeText={setUnit}
        error={unit && !validFare ? 'Montant positif ou nul, deux décimales maximum.' : undefined} />
      </>}
      </>}
      {selecting ? <Action label="Continuer vers les voyageurs" disabled={!validCount || conflict || busy} onPress={()=>setDetails(true)}/> : <>
      {companions.map((_, i) => <FormField key={i} required maxLength={255}
        label={'Voyageur ' + (i + 2) + (seats[i+1] ? ' · siège ' + seats[i+1] : '')}
        value={others[i] ?? ''} onChangeText={v => setOthers(prev => {
          const next = [...prev]; next[i] = v; return next;
        })} />)}
      {editor === 'new' && <>
        <Text style={[text,{fontWeight:'700'}]}>Délai pour émettre les billets</Text>
        <ChoiceRow<0|15|30|60|120> label="Délai" selected={duration} select={setDuration}
          options={([15,30,60,120,0] as const).map(value=>({value,label:value ? value+' min' : 'Sans limite'}))}/>
        <Text style={secondary}>{duration ? 'À compter de l’enregistrement. Sans billet émis, les places seront automatiquement libérées.' : 'Les places restent réservées jusqu’à émission ou annulation.'}</Text>
      </>}
      {conflict && editor === 'new' && <Text style={{color:theme.error}}>Une place n’est plus disponible. Revenez au plan pour modifier votre choix.</Text>}
      {!completing && validCount && validFare && <Text style={text}>Total · {money(Math.round(price * 100) * Number(count))}</Text>}
      <Action label="Enregistrer la réservation" disabled={busy || conflict || !validCount || companions.some(n => !n) || (!completing && (!validFare || !name.trim()))} onPress={() => mutation.mutate({ action: 'save' })} />
      </>}
      <Pressable accessibilityRole="button" disabled={busy} style={{minHeight:44,justifyContent:'center',alignItems:'center'}}
        onPress={() => editor === 'new' && details ? setDetails(false) : setEditor(null)}>
        <Text style={{color:theme.primary,fontWeight:'600'}}>{editor === 'new' && details ? 'Revoir les sièges' : 'Retour'}</Text>
      </Pressable>
    </View>}
    {!editor && open && (!!counterCount || counterOnly) && <ChoiceRow<boolean> label="Guichet" selected={counterOnly}
      select={setCounterOnly} options={[{value:false,label:'Toutes'},{value:true,label:'À encaisser · '+counterCount}]}/>}
    {!editor && !!course.passagers?.length && <SearchBar value={search} change={find} hint="Référence #, voyageur, siège ou billet"/>}
    {!editor && !matches.length && <View style={card}>
      <Text style={secondary}>{needle ? 'Aucune réservation trouvée. Essayez le numéro du billet.' : open ? 'Aucune réservation. Réservez une place pour émettre le premier billet.' : 'Aucune réservation pour cette course.'}</Text>
    </View>}
    {(!editor || !open) && matches.map(row => {
      const cancelled = !!row.annule_le || course.statut_enum === 'annulee';
      const anyBoarded = row.voyageurs?.some(p => p.embarque_le);
      const editable = open && !cancelled && row.tarif_unitaire != null && !row.colis?.length;
      return <View key={row.Idpassager} style={card}>
        <Text style={[styles.heading, text]}>{row.nomPassager}</Text>
        {!cancelled && !row.billet && row.echeance_le && <Text style={{color:theme.warning,fontWeight:'700'}}>
          Échéance · {new Date(row.echeance_le).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi'})} (Lubumbashi)
        </Text>}
        {row.conditions_vente?.embarquement!=null && course.departureTime && <Text style={secondary}>
          Fin de l’embarquement · {new Date(Date.parse(course.departureTime)-row.conditions_vente.embarquement*60000).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi'})} (Lubumbashi)
        </Text>}
        {row.avantage && <Text style={secondary}>{row.avantage.nom} · {row.avantage.points} pts · {money(row.avantage.initial)} − {money(row.avantage.remise)} = {money(row.avantage.net)}</Text>}
        {pendingCounter(row) && !row.avantage && row.nombre_sieges===1 && <Action label="Actualiser après utilisation des points" disabled={busy} onPress={refresh}/>}
        {row.au_guichet && <Text style={{color:theme.primary,fontWeight:'700'}}>Guichet · Réservation #{row.Idpassager}</Text>}
        {!!row.telephone && <Text style={secondary}>{row.telephone}</Text>}
        <Text style={text}>{row.nombre_sieges} place{row.nombre_sieges>1?'s':''} · {(ticketCents(row) / 100).toLocaleString('fr-FR')} {row.devise}</Text>
        {row.tarif_unitaire != null && !!row.billet && <TicketPayments row={row} />}
        {cancelled && <Text style={{ color: theme.error }}>{row.expire_le ? 'Réservation expirée · sièges libérés' : 'Réservation annulée'}</Text>}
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
        {editable && !row.au_guichet && !row.billet && <Action label="Modifier" disabled={busy} onPress={() => edit(row)} />}
        {open && !cancelled && !row.billet && row.au_guichet && ticketCents(row)>0 && (()=>{
          const total=ticketCents(row);
          const min=minimum(total,row.conditions_vente?.acompte);
          const input=received[row.Idpassager]??String(min/100);
          const amount=min<total?cents(input):total;
          const invalid=amount<min || amount>total;
          return <>
            {min<total && <FormField label={'Espèces reçues en CDF · minimum '+money(min)} required keyboardType="decimal-pad"
              value={input} onChangeText={v=>enter(prev=>({...prev,[row.Idpassager]:v}))}
              error={invalid?'Saisissez un montant compris entre le minimum et le tarif total.':undefined}/>}
            <Action label={'Encaisser '+money(amount)} disabled={busy || invalid || !!course.depart_signale_le} onPress={()=>
              Alert.alert('Confirmer la réception des espèces ?','Réservation #'+row.Idpassager+' · '+row.nomPassager+
                '\nReçu '+money(amount)+' · Reste dû '+money(total-amount)+'\nLes billets seront émis immédiatement.',
                [{text:'Retour'},{text:'Confirmer',onPress:()=>mutation.mutate({action:'counter',id:row.Idpassager,collected:amount})}])}/>
          </>;
        })()}
        {open && !cancelled && !row.billet && (!row.au_guichet || !ticketCents(row)) && <Action label="Confirmer et émettre les billets" disabled={busy} onPress={() =>
          confirm('issue', 'Émettre un billet par voyageur ?', row.nomPassager + ' · ' + row.nombre_sieges + ' place(s). La réservation sera verrouillée.', row.Idpassager)} />}
        {editable && !anyBoarded && <Action danger label="Annuler la réservation" disabled={busy} onPress={() =>
          confirm('cancel', 'Libérer les places ?', 'Tous les billets de cette réservation seront invalidés.', row.Idpassager)} />}
      </View>;
    })}
  </ScrollView>;
}
