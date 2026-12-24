import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import type {Reservation} from '../../api/traveller';
import {countdown} from '../../api/wallet';
import {TravelTicket} from './TravelTicket';

export function NextDeparture({row,now,token}:{row:Reservation;now:number;token?:string}) {
  const [selected,select]=useState<number>();
  const passengers=row.voyageurs.filter(p=>p.billet && !p.embarque);
  const person=passengers.find(p=>p.id===selected);
  const date=new Date(row.depart_le).toLocaleString('fr-FR',{
    weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Lubumbashi',
  });
  return <View style={{gap:12}}>
    <View style={{borderRadius:22,backgroundColor:'#10253F',padding:18,gap:12}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <Icon name="bus-clock" color="#92DBFF" size={23}/>
        <Text style={{color:'#B6DAFF',fontWeight:'700',letterSpacing:1}}>PROCHAIN DÉPART</Text>
      </View>
      <Text style={{color:'white',fontSize:24,fontWeight:'800'}}>{row.depart} → {row.arrivee}</Text>
      <View style={{gap:4}}>
        <Text style={{color:'#79E7C6',fontSize:19,fontWeight:'800'}}>{countdown(row.depart_le,now)}</Text>
        <Text style={{color:'white'}}>{date} (Lubumbashi)</Text>
      </View>
      <View style={{borderTopWidth:1,borderColor:'#36506D',paddingTop:12,gap:4}}>
        <Text style={{color:'white',fontWeight:'700'}}>{row.agence}</Text>
        <Text style={{color:'#D3E4F6'}}>{[row.guichet,row.adresse].filter(Boolean).join(' · ') || 'Point de départ à confirmer'}</Text>
      </View>
      {passengers.map(p=><Pressable key={p.id} accessibilityRole="button"
        accessibilityState={{expanded:p.id===selected}} onPress={()=>select(selected===p.id?undefined:p.id)}
        style={{backgroundColor:p.id===selected?'#B6DAFF':'white',borderRadius:14,padding:12,flexDirection:'row',gap:10,alignItems:'center'}}>
        <Icon name="qrcode" size={28} color="#10253F"/>
        <View style={{flex:1}}>
          <Text style={{color:'#10253F',fontWeight:'800'}}>{p.id===selected?'Masquer le billet':'Présenter le billet'}</Text>
          <Text style={{color:'#36506D'}}>{p.nom} · Siège {p.siege}</Text>
        </View>
        <Icon name={p.id===selected?'chevron-up':'chevron-down'} size={22} color="#10253F"/>
      </Pressable>)}
    </View>
    {person && <TravelTicket row={row} person={person} token={token}/>}
  </View>;
}
