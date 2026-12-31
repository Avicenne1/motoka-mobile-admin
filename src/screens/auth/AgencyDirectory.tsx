import { uniqueRows } from '../../api/listPolicy';
import { ListSkeleton } from '../../components/ListHeader';
import EmptyState from '../../components/list/EmptyState';
import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect,useIsFocused} from '@react-navigation/native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useInfiniteQuery,useQuery} from '@tanstack/react-query';
import * as Secure from 'expo-secure-store';
import axios from 'axios';
import type {AuthStackParamList} from '../../navigation/AppNavigator';
import {apiClient} from '../../api/client';
import {agencyProfile,directory,favoriteIds,updateFavorite,type AgencyProfile,type Line} from '../../api/directory';
import {searchTrips} from '../../api/publicTrips';
import {ruleLines} from '../../api/salesRules';
import {BrandContext,themeFor,useThemeColors,useThemeStore} from '../../stores/themeStore';
import {Mark} from '../../components/AgencyBrand';
import FormField from '../../components/forms/FormField';
import ChoiceRow from '../../components/ChoiceRow';
import {Action,styles} from '../users/shared';
import {TripCard} from './PublicTrips';

type DirectoryProps=NativeStackScreenProps<AuthStackParamList,'AgencyDirectory'>;
type ProfileProps=NativeStackScreenProps<AuthStackParamList,'AgencyPage'>;
const next=(p:{current_page:number;last_page:number})=>p.current_page<p.last_page?p.current_page+1:undefined;
const dateTime=(s:string)=>new Date(s).toLocaleString('fr-FR',{timeZone:'Africa/Lubumbashi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

function useFavorites(){
  const [token,setToken]=useState('');
  const [ids,setIds]=useState<number[]>([]);
  const [loading,wait]=useState(true);
  const [error,fail]=useState(false);
  const [attempt,retry]=useState(0);
  useFocusEffect(useCallback(()=>{
    let active=true;
    wait(true);fail(false);setIds([]);setToken('');
    void (async()=>{
      try {
        const saved=await Secure.getItemAsync('motoka.traveller.session');
        const session=saved?JSON.parse(saved):null;
        if(!session?.token || session.server!==apiClient.defaults.baseURL) return;
        const result=await favoriteIds(session.token);
        if(active){setToken(session.token);setIds(result);}
      }catch(e){
        if(active && !(axios.isAxiosError(e)&&e.response?.status===401)) fail(true);
      }finally{if(active)wait(false);}
    })();
    return ()=>{active=false;setToken('');setIds([]);};
  },[attempt]));
  return {token,ids,setIds,loading,error,retry:()=>retry(n=>n+1)};
}

function Header({title,back}:{title:string;back:()=>void}){
  const t=useThemeColors();
  return <View style={{flexDirection:'row',alignItems:'center',padding:10,gap:6}}>
    <Pressable accessibilityLabel="Retour" accessibilityRole="button" style={{padding:10}} onPress={back}>
      <Icon name="arrow-left" size={24} color={t.text}/>
    </Pressable>
    <Text accessibilityRole="header" style={{color:t.text,fontWeight:'800',fontSize:21,flex:1}}>{title}</Text>
  </View>;
}

export function AgencyDirectory({navigation}:DirectoryProps){
  const t=useThemeColors();
  const dark=useThemeStore(s=>s.isDark);
  const focused=useIsFocused();
  const favorites=useFavorites();
  const [search,type]=useState('');
  const [term,set]=useState('');
  const [mode,select]=useState('all');
  const only=mode==='favorites';
  useEffect(()=>{const timer=setTimeout(()=>set(search.trim()),350);return ()=>clearTimeout(timer);},[search]);
  const query=useInfiniteQuery({
    queryKey:only?['traveller','favorites',term]:['directory','list',term],
    enabled:focused && (!only || !!favorites.token),staleTime:0,gcTime:0,retry:false,initialPageParam:1,
    queryFn:({pageParam})=>directory(term,pageParam,only?favorites.token:undefined),getNextPageParam:next,
  });
  const blocked=only && !favorites.token;
  return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <Header title="Agences de transport" back={()=>navigation.goBack()}/>
    <FlatList data={blocked?[]:uniqueRows(query.data?.pages, row => row.id)} keyExtractor={item=>String(item.id)}
      keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}
      refreshing={!blocked && query.isRefetching} onRefresh={()=>{if(!blocked)void query.refetch();}}
      onEndReached={()=>{if(!blocked && query.hasNextPage&&!query.isFetching&&!query.error)void query.fetchNextPage();}}
      ListHeaderComponent={<View style={{gap:10}}>
        <FormField label="Agence ou ville desservie" value={search} maxLength={80} onChangeText={type} placeholder="Beni, Goma, Butembo…"/>
        <ChoiceRow label="Agences" selected={mode} select={select} options={[{value:'all',label:'Toutes'},{value:'favorites',label:'Mes favoris'}]}/>
        <Text style={{color:t.textSecondary}}>Départs publiés à venir · Heure de Lubumbashi</Text>
      </View>}
      ListEmptyComponent={blocked?favorites.loading?<ActivityIndicator/>:favorites.error?
        <Action label="Recharger les favoris" onPress={favorites.retry}/>:
        <Action label="Se connecter à l’espace voyageur" onPress={()=>navigation.navigate('Traveller')}/>:
        query.isLoading?<ListSkeleton/>:query.error?null:
        <EmptyState icon="office-building-outline" title={only?'Aucun favori avec un départ correspondant.':'Aucune agence avec un départ correspondant.'} />}
      ListFooterComponent={!blocked && query.error?<Action label="Réessayer" onPress={()=>query.refetch()}/>:query.isFetchingNextPage?<ActivityIndicator/>:null}
      renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>navigation.push('AgencyPage',{id:item.id})}
        style={[styles.card,{backgroundColor:t.surface,gap:10,borderLeftWidth:4,borderLeftColor:item.couleur}]}>
        <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <Mark name={item.nom} color={themeFor(dark,item.couleur).primary}/>
          <View style={{flex:1,gap:4}}>
            <Text style={[styles.heading,{color:t.text}]}>{item.nom}</Text>
            <Text style={{color:t.textSecondary}}>{item.departs} départ{item.departs>1?'s':''} · Prochain le {dateTime(item.prochain)}</Text>
          </View>
          {favorites.ids.includes(item.id)&&<Icon name="heart" size={20} color={t.error}/>}
          <Icon name="chevron-right" size={22} color={t.textSecondary}/>
        </View>
        {!!item.presentation && <Text numberOfLines={2} style={{color:t.textSecondary}}>{item.presentation}</Text>}
      </Pressable>}/>
  </SafeAreaView>;
}

