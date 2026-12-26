import {LoyaltyNotices,useLoyaltyNotices} from './LoyaltyNotices';
import LoyaltyWallet from './LoyaltyWallet';
import {CompletedTrips,NewTrips,useNewTrips} from './AgencyFeedback';
import {minimum,ruleLines} from '../../api/salesRules';
import Recovery from './Recovery';
import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import * as Secure from 'expo-secure-store';
import axios from 'axios';
import {TravelTicket} from './TravelTicket';
import type {AuthStackParamList} from '../../navigation/AppNavigator';
import {travellerApi as api,choice,type Quote,type Profile,type Reservation} from '../../api/traveller';
import {apiClient} from '../../api/client';
import {useThemeColors} from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import SeatMap from '../../components/SeatMap';
import ChoiceRow from '../../components/ChoiceRow';
import {Action,styles} from '../users/shared';

import {AppearanceCard,PasswordCard} from './TravellerSettings';
import {clearAlerts,TravellerAlerts,useTravelAlerts} from './TravellerAlerts';
import {NextDeparture} from './NextDeparture';
import {upcoming,restoreWallet,type Snapshot} from '../../api/wallet';

const walletKey='motoka.traveller.wallet.v1';
let pending=Promise.resolve();
function persist(snapshot?:Snapshot) {
  pending=pending.catch(()=>{}).then(async()=>{
    if(snapshot) await Secure.setItemAsync(walletKey,JSON.stringify(snapshot));
    else await Secure.deleteItemAsync(walletKey);
  });
  return pending;
}

const key = 'motoka.traveller.session';
const date = (iso:string)=>new Date(iso).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const cash = (value:number)=>value.toLocaleString('fr-FR')+' CDF';
type Account = {token:string;profil:Profile};
type Fail = (error:Error)=>void;

function Identity({account,done,fail}:{account?:Account;done:(value:Account)=>void;fail:Fail}) {
  const t=useThemeColors();
  const [recover,setRecover]=useState(false);
  const [create,register]=useState(false);
  const [email,setEmail]=useState(account?.profil.email??'');
  const [password,setPassword]=useState('');
  const [repeat,setRepeat]=useState('');
  const [name,setName]=useState(account?.profil.nom??'');
  const [phone,setPhone]=useState(account?.profil.telephone??'');
  const submit=useMutation({
    mutationFn:async()=>{
      if(account) return {token:account.token,profil:await api.update(account.token,name.trim(),phone.trim())};
      if(create && (password.length<8 || repeat!==password)) throw new Error('Utilisez au moins 8 caractères et confirmez le même mot de passe.');
      const session=await api.connect(email,password,create?{nom:name.trim(),telephone:phone.trim(),password_confirmation:repeat}:undefined);
      await Secure.setItemAsync(key,JSON.stringify({token:session.token,server:apiClient.defaults.baseURL}));
      return session;
    },onSuccess:done,onError:fail,
  });
  if(recover) return <Recovery space="voyageur" email={email} edit={setEmail} back={()=>setRecover(false)}/>;
  return <View style={[styles.card,{backgroundColor:t.surface,gap:10}]}>
    <Text style={[styles.heading,{color:t.text}]}>{account?'Mon profil':create?'Créer mon compte voyageur':'Connexion voyageur'}</Text>
    {!account && <Text style={{color:t.textSecondary}}>Un seul compte personnel pour voyager avec toutes les agences.</Text>}
    {(create||account) && <>
      <FormField label="Nom complet" value={name} onChangeText={setName} maxLength={100}/>
      <FormField label="Téléphone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20}/>
    </>}
    <FormField label="Adresse e-mail" value={email} onChangeText={setEmail} editable={!account} autoCapitalize="none" keyboardType="email-address"/>
    {!account && <FormField label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry/>}
    {!account && !create && <Pressable accessibilityRole="button" disabled={submit.isPending} style={{paddingVertical:12,alignSelf:'flex-end'}}
      onPress={()=>{setPassword('');setRecover(true);}}>
      <Text style={{color:t.primary,fontWeight:'700'}}>Mot de passe oublié ?</Text>
    </Pressable>}
    {create && <FormField label="Confirmer le mot de passe" value={repeat} onChangeText={setRepeat} secureTextEntry/>}
    <Action disabled={submit.isPending} label={submit.isPending?'Veuillez patienter…':account?'Enregistrer':create?'Créer mon compte':'Me connecter'} onPress={()=>submit.mutate()}/>
    {!account && <Pressable accessibilityRole="button" disabled={submit.isPending} onPress={()=>{register(!create);setPassword('');setRepeat('');}} style={{padding:14}}>
      <Text style={{textAlign:'center',color:t.primary,fontWeight:'700'}}>{create?'J’ai déjà un compte':'Créer un compte voyageur'}</Text>
    </Pressable>}
  </View>;
}

