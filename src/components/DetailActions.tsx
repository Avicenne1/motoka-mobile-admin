import React from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useThemeColors } from '../stores/themeStore';

type Item = {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  danger?: boolean;
  disabled?: boolean;
  run: () => void;
};

export function DetailActions({ items }: { items: (Item | false | undefined | null)[] }) {
  const t = useThemeColors();
  const {fontScale} = useWindowDimensions();
  if (!items.some(Boolean)) return null;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
    {items.map(item => {
      if (!item) return null;
      const color = item.danger ? t.error : t.primary;
      return <Pressable key={item.label} accessibilityRole="button" accessibilityState={{disabled:!!item.disabled}} disabled={item.disabled} onPress={item.run}
        style={({ pressed }) => ({ flexGrow: 1, flexBasis: 132 * fontScale, maxWidth: '100%', minHeight: 46, borderRadius: 14, backgroundColor: color + '16',
          opacity: pressed || item.disabled ? 0.55 : 1, flexDirection: 'row', alignItems: 'center',
          justifyContent: 'center', gap: 6, padding: 8 })}>
        <MaterialCommunityIcons name={item.icon} color={color} size={19}/>
        <Text style={{ color, textAlign:'center', fontWeight: '700', flexShrink: 1 }}>{item.label}</Text>
      </Pressable>;
    })}
  </View>;
}
