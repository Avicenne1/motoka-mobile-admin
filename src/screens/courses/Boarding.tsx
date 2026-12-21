import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { balance, money } from './payments';
import React, { useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from '@react-navigation/native';
import { useMutation } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { passagersApi } from '../../api/passagers';
import FormField from '../../components/forms/FormField';
import { Action } from '../users/shared';

export default function Boarding({ id, refresh, people, bookings }: { bookings: import('../../types/models').Passager[]; id: number; refresh: () => void; people: import('../../types/models').Voyageur[] }) {
  const [permission, ask] = useCameraPermissions();
  const theme = useThemeColors();
  const focused = useIsFocused();
  const [visible, show] = useState(false);
  const [camera, scan] = useState(false);
  const [code, setCode] = useState('');
  const [feedback,report] = useState<{ok:boolean;message:string}|null>(null);
  const locked = useRef(false);
  const board = useMutation({
    mutationFn: ({ billet, due }: { billet: string; due: number }) => passagersApi.board(id, billet, due),
    onSuccess: row => {
      report({ok:true,message:'Embarquement enregistré · '+row.nom+' · Siège '+row.siege});
      setCode('');
    },
    onError: e => report({ok:false,message:'Embarquement refusé · '+e.message}),
    onSettled: () => { refresh(); locked.current = false; },
  });
  function check(value: string) {
    if (locked.current) return;
    report(null);
    locked.current = true;
    scan(false);
    const billet = value.trim().toUpperCase();
    const person = people.find(p => p.billet === billet);
    if (!person) {
      locked.current = false;
      refresh();
      return report({ok:false,message:'Billet absent du manifeste. Vérifiez la course et réessayez après actualisation.'});
    }
    if (person.embarque_le || !person.nom) {
      locked.current = false;
      return report({ok:false,message:person.embarque_le ? 'Déjà embarqué · Siège '+person.siege : 'Complétez le nom avant le contrôle.'});
    }
    const row = bookings.find(p => p.voyageurs?.some(v => v.id === person.id));
    const due = row?.tarif_unitaire != null ? balance(row, person).due : 0;
    Alert.alert(due > 0 ? 'Embarquement avec solde dû ?' : 'Confirmer l’embarquement ?',
      person.nom + ' · Siège ' + person.siege + (due > 0 ? '\nReste à régler · ' + money(due) : ''), [
      { text: 'Retour', onPress: () => { locked.current = false; } },
      { text: 'Valider', onPress: () => board.mutate({ billet, due }) },
    ], { cancelable: false });
  }
  if (!visible) return <Action label="Contrôler les billets" onPress={() => show(true)} />;
  return <View style={{ gap: 10, padding: 12, backgroundColor: theme.surface, borderRadius: 14 }}>
    <Text style={{color:theme.text,fontSize:18,fontWeight:'700'}}>Contrôle individuel</Text>
    {feedback && <View accessibilityLiveRegion="assertive" style={{backgroundColor:theme.background,padding:14,borderRadius:12,flexDirection:'row',alignItems:'center',gap:12}}>
      <Icon name={feedback.ok?'check-circle':'alert-circle'} color={feedback.ok?theme.success:theme.error} size={30}/>
      <Text style={{color:theme.text,fontWeight:'600',flex:1}}>{feedback.message}</Text>
    </View>}
    {board.isPending && <Text accessibilityLiveRegion="polite" style={{color:theme.text}}>Validation en cours…</Text>}
    {camera && focused && permission?.granted ?
      <CameraView style={{ height: 260 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => check(data)} /> :
      <Action label="Scanner un QR" disabled={board.isPending} onPress={async () => {
        report(null);
        if (permission?.granted || (await ask()).granted) scan(true);
        else Alert.alert('Caméra indisponible', 'Saisissez le numéro du billet.');
      }} />}
    <Text style={{ color: theme.textSecondary }}>Scannez un billet par voyageur.</Text>
    <FormField label="Numéro du billet" value={code} onChangeText={v=>{report(null);setCode(v);}} maxLength={100} placeholder="MTK-…" />
    <Action label="Valider le numéro" disabled={!code.trim() || board.isPending} onPress={() => check(code)} />
    <Action label="Fermer le contrôle" onPress={() => { scan(false); report(null); show(false); }} />
  </View>;
}