type SessionProps={account:Account;fail:Fail};
function Offers({rows,selected,choose,disabled}:{rows:Quote[];selected?:Quote;choose:(q:Quote)=>void;disabled:boolean}){
  const t=useThemeColors();
  if(!rows.length) return null;
  return <View style={{gap:8}}>
    <Text style={{color:t.text,fontWeight:'700'}}>Fidélité · {rows[0].solde} points disponibles</Text>
    {rows.map(q=><Pressable key={q.id} accessibilityRole="button" accessibilityState={{selected:selected?.id===q.id}}
      disabled={disabled} onPress={()=>choose(q)} style={{padding:12,gap:4,borderRadius:12,borderWidth:1,
        borderColor:selected?.id===q.id?t.primary:t.textSecondary,backgroundColor:t.surfaceVariant}}>
      <Text style={{color:t.text,fontWeight:'700'}}>{selected?.id===q.id?'✓ ':''}{q.nom} · {q.points} pts</Text>
      <Text style={{color:t.text}}>− {cash(q.remise/100)} · À payer {cash(q.net/100)}</Text>
      <Text style={{color:t.textSecondary}}>Solde après utilisation · {q.solde-q.points} pts</Text>
    </Pressable>)}
    <Text style={{color:t.textSecondary}}>Points réservés jusqu’à l’émission du billet. En cas d’annulation ou d’expiration, les points encore valides redeviennent disponibles.</Text>
  </View>;
}

function CounterOffer({id,token}:{id:number;token:string}){
  const [open,toggle]=useState(false);
  const client=useQueryClient();
  const t=useThemeColors();
  const query=useQuery({queryKey:['traveller','offers',id],enabled:open,retry:false,gcTime:0,
    queryFn:()=>api.offers(token,id)});
  const apply=useMutation({mutationFn:(q:Quote)=>api.redeem(token,id,q),
    onSuccess:()=>Alert.alert('Réduction appliquée','Demandez au guichet d’actualiser la réservation avant de confirmer le billet.'),
    onError:e=>Alert.alert('Réduction indisponible',e.message),
    onSettled:()=>client.invalidateQueries({queryKey:['traveller']})});
  return <>
    <Action label={open?'Fermer les offres':'Utiliser mes points au guichet'} disabled={apply.isPending} onPress={()=>toggle(!open)}/>
    {open && (query.error?<Action label="Actualiser les offres" onPress={()=>query.refetch()}/>:!query.data?<ActivityIndicator/>:
      !query.data.length?<Text style={{color:t.textSecondary}}>Aucune récompense utilisable pour ce trajet.</Text>:
      <Offers rows={query.data} disabled={apply.isPending} choose={q=>Alert.alert('Utiliser '+q.points+' points ?',
        q.nom+' · Nouveau total '+cash(q.net/100)+'. Une seule récompense par réservation.',
        [{text:'Retour'},{text:'Appliquer',onPress:()=>apply.mutate(q)}])}/>)}
  </>;
}