export function AgencyPage({navigation,route}:ProfileProps) {
  const id=route.params.id;
  const t=useThemeColors();
  const focused=useIsFocused();
  const query=useQuery({queryKey:['directory','agency',id],queryFn:()=>agencyProfile(id),
    enabled:focused,retry:false,staleTime:0,refetchInterval:focused?60000:false,gcTime:0});
  const data=query.data;
  if(query.error || !data) return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <Header title="Agence" back={()=>navigation.goBack()}/>
    <View style={styles.page}>{query.error?<><Text style={{color:t.text}}>Fiche indisponible. L’agence peut ne plus avoir de départ publié.</Text>
      <Action label="Réessayer" onPress={()=>query.refetch()}/></>:<ActivityIndicator/>}</View>
  </SafeAreaView>;
  return <BrandContext.Provider value={{Idagence:id,nom:data.nom,logo:data.logo,couleur_primaire:data.couleur,version:'public'}}>
    <Profile agency={data} navigation={navigation} reload={()=>query.refetch()}/>
  </BrandContext.Provider>;
}

function Profile({agency,navigation,reload}:{agency:AgencyProfile;navigation:ProfileProps['navigation'];reload:()=>void}){
  const t=useThemeColors();
  const favorites=useFavorites();
  const focused=useIsFocused();
  const [busy,save]=useState(false);
  const [expanded,expand]=useState(false);
  const [line,choose]=useState<Line>();
  const favorite=favorites.ids.includes(agency.id);
  const filters={agence:agency.id,depart:line?.depart??'',arrivee:line?.arrivee??'',date:'',tri:'heure' as const};
  const trips=useInfiniteQuery({queryKey:['public-trips',filters],initialPageParam:1,enabled:focused,
    queryFn:({pageParam})=>searchTrips(filters,pageParam),getNextPageParam:next,staleTime:0,retry:false,
    refetchInterval:focused?60000:false});
  async function toggle(){
    if(!favorites.token){navigation.navigate('Traveller');return;}
    save(true);
    try {
      await updateFavorite(favorites.token,agency.id,!favorite);
      favorites.setIds(old=>favorite?old.filter(v=>v!==agency.id):[...old,agency.id]);
    }catch(e){Alert.alert('Favoris',e instanceof Error?e.message:'Réessayez.');favorites.retry();}
    finally{save(false);}
  }
  return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <Header title="Fiche de l’agence" back={()=>navigation.goBack()}/>
    <FlatList data={uniqueRows(trips.data?.pages, row => row.id)} keyExtractor={item=>String(item.id)}
      contentContainerStyle={styles.page} refreshing={trips.isRefetching} onRefresh={()=>{reload();void trips.refetch();}}
      onEndReached={()=>{if(trips.hasNextPage&&!trips.isFetching&&!trips.error)void trips.fetchNextPage();}}
      ListHeaderComponent={<View style={{gap:14}}>
        <View style={[styles.card,{backgroundColor:t.surface,borderTopWidth:5,borderTopColor:agency.couleur,gap:14}]}>
          <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
            <Mark name={agency.nom} uri={agency.logo} color={t.primary} size={64}/>
            <Text style={{fontWeight:'800',fontSize:22,color:t.text,flex:1}}>{agency.nom}</Text>
          </View>
          {!!agency.presentation && <Text style={{color:t.text,lineHeight:22}}>{agency.presentation}</Text>}
          <Pressable accessibilityRole="button" disabled={busy||favorites.loading}
            onPress={favorites.error?favorites.retry:toggle}
            style={{flexDirection:'row',alignItems:'center',gap:10,padding:13,borderRadius:12,backgroundColor:t.surfaceVariant}}>
            <Icon name={favorite?'heart':'heart-outline'} color={favorite?t.error:t.primary} size={23}/>
            <Text style={{color:t.text,fontWeight:'600',flex:1}}>{favorites.error?'Recharger les favoris':favorites.loading?'Favoris…':
              !favorites.token?'Se connecter pour ajouter aux favoris':favorite?'Retirer des favoris':'Ajouter aux favoris'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>expand(!expanded)}
            style={{flexDirection:'row',alignItems:'center',paddingVertical:8}}>
            <Text style={{color:t.text,flex:1,fontWeight:'700'}}>Conditions de voyage</Text>
            <Icon name={expanded?'chevron-up':'chevron-down'} color={t.text} size={22}/>
          </Pressable>
          {expanded && ruleLines(agency.conditions).map(text=><Text key={text} style={{color:t.textSecondary}}>{text}</Text>)}
        </View>
        <Text style={[styles.heading,{color:t.text}]}>Prochains départs</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
          {[undefined,...agency.trajets].map((route,i)=>{
            const active=route?.depart===line?.depart && route?.arrivee===line?.arrivee;
            return <Pressable key={i} accessibilityRole="button" accessibilityState={{selected:active}}
              onPress={()=>choose(route)} style={{padding:13,backgroundColor:active?t.primary:t.surface,borderRadius:24}}>
              <Text style={{fontWeight:'600',color:active?'white':t.text}}>{route?route.depart+' → '+route.arrivee:'Tous'}</Text>
            </Pressable>;
          })}
        </ScrollView>
        <Text style={{color:t.textSecondary}}>Horaires de Lubumbashi · Tarifs par personne</Text>
      </View>}
      ListEmptyComponent={trips.isLoading?<ListSkeleton/>:trips.error?null:<EmptyState icon="bus-clock" title="Aucun départ disponible." />}
      ListFooterComponent={trips.error?<Action label="Recharger les départs" onPress={()=>trips.refetch()}/>:trips.isFetchingNextPage?<ActivityIndicator/>:null}
      renderItem={({item})=><TripCard trip={item} reserve={()=>navigation.navigate('Traveller',{trip:item.id})}/>}/>
  </SafeAreaView>;
}
