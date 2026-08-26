// src/components/layout/ListHeader.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useThemeColors } from '../../stores/themeStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface ListHeaderProps {
  title: string;
  onAddPress?: () => void;
  addIcon?: IconName;
  count?: number;
}

const ListHeader: React.FC<ListHeaderProps> = ({ title, onAddPress, addIcon = 'plus', count }) => {
  const theme = useThemeColors();

  return (
    <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
      <Text style={[styles.headerTitle, { color: theme.text }]}>{title}</Text>
      {count !== undefined && count > 0 && (
        <View style={[styles.countBadge, { backgroundColor: theme.primary + '20' }]}>
          <Text style={[styles.countText, { color: theme.primary }]}>{count}</Text>
        </View>
      )}
      {onAddPress && (
        <TouchableOpacity style={[styles.addButton, { backgroundColor: theme.primary }]} onPress={onAddPress}>
          <MaterialCommunityIcons name={addIcon} size={20} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold' },
  countBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginRight: 12 },
  countText: { fontSize: 14, fontWeight: '600' },
  addButton: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
});

export default ListHeader;