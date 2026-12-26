import React,{useEffect,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import * as Secure from 'expo-secure-store';
import {useQuery} from '@tanstack/react-query';
import {travellerApi} from '../../api/traveller';
import {apiClient} from '../../api/client';
import {notices,type Notice} from '../../api/travelAlerts';
import {supported,syncReminders,syncExpiry} from './travelReminders';
import {Action,styles} from '../users/shared';
import {useThemeColors} from '../../stores/themeStore';

const key='motoka.traveller.alerts';
type Saved={token:string;server?:string;enabled:boolean;expiry?:boolean;items:Notice[]};
let write=Promise.resolve();
function persist(value?:Saved) {
  write=write.catch(()=>{}).then(()=>value?Secure.setItemAsync(key,JSON.stringify(value)):Secure.deleteItemAsync(key));
  return write;
}
export function clearAlerts() {
  return Promise.all([persist(),syncReminders([],false),syncExpiry([],false)]);
}

export function useTravelAlerts(token:string,id:number,poll:boolean) {
  const [saved,set]=useState<Saved>();
  const [error,warn]=useState('');
  const server=apiClient.defaults.baseURL;
  const active=saved?.token===token && saved.server===server?saved:undefined;
  const query=useQuery({queryKey:['traveller','history',id,1],enabled:!!token,
    queryFn:()=>travellerApi.history(token),retry:false,refetchInterval:poll?20000:false});
  useEffect(()=>{
    let live=true;
    set(undefined);warn('');
    if(!token) return;
    Secure.getItemAsync(key).then(raw=>raw?JSON.parse(raw) as Saved:null).catch(()=>null).then(previous=>{
      if(live) set(previous?.token===token && previous.server===server?previous:{token,server,enabled:false,items:[]});
    });
    return ()=>{live=false;};
  },[token,server]);
  const data=query.data;
  useEffect(()=>{
    if(!active || !data?.wallet || !data.pending || query.error) return;
    set({...active,items:notices([...data.wallet,...data.pending],active.items,Date.now())});
  },[data,query.dataUpdatedAt,!!active,query.error]);
  useEffect(()=>{
    if(!active) return;
    let live=true;
    Promise.all([persist(active),syncReminders(active.items,active.enabled)])
      .then(()=>{if(live) warn('');}).catch(e=>{if(live) warn(e.message);});
    return ()=>{live=false;};
  },[active]);
  const toggle=async()=>{
    if(!active) return;
    try {
      await syncReminders(active.items,!active.enabled,!active.enabled);
      set(old=>old?.token===token?{...old,enabled:!active.enabled}:old);
    } catch(e) {Alert.alert('Rappels',e instanceof Error?e.message:'Rappels indisponibles');}
  };
  const setExpiry=(value:boolean)=>set(old=>old?.token===token?{...old,expiry:value}:old);
  return {expiry:!!active?.expiry,ready:!!active,setExpiry,items:active?.items??[],enabled:active?.enabled,error,toggle,query};
}

export function TravellerAlerts({alerts,history}:{alerts:ReturnType<typeof useTravelAlerts>;history:()=>void}) {
  const t=useThemeColors();
  return <>
    <View style={[styles.card,{backgroundColor:t.surface,gap:10}]}>
      <Text style={[styles.heading,{color:t.text}]}>Rappels de voyage</Text>
      <Text style={{color:t.textSecondary}}>Départ dans 2 h et 30 min, paiement à effectuer dans l’heure. Les changements d’horaire et les billets émis apparaissent à la synchronisation.</Text>
      {supported?<Action label={alerts.enabled?'Désactiver les rappels du téléphone':'Activer les rappels du téléphone'} onPress={alerts.toggle}/>:
        <Text style={{color:t.textSecondary}}>Les rappels du téléphone nécessitent la version installée de Motoka. Les alertes restent visibles ici.</Text>}
      {!!alerts.error && <Text style={{color:t.warning}}>{alerts.error}</Text>}
    </View>
    {!!alerts.query.error && <Text style={{color:t.warning}}>Synchronisation impossible. Les alertes peuvent être anciennes.</Text>}
    <Action label={alerts.query.isFetching?'Actualisation…':'Actualiser les alertes'} onPress={()=>void alerts.query.refetch()}/>
    {!alerts.items.length && !alerts.query.isFetching && <Text style={{color:t.textSecondary}}>Aucune alerte à venir.</Text>}
    {alerts.items.map(n=><View key={n.id} style={[styles.card,{backgroundColor:t.surface,gap:8,borderLeftWidth:4,borderLeftColor:n.changed||!n.issued?t.warning:t.primary}]}>
      <Text style={[styles.heading,{color:t.text}]}>{n.title}</Text>
      <Text style={{color:t.text}}>{n.body}</Text>
      <Text style={{color:t.textSecondary}}>Heure de Lubumbashi</Text>
    </View>)}
    <Action label="Mes voyages" onPress={history}/>
  </>;
}
