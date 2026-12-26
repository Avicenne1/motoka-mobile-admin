import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,Switch,Text,View} from 'react-native';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {categories,loyaltyAlerts,type Change,type Category} from '../../api/loyaltyAlerts';
import {useThemeColors} from '../../stores/themeStore';
import {Action,styles} from '../users/shared';
import {supported,syncExpiry} from './travelReminders';
import type {useTravelAlerts} from './TravellerAlerts';

type Account={token:string;profil:{id:number}};
export function useLoyaltyNotices(account:Account|undefined,device:ReturnType<typeof useTravelAlerts>){
  const key=['traveller','loyaltyAlerts',account?.profil.id];
  const client=useQueryClient();
  const [warning,warn]=useState('');
  const [busy,wait]=useState(false);
  const query=useQuery({queryKey:key,enabled:!!account,queryFn:()=>loyaltyAlerts(account!.token),
    retry:false,refetchInterval:60000,gcTime:0});
  const save=useMutation({
    mutationFn:(change:Change)=>loyaltyAlerts(account!.token,change),
    onSuccess:async data=>{
      await client.cancelQueries({queryKey:key});
      if(client.getQueryState(key)) client.setQueryData(key,data);
    },
    onError:e=>Alert.alert('Modification impossible',e.message),
  });
  const data=query.data;
  useEffect(()=>{
    if(!device.ready || !data || !account) return;
    let current=true;
    syncExpiry(data.rappels,device.expiry&&data.preferences.expiration)
      .then(()=>{if(current) warn('');})
      .catch(e=>{if(current) warn(e.message);});
    return ()=>{current=false;};
  },[data,account,device.ready,device.expiry]);
  const toggle=async(value:boolean)=>{
    if(!data || !device.ready) return;
    wait(true);
    try {
      await syncExpiry(data.rappels,value,value);
      device.setExpiry(value);
      warn('');
    } catch(e){Alert.alert('Rappels',e instanceof Error?e.message:'Rappels indisponibles.');}
    finally {wait(false);}
  };
  const ids=data?.data.filter(n=>!n.lu).map(n=>n.id)??[];
  return {ids,unread:ids.length,query,save,warning,busy,toggle,device};
}

export function LoyaltyNotices({feed,wallet}:{feed:ReturnType<typeof useLoyaltyNotices>;wallet:()=>void}){
  const t=useThemeColors();
  const [settings,configure]=useState(false);
  const [limit,more]=useState(3);
  const {query,save,device}=feed;
  const data=query.data;
  const disabled=save.isPending||feed.busy;
  const secondary={color:t.textSecondary};
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Text style={[styles.heading,{color:t.text,flex:1}]}>Fidélité{feed.unread?' · '+feed.unread:''}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Actualiser les alertes de fidélité"
        disabled={query.isFetching||disabled} style={{padding:10}} onPress={()=>query.refetch()}>
        {query.isFetching?<ActivityIndicator color={t.primary}/>:<Icon name="refresh" size={22} color={t.primary}/>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Préférences de fidélité" accessibilityState={{expanded:settings}}
        style={{padding:10}} onPress={()=>configure(!settings)}>
        <Icon name={settings?'close':'tune-variant'} size={24} color={t.primary}/>
      </Pressable>
    </View>
    {query.error && <Text style={{color:t.warning}}>Actualisation impossible. Réessayez avec le bouton ci-dessus.</Text>}
    {data && <>
      {settings && <View style={{gap:6}}>
        <Text style={secondary}>Alertes de mon compte</Text>
        {(Object.keys(categories) as Category[]).map(type=><View key={type} style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{color:t.text,flex:1}}>{categories[type]}</Text>
          <Switch accessibilityLabel={categories[type]} value={data.preferences[type]} disabled={disabled}
            onValueChange={value=>save.mutate({preferences:{[type]:value}})}/>
        </View>)}
        {data.preferences.expiration && (supported?<View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{color:t.text,flex:1}}>Rappel sur ce téléphone la veille à 9 h (Lubumbashi)</Text>
          <Switch accessibilityLabel="Rappel local d’expiration" value={device.expiry}
            disabled={disabled||!device.ready} onValueChange={feed.toggle}/>
        </View>:<Text style={secondary}>Les rappels du téléphone nécessitent une version native de Motoka.</Text>)}
      </View>}
      {!!feed.warning && <Text style={{color:t.warning}}>{feed.warning}</Text>}
      {feed.unread>0 && <Pressable accessibilityRole="button" style={{paddingVertical:8}} disabled={disabled}
        onPress={()=>save.mutate({lus:feed.ids})}>
        <Text style={{color:t.primary,fontWeight:'700'}}>{feed.unread===1?'Marquer l’alerte comme lue':'Marquer les '+feed.unread+' alertes comme lues'}</Text>
      </Pressable>}
      {!data.data.length && <Text style={secondary}>Aucune alerte de fidélité pour le moment.</Text>}
      {data.data.slice(0,limit).map(n=><Pressable key={n.id} accessibilityRole="button"
        accessibilityLabel={n.agence+' · '+n.message+(n.lu?' · Lue':' · Marquer comme lue')}
        disabled={disabled||n.lu} onPress={()=>save.mutate({lus:[n.id]})}
        style={{borderLeftWidth:3,borderColor:n.lu?t.border:n.type==='expiration'?t.warning:t.primary,
          backgroundColor:t.background,borderRadius:12,padding:12,gap:5}}>
        <Text style={{color:t.text,fontWeight:n.lu?'500':'800'}}>{n.agence} · {categories[n.type]}</Text>
        <Text style={{color:t.text}}>{n.message}</Text>
        <Text style={secondary}>{n.date?new Date(n.date).toLocaleDateString('fr-FR',{timeZone:'Africa/Lubumbashi'})+' · ':''}
          {n.lu?'Lue':'Toucher pour marquer comme lue'}</Text>
      </Pressable>)}
      {data.data.length>limit && <Action label="Afficher la suite" onPress={()=>more(limit+5)}/>}
      <Action label="Voir mes cartes de fidélité" onPress={wallet}/>
    </>}
  </View>;
}
