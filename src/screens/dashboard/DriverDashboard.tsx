import {AgencyBadge} from '../../components/AgencyBrand';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { MainTabParamList } from '../../navigation/AppNavigator';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import { coursesApi } from '../../api/courses';
import { ListSkeleton } from '../../components/ListHeader';
import { driverSchedule } from '../courses/driverTrip';
import DriverSignal from '../courses/DriverSignal';
import { MapButton } from '../courses/RouteGuide';

async function assigned(status:'en_cours'|'en_attente') {
  const first = await coursesApi.getAll(1,status,true);
  const rows = [...first.data];
  for (let page=2;page<=first.last_page;page++) {
    rows.push(...(await coursesApi.getAll(page,status,true)).data);
  }
  return rows;
}

function date(value?:string|null) {
  return value ? new Date(value).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Horaire à préciser';
}

export default function DriverDashboard() {
  const t = useThemeColors();
  const user = useAuthStore(s=>s.user);
  const nav = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const focused = useIsFocused();
  const schedule = useQuery({
    queryKey:['courses','driver',user?.id], enabled:focused,refetchInterval:20000,
    queryFn:async()=>driverSchedule((await Promise.all([assigned('en_cours'),assigned('en_attente')])).flat()),
  });
  const [current,...next] = schedule.data ?? [];
  const id = current?.Idcource;
  const details = useQuery({
    queryKey:['course',id],enabled:focused && !!id,refetchInterval:20000,
    queryFn:()=>coursesApi.getById(id!),
  });
  const trip = details.data?.Idcource===id ? details.data : undefined;
  const active = current?.statut_enum==='en_cours';
  const ready = trip && !details.error && !schedule.error && trip.statut_enum===current?.statut_enum;
  const stop = trip?.itinerary?.etapes?.[trip.passages?.length ?? 0];
  const [pull,setPull] = useState(false);
  const refresh = async ()=>{
    setPull(true);
    try { await Promise.all([schedule.refetch(), id ? details.refetch() : null]); }
    finally { setPull(false); }
  };
  const open = (courseId:number)=>nav.navigate('Courses',{screen:'CourseDetail',initial:false,params:{courseId}});
  const card = {backgroundColor:t.surface,padding:16,borderRadius:20,gap:14};
  const heading = {color:t.text,fontSize:18,fontWeight:'700' as const};
  const muted = {color:t.textSecondary,fontSize:14};
  function shortcut(icon:React.ComponentProps<typeof Icon>['name'],label:string,press:()=>void) {
    return <TouchableOpacity accessibilityRole="button" onPress={press} style={{flex:1,flexDirection:'row',gap:8,
      padding:12,alignItems:'center',justifyContent:'center',minHeight:52,borderRadius:14,backgroundColor:t.surfaceVariant}}>
      <Icon name={icon} size={21} color={t.primary}/>
      <Text style={{color:t.text,fontWeight:'600',flexShrink:1}}>{label}</Text>
    </TouchableOpacity>;
  }
  return <ScrollView style={{backgroundColor:t.background}} contentContainerStyle={{padding:16,gap:14,paddingBottom:40}}
    refreshControl={<RefreshControl refreshing={pull} onRefresh={refresh} tintColor={t.primary}/>}>
      <AgencyBadge/>
    <Text style={[heading,{fontSize:23}]}>Bonjour {user?.name}</Text>
    {schedule.isLoading ? <ListSkeleton/> : schedule.error ? <View style={card}>
      <Text style={heading}>Planning indisponible</Text>
      <Text style={muted}>{schedule.error.message}</Text>
      {shortcut('refresh','Réessayer',refresh)}
    </View> : current ? <View style={card}>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
        <Icon name={active?'navigation-variant':'clock-outline'} size={22} color={active?t.success:t.primary}/>
        <Text style={[heading,{flex:1}]}>{active?'Course en cours':'Prochain départ'}</Text>
        <Text style={muted}>#{id}</Text>
      </View>
      <View style={{backgroundColor:t.background,borderRadius:16,padding:14,gap:14}}>
        {[current.AdresseDepart,current.AdresseArrive].map((address,i)=>
          <View key={i} style={{flexDirection:'row',alignItems:'center',gap:10}}>
            <Icon name={i?'map-marker':'circle-outline'} size={20} color={i?t.primary:t.success}/>
            <View style={{flex:1,gap:3}}>
              <Text style={muted}>{i?'Arrivée prévue':current.depart_confirme_le?'Départ confirmé':'Départ prévu'} · {date(i?current.arrivalTime:current.depart_confirme_le || current.departureTime)}</Text>
              <Text style={heading}>{address || (i?trip?.destination:trip?.origine)?.nom || 'Adresse à préciser'}</Text>
            </View>
          </View>)}
      </View>
      <Text style={muted}>{[current.nomCourse,trip?.vehicule?.immatriculation,current.Distance_Km!=null?Number(current.Distance_Km).toLocaleString('fr-FR')+' km':null].filter(Boolean).join(' · ')}</Text>
      {ready && trip ? <>
        {active && stop && !trip.arrivee_signale_le &&
          <TouchableOpacity accessibilityRole="button" onPress={()=>open(trip.Idcource)}
            style={{padding:12,borderRadius:14,backgroundColor:t.background,gap:4}}>
            <Text style={muted}>Prochaine étape · Signaler le passage depuis la fiche</Text>
            <Text style={heading}>{stop.nom} · {stop.ville}</Text>
          </TouchableOpacity>}
        <DriverSignal key={id} trip={trip}/>
        {!trip.arrivee_signale_le && <MapButton line={trip.itinerary} trip={trip} guide={active}/>}
      </> : details.isLoading ? <Text style={muted}>Vérification de la course…</Text> :
        shortcut('refresh','Actualiser la course',refresh)}
      <View style={{flexDirection:'row',gap:8}}>
        {shortcut('routes','Détails et suivi',()=>open(current.Idcource))}
        {shortcut('receipt','Dépense',()=>nav.navigate('More',{screen:'FinanceForm',initial:false,
          params:{expense:true,courseId:current.Idcource}}))}
      </View>
    </View> : <View style={card}>
      <Icon name="calendar-check-outline" size={34} color={t.primary}/>
      <Text style={heading}>Aucune course à assurer</Text>
      <Text style={muted}>Votre prochain trajet apparaîtra ici dès son affectation.</Text>
    </View>}
    {!schedule.error && next.length>0 && <View style={card}>
      <Text style={heading}>Autres courses</Text>
      {next.map(item=><TouchableOpacity key={item.Idcource} accessibilityRole="button" onPress={()=>open(item.Idcource)}
        style={{gap:6,borderTopWidth:1,borderColor:t.border,paddingTop:12}}>
        <Text style={muted}>#{item.Idcource} · {date(item.departureTime)}</Text>
        <Text style={{color:t.text,fontWeight:'600'}}>{item.AdresseDepart} → {item.AdresseArrive}</Text>
      </TouchableOpacity>)}
    </View>}
    <Text style={heading}>Mon activité</Text>
    {shortcut('map-marker-path','Toutes mes courses',()=>nav.navigate('Courses',{screen:'CourseList'}))}
    {(!current || !!schedule.error) && shortcut('receipt','Nouvelle dépense',()=>nav.navigate('More',{screen:'FinanceForm',initial:false,params:{expense:true}}))}
    <View style={{flexDirection:'row',gap:8}}>
      {shortcut('cash','Ma paie',()=>nav.navigate('More',{screen:'MySalaries',initial:false}))}
      {shortcut('card-account-details-outline','Mon dossier',()=>nav.navigate('More',{screen:'DriverProfile',initial:false}))}
    </View>
  </ScrollView>;
}
