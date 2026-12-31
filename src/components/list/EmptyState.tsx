import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useThemeColors } from '../../stores/themeStore';

type Props = {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export default function EmptyState({icon,title,subtitle,actionLabel,onAction}: Props) {
  const t = useThemeColors();
  return <View style={{alignItems:'center',paddingHorizontal:16,paddingVertical:24,gap:8}}>
    <View style={{width:56,height:56,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:t.surfaceVariant}}>
      <MaterialCommunityIcons name={icon} size={28} color={t.primary}/>
    </View>
    <Text accessibilityRole="header" style={{textAlign:'center',fontSize:17,fontWeight:'700',color:t.text}}>{title}</Text>
    {!!subtitle && <Text style={{textAlign:'center',maxWidth:360,fontSize:14,lineHeight:21,color:t.textSecondary}}>{subtitle}</Text>}
    {actionLabel && onAction && <Pressable accessibilityRole="button" onPress={onAction}
      style={({pressed})=>({marginTop:4,minHeight:46,justifyContent:'center',paddingHorizontal:18,paddingVertical:10,
        borderRadius:14,backgroundColor:t.primaryDark,opacity:pressed?0.8:1})}>
      <Text style={{textAlign:'center',color:'white',fontWeight:'700'}}>{actionLabel}</Text>
    </Pressable>}
  </View>;
}
