import { useSubmitMutation } from '../../hooks/useSubmitMutation';
import { FeedbackScroll, FieldError, useReportErrors } from '../../components/forms/FeedbackScroll';
import { parcelErrors } from '../../utils/parcelValidation';
import EmptyState from '../../components/list/EmptyState';
import { useDraft, useDraftScope } from '../../offline/useDraft';
import { useScreenActive } from '../../hooks/useScreenActive';
import { listInterval, uniqueItems, uniqueRows } from '../../api/listPolicy';
import {ParcelPayments,PaymentMode,payers,amountText} from './ParcelPayments';
import {cents,methods} from './payments';
import type {ParcelPayer,ModePaiementEnum} from '../../types/models';
import {ShareParcel} from '../../components/ShareParcel';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { Pressable } from 'react-native';
import ChoiceRow from '../../components/ChoiceRow';
import { ListSkeleton, SearchBar } from '../../components/ListHeader';
import { DocumentActions } from '../../components/DocumentActions';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import React, { useEffect, useState } from 'react';
import { Alert, FlatList, ScrollView, Text, View } from 'react-native';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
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
  return useSubmitMutation({
    mutationFn: operation,
    onSuccess: async () => {
      await Promise.all(['colis', 'cashDay', 'course', 'courses', 'course-clients', 'chauffeur-courses'].map(key =>
        client.invalidateQueries({ queryKey: [key] })));
    },
    onError: e => Alert.alert('Opération impossible', e.message),
  });
}

export function ParcelForm(props: React.ComponentProps<typeof ParcelEditor>) {
  const scope = useDraftScope();
  return <ParcelEditor key={scope + '.' + (props.course?.Idcource ?? 'new')} {...props} />;
}

