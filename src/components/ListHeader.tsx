import ChoiceRow from './ChoiceRow';
import React, { useEffect, useRef } from 'react';
import { Animated, useWindowDimensions, AccessibilityInfo, View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useThemeColors } from '../stores/themeStore';

export function SearchBar({value, change, hint, limit=100}: {value:string; change:(s:string)=>void; hint:string;limit?:number}) {
  const t = useThemeColors();
  return <View style={[styles.row,styles.search,{backgroundColor:t.background,borderColor:t.border}]}>
    <Icon name="magnify" color={t.textSecondary} size={21}/>
    <TextInput style={{flex:1,color:t.text,minHeight:46,fontSize:16}} accessibilityLabel={hint}
      value={value} placeholder={hint} placeholderTextColor={t.textMuted} maxLength={limit}
      onChangeText={change} returnKeyType="search"/>
    {!!value && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Effacer la recherche"
      style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}} onPress={()=>change('')}><Icon name="close-circle" size={21} color={t.textSecondary}/></TouchableOpacity>}
  </View>;
}

type Props<T> = {
  back?:()=>void; title:string; action:string; add?:()=>void; total?:number;
  query:string; change:(s:string)=>void; hint:string;
  options?:{label:string;value:T}[]; selected?:T; select?:(v:T)=>void;
  children?:React.ReactNode;
};

export default function ListHeader<T>({back,title,action,add,total,query,change,hint,options,selected,select,children}:Props<T>) {
  const t = useThemeColors();
  const {width,fontScale} = useWindowDimensions();
  const compact = width / fontScale < 360;
  return <>
    <View style={{backgroundColor:t.surface,padding:14,gap:12}}>
      <View style={styles.row}>
        {back && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retour au menu Plus" style={{minWidth:44,minHeight:44,justifyContent:'center'}} onPress={back}>
          <Icon name="arrow-left" color={t.text} size={24}/>
        </TouchableOpacity>}
        <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'800',color:t.text,flex:1}}>{title}</Text>
        {add && <TouchableOpacity accessibilityRole="button" accessibilityLabel={action+' · '+title}
          onPress={add} style={[styles.row,styles.button,{backgroundColor:t.primaryDark}]}>
          <Icon name="plus" size={18} color="white"/>
          {!compact && <Text style={styles.white}>{action}</Text>}
        </TouchableOpacity>}
      </View>
      <SearchBar value={query} change={change} hint={hint}/>
      {options && select && <ChoiceRow label="Statut" options={options} selected={selected} select={select}/>}
      {children}
    </View>
    {total != null && <Text style={{color:t.textSecondary,fontWeight:'600',paddingHorizontal:14,paddingTop:10}}>
      {total} résultat{total>1?'s':''}
    </Text>}
  </>;
}

const styles=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:8},
  search:{borderWidth:1,borderRadius:14,paddingHorizontal:12},
  button:{borderRadius:14,minWidth:44,paddingVertical:8,paddingHorizontal:12,minHeight:44,justifyContent:'center'},
  white:{textAlign:'center',flexShrink:1,color:'white',fontWeight:'600'},
});

export function ListSkeleton() {
  const t = useThemeColors();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    const animation = Animated.loop(Animated.sequence([0.4,1].map(toValue=>
      Animated.timing(opacity,{toValue,duration:720,useNativeDriver:true,isInteraction:false})
    )));
    let active = true;
    const update = (reduce:boolean) => {
      if (!active) return;
      animation.stop();
      opacity.setValue(1);
      if (!reduce) { animation.reset(); animation.start(); }
    };
    AccessibilityInfo.isReduceMotionEnabled().then(update).catch(()=>{});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged',update);
    return ()=>{active=false; subscription.remove(); animation.stop();};
  },[opacity]);
  return <View accessible accessibilityLabel="Chargement de la liste" accessibilityState={{busy:true}}
    style={{padding:12,gap:10,overflow:'hidden'}}>
    {[0,1,2,3].map(i=><View key={i} style={{padding:16,borderRadius:18,backgroundColor:t.surface}}>
      <Animated.View style={[styles.row,{opacity,gap:14}]}>
        <View style={{width:42,height:42,borderRadius:14,backgroundColor:t.surfaceVariant}}/>
        <View style={{flex:1,gap:10}}>
          <View style={{height:14,width:i%2?'76%':'58%',borderRadius:7,backgroundColor:t.surfaceVariant}}/>
          <View style={{height:10,width:'94%',borderRadius:5,backgroundColor:t.surfaceVariant}}/>
        </View>
      </Animated.View>
    </View>)}
  </View>;
}
