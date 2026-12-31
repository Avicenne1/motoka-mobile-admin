import { useWindowDimensions } from 'react-native';
import EmptyState from '../../components/list/EmptyState';
import { InvalidPageError } from '../../api/response';
import { useScreenActive } from '../../hooks/useScreenActive';
import { listInterval, uniqueRows } from '../../api/listPolicy';
import ChoiceRow from '../../components/ChoiceRow';
import { ListSkeleton } from '../../components/ListHeader';
import { can } from '../../navigation/access';
import { useAuthStore } from '../../stores/authStore';
// src/screens/courses/CourseListScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Keyboard,
  TextInput,

} from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { coursesApi, CourseUnavailable } from '../../api/courses';
import { Course, StatutCourseEnum } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CourseStackParamList } from '../../navigation/AppNavigator';

const states = [
  { label: 'Toutes', value: undefined },
  { label: 'En attente', value: 'en_attente' },
  { label: 'En cours', value: 'en_cours' },
  { label: 'Terminées', value: 'termine' },
  { label: 'Annulées', value: 'annulee' },
] as const;

function Trip({ course, open }: { course: Course; open: () => void }) {
  const t = useThemeColors();
  const status = course.statut_enum;
  const color = status === 'annulee' ? t.error : status === 'termine' ? t.success : status === 'en_cours' ? t.info : t.warning;
  const signal = status === 'en_attente' && course.depart_signale_le ? 'Départ à confirmer' :
    status === 'en_cours' && course.arrivee_signale_le ? 'Arrivée à confirmer' : '';
  const date = course.departureTime ? new Date(course.departureTime) : null;
  const amount = course.PrixReel ?? course.PrixEstime;
  return <TouchableOpacity accessibilityRole="button" activeOpacity={.75} onPress={open}
    style={[s.card,{ backgroundColor:t.surface, borderColor:signal ? t.primary : t.border }]}>
    <View style={s.row}>
      <Text style={{color:t.textSecondary,fontWeight:'600',flex:1}}>#{course.Idcource} · {date ?
        date.toLocaleDateString('fr-FR',{ day:'numeric',month:'short' })+' · '+date.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}) : 'À planifier'}</Text>
      <View style={[s.pill,{backgroundColor:color+'18'}]}>
        <View style={[s.dot,{backgroundColor:color}]} />
        <Text style={{color:t.text,fontSize:13,fontWeight:'600'}}>{status === 'termine' ? 'Terminée' : status === 'annulee' ? 'Annulée' : states.find(v=>v.value===status)?.label || status}</Text>
      </View>
    </View>
    <View style={s.row}>
      <View style={{flex:1,gap:5}}>
        <Text numberOfLines={2} style={{color:t.text,fontSize:18,fontWeight:'700'}}>{course.AdresseDepart || 'Départ'} → {course.AdresseArrive || 'Arrivée'}</Text>
        <Text style={{color:t.textSecondary}} numberOfLines={1}>{course.nomCourse}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={22} color={t.textSecondary} />
    </View>
    <View style={[s.row,{ borderTopWidth:StyleSheet.hairlineWidth,borderColor:t.border,paddingTop:10 }]}>
      <MaterialCommunityIcons name={course.type_course==='colis'?'package-variant-closed':course.type_course==='mixte'?'truck':'bus'} color={t.primary} size={19} />
      <Text style={{flex:1,color:t.textSecondary}}>{course.Distance_Km ? Number(course.Distance_Km).toLocaleString('fr-FR')+' km' : 'Distance inconnue'}</Text>
      {course.places_libres !== undefined ?
        <Text style={{fontWeight:'700',color:course.places_libres?t.success:t.warning}}>
          {course.places_libres == null ? 'Capacité à définir' : course.places_libres === 0 ? 'Complet' :
            course.places_libres + (course.places_libres === 1 ? ' place libre' : ' places libres')}
        </Text> : <Text style={{color:t.text,fontWeight:'700'}}>{amount != null ? Number(amount).toLocaleString('fr-FR')+' CDF' : 'Tarif à définir'}</Text>}
    </View>
    {!!signal && <Text style={{color:t.primary,fontWeight:'700'}}>{signal} →</Text>}
  </TouchableOpacity>;
}

