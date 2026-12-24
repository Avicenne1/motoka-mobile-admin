import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import type {Reservation} from '../../api/traveller';
import {DocumentActions} from '../../components/DocumentActions';
import {useThemeColors} from '../../stores/themeStore';

const date = (iso:string|null) => iso ? new Date(iso).toLocaleString('fr-FR',{
  timeZone:'Africa/Lubumbashi',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',
}) : 'À confirmer';
const amount = (cents:number) => (cents/100).toLocaleString('fr-FR')+' CDF';

export function TravelTicket({row,person,token}:{
  row:Reservation;person:Reservation['voyageurs'][number];token?:string;
}) {
  const t=useThemeColors();
  const price=Math.round(Number(row.tarif_cdf)*100);
  const due=Math.max(0,price-person.paye_centimes);
  if(!person.billet || person.embarque || row.etat!=='confirmee') return null;
  return <View style={{gap:12}}>
    <View style={{borderRadius:18,overflow:'hidden',backgroundColor:t.background,borderWidth:1,borderColor:t.border}}>
      <View style={[s.row,{backgroundColor:'#10253F'}]}>
        <Icon name="bus" size={24} color="#91C6FF"/>
        <Text style={{flex:1,color:'white',fontWeight:'700'}}>{row.agence}</Text>
        <Text style={{color:'#B6DAFF',fontWeight:'800'}}>MOTOKA</Text>
      </View>
      <View style={s.row}>
        <View style={{flex:1,gap:5}}>
          <Text style={{color:t.textSecondary}}>Course #{row.course}</Text>
          <Text style={[s.title,{color:t.text}]}>{row.depart} → {row.arrivee}</Text>
          <Text style={{color:t.text}}>Départ · {date(row.depart_le)}</Text>
          <Text style={{color:t.textSecondary}}>Arrivée · {date(row.arrivee_le)}</Text>
          <Text style={{color:t.textSecondary,fontSize:12}}>Heure de Lubumbashi</Text>
          <Text style={{color:t.text}}>{[row.guichet,row.adresse].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <View style={[s.row,{backgroundColor:t.surface}]}>
        <View style={{flex:1,gap:4}}>
          <Text style={{color:t.textSecondary}}>Voyageur</Text>
          <Text style={[s.title,{color:t.text}]}>{person.nom}</Text>
          <Text style={{color:t.text}}>Véhicule · {row.plaque || 'À confirmer'}</Text>
        </View>
        <View style={{backgroundColor:'#163C63',borderRadius:12,padding:10,alignItems:'center'}}>
          <Text style={{color:'#B6DAFF',fontSize:11}}>SIÈGE</Text>
          <Text style={{color:'white',fontWeight:'800',fontSize:24}}>{person.siege}</Text>
        </View>
      </View>
      <View style={[s.row,{flexWrap:'wrap',justifyContent:'space-between'}]}>
        <Text style={{color:t.text,fontWeight:'700'}}>Tarif · {amount(price)}</Text>
        <Text style={{color:t.text}}>Payé · {amount(person.paye_centimes)}</Text>
        <Text style={{color:due?t.warning:t.success,fontWeight:'700'}}>{due?'Reste dû · '+amount(due):'Soldé'}</Text>
      </View>
      <View style={{borderTopColor:t.border,borderTopWidth:1,borderStyle:'dashed',alignItems:'center',gap:10,padding:12}}>
        <Text style={{color:t.textSecondary}}>Réservation #{row.id}</Text>
        <View style={{padding:6,borderRadius:12,backgroundColor:'white'}}>
          <QRCode value={person.billet} size={156} quietZone={14}/>
        </View>
        <Text selectable style={{color:t.text,fontWeight:'700'}}>{person.billet}</Text>
        <Text style={{textAlign:'center',color:t.textSecondary}}>Présentez ce code à l’embarquement.</Text>
      </View>
    </View>
    {token && <DocumentActions type="billet" traveller={{token,booking:row.id,passenger:person.id}}/>}
  </View>;
}

const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:10,padding:14},
  title:{fontWeight:'800',fontSize:17},
});