function Reserve({account,trip,fail,done}:SessionProps & {trip:number;done:()=>void}) {
  const t=useThemeColors();
  const [seats,select]=useState<number[]>([]);
  const [names,setNames]=useState<Record<number,string>>({});
  const [ref]=useState(()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  const query=useQuery({queryKey:['traveller','seats',account.profil.id,trip],queryFn:()=>api.seats(account.token,trip),
    retry:false,refetchInterval:20000,staleTime:0});
  const plan=query.data;
  const [selected,pick]=useState<Quote>();
  const offer=plan?.offres?.find(q=>q.id===selected?.id && q.version===selected.version && q.net===selected.net);
  const free=offer?.net===0;
  const hold=useMutation({
    mutationFn:async()=>{
      if(!plan || plan.tarif_cdf==null) throw new Error('Le tarif est indisponible.');
      if(selected&&!offer) throw new Error('Actualisez votre sélection de récompense.');
      return api.reserve(account.token,{avantage:offer?choice(offer):undefined,version_conditions:plan.conditions?.version??0,voyage:trip,reference:ref,sieges:seats,noms:seats.map(n=>names[n].trim()),tarif_cdf:plan.tarif_cdf});
    },
    onSuccess:r=>{
      Alert.alert('Places réservées','Présentez la réservation #'+r.id+' au guichet avant le '+date(r.echeance_le)+' (Lubumbashi).');
      done();
    },onError:e=>{fail(e);void query.refetch();},
  });
  useEffect(()=>{
    if(axios.isAxiosError(query.error) && query.error.response?.status===401) fail(query.error);
  },[query.error]);
  if(query.error) return <Action label="Départ indisponible · Réessayer" onPress={()=>query.refetch()}/>;
  if(!plan) return <ActivityIndicator color={t.primary}/>;
  if(Date.parse(plan.limite_guichet)<=Date.now()) return <Text style={{color:t.warning}}>Réservation en ligne close. Consultez le guichet de départ.</Text>;
  const conflict=seats.some(n=>plan.occupes.includes(n)||plan.plan?.bloques.includes(n)||n>plan.capacite);
  const cents=offer?.net??Math.round(Number(plan.tarif_cdf)*100)*seats.length;
  const total=cash(cents/100);
  const due=cash(minimum(cents,plan.conditions?.acompte)/100);
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Text style={[styles.heading,{color:t.text}]}>{plan.depart} → {plan.arrivee}</Text>
    <Text style={{color:t.textSecondary}}>{plan.agence} · {date(plan.depart_le)} (Lubumbashi)</Text>
    {plan.tarif_cdf==null?<Text style={{color:t.warning}}>Tarif à confirmer auprès de l’agence.</Text>:<>
      <Text style={{color:t.text}}>Choisissez vos sièges · {cash(Number(plan.tarif_cdf))} par place</Text>
      <SeatMap capacity={plan.capacite} plan={plan.plan} selected={seats}
        occupied={new Map(plan.occupes.map(n=>[n,'reserved' as const]))}
        toggle={hold.isPending?undefined:n=>{
          pick(undefined);
          if(seats.includes(n)) select(seats.filter(v=>v!==n));
          else if(seats.length>=20) Alert.alert('20 voyageurs maximum par réservation.');
          else {
            if(!seats.length && names[n]===undefined) setNames({...names,[n]:account.profil.nom});
            select([...seats,n]);
          }
        }}/>
      {conflict && <Action label="Places indisponibles · Refaire le choix" onPress={()=>{pick(undefined);select([]);}}/>}
      {seats.map(n=><FormField key={n} label={'Nom du voyageur · siège '+n} value={names[n]??''} maxLength={100}
        editable={!hold.isPending} onChangeText={v=>setNames(prev=>({...prev,[n]:v}))}/>)}
      {seats.length===1 && <Offers rows={plan.offres??[]} selected={offer} disabled={hold.isPending} choose={pick}/>}
      {seats.length>1 && !!plan.offres?.length && <Text style={{color:t.textSecondary}}>Les récompenses sont disponibles pour une réservation individuelle.</Text>}
      {selected && <Action label={offer?'Conserver mes points':'Offre modifiée · Retirer la sélection'} disabled={hold.isPending} onPress={()=>pick(undefined)}/>}
      <Text style={{color:t.text,fontWeight:'700'}}>{free?'Trajet offert · Billet à retirer au guichet':'Paiement en espèces au guichet'}</Text>
      <Text style={{color:t.textSecondary}}>{plan.guichet} · {plan.adresse}</Text>
      {plan.conditions && <View style={{gap:6,backgroundColor:t.surfaceVariant,padding:12,borderRadius:12}}>
        <Text style={{color:t.text,fontWeight:'700'}}>Conditions de {plan.agence}</Text>
        {ruleLines(plan.conditions).map(line=><Text key={line} style={{color:t.text}}>{line}</Text>)}
        <Text style={{color:t.text}}>Une réservation payée doit être traitée par l’agence pour toute annulation.</Text>
      </View>}
      {!!seats.length && <Text style={{color:t.text,fontWeight:'700'}}>Minimum à régler · {due}</Text>}
      <Text style={{color:t.textSecondary}}>{free?'Présentez-vous au guichet avant le':'Réglez avant le'} {date(plan.limite_guichet)} (Lubumbashi). Passé ce délai, vos places seront libérées. {free?'Aucun paiement requis.':'Les billets seront émis dès l’encaissement.'}</Text>
      <Action disabled={hold.isPending||!!selected&&!offer||query.isFetching||conflict||!seats.length||seats.some(n=>!names[n]?.trim())}
        label={hold.isPending?'Réservation…':'Réserver · '+total}
        onPress={()=>Alert.alert(free?'Retirer le billet au guichet ?':'Payer au guichet ?', (offer?offer.points+' points · ':'')+'Sièges '+seats.join(', ')+' · Total '+total+(free?' · Retrait avant le ':' · Minimum '+due+' à régler au guichet avant le ')+date(plan.limite_guichet)+' (Lubumbashi).',[
          {text:'Retour'},{text:'Confirmer',onPress:()=>hold.mutate()},
        ])}/>
    </>}
  </View>;
}

const labels={attente:'En attente',confirmee:'Confirmée',expiree:'Expirée',annulee:'Annulée'};
function Booking({row,cancel,busy,token}:{row:Reservation;token?:string;cancel:()=>void;busy:boolean}) {
  const t=useThemeColors();
  const [show,setShow]=useState<number>();
  return <View style={[styles.card,{backgroundColor:t.surface,gap:10}]}>
    <Text style={{color:row.etat==='confirmee'?t.success:row.etat==='attente'?t.warning:t.textSecondary,fontWeight:'700'}}>
      {labels[row.etat]} · #{row.id}
    </Text>
    <Text style={[styles.heading,{color:t.text}]}>{row.depart} → {row.arrivee}</Text>
    <Text style={{color:t.textSecondary}}>{row.agence} · {date(row.depart_le)} (Lubumbashi)</Text>
    {row.conditions && <View style={{gap:4}}>
      <Text style={{color:t.text,fontWeight:'700'}}>Conditions de la réservation</Text>
      {ruleLines(row.conditions).map(line=><Text key={line} style={{color:t.textSecondary}}>{line}</Text>)}
    </View>}
    {row.avantage && <Text style={{color:t.primary}}>{row.avantage.nom} · {row.avantage.points} pts · Réduction de {cash(row.avantage.remise/100)}</Text>}
    <Text style={{color:t.text}}>Total · {cash(Number(row.tarif_cdf)*row.voyageurs.length)}   Payé · {cash(Number(row.paye_cdf))}</Text>
    {row.voyageurs.map(p=><View key={p.siege} style={{gap:6}}>
      <Text style={{color:t.text}}>{p.nom} · Siège {p.siege}{p.embarque?' · Embarqué':''}</Text>
      {!!p.billet && <>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:show===p.id}}
          onPress={()=>setShow(show===p.id?undefined:p.id)} style={{paddingVertical:12}}>
          <Text style={{color:t.primary,fontWeight:'700'}}>{show===p.id?'Masquer le billet':token?'Voir le billet et le PDF':'Voir le billet'}</Text>
        </Pressable>
        {show===p.id && <TravelTicket row={row} person={p} token={token}/>}
      </>}
    </View>)}
    {row.etat==='attente' && <>
      {token && row.au_guichet && !row.avantage && row.voyageurs.length===1 && Number(row.tarif_cdf)>0 && <CounterOffer token={token} id={row.id}/>}
      {row.au_guichet && <Text style={{color:t.text}}>Présentez la référence #{row.id} au guichet de départ · {row.guichet}, {row.adresse}</Text>}
      {row.au_guichet && !!row.echeance_le && <Text style={{color:t.text}}>Minimum au guichet · {cash(minimum(Math.round(Number(row.tarif_cdf)*100)*row.voyageurs.length,row.conditions?.acompte)/100)}</Text>}
      {!!row.echeance_le && <Text style={{color:t.warning}}>{row.au_guichet&&Number(row.tarif_cdf)>0?'Paiement en espèces':'Émission des billets'} avant le {date(row.echeance_le)} (Lubumbashi).</Text>}
      <Action danger disabled={busy} label="Annuler la réservation" onPress={()=>Alert.alert('Libérer toutes les places ?',row.depart+' → '+row.arrivee,
        [{text:'Conserver'},{text:'Annuler la réservation',style:'destructive',onPress:cancel}])}/>
    </>}
  </View>;
}

function Wallet({saved,retry}:{saved:Snapshot;retry:()=>void}) {
  const t=useThemeColors();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),15000);
    return ()=>clearInterval(timer);
  },[]);
  const rows=upcoming(saved.rows,now);
  return <>
    <AppearanceCard/>
    <Text style={[styles.heading,{color:t.text}]}>Billets hors connexion</Text>
    <Text style={{color:t.textSecondary}}>Copie du {date(new Date(saved.updated).toISOString())} (Lubumbashi). Les changements récents peuvent manquer. Le contrôle à l’embarquement confirme la validité.</Text>
    <Action label="Actualiser en ligne" onPress={retry}/>
    {!rows.length && <Text style={{color:t.text}}>Aucun billet à venir enregistré.</Text>}
    {!!rows.length && <NextDeparture key={rows[0].id} row={rows[0]} now={now}/>}
    {rows.slice(1).map(row=><Booking key={row.id} row={row} busy cancel={()=>{}}/>)}
  </>;
}

function History({account,fail,openHistory}:SessionProps & {openHistory?:()=>void}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!openHistory) return;
    const timer=setInterval(()=>setNow(Date.now()),5000);
    return ()=>clearInterval(timer);
  },[!!openHistory]);
  const t=useThemeColors();
  const [page,setPage]=useState(1);
  const [saved,setSaved]=useState<Snapshot>();
  const [storageFailed,setFailed]=useState(false);
  useEffect(()=>{
    let live=true;
    Secure.getItemAsync(walletKey).then(raw=>{
      if(live) setSaved(previous=>previous??restoreWallet(raw,account.token,apiClient.defaults.baseURL));
    }).catch(()=>setFailed(true));
    return ()=>{live=false;};
  },[account.token]);
  const query=useQuery({networkMode:'always',queryKey:['traveller','history',account.profil.id,page],
    queryFn:()=>api.history(account.token,page),refetchInterval:20000,retry:false,staleTime:0});
  const client=useQueryClient();
  const cancel=useMutation({mutationFn:(id:number)=>api.cancel(account.token,id),
    onError:fail,onSettled:async()=>{await Promise.all([query.refetch(),client.invalidateQueries({queryKey:['public-trips']}),client.invalidateQueries({queryKey:['traveller','seats']})]);}});
  useEffect(()=>{
    if(axios.isAxiosError(query.error) && query.error.response?.status===401) fail(query.error);
  },[query.error]);
  useEffect(()=>{
    if(!query.data?.wallet || query.error || query.isFetching) return;
    const snapshot={token:account.token,server:apiClient.defaults.baseURL,updated:query.dataUpdatedAt,rows:upcoming(query.data.wallet)};
    persist(snapshot).then(()=>{setSaved(snapshot);setFailed(false);}).catch(()=>setFailed(true));
  },[query.dataUpdatedAt,query.error,account.token,query.isFetching]);
  if(saved && ((query.isPending && saved.rows.length>0) || (axios.isAxiosError(query.error) && !query.error.response)))
    return <Wallet saved={saved} retry={()=>void query.refetch()}/>;
  if(query.error) return <Action label="Mes voyages · Réessayer" onPress={()=>query.refetch()}/>;
  if(!query.data) return <ActivityIndicator color={t.primary}/>;
  if(openHistory) {
    const next=upcoming(query.data.wallet??query.data.data,now)[0];
    const recent=query.data.data.slice(0,3);
    return <>
      {next?<NextDeparture key={next.id} row={next} now={now} token={account.token}/>:
        <View style={[styles.card,{backgroundColor:t.surface,gap:8}]}>
          <Icon name="bus-clock" color={t.primary} size={32}/>
          <Text style={[styles.heading,{color:t.text}]}>Aucun billet à présenter</Text>
          <Text style={{color:t.textSecondary}}>Votre prochain départ apparaîtra ici dès l’émission du billet.</Text>
        </View>}
      {storageFailed?<Text style={{color:t.warning}}>Copie hors connexion indisponible. Enregistrez le PDF.</Text>:
        !!next && saved?.rows.some(r=>r.id===next.id) && <Text style={{color:t.success}}>✓ Billet disponible hors connexion</Text>}
      {!!recent.length && <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
        <Text style={[styles.heading,{color:t.text}]}>Réservations récentes</Text>
        {recent.map(row=><Pressable key={row.id} accessibilityRole="button" onPress={openHistory}
          style={{gap:5,borderTopWidth:1,borderColor:t.border,paddingTop:10}}>
          <Text style={{color:t.text,fontWeight:'700'}}>{row.depart} → {row.arrivee} · #{row.id}</Text>
          <Text style={{color:t.textSecondary}}>{date(row.depart_le)}</Text>
          <Text style={{color:row.etat==='attente'?t.warning:t.textSecondary}}>{labels[row.etat]}{row.etat==='attente' && row.echeance_le?' · Échéance le '+date(row.echeance_le):''}</Text>
        </Pressable>)}
      </View>}
      <Action label="Voir tous mes voyages" onPress={openHistory}/>
    </>;
  }
  return <>
    <Pressable accessibilityRole="button" onPress={()=>query.refetch()} style={{padding:10}}>
      <Text style={{color:t.primary,textAlign:'center'}}>Actualiser mes billets</Text>
    </Pressable>
    {storageFailed?<Text style={{color:t.warning}}>Enregistrement hors connexion impossible. Enregistrez le PDF avant le départ.</Text>:
      !!saved?.rows.length && <Text style={{color:t.success}}>Billets à venir disponibles hors connexion jusqu’au départ.</Text>}
    {!query.data.data.length && <Text style={{color:t.textSecondary}}>Vous n’avez pas encore de réservation.</Text>}
    {query.data.data.map(row=><Booking key={row.id} row={row} token={account.token} busy={cancel.isPending} cancel={()=>cancel.mutate(row.id)}/>)}
    {page>1 && <Action label="Précédent" onPress={()=>setPage(page-1)}/>}
    {page<query.data.last_page && <Action label="Suivant" onPress={()=>setPage(page+1)}/>}
  </>;
}

