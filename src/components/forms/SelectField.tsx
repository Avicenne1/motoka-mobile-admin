import { FieldError } from './FeedbackScroll';
import { uniqueItems } from '../../api/listPolicy';
// src/components/forms/SelectField.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList, TextInput, KeyboardAvoidingView, Platform,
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
  compact?: boolean | 'short';
  required?: boolean;
  error?: string;
}

const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options: source,
  onSelect,
  compact,
  required = false,
  error,
}) => {
  const options = React.useMemo(() => uniqueItems(source, option => option.value), [source]);
  const theme = useThemeColors();
  const [modalVisible, setModalVisible] = useState(false);

  const [query, setQuery] = useState('');
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const needle = normalize(query);
  const matches = needle ? options.filter(o => normalize(o.label).includes(needle)) : options;
  const selectedOption = options.find(opt => opt.value === value);

  return (
    <View style={!compact && styles.container}>
      {!compact && <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label}
        {required && <Text style={{ color: theme.error }}> *</Text>}
      </Text>}
      <TouchableOpacity
        style={[
          styles.selectButton,
          { backgroundColor: theme.background, borderColor: error ? theme.error : theme.border },
          error && { borderWidth: 2 },
        ]}
        accessibilityRole="button" accessibilityLabel={label + ', ' + (selectedOption?.label || 'Sélectionner')}
        onPress={() => { setQuery(''); setModalVisible(true); }}
      >
        {compact === true && <MaterialCommunityIcons name="format-list-bulleted" size={20} color={theme.primary} style={{marginRight:10}}/>}
        <Text numberOfLines={1} style={[styles.selectText, { color: selectedOption ? theme.text : theme.textMuted }]}>
          {compact === true ? label + ' · ' : ''}{selectedOption?.label || 'Sélectionner...'}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={theme.textMuted} />
      </TouchableOpacity>
      {error && (
        <FieldError message={error} />
      )}

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>{label}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            {options.length > 6 && <TextInput value={query} onChangeText={setQuery}
              placeholder="Rechercher…" placeholderTextColor={theme.textMuted}
              style={{backgroundColor:theme.background,color:theme.text,padding:12,borderRadius:12,marginBottom:8}} />}
            <FlatList keyboardShouldPersistTaps="handled" data={matches} keyExtractor={o=>o.value}
              ListEmptyComponent={<Text style={{padding:16,color:theme.textSecondary}}>{needle ? 'Aucun résultat' : 'Aucune option disponible'}</Text>}
              renderItem={({item:option}) => (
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
              )}/>
          </View>
        </KeyboardAvoidingView>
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
  selectText: { flex: 1, fontSize: 16 },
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