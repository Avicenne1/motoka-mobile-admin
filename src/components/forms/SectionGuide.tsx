import React, { useRef, useState } from 'react';
import { Keyboard, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView, Text, View } from 'react-native';
import { useThemeColors } from '../../stores/themeStore';
import SelectField from './SelectField';

export function SectionHeading({index,title}:{index:number;title:string}) {
  const t = useThemeColors();
  return <View style={{flexDirection:'row',gap:12,alignItems:'center',marginBottom:18}}>
    <Text style={{backgroundColor:t.primaryDark,color:'white',fontWeight:'700',borderRadius:10,padding:8,minWidth:34,textAlign:'center'}}>{index}</Text>
    <Text accessibilityRole="header" style={{flex:1,color:t.text,fontSize:17,fontWeight:'700'}}>{title}</Text>
  </View>;
}

export function useSectionGuide(labels:string[]) {
  const t = useThemeColors();
  const ref = useRef<ScrollView>(null);
  const positions = useRef<number[]>([]);
  const height = useRef(0);
  const [index,setIndex] = useState(0);
  function track({nativeEvent:e}:NativeSyntheticEvent<NativeScrollEvent>) {
    const y = e.contentOffset.y;
    const last = y > 0 && y + e.layoutMeasurement.height >= e.contentSize.height - 2;
    const active = positions.current.reduce((i,pos,j)=>pos <= y + height.current + 24 ? j : i,0);
    setIndex(last ? labels.length-1 : active);
  }
  function jump(key:string) {
    Keyboard.dismiss();
    const i = Number(key);
    const y = i ? (positions.current[i] ?? 0) - height.current - 8 : 0;
    ref.current?.scrollTo({y:Math.max(0,y),animated:true});
  }
  return {
    scroll:{ref,stickyHeaderIndices:[1],scrollEventThrottle:32,onScroll:track,keyboardShouldPersistTaps:'handled' as const},
    mark:(i:number)=>(e:LayoutChangeEvent)=>{positions.current[i]=e.nativeEvent.layout.y;},
    heading:(i:number)=><SectionHeading index={i+1} title={labels[i]}/>,
    bar:<View onLayout={e=>{height.current=e.nativeEvent.layout.height;}}
      style={{backgroundColor:t.surface,paddingHorizontal:16,paddingVertical:8,gap:8}}>
      <SelectField label="Rubrique" compact value={String(index)} onSelect={jump}
        options={labels.map((label,i)=>({value:String(i),label:(i+1)+'/'+labels.length+' · '+label}))}/>
      <View style={{flexDirection:'row',gap:4}}>
        {labels.map((label,i)=><View key={label} style={{flex:1,height:3,borderRadius:3,backgroundColor:i===index?t.primary:t.border}}/>)}
      </View>
    </View>,
  };
}
