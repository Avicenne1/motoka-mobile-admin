import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../api/client';
import { download, type DocumentType, type Format } from '../api/documents';
import { useThemeColors } from '../stores/themeStore';

export function DocumentActions({ type, id, params = {} }: { type: DocumentType; id?: number; params?: object }) {
  const theme = useThemeColors();
  const [busy, setBusy] = useState(false);
  async function run(format: Format, print = false) {
    setBusy(true);
    try {
      const bytes = await download(type, id, params, format);
      const file = new File(Paths.cache, ['motoka', type, id, Date.now()].filter(Boolean).join('-') + '.' + format);
      file.write(bytes);
      try {
        if (print) await Print.printAsync({ uri: file.uri });
        else if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, format === 'pdf'
            ? { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }
            : { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', UTI: 'org.openxmlformats.spreadsheetml.sheet' });
        } else Alert.alert('Partage indisponible sur cet appareil.');
      } finally {
        // Laisser le temps à l'application de destination de lire le fichier.
        setTimeout(() => { try { if (file.exists) file.delete(); } catch {} }, 300000);
      }
    } catch (e) {
      Alert.alert('Document indisponible', e instanceof Error ? e.message : 'Vérifiez la connexion.');
    } finally { setBusy(false); }
  }
  const button = (label: string, format: Format, print = false) =>
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => run(format, print)}
      style={{ flexGrow:1, flexDirection:'row', justifyContent:'center', alignItems:'center',gap:6,
        backgroundColor:theme.surfaceVariant,paddingHorizontal:10,minHeight:44,borderRadius:12 }}>
      <Icon name={print?'printer-outline':format==='pdf'?'file-pdf-box':'file-excel-outline'} size={21} color={theme.primary}/>
      <Text style={{ color:theme.text,fontWeight:'600' }}>{label}</Text>
    </TouchableOpacity>;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
    {busy ? <><ActivityIndicator color={theme.primary}/><Text accessibilityLiveRegion="polite" style={{ color: theme.textSecondary }}>Préparation du document…</Text></> : <>
      {button('Partager PDF', 'pdf')}
      {button('Imprimer', 'pdf', true)}
      {['manifeste','finances','caisse'].includes(type) && button('Excel', 'xlsx')}
    </>}
  </View>;
}

export function AgencyLogo({ id }: { id: number }) {
  const [busy, setBusy] = useState(false);
  const theme = useThemeColors();
  async function choose() {
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const form = new FormData();
      form.append('logo', { uri: asset.uri, name: asset.fileName || 'logo.jpg', type: asset.mimeType || 'image/jpeg' } as any);
      await apiClient.post('/documents/logo/' + id, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      Alert.alert('Logo enregistré', 'Les prochains documents de cette agence utiliseront ce logo.');
    } catch (e) {
      Alert.alert('Logo indisponible', e instanceof Error ? e.message : 'Utilisez un PNG ou JPEG de 2 Mo maximum.');
    } finally { setBusy(false); }
  }
  return <TouchableOpacity accessibilityRole="button" disabled={busy} style={{ paddingVertical: 12 }}
    onPress={() => Alert.alert('Logo des documents', 'Remplacer le logo de cette agence ? PNG ou JPEG, 2 Mo et 2 400 pixels par côté maximum.',
      [{ text: 'Annuler' }, { text: 'Choisir', onPress: choose }])}>
    <Text style={{ color: theme.primary, fontWeight: '600' }}>{busy ? 'Enregistrement…' : 'Personnaliser le logo des documents'}</Text>
  </TouchableOpacity>;
}