export default function TravellerScreen({navigation,route}:NativeStackScreenProps<AuthStackParamList,'Traveller'>) {
  const t=useThemeColors();
  const client=useQueryClient();
  const trip=route.params?.trip;
  const [tab,change]=useState<'alerts'|'home'|'reserve'|'history'|'profile'>(trip?'reserve':'home');
  const [account,setAccount]=useState<Account>();
  const departures=useNewTrips(account);
  const alerts=useTravelAlerts(account?.token??'',account?.profil.id??0,tab!=='home');
  const loyalty=useLoyaltyNotices(account,alerts);
  const [showCards,openCards]=useState(false);
  const [loading,setLoading]=useState(true);
  const [fallback,setFallback]=useState<Snapshot>();
  const [attempt,retry]=useState(0);
  const restoring=React.useRef(true);
  const [restoredToken,setRestoredToken]=useState<string>();
  const clear=async()=>{
    restoring.current=false;
    setRestoredToken(undefined);
    setLoading(true);
    change(trip?'reserve':'home');
    setFallback(undefined);
    openCards(false);
    setAccount(undefined);
    client.removeQueries({queryKey:['traveller']});
    try {
      await Promise.all([Secure.deleteItemAsync(key),persist(),clearAlerts()]);
    } catch {
      Alert.alert('Déconnexion incomplète','Impossible de supprimer toutes les données locales. Vérifiez le stockage de cet appareil.');
    } finally {setLoading(false);}
  };
  const fail:Fail=e=>{
    if(axios.isAxiosError(e)&&e.response?.status===401) void clear();
    Alert.alert('Espace voyageur',e.message);
  };
  useEffect(()=>{
    const error=alerts.query.error;
    if(account && tab!=='home' && tab!=='history' && axios.isAxiosError(error) && error.response?.status===401) fail(error);
  },[alerts.query.error,account?.token,tab]);
  useEffect(()=>{
    let live=true;
    let available=false;
    void (async()=>{
      try {
        const raw=await Secure.getItemAsync(key);
        const stored=raw?JSON.parse(raw):null;
        if(stored?.token && stored.server===apiClient.defaults.baseURL) {
          if(!live || !restoring.current) return;
          setRestoredToken(stored.token);
          const rawWallet=await Secure.getItemAsync(walletKey).catch(()=>null);
          const copy=restoreWallet(rawWallet,stored.token,stored.server);
          if(live && restoring.current && copy?.rows.length) {available=true;setFallback(copy);}
          const profil=await api.profile(stored.token);
          if(live && restoring.current) {setFallback(undefined);setAccount({token:stored.token,profil});}
        }
      } catch(e) {
        if(live && restoring.current && (!axios.isAxiosError(e) || e.response || !available)) {
          setFallback(undefined);
          fail(e as Error);
        }
      }
      finally {if(live && restoring.current) setLoading(false);}
    })();
    return ()=>{live=false;};
  },[attempt]);
  const logout=()=>{
    const token=account?.token??fallback?.token??restoredToken;
    if(!token) return;
    Alert.alert('Se déconnecter ?', 'Les billets hors connexion seront retirés de cet appareil. Les PDF déjà enregistrés resteront dans vos fichiers.',[
      {text:'Annuler',style:'cancel'},
      {text:'Se déconnecter',style:'destructive',onPress:()=>{
        void clear();
        void api.logout(token).catch(e=>{
          if(!axios.isAxiosError(e) || e.response?.status!==401)
            Alert.alert('Session distante','Impossible de confirmer la déconnexion sur le serveur. La suppression locale est indépendante du réseau.');
        });
      }},
    ]);
  };
  const count=loyalty.unread+alerts.items.length+(departures.data?.length??0);
  const options=[{value:'home' as const,label:'Accueil'},{value:'history' as const,label:'Mes voyages'},{value:'alerts' as const,label:count?'Alertes ('+count+')':'Alertes'},{value:'profile' as const,label:'Profil'}];
  return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:10,padding:10}}>
      <Pressable accessibilityLabel="Retour" accessibilityRole="button" onPress={()=>navigation.goBack()} style={{padding:10}}>
        <Icon name="arrow-left" size={24} color={t.text}/>
      </Pressable>
      <Text style={{flex:1,color:t.text,fontSize:18,fontWeight:'800'}}>Espace voyageur</Text>
      {(account || fallback || restoredToken) && <Pressable accessibilityRole="button" onPress={logout}
        style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:44,maxWidth:'48%'}}>
        <Icon name="logout" size={20} color={t.error}/>
        <Text style={{color:t.error,fontWeight:'700',flexShrink:1}}>Se déconnecter</Text>
      </Pressable>}
    </View>
    <ScrollView key={tab} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:14,gap:12,paddingBottom:42}}>
      {!account && fallback?<Wallet saved={fallback} retry={()=>retry(n=>n+1)}/>:loading?<ActivityIndicator color={t.primary}/>:!account && restoredToken?<Action label="Recharger mon espace" onPress={()=>{setLoading(true);retry(n=>n+1);}}/>:!account?<Identity done={setAccount} fail={fail}/>:<>
        <Text style={{color:t.text,fontSize:20,fontWeight:'800'}}>Bonjour {account.profil.nom}</Text>
        <ChoiceRow<typeof tab> label="Espace voyageur" selected={tab} select={change}
          options={trip?[{value:'reserve',label:'Réserver'},...options]:options}/>
        {tab==='alerts' && <LoyaltyNotices feed={loyalty} wallet={()=>{openCards(true);change('profile');}}/>}
        {tab==='alerts' && <NewTrips query={departures} visit={id=>navigation.replace('AgencyPage',{id})}/>}
        {tab==='alerts' && <TravellerAlerts alerts={alerts} history={()=>change('history')}/>}
        {tab==='profile' && <>
          <LoyaltyWallet initiallyOpen={showCards} token={account.token} id={account.profil.id}/>
          <AppearanceCard/>
          <PasswordCard token={account.token} fail={fail}/>
          <Identity account={account} done={a=>{setAccount(current=>current?.token===a.token?a:current);Alert.alert('Profil enregistré');}} fail={fail}/>
        </>}
        {tab==='reserve' && !!trip && <Reserve trip={trip} account={account} fail={fail} done={()=>{
          void client.invalidateQueries({queryKey:['traveller']});
          void client.invalidateQueries({queryKey:['public-trips']});
          change('history');
        }}/>}
        {(tab==='history'||tab==='home') && <>
          {tab==='history' && <CompletedTrips account={account}/>}
          {tab==='home' && <History key="home" account={account} fail={fail} openHistory={()=>change('history')}/>}
          <Action label="Agences et favoris" onPress={()=>navigation.replace('AgencyDirectory')}/>
          <Action label="Suivre un colis ou vérifier un billet" onPress={()=>navigation.navigate('Verification')}/>
          <Action label="Trouver un voyage" onPress={()=>{
            if(navigation.getState().routes.at(-2)?.name==='PublicTrips') navigation.goBack();
            else navigation.replace('PublicTrips');
          }}/>
          {tab==='history' && <History key="history" account={account} fail={fail}/> }
        </>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
