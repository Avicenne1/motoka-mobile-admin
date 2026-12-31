import { uniqueRows } from '../../api/listPolicy';
import { ListSkeleton } from '../../components/ListHeader';
import EmptyState from '../../components/list/EmptyState';
import React, {useState} from 'react';
import {ActivityIndicator, FlatList, Pressable, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useInfiniteQuery} from '@tanstack/react-query';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {AuthStackParamList} from '../../navigation/AppNavigator';
import {searchTrips, type Departure, type Search} from '../../api/publicTrips';
import {useThemeColors} from '../../stores/themeStore';
import ChoiceRow from '../../components/ChoiceRow';
import DateField from '../../components/forms/DateField';
import FormField from '../../components/forms/FormField';
import {Action,styles} from '../users/shared';

const zone = 'Africa/Lubumbashi';
const time = (iso:string) => new Date(iso).toLocaleTimeString('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
const day = (iso:string) => new Date(iso).toLocaleDateString('fr-FR',{timeZone:zone,day:'numeric',month:'short',year:'numeric'});
const initial:Search = {depart:'',arrivee:'',date:'',tri:'heure'};

export function TripCard({trip,reserve}: {trip:Departure;reserve:()=>void}) {
  const t = useThemeColors();
  const seats = trip.places_libres;
  const arrival = trip.arrivee_le;
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Icon name="bus" size={21} color={t.primary}/>
      <Text style={{color:t.text,fontWeight:'700',flex:1}}>{trip.agence}</Text>
      <Text style={{color:t.textSecondary}}>{day(trip.depart_le)}</Text>
    </View>
    <Text style={{fontSize:19,fontWeight:'800',color:t.text}}>{trip.depart} → {trip.arrivee}</Text>
    <Text style={{color:t.textSecondary}}>Départ à {time(trip.depart_le)}{arrival &&
      ' · Arrivée prévue à '+time(arrival)+(day(arrival)!==day(trip.depart_le)?' le '+day(arrival):'')}</Text>
    <View style={{height:1,backgroundColor:t.border}}/>
    <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
      <Text style={{fontWeight:'700',color:t.text}}>{trip.tarif_cdf == null ? 'Tarif à confirmer' :
        Number(trip.tarif_cdf).toLocaleString('fr-FR')+' CDF / place'}</Text>
      <Text style={{fontWeight:'600',color:seats?t.success:t.warning}}>{seats==null?'Places à confirmer':seats===0?'Complet':
        seats+(seats===1?' place libre':' places libres')}</Text>
    </View>
    {!!seats && trip.tarif_cdf!=null && (Date.parse(trip.limite_guichet)>Date.now() ? <>
      <Text style={{color:t.textSecondary}}>Paiement au guichet avant le {day(trip.limite_guichet)} à {time(trip.limite_guichet)}</Text>
      <Action label="Réserver" onPress={reserve}/>
    </> : <Text style={{color:t.warning}}>Réservation en ligne close · Consultez le guichet</Text>)}
  </View>;
}

export default function PublicTrips({navigation}:NativeStackScreenProps<AuthStackParamList,'PublicTrips'>) {
  const t = useThemeColors();
  const [form,setForm] = useState(initial);
  const [filters,setFilters] = useState(initial);
  const [expanded,setExpanded] = useState(true);
  const today = new Date(Date.now()+2*3600000).toISOString().slice(0,10);
  const query = useInfiniteQuery({
    queryKey:['public-trips',filters], initialPageParam:1,
    queryFn:({pageParam})=>searchTrips(filters,pageParam),
    getNextPageParam:p=>p.current_page<p.last_page?p.current_page+1:undefined,
    retry:1, staleTime:0, refetchInterval:60000,
  });
  const total = query.data?.pages[0].total;
  const submit = () => {
    const next = {...form,tri:filters.tri};
    if (next.depart===filters.depart && next.arrivee===filters.arrivee && next.date===filters.date) void query.refetch();
    setFilters(next);
    setExpanded(false);
  };
  return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:6,padding:10}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={()=>navigation.goBack()} style={{padding:10}}>
        <Icon name="arrow-left" color={t.text} size={24}/>
      </Pressable>
      <Text accessibilityRole="header" style={{color:t.text,fontWeight:'800',fontSize:22}}>Trouver un voyage</Text>
    </View>
    <Pressable accessibilityRole="button" onPress={()=>navigation.navigate('Traveller')}
      style={{marginHorizontal:14,padding:12,borderRadius:12,marginBottom:10,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:t.surface}}>
      <Icon name="ticket-account" color={t.primary} size={22}/>
      <Text style={{color:t.text,fontWeight:'700',flex:1}}>Mes voyages et billets</Text>
      <Icon name="chevron-right" color={t.textSecondary} size={22}/>
    </Pressable>
    <FlatList data={uniqueRows(query.data?.pages, row => row.id)} keyExtractor={item=>String(item.id)}
      contentContainerStyle={{paddingHorizontal:14,gap:12,paddingBottom:32}} keyboardShouldPersistTaps="handled"
      onRefresh={()=>query.refetch()} refreshing={query.isRefetching}
      onEndReached={()=>{if(query.hasNextPage&&!query.isFetching&&!query.error) void query.fetchNextPage();}}
      ListHeaderComponent={<View style={{gap:12}}>
        <Pressable accessibilityRole="button" onPress={()=>navigation.navigate('Verification')} style={{paddingVertical:12}}>
          <Text style={{textAlign:'center',color:t.primary,fontWeight:'700'}}>Suivre un colis ou vérifier un billet</Text>
        </Pressable>
        <Action label="Explorer les agences" onPress={()=>navigation.navigate('AgencyDirectory')}/>
        {expanded ? <View style={[styles.card,{backgroundColor:t.surface,gap:6}]}>
          <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
            <View style={{flex:1}}>
              <FormField label="Départ" placeholder="Beni" maxLength={80} value={form.depart}
                onChangeText={depart=>setForm({...form,depart})}/>
              <FormField label="Arrivée" placeholder="Goma ou Butembo" maxLength={80} value={form.arrivee}
                onChangeText={arrivee=>setForm({...form,arrivee})}/>
            </View>
            <Pressable accessibilityLabel="Inverser les villes" accessibilityRole="button"
              onPress={()=>setForm({...form,depart:form.arrivee,arrivee:form.depart})}
              style={{padding:11,borderRadius:24,backgroundColor:t.background}}>
              <Icon name="swap-vertical" size={24} color={t.primary}/>
            </Pressable>
          </View>
          <DateField label="Date de départ" today={today} min={today} placeholder="Toutes les dates"
            value={form.date} onSelect={date=>setForm({...form,date})}/>
          <Action label="Rechercher" onPress={submit}/>
        </View> : <Pressable accessibilityRole="button" onPress={()=>setExpanded(true)}
          style={[styles.card,{backgroundColor:t.surface}]}>
          <Text style={{fontWeight:'700',color:t.text}}>{filters.depart||'Toutes les villes'} → {filters.arrivee||'Toutes les destinations'}</Text>
          <Text style={{color:t.primary}}>{filters.date?day(filters.date+'T12:00:00Z'):'Toutes les dates'} · Modifier</Text>
        </Pressable>}
        {!!(form.depart||form.arrivee||form.date||filters.depart||filters.arrivee||filters.date) &&
          <Pressable accessibilityRole="button" onPress={()=>{setFilters(initial);setForm(initial);setExpanded(true);}} style={{padding:8}}>
            <Text style={{color:t.primary,textAlign:'center'}}>Effacer les critères</Text>
          </Pressable>}
        <ChoiceRow<Search['tri']> label="Trier par" selected={filters.tri} select={tri=>setFilters({...filters,tri})}
          options={[{value:'heure',label:'Premier départ'},{value:'prix',label:'Prix croissant'}]}/>
        <Text style={{color:t.textSecondary}}>{total!=null?total+' départ'+(total===1?'':'s')+' · ':''}Heure de Lubumbashi</Text>
        {!!query.error && <><Text style={{color:t.error}}>Impossible de charger les départs.</Text>
          <Action label="Réessayer" onPress={()=>query.refetch()}/></>}
      </View>}
      ListEmptyComponent={query.isLoading?<ListSkeleton/>:query.error?null:
        <EmptyState icon="bus-clock" title="Aucun départ publié pour cette recherche." />}
      ListFooterComponent={query.isFetchingNextPage?<ActivityIndicator color={t.primary}/>:null}
      renderItem={({item})=><TripCard trip={item} reserve={()=>navigation.navigate('Traveller',{trip:item.id})}/>}/>
  </SafeAreaView>;
}
