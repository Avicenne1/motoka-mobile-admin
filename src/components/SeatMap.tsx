import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useThemeColors} from '../stores/themeStore';
import type {SeatPlan} from '../types/models';
import {defaultLayout, type seatStates} from '../screens/courses/seatStates';

type Props = {
  capacity: number; plan?: Partial<SeatPlan> | null; occupied?: ReturnType<typeof seatStates>;
  selected?: number[]; configure?: boolean; toggle?: (n:number)=>void;
};

export default function SeatMap({capacity,plan,occupied,selected=[],configure,toggle}:Props) {
  const t = useThemeColors();
  const [page,setPage] = useState(0);
  if (!capacity) return <Text style={{color:t.textSecondary}}>Aucune capacité passagers définie.</Text>;
  const [left,right] = (plan?.disposition ?? defaultLayout(capacity)).split('+').map(Number);
  const width = left + right;
  const pages = Math.ceil(capacity / (10 * width));
  const index = Math.min(page,pages-1);
  const blocked = new Set(plan?.bloques ?? []);
  const colors = {
    free:t.textSecondary, reserved:t.warning, issued:t.info, paid:t.success, blocked:t.error, selected:t.primary,
  };
  const labels = {free:'Libre',reserved:'Réservé',issued:'Billet émis',paid:'Payé',blocked:'Bloqué',selected:'Sélection'};
  const seat = (n:number) => {
    const state = occupied?.get(n) ?? (blocked.has(n) ? 'blocked' : selected.includes(n) ? 'selected' : 'free');
    const locked = !toggle || (!configure && state!=='free' && state!=='selected');
    const color = colors[state];
    return <View key={n} style={{flex:1,maxWidth:54}}>
      {n<=capacity && <Pressable accessibilityRole="button" disabled={locked}
        accessibilityLabel={'Siège '+n+' · '+labels[state]} accessibilityState={{selected:state==='selected',disabled:locked}}
        onPress={()=>toggle?.(n)} style={{minHeight:45,alignItems:'center',justifyContent:'center',
          borderWidth:1,borderBottomWidth:4,borderRadius:10,borderColor:color,
          backgroundColor:state==='selected'?color:t.surface}}>
        <Text style={{fontWeight:'700',color:state==='selected'?'white':t.text}}>{n}</Text>
        {state!=='free' && <Text style={{fontWeight:'700',fontSize:11,color:state==='selected'?'white':color}}>
          {{selected:'✓',blocked:'×',reserved:'R',issued:'B',paid:'P'}[state]}
        </Text>}
      </Pressable>}
    </View>;
  };
  return <View style={{gap:10}}>
    <View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>
      {(Object.keys(labels) as (keyof typeof labels)[]).filter(k=>k==='free'||k==='blocked'||
        (!configure && (k!=='selected'||toggle))).map(k=><View key={k} style={{flexDirection:'row',alignItems:'center',gap:4}}>
        <View style={{width:10,height:10,borderRadius:3,backgroundColor:colors[k]}}/>
        <Text style={{color:t.text,fontSize:12}}>{labels[k]}</Text>
      </View>)}
    </View>
    <View style={{backgroundColor:t.background,borderRadius:22,borderWidth:1,borderColor:t.border,padding:10,gap:8}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10,padding:4}}>
        <MaterialCommunityIcons name="steering" size={24} color={t.textSecondary}/>
        <Text style={{color:t.textSecondary}}>Avant du véhicule</Text>
      </View>
      {Array.from({length:Math.min(10,Math.ceil(capacity/width)-index*10)},(_,r)=>{
        const row = index*10+r;
        return <View key={row} style={{flexDirection:'row',justifyContent:'center',gap:4,alignItems:'center'}}>
          {Array.from({length:left},(_,i)=>seat(row*width+i+1))}
          <Text style={{width:24,textAlign:'center',color:t.textSecondary,fontSize:11}}>{row+1}</Text>
          {Array.from({length:right},(_,i)=>seat(row*width+left+i+1))}
        </View>;
      })}
      {pages>1 && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <Pressable disabled={!index} onPress={()=>setPage(index-1)} style={{padding:10}}>
          <Text style={{color:index?t.primary:t.textMuted}}>Précédent</Text></Pressable>
        <Text style={{color:t.text}}>{index+1}/{pages}</Text>
        <Pressable disabled={index+1>=pages} onPress={()=>setPage(index+1)} style={{padding:10}}>
          <Text style={{color:index+1<pages?t.primary:t.textMuted}}>Suivant</Text></Pressable>
      </View>}
    </View>
  </View>;
}
