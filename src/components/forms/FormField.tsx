// src/components/forms/FormField.tsx
import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
} from 'react-native';
import { useThemeColors } from '../../stores/themeStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface FormFieldProps extends TextInputProps {
  label: string;
  icon?: IconName;
  error?: string;
  required?: boolean;
}

const FormField: React.FC<FormFieldProps> = ({
  label,
  icon,
  error,
  required = false,
  ...textInputProps
}) => {
  const theme = useThemeColors();

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          {label}
          {required && <Text style={{ color: theme.error }}> *</Text>}
        </Text>
      </View>
      <View style={[
        styles.inputContainer,
        textInputProps.multiline && { height: 120 },
        { backgroundColor: theme.background, borderColor: error ? theme.error : theme.border },
        error && { borderWidth: 2 },
      ]}>
        {icon && (
          <MaterialCommunityIcons name={icon} size={18} color={theme.textMuted} style={styles.inputIcon} />
        )}
        <TextInput
          style={[styles.input, { color: theme.text }, textInputProps.multiline && { textAlignVertical: 'top', paddingTop: 12 }]}
          placeholderTextColor={theme.textMuted}
          {...textInputProps}
        />
      </View>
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
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  label: { fontSize: 14, fontWeight: '500' },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, height: '100%' },
  errorText: { fontSize: 12, marginTop: 4 },
});

export default FormField;