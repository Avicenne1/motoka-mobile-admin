import React from 'react';
import { Alert, Linking, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useThemeColors } from '../stores/themeStore';

type Item = [string, string | number, React.ComponentProps<typeof Icon>['name']];

export function Summary({items}:{items:Item[]}) {
  const t = useThemeColors();
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:8}}>
    {items.map(([label,value,icon])=>
      <View key={label} style={{flexBasis:'46%',flexGrow:1,backgroundColor:t.background,padding:12,borderRadius:14,gap:6}}>
        <Icon name={icon} color={t.primary} size={20}/>
        <Text style={{color:t.text,fontWeight:'700',fontSize:16}}>{value}</Text>
        <Text style={{color:t.textSecondary,fontSize:13}}>{label}</Text>
      </View>)}
  </View>;
}

export function ContactActions({phone,email}:{phone?:string|null;email?:string|null}) {
  const t = useThemeColors();
  const tel = phone?.replace(/[^+\d]/g,'');
  const mail = email?.trim();
  if (!tel && !mail) return null;
  const link = (title:string,url:string,icon:'phone'|'email-outline') =>
    <TouchableOpacity accessibilityRole="button" onPress={()=>Linking.openURL(url).catch(()=>
      Alert.alert('Action indisponible','Vérifiez les applications de téléphone ou de messagerie installées.'))}
      style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,
        backgroundColor:t.surfaceVariant,minHeight:46,borderRadius:14,padding:8}}>
      <Icon name={icon} color={t.primary} size={20}/>
      <Text style={{color:t.text,fontWeight:'600',flexShrink:1}}>{title}</Text>
    </TouchableOpacity>;
  return <View style={{flexDirection:'row',gap:10,marginTop:12}}>
    {tel ? link('Appeler','tel:'+tel,'phone') : null}
    {mail ? link('Écrire','mailto:'+encodeURIComponent(mail).replace('%40','@'),'email-outline') : null}
  </View>;
}
