// src/components/forms/SelectField.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { useThemeColors } from '../../stores/themeStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface SelectOption {
  value: string;
  label: string;
  icon?: IconName;
}

interface SelectFieldProps {
  label: string;
  value: string;
  options: SelectOption[];
  onSelect: (value: string) => void;
  required?: boolean;
  error?: string;
}

const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options,
  onSelect,
  required = false,
  error,
}) => {
  const theme = useThemeColors();
  const [modalVisible, setModalVisible] = useState(false);

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label}
        {required && <Text style={{ color: theme.error }}> *</Text>}
      </Text>
      <TouchableOpacity
        style={[
          styles.selectButton,
          { backgroundColor: theme.background, borderColor: error ? theme.error : theme.border },
          error && { borderWidth: 2 },
        ]}
        onPress={() => setModalVisible(true)}
      >
        <Text style={[styles.selectText, { color: selectedOption ? theme.text : theme.textMuted }]}>
          {selectedOption?.label || 'Sélectionner...'}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={theme.textMuted} />
      </TouchableOpacity>
      {error && (
        <Text style={[styles.errorText, { color: theme.error }]}>
          <MaterialCommunityIcons name="alert-circle" size={12} /> {error}
        </Text>
      )}

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>{label}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {options.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.option,
                    { borderBottomColor: theme.border },
                    value === option.value && { backgroundColor: theme.primary + '15' },
                  ]}
                  onPress={() => {
                    onSelect(option.value);
                    setModalVisible(false);
                  }}
                >
                  {option.icon && (
                    <MaterialCommunityIcons name={option.icon} size={20} color={theme.primary} style={styles.optionIcon} />
                  )}
                  <Text style={[
                    styles.optionText,
                    { color: value === option.value ? theme.primary : theme.text },
                    value === option.value && { fontWeight: '600' },
                  ]}>
                    {option.label}
                  </Text>
                  {value === option.value && (
                    <MaterialCommunityIcons name="check" size={20} color={theme.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', marginBottom: 6 },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
  },
  selectText: { fontSize: 16 },
  errorText: { fontSize: 12, marginTop: 4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: 'bold' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  optionIcon: { marginRight: 12 },
  optionText: { flex: 1, fontSize: 16 },
});

export default SelectField;