import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, TouchableOpacity } from 'react-native';
import { useThemeColors } from '../stores/themeStore';

type Props<T> = {
  label:string;
  options:readonly {label:string;value:T}[];
  selected?:T;
  select:(v:T)=>void;
};

export default function ChoiceRow<T>({label,options,selected,select}:Props<T>) {
  const t = useThemeColors();
  const ref = useRef<ScrollView>(null);
  const [width,resize] = useState(0);
  const [position,locate] = useState({x:0,width:0});
  const offset = useRef(0);
  useEffect(()=>{
    if (!width || !position.width) return;
    if (position.x < offset.current || position.x + position.width > offset.current + width) {
      ref.current?.scrollTo({x:Math.max(0,position.x - (width-position.width)/2),animated:true});
    }
  },[position,width]);
  return <ScrollView horizontal ref={ref} style={{flexGrow:0}} contentContainerStyle={{gap:8}}
    keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
    onLayout={e=>resize(e.nativeEvent.layout.width)} scrollEventThrottle={16}
    onScroll={e=>{offset.current=e.nativeEvent.contentOffset.x;}}>
    {options.map(o=>{
      const active = selected === o.value;
      return <TouchableOpacity key={o.label + String(active)} accessibilityRole="button"
        accessibilityLabel={label + ', ' + o.label} accessibilityState={{selected:active}}
        onLayout={active ? e=>locate(e.nativeEvent.layout) : undefined}
        onPress={()=>select(o.value)} style={{backgroundColor:active?t.primaryDark:t.surfaceVariant,
          paddingHorizontal:15,minHeight:44,justifyContent:'center',borderRadius:24}}>
        <Text numberOfLines={1} style={{color:active?'white':t.text,fontWeight:'600'}}>{o.label}</Text>
      </TouchableOpacity>;
    })}
  </ScrollView>;
}
