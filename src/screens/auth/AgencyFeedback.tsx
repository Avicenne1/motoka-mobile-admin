import React,{useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {apiClient} from '../../api/client';
import {useThemeColors} from '../../stores/themeStore';
import {Action,styles} from '../users/shared';

type Session={token:string;profil:{id:number}};
type Trip={id:number;agence:string;course:string;date:string;note:number|null};
type Page<T>={total:number;last_page:number;data:T[]};
type History=Page<Trip>&{agences:{id:number;nom:string}[]};
type Feedback=Page<{id:number;note:number;commentaire:string|null;created_at:string}>&{moyenne:number|null};
type Departure={id:number;course:number;agence:string;date:string;depart:string;arrivee:string};
const headers=(token:string)=>({Authorization:'Bearer '+token});

function Pager({page,last,go}:{page:number;last:number;go:(page:number)=>void}){
  const t=useThemeColors();
  if(last<=1) return null;
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
    <Action label="Retour" disabled={page===1} onPress={()=>go(page-1)}/>
    <Text style={{color:t.text}}>{page} / {last}</Text>
    <Action label="Suite" disabled={page>=last} onPress={()=>go(page+1)}/>
  </View>;
}

function Rating({trip,token}:{trip:Trip;token:string}){
  const t=useThemeColors();
  const [note,select]=useState(0);
  const [commentaire,edit]=useState('');
  const client=useQueryClient();
  const send=useMutation({
    mutationFn:()=>apiClient.post('/voyageur/historique/'+trip.id+'/avis',{note,commentaire:commentaire.trim()},{headers:headers(token)}),
    onSuccess:()=>client.invalidateQueries({queryKey:['traveller','completed']}),
    onError:e=>Alert.alert('Avis non enregistré',e.message),
  });
  return <View style={{gap:5,borderTopWidth:1,borderColor:t.textSecondary,paddingTop:12}}>
    <Text style={{color:t.text,fontWeight:'700'}}>{trip.agence} · {trip.course}</Text>
    <Text style={{color:t.textSecondary}}>{new Date(trip.date).toLocaleDateString('fr-FR')}</Text>
    {trip.note || send.isSuccess?<Text style={{color:t.primary}}>Votre note · {trip.note??note}/5</Text>:<>
      <Text style={{color:t.text}}>Comment évaluez-vous cette agence ?</Text>
      <View style={{flexDirection:'row'}}>
        {[1,2,3,4,5].map(n=><Pressable key={n} accessibilityRole="radio" accessibilityState={{checked:n===note}}
          accessibilityLabel={n+' sur 5'} disabled={send.isPending} onPress={()=>select(n)}
          style={{width:42,minHeight:44,alignItems:'center'}}>
          <Text style={{fontSize:30,color:n<=note?t.primary:t.textSecondary}}>{n<=note?'★':'☆'}</Text>
        </Pressable>)}
      </View>
      {!!note && <>
        <TextInput multiline maxLength={400} placeholder="Commentaire facultatif" placeholderTextColor={t.textSecondary}
          editable={!send.isPending} value={commentaire} onChangeText={edit}
          style={{color:t.text,backgroundColor:t.background,borderRadius:12,padding:12}}/>
        <Text style={{color:t.textSecondary}}>L’agence recevra cet avis sans votre nom. Évitez les coordonnées personnelles.</Text>
        <Action disabled={send.isPending} label={'Envoyer ma note · '+note+'/5'} onPress={()=>send.mutate()}/>
      </>}
    </>}
  </View>;
}

export function CompletedTrips({account}:{account:Session}){
  const t=useThemeColors();
  const [agency,choose]=useState<number>();
  const [page,go]=useState(1);
  const [open,toggle]=useState(false);
  const q=useQuery({queryKey:['traveller','completed',account.profil.id,agency,page],enabled:open,retry:false,
    queryFn:async()=> (await apiClient.get<History>('/voyageur/historique',{
      headers:headers(account.token),params:{agence:agency,page}})).data});
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Action label={open?'Masquer les voyages terminés':'Voyages terminés · Évaluer une agence'} onPress={()=>toggle(!open)}/>
    {open && (q.error?<Action label="Réessayer" onPress={()=>q.refetch()}/>:!q.data?<ActivityIndicator color={t.primary}/>:<>
      {!q.data.total && <Text style={{color:t.textSecondary}}>Les voyages terminés avec billet contrôlé apparaîtront ici.</Text>}
      {!!q.data.agences.length && <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {[{id:undefined,nom:'Toutes'},...q.data.agences].map(a=><Pressable key={a.id??'all'} onPress={()=>{choose(a.id);go(1);}}
          style={{marginRight:8,borderRadius:20,padding:12,borderWidth:1,borderColor:a.id===agency?t.primary:t.textSecondary}}>
          <Text style={{color:a.id===agency?t.primary:t.text}}>{a.nom}</Text>
        </Pressable>)}
      </ScrollView>}
      {q.data.data.map(row=><Rating key={row.id} trip={row} token={account.token}/>)}
      <Pager page={page} last={q.data.last_page} go={go}/>
    </>)}
  </View>;
}

export function useNewTrips(account?:Session|null){
  return useQuery({queryKey:['traveller','newTrips',account?.profil.id],enabled:!!account,retry:false,refetchInterval:60000,
    queryFn:async()=> (await apiClient.get<{data:Departure[]}>('/voyageur/nouveautes',{headers:headers(account!.token)})).data.data});
}

export function NewTrips({query,visit}:{query:ReturnType<typeof useNewTrips>;visit:(id:number)=>void}){
  const t=useThemeColors();
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Text style={[styles.heading,{color:t.text}]}>Nouveaux départs de mes favoris</Text>
    {query.error?<Action label="Actualiser les départs" onPress={()=>query.refetch()}/>:!query.data?<ActivityIndicator color={t.primary}/>:
      !query.data.length?<Text style={{color:t.textSecondary}}>Les prochains départs publiés par vos agences favorites apparaîtront ici.</Text>:
      query.data.map(row=><Pressable key={row.course} accessibilityRole="button" onPress={()=>visit(row.id)}>
        <Text style={{color:t.primary,fontWeight:'700'}}>{row.agence} · {row.depart} → {row.arrivee}</Text>
        <Text style={{color:t.text}}>{new Date(row.date).toLocaleString('fr-FR')} · Voir l’agence</Text>
      </Pressable>)}
  </View>;
}

export function AgencyReviews({id}:{id:number}){
  const t=useThemeColors();
  const [page,go]=useState(1);
  const [open,toggle]=useState(false);
  const q=useQuery({queryKey:['agencyReviews',id,page],retry:false,gcTime:0,
    queryFn:async()=> (await apiClient.get<Feedback>('/agences/'+id+'/avis',{params:{page}})).data});
  return <View style={[styles.card,{backgroundColor:t.surface,gap:10}]}>
    <Text style={[styles.heading,{color:t.text}]}>Satisfaction des voyageurs</Text>
    {q.error?<Action label="Recharger les avis" onPress={()=>q.refetch()}/>:!q.data?<ActivityIndicator color={t.primary}/>:
      !q.data.total?<Text style={{color:t.textSecondary}}>Aucun avis pour le moment.</Text>:<>
        <Action label={(open?'Fermer':'Consulter')+' · '+q.data.moyenne+'/5 · '+q.data.total+' avis'} onPress={()=>toggle(!open)}/>
        {open && <>
          {q.data.data.map(r=><View key={r.id}>
            <Text style={{color:t.primary,fontWeight:'700'}}>{r.note}/5 · {r.created_at.slice(0,10).split('-').reverse().join('/')}</Text>
            {!!r.commentaire && <Text style={{color:t.text}}>{r.commentaire}</Text>}
          </View>)}
          <Pager page={page} last={q.data.last_page} go={go}/>
        </>}
      </>}
  </View>;
}