export default function CourseListScreen() {
  const {width,fontScale} = useWindowDimensions();
  const compact = width / fontScale < 390;
  const t = useThemeColors();
  const { role, user } = useAuthStore();
  const nav = useNavigation<NativeStackNavigationProp<CourseStackParamList>>();
  const [booking,setBooking] = useState(false);
  const [status, filter] = useState<StatutCourseEnum>();
  const [input, change] = useState('');
  const [search, find] = useState('');
  React.useEffect(() => {
    const timer = setTimeout(() => find(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);
  const { active, offline } = useScreenActive();
  const q = useInfiniteQuery({
    queryKey: ['courses','list',user?.id,role,user?.Idagence,user?.Idsuccursale,status,search,booking],
    enabled: active, gcTime: 30 * 60 * 1000,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => coursesApi.getAll(pageParam,booking ? undefined : status,true,search,booking,signal),
    staleTime: query => (query.state.data?.pages.length ?? 0) > 1 ? 60000 : 10000,
    refetchInterval: query => listInterval(active, query.state.data?.pages.length ?? 0, 30000),
    retry: (n,e) => !(e instanceof CourseUnavailable) && n < 2 && (e instanceof InvalidPageError || /connexion|serveur/i.test(e.message)),
    retryDelay: n => 500*(n+1),
    getNextPageParam: page => page.current_page < page.last_page ? page.current_page+1 : undefined,
  });
  const results = q.error instanceof CourseUnavailable ? [] : uniqueRows(q.data?.pages, row => row.Idcource);
  return <View style={{ flex:1,backgroundColor:t.background }}>
    <View style={{paddingHorizontal:16,paddingTop:12,backgroundColor:t.surface,gap:12}}>
      <View style={[s.row,{flexWrap:'wrap'}]}>
        <Text style={{color:t.text,minWidth:100,fontSize:25,fontWeight:'800',flex:1}}>{booking ? 'Réserver' : 'Courses'}</Text>
        {can(role,'Tickets') &&
          <TouchableOpacity accessibilityRole="button" onPress={()=>setBooking(!booking)}
            style={[s.pill,{backgroundColor:t.background,minHeight:44}]}>
            <MaterialCommunityIcons name={booking?'arrow-left':'ticket-outline'} size={18} color={t.primary}/>
            <Text style={{color:t.primary,fontWeight:'700'}}>{booking?'Courses':'Réserver'}</Text>
          </TouchableOpacity>}
        {!booking && can(role,'CourseForm') && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Nouvelle course" style={[s.pill,{backgroundColor:t.primaryDark,minHeight:44}]} onPress={()=>nav.navigate('CourseForm')}>
          <MaterialCommunityIcons name="plus" size={20} color="white" />{!compact && <Text style={{color:'white',fontWeight:'700'}}>Nouvelle</Text>}
        </TouchableOpacity>}
      </View>
      <View style={[s.row,{paddingHorizontal:12,borderRadius:14,backgroundColor:t.background,borderWidth:1,borderColor:t.border}]}>
        <MaterialCommunityIcons name="magnify" size={21} color={t.textSecondary} />
        <TextInput value={input} onChangeText={change} maxLength={100} placeholder="Trajet, nom ou numéro" returnKeyType="search"
          onSubmitEditing={()=>{find(input.trim());Keyboard.dismiss();}} placeholderTextColor={t.textSecondary} style={{flex:1,color:t.text,minHeight:48,fontSize:16}} />
        {!!input && <TouchableOpacity hitSlop={10} accessibilityLabel="Effacer la recherche" onPress={()=>change('')}><MaterialCommunityIcons name="close-circle" size={21} color={t.textSecondary} /></TouchableOpacity>}
      </View>
      <View style={{paddingBottom:12}}>
        {booking ? <Text style={{color:t.textSecondary}}>Choisissez une course au départ pour consulter les places disponibles.</Text> :
          <ChoiceRow label="Statut" options={states} selected={status} select={filter}/>}

      </View>
    </View>
    <FlatList key={String(booking)+status+'-'+search} data={results} keyExtractor={v=>String(v.Idcource)}
      contentContainerStyle={{padding:14,gap:10,paddingBottom:36}} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={q.isRefetching} tintColor={t.primary} onRefresh={()=>q.refetch()} />}
      ListHeaderComponent={q.error && !q.isFetching ? <Text style={{color:t.error}} onPress={()=>q.isFetchNextPageError ? q.fetchNextPage() : q.refetch()}>{q.isFetchNextPageError ? 'Suite de la liste indisponible.' : results.length ? 'Actualisation impossible. Dernières courses conservées.' : q.error.message} · Réessayer</Text> :
        q.data ? <Text style={{color:t.textSecondary,fontWeight:'600'}}>{q.data.pages[0].total} résultat{q.data.pages[0].total===1?'':'s'}{q.data.pages.length > 1 ? ' · Tirez pour actualiser' : ''}</Text> : null}
      renderItem={({item})=><Trip course={item} open={()=>booking ? nav.navigate('Tickets',{courseId:item.Idcource,reserve:!!item.places_libres}) : nav.navigate('CourseDetail',{courseId:item.Idcource})} />}
      onEndReached={()=>{if(active && q.hasNextPage && !q.isFetching && !q.error) void q.fetchNextPage();}} onEndReachedThreshold={.35}
      ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={t.primary} /> : null}
      ListEmptyComponent={q.isLoading ? <ListSkeleton/> : q.error ? null :
        <EmptyState icon={offline && !q.data ? 'cloud-off-outline' : 'map-search-outline'}
          title={offline && !q.data ? 'Liste indisponible hors connexion' : 'Aucune course trouvée'}
          actionLabel={input || status ? 'Réinitialiser les filtres' : undefined}
          onAction={()=>{filter(undefined);change('');find('');}} />} />
  </View>;
}
const s = StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:9},
  pill:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderRadius:16,paddingHorizontal:12,paddingVertical:6},
  dot:{width:7,height:7,borderRadius:4},
  card:{borderRadius:18,padding:15,gap:11,borderWidth:StyleSheet.hairlineWidth},
});