function ParcelEditor({ course, close, draftAt }: { draftAt?: number; course?: CourseDetail; close: (saved?: boolean) => void }) {
  const { user, role } = useAuthStore();
  const theme = useThemeColors();
  const [reference, setReference] = useState(() => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const [agency, setAgency] = useState(String(course?.Idagence ?? (role === 'superAdmin' ? '' : user?.Idagence ?? '')));
  const [branch, setBranch] = useState(String(course?.Idsuccursale ?? user?.Idsuccursale ?? ''));
  const [destination,setDestination]=useState(String(course?.Idsuccursale_arrivee??''));
  const branches=useQuery({
    queryKey:['succursales','options',agency,true],enabled:!!agency && !course,
    queryFn:()=>coursesApi.branches(Number(agency)),
  });
  const options=(branches.data??[]).map(b=>({value:String(b.Idsuccursale),label:b.nom+' · '+b.ville}));
  const destinations=options.filter(b=>b.value!==branch);
  const selectBranch=(value:string)=>{setBranch(value);setDestination('');};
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
  const [payer,setPayer]=useState<ParcelPayer>('destinataire');
  const [paymentMode,setPaymentMode]=useState<ModePaiementEnum>('especes');
  const [deposit,setDeposit]=useState('');
  const total=byWeight?Math.round(cents(weight)*cents(amount)/100):cents(amount);
  const initial=total===0||payer==='destinataire'?0:payer==='expediteur'?total:cents(deposit);
  const report = useReportErrors();
  const [attempted, setAttempted] = useState(false);
  const problems = parcelErrors({agency,branch,destination,sender,phone,recipient,weight,amount,byWeight,total,payer,initial});
  const errors = attempted ? problems : {};
  const eligible = course?.passagers?.filter(p => !p.annule_le) ?? [];
  const draft = useDraft(course ? 'parcel.trip.' + course.Idcource : 'parcel', {
    reference, agency, branch, destination, passenger, sender, phone, recipient, contact, description, weight, amount, mode, currency, payer, paymentMode, deposit
  }, data => {
    setReference(data.reference);
    setAgency(data.agency);
    setBranch(data.branch);
    setDestination(data.destination);
    setPassenger(data.passenger);
    setSender(data.sender);
    setPhone(data.phone);
    setRecipient(data.recipient);
    setContact(data.contact);
    setDescription(data.description);
    setWeight(data.weight);
    setAmount(data.amount);
    setMode(data.mode);
    setCurrency(data.currency);
    setPayer(data.payer);
    setPaymentMode(data.paymentMode);
    setDeposit(data.deposit);
  }, draftAt);
  const save = useParcelChange(async () => {
    draft.flush();
    const result = await colisApi.create({
      payeur:total?payer:'destinataire',encaissement:initial?{centimes:initial,mode:paymentMode}:undefined,
      reference, Idagence: Number(agency), Idsuccursale_destination:Number(destination), Idsuccursale: Number(branch) || undefined,
      Idcource: course?.Idcource, Idpassager: Number(passenger) || undefined,
      nomExpediteur: sender.trim(), TelephoneExpedit: phone.trim(), nomDestinateur: recipient.trim(),
      telephone_destinataire: contact.trim() || undefined, Description: description.trim() || undefined,
      Poids: kg, devise: currency === 'USD' ? 'USD' : 'CDF',
      ...(byWeight ? { methode_calcul_prix: 'poids', tarif_kg: price } : { methode_calcul_prix: 'manuel', prix: price }),
    });
    if (!result?.data?.Idcolis || !result.data.CodeColis) throw new Error('Création non confirmée. Vérifiez la liste des colis avant de réessayer.');
    await draft.finish();
    close(true);
    showCode(result.data.CodeColis, result.otp);
  });
  if (draft.prompt) return <>{draft.prompt}<Action label="Retour" onPress={()=>close()}/></>;
  return <>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <Text style={[styles.heading, { color: theme.text }]}>Nouveau colis</Text>
    {draft.notice}
    {!course && role==='superAdmin' && <ScopeFields agency={agency} branch={branch} hideBranch
      onAgency={value=>{setAgency(value);selectBranch('');}} onBranch={selectBranch}/>}
    {!!errors.agency && <FieldError message={errors.agency}/>}
    {course?<Text style={{color:destination?theme.text:theme.error}}>
      {branch && destination?(course.origine?.nom??'Départ')+' → '+(course.destination?.nom??'Succursale #'+destination):'Complétez les succursales de la course avant d’ajouter un colis.'}
    </Text>:!!agency && <>
      {user?.Idsuccursale && role!=='superAdmin'?
        <Text style={{color:theme.textSecondary}}>Départ · {options.find(o=>o.value===branch)?.label??'Votre succursale'}</Text>:
        <SelectField label="Succursale de départ" required error={errors.branch} value={branch} options={options} onSelect={selectBranch}/>}
      <SelectField label="Destination du colis" required value={destination} onSelect={setDestination}
        options={destinations} error={!branches.isLoading && !branches.error && options.length<2?'Deux succursales distinctes sont nécessaires dans cette agence.':errors.destination}/>
      {branches.isLoading && <Text style={{color:theme.textSecondary}}>Chargement des succursales…</Text>}
      {branches.error && <Text style={{color:theme.error}} onPress={()=>void branches.refetch()}>{branches.error.message} · Réessayer</Text>}
    </>}
    {course && <SelectField label="Passager accompagnateur" value={passenger}
      options={[{ value: '', label: 'Sans accompagnateur' }, ...eligible.map(p => ({ value: String(p.Idpassager), label: p.nomPassager }))]}
      onSelect={value => {
        const person = eligible.find(p => String(p.Idpassager) === value);
        setPassenger(value); setSender(person?.nomPassager ?? ''); setPhone(person?.telephone ?? '');
      }} />}
    <FormField label="Expéditeur" required error={errors.sender} value={sender} maxLength={50} onChangeText={setSender} />
    <FormField label="Téléphone expéditeur" required keyboardType="phone-pad" error={errors.phone} value={phone} maxLength={50} onChangeText={setPhone} />
    <FormField label="Destinataire" required error={errors.recipient} value={recipient} maxLength={50} onChangeText={setRecipient} />
    <FormField label="Téléphone destinataire" keyboardType="phone-pad" value={contact} maxLength={50} onChangeText={setContact} />
    </View>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <Text style={[styles.heading, { color: theme.text }]}>Poids et tarif</Text>
    <FormField label="Description" value={description} maxLength={50} onChangeText={setDescription} />
    <FormField label="Poids (kg)" required keyboardType="decimal-pad" value={weight} onChangeText={setWeight}
      error={attempted || weight ? problems.weight : undefined} />
    <SelectField label="Tarification" value={mode} onSelect={value => { setMode(value); setAmount(''); }}
      options={[{ value: 'manuel', label: 'Forfait' }, { value: 'poids', label: 'Au kilo' }]} />
    <SelectField label="Devise" value={currency} onSelect={setCurrency} options={['CDF', 'USD'].map(value => ({ value, label: value }))} />
    <FormField label={byWeight ? 'Tarif par kg' : 'Prix du colis'} required keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
      error={attempted || amount ? problems.amount : undefined} />
    {valid.test(amount) && valid.test(weight) && <Text style={{ color: theme.text }}>Total · {(byWeight ?
      Math.round(Math.round(kg * 100) * Math.round(price * 100) / 100) / 100 : price).toFixed(2)} {currency}</Text>}
    <Text style={{ color: theme.textSecondary }}>Ce tarif ne modifie pas le prix de la course. Vérifiez le prix réel avant la clôture.</Text>
    </View>
    {total>0 && <View style={[styles.card,{backgroundColor:theme.surface,gap:10}]}>
      <Text style={[styles.heading,{color:theme.text}]}>Paiement du transport</Text>
      <SelectField label="Qui paie le transport ?" required value={payer} onSelect={v=>{setPayer(v as ParcelPayer);setDeposit('');}}
        options={Object.entries(payers).map(([value,label])=>({value,label}))}/>
      {payer==='partage' && <FormField label={'Acompte reçu au départ en '+currency} keyboardType="decimal-pad"
        required value={deposit} onChangeText={setDeposit} error={problems.initial}/>}
      {payer!=='destinataire' && <PaymentMode value={paymentMode} change={setPaymentMode}/>}
      <Text style={{color:theme.text}}>Au départ · {amountText(initial,currency)}</Text>
      <Text style={{color:theme.text}}>À l’arrivée · {amountText(Math.max(0,total-initial),currency)}</Text>
    </View>}
    <Action label={initial?'Enregistrer et encaisser '+amountText(initial,currency):'Enregistrer le colis'} onPress={() => {
      if (Object.keys(problems).length) {
        setAttempted(true);
        report({...problems});
        return;
      }
      initial ? Alert.alert('Paiement reçu ?',amountText(initial,currency)+' · '+methods[paymentMode]+'. Confirmez uniquement si le paiement a été reçu.',[
        {text:'Annuler',style:'cancel'},{text:'Confirmer',onPress:()=>save.mutate(undefined)},
      ]) : save.mutate(undefined);
    }} disabled={save.isPending} />
    <Action label="Fermer" disabled={save.isPending} onPress={()=>close()} />
  </>;
}

function Tracking({item}:{item:Colis}) {
  const t = useThemeColors();
  const [expanded,toggle] = useState(false);
  const state = item.statut_enum;
  const step = state==='recupere'?4:state==='livre'?3:item.recu_le?2:state==='en_transit'?1:0;
  const steps = [
    {name:'Enregistré', date:null}, {name:'En transit',date:null},
    {name:'Reçu à destination',date:item.recu_le}, {name:'Code validé',date:item.livre_le},
    {name:'Retiré',date:item.recupere_le},
  ];
  return <View style={{backgroundColor:t.background,borderRadius:14,padding:12,gap:10}}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>toggle(!expanded)} style={{gap:10}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <Icon name={step===4?'check-circle':'package-variant'} size={22} color={step===4?t.success:t.primary}/>
        <Text style={{flex:1,color:t.text,fontWeight:'700'}}>{step===2?'Reçu · À retirer':labels[state]}</Text>
        <Text style={{color:t.textSecondary}}>Suivi</Text>
        <Icon name={expanded?'chevron-up':'chevron-down'} size={20} color={t.textSecondary}/>
      </View>
      <View style={{flexDirection:'row',gap:5}}>
        {steps.map((v,i)=><View key={v.name} style={{flex:1,height:5,borderRadius:4,
          backgroundColor:i<=step?(step===4?t.success:t.primary):t.border}}/>)}
      </View>
    </Pressable>
    {expanded && steps.map((v,i)=><View key={v.name} style={{flexDirection:'row',gap:8,alignItems:'center'}}>
      <Icon name={i<=step?'check-circle':'circle-outline'} size={17} color={i<=step?t.success:t.textMuted}/>
      <View style={{flex:1}}>
        <Text style={{color:i<=step?t.text:t.textSecondary}}>{v.name}</Text>
        {!!v.date && <Text style={{color:t.textSecondary}}>{new Date(v.date).toLocaleString('fr-FR')}</Text>}
      </View>
    </View>)}
  </View>;
}

function ChooseTrip({item}:{item:Colis}) {
  const t=useThemeColors();
  const [open,toggle]=useState(false);
  const list=useInfiniteQuery({
    queryKey:['colis','courses',item.Idcolis],enabled:open,initialPageParam:1,
    queryFn:({pageParam})=>colisApi.trips(item.Idcolis,pageParam),
    getNextPageParam:p=>p.current_page<p.last_page?p.current_page+1:undefined,
  });
  const attach=useParcelChange(async (id:number)=>{
    await coursesApi.attachColis(id,[item.Idcolis]);
    toggle(false);
  });
  const rows=uniqueRows(list.data?.pages, row => row.Idcource);
  return <>
    <Action label={open?'Fermer la sélection':'Choisir une course'} disabled={attach.isPending} onPress={()=>toggle(!open)}/>
    {open && <View style={{gap:10}}>
      {list.isLoading?<Text style={{color:t.textSecondary}}>Recherche des courses…</Text>:list.error?
        <Text style={{color:t.error}} onPress={()=>void list.refetch()}>{list.error.message} · Réessayer</Text>:
        !rows.length && <Text style={{color:t.textSecondary}}>Aucune course en attente pour ce trajet.</Text>}
      {rows.map(row=>{
        const date=row.departureTime?new Date(row.departureTime).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi'}):'Horaire à confirmer';
        const title=row.nomCourse+' · #'+row.Idcource;
        const detail=[row.destination?.nom,row.destination?.ville,date].filter(Boolean).join(' · ');
        return <Pressable accessibilityRole="button" key={row.Idcource} disabled={attach.isPending}
          style={{backgroundColor:t.surfaceVariant,borderRadius:12,padding:14,gap:6}}
          onPress={()=>Alert.alert('Affecter le colis '+item.CodeColis+' ?',title+'\n'+detail,[
            {text:'Annuler',style:'cancel'},{text:'Affecter',onPress:()=>attach.mutate(row.Idcource)},
          ])}>
          <Text style={{color:t.primary,fontWeight:'700'}}>{title}</Text>
          <Text style={{color:t.text}}>{detail}</Text>
        </Pressable>;
      })}
      {list.hasNextPage && <Action label="Autres courses" disabled={list.isFetching} onPress={()=>void list.fetchNextPage()}/>}
    </View>}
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
  const unpaid=(item.paye_centimes??0)<cents(String(item.prix));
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
    <Text style={{color:theme.text,fontWeight:'700'}}>Destination · {item.destination?[item.destination.nom,item.destination.ville].filter(Boolean).join(' · '):trip?.destination?.nom??'À préciser lors de l’affectation'}</Text>
    {!attach && <ShareParcel code={item.CodeColis}/>}
    {!course && !attach && !trip && state==='enregistre' && <ChooseTrip item={item}/>}
    <Tracking item={item}/>
    {!!trip && <Text style={{color:theme.textSecondary}}>Course · {trip.nomCourse}</Text>}
    <Text style={{color:theme.textSecondary}}>Expéditeur</Text>
    <Text style={{color,fontWeight:'600'}}>{item.nomExpediteur} {item.TelephoneExpedit}</Text>
    <Text style={{color:theme.textSecondary}}>Destinataire</Text>
    <Text style={{color,fontWeight:'600'}}>{item.nomDestinateur} {item.telephone_destinataire}</Text>
    {!!person && <Text style={{ color }}>Accompagné par {person.nomPassager}</Text>}
    {!!item.Description && <Text style={{ color }}>{item.Description}</Text>}
    <Text style={{ color }}>{item.Poids ?? "—"} kg · {item.prix ?? '—'} {item.devise} {item.tarif_kg != null && '(' + item.tarif_kg + ' / kg)'}</Text>
    {!!trip?.origine && !!trip.destination && <Text style={{ color }}>{trip.origine.nom} → {trip.destination.nom}</Text>}
    {!attach && <ParcelPayments item={item}/>}
    <DocumentActions type="colis" id={id} />
    {attach ? <Action label="Affecter à la course" disabled={busy} onPress={() => confirm('attach', 'Affecter ce colis ?')} /> :
      course?.statut_enum !== 'annulee' && <>
        {pickup && unpaid && item.recu_le && <Text style={{color:theme.warning}}>Vérifiez et soldez le paiement avant de valider le retrait.</Text>}
        {pickup && !unpaid && state === 'en_transit' && trip?.statut_enum === 'termine' && <>
          <FormField label="Code de remise" secureTextEntry keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
          <Action label="Valider le code de retrait" disabled={busy || !/^\d{4,6}$/.test(code)} onPress={() => change.mutate('deliver')} />
        </>}
        {pickup && !unpaid && state === 'livre' && <Action label="Confirmer le retrait" disabled={busy} onPress={() => confirm('collect', 'Colis récupéré ?')} />}
        {manage && (!item.recu_le || pickup) && ['enregistre', 'en_transit'].includes(state) && <Action label="Renouveler le code" disabled={busy}
          onPress={() => confirm('renew', 'Invalider le code précédent ?')} />}
        {manage && !course && !item.paye_centimes && !item.courses?.length && state === 'enregistre' && <Action danger label="Supprimer" disabled={busy}
          onPress={() => confirm('delete', 'Supprimer ce colis ?')} />}
      </>}
  </View>;
}

function useParcels(course?: number, status?: string, initial = '', paused = false) {
  const { user, role } = useAuthStore();
  const { active: visible, offline } = useScreenActive();
  const active = visible && !paused;
  const [search, setSearch] = useState(initial);
  const [q, setQuery] = useState(initial);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useInfiniteQuery({
    queryKey: ['colis', course, status, q, user?.id, role, user?.Idagence, user?.Idsuccursale],
    enabled: active, gcTime: 30 * 60 * 1000,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => colisApi.getAll(pageParam, undefined, q, status, course, signal),
    staleTime: query => (query.state.data?.pages.length ?? 0) > 1 ? 60000 : 10000,
    refetchInterval: query => listInterval(active, query.state.data?.pages.length ?? 0, 20000),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page + 1 : undefined,
  });
  const theme = useThemeColors();
  const input = <SearchBar value={search} change={setSearch} hint="Code, expéditeur ou destinataire" limit={50}/>;
  const rows = uniqueRows(list.data?.pages, row => row.Idcolis);
  const notice = list.error ? <Text accessibilityRole="button" style={{ color: rows.length?theme.warning:theme.error }}
    onPress={() => list.isFetchNextPageError ? list.fetchNextPage() : list.refetch()}>
    {list.isFetchNextPageError?'Suite de la liste indisponible.':rows.length?'Actualisation impossible. Derniers colis conservés.':list.error.message} · Réessayer
  </Text>
    : list.isLoading ? <ListSkeleton/> : !rows.length ? <EmptyState icon="package-variant-closed"
      title={offline && !list.data ? 'Liste indisponible hors connexion' : course ? 'Aucun colis disponible pour ce trajet' : search || status ? 'Aucun colis pour ces critères' : 'Aucun colis enregistré'}
      actionLabel={search ? 'Effacer la recherche' : undefined} onAction={()=>{setSearch('');setQuery('');}} /> : null;
  return { active, list, input, rows, notice, resetSearch:()=>{setSearch('');setQuery('');} };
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
  const rows = uniqueItems(course.colis ?? [], item => item.Idcolis);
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

export function ParcelList({ route }: NativeStackScreenProps<MoreStackParamList, 'Parcels'>) {
  const local = useAuthStore(s => s.role === 'adminSuccursale');
  const [status, setStatus] = useState<string>(route.params?.status ?? (local ? 'recu' : ''));
  const [create, setCreate] = useState(!!route.params?.draftAt);
  useEffect(() => { if (route.params?.draftAt) setCreate(true); }, [route.params?.draftAt]);
  const theme = useThemeColors();
  const { active, list, input, rows, notice, resetSearch } = useParcels(undefined, status, route.params?.code, create);
  if (create) return <FeedbackScroll style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled"><ParcelForm draftAt={route.params?.draftAt} close={saved=>{if(saved){setStatus('enregistre');resetSearch();}setCreate(false);}} /></FeedbackScroll>;
  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ padding: 16, gap: 8 }}>
      <Action label="Nouveau colis" onPress={() => setCreate(true)} />
      {input}
      <ChoiceRow label="Statut" selected={status} select={setStatus} options={[
          ['', 'Tous'], ['recu', 'Reçus'], ['enregistre', 'À envoyer'], ['en_transit', 'En transit'],
          ['livre', 'Code validé'], ['recupere', 'Retirés'],
        ].map(([value,label])=>({value,label}))}/>
      {(list.data?.pages.length ?? 0) > 1 && <Text style={{color:theme.textSecondary}}>Tirez pour actualiser</Text>}
    </View>
    <FlatList data={rows} ListHeaderComponent={notice} keyboardShouldPersistTaps="handled" keyExtractor={item => String(item.Idcolis)} contentContainerStyle={styles.page}
      onRefresh={() => list.refetch()} refreshing={list.isRefetching}
      onEndReached={() => { if (active && list.hasNextPage && !list.isFetching && !list.isFetchNextPageError) void list.fetchNextPage(); }}
      renderItem={({ item }) => <ParcelCard item={item} />} />
  </View>;
}
