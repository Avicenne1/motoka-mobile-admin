// src/components/forms/DateField.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useThemeColors } from '../../stores/themeStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface DateFieldProps {
  label: string;
  value: string;
  onSelect: (date: string) => void;
  icon?: IconName;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

const DateField: React.FC<DateFieldProps> = ({
  label,
  value,
  onSelect,
  icon = 'calendar',
  required = false,
  error,
  placeholder = 'JJ/MM/AAAA',
}) => {
  const theme = useThemeColors();

  const formatDisplay = (dateStr: string) => {
    if (!dateStr) return placeholder;
    // Format simple YYYY-MM-DD → JJ/MM/AAAA
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label} {required && <Text style={{ color: theme.error }}>*</Text>}
      </Text>
      <TouchableOpacity
        style={[
          styles.dateButton,
          { backgroundColor: theme.background, borderColor: error ? theme.error : theme.border },
          error && { borderWidth: 2 },
        ]}
        onPress={() => {
          // TODO: Intégrer un date picker (expo-date-picker ou react-native-modal-datetime-picker)
          // Pour l'instant, demande une saisie manuelle
          onSelect('2026-12-31');
        }}
      >
        <MaterialCommunityIcons name={icon} size={18} color={theme.textMuted} />
        <Text style={[styles.dateText, { color: value ? theme.text : theme.textMuted }]}>
          {formatDisplay(value)}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={18} color={theme.textMuted} />
      </TouchableOpacity>
      {error && (
        <Text style={[styles.errorText, { color: theme.error }]}>
          <MaterialCommunityIcons name="alert-circle" size={12} /> {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', marginBottom: 6 },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
  },
  dateText: { fontSize: 16 },
  errorText: { fontSize: 12, marginTop: 4 },
});

export default DateField;