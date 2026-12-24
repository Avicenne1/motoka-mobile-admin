import React from 'react';
import {Alert,Linking,Pressable,Text} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useThemeColors} from '../stores/themeStore';
import {parcelMessage} from '../api/verification';

export function ShareParcel({code}:{code:string}) {
  const t=useThemeColors();
  const share=async()=>{
    try {await Linking.openURL(parcelMessage(code));}
    catch {Alert.alert('WhatsApp indisponible','Vous pouvez copier la référence en maintenant le doigt dessus.');}
  };
  return <Pressable accessibilityRole="button" onPress={share}
    style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:44}}>
    <Icon name="whatsapp" size={22} color={t.success}/>
    <Text style={{flex:1,fontWeight:'700',color:t.primary}}>Partager la référence sur WhatsApp</Text>
  </Pressable>;
}
