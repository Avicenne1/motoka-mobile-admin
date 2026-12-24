import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Text, TouchableOpacity, View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { download, travellerTicket, type DocumentType, type Format } from '../api/documents';
import { useThemeColors } from '../stores/themeStore';

export function DocumentActions({ type, id, params = {}, traveller }: { type: DocumentType; id?: number; params?: object; traveller?: {token:string;booking:number;passenger:number} }) {
  const theme = useThemeColors();
  const [busy, setBusy] = useState(false);
  async function run(format: Format, print = false, save = false) {
    setBusy(true);
    try {
      const folder = save ? await Directory.pickDirectoryAsync() : null;
      const bytes = traveller ? await travellerTicket(traveller.token,traveller.booking,traveller.passenger)
        : await download(type, id, params, format);
      if (folder) {
        const passenger = traveller?.passenger ?? (params as {voyageur?:number}).voyageur;
        const pdf = folder.createFile('Motoka-billet-'+passenger+'-'+Date.now()+'.pdf','application/pdf');
        pdf.write(bytes);
        Alert.alert('Billet enregistré',pdf.name);
        return;
      }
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
      if (print && e instanceof Error && /cancel|annul/i.test(e.message)) return;
      if (save && e instanceof Error && /cancel|annul/i.test(e.message)) return;
      Alert.alert('Document indisponible', e instanceof Error ? e.message : 'Vérifiez la connexion.');
    } finally { setBusy(false); }
  }
  const button = (label: string, format: Format, print = false, save = false) =>
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => run(format, print, save)}
      style={{ flexGrow:1, flexDirection:'row', justifyContent:'center', alignItems:'center',gap:6,
        backgroundColor:theme.surfaceVariant,paddingHorizontal:10,minHeight:44,borderRadius:12 }}>
      <Icon name={save?'download-outline':print?'printer-outline':format==='pdf'?'file-pdf-box':'file-excel-outline'} size={21} color={theme.primary}/>
      <Text style={{ color:theme.text,fontWeight:'600' }}>{label}</Text>
    </TouchableOpacity>;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
    {busy ? <><ActivityIndicator color={theme.primary}/><Text accessibilityLiveRegion="polite" style={{ color: theme.textSecondary }}>Préparation du document…</Text></> : <>
      {type==='billet' && Platform.OS==='android' && button('Enregistrer le PDF','pdf',false,true)}
      {button(type==='billet' && Platform.OS==='ios'?'Enregistrer ou partager':'Partager PDF', 'pdf')}
      {button('Aperçu et impression', 'pdf', true)}
      {['manifeste','finances','caisse'].includes(type) && button('Excel', 'xlsx')}
    </>}
  </View>;
}
