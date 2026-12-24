import React from 'react';
import { Alert, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { signal, useJournal } from '../../offline/journal';
import type { Course } from '../../types/models';
import { useThemeColors } from '../../stores/themeStore';
import { Action } from '../users/shared';
import { driverStep } from './driverTrip';

export default function DriverSignal({trip}:{trip:Course}) {
  const t = useThemeColors();
  const client = useQueryClient();
  const current = driverStep(trip);
  const pending = useJournal(s => s.operations.find(op => op.kind === 'signal' && op.trip === trip.Idcource && op.step === current?.step));
  const report = useMutation({
    mutationFn: (step:'depart'|'arrivee') => signal(trip.Idcource,step),
    onError:e=>Alert.alert('Signalement impossible',e.message),
    onSettled:()=>Promise.all([['courses'],['course',trip.Idcource],['chauffeur-courses']]
      .map(queryKey=>client.invalidateQueries({queryKey}))),
  });
  if (!current) return null;
  if (pending) return <Text onPress={() => useJournal.setState({ visible: true })} style={{ color: t.warning, padding: 12 }}>
    {pending.error ? 'Signalement à vérifier' : 'Signalement en attente de synchronisation'} · Voir
  </Text>;
  if (current.sent || report.data === 'sent' && report.variables === current.step) {
    return <View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:12,
      padding:14,borderRadius:14,backgroundColor:t.background}}>
      <Icon name="clock-check-outline" color={t.primary} size={26}/>
      <View style={{flex:1,gap:4}}>
        <Text style={{color:t.text,fontWeight:'700'}}>Signalement transmis{current.sent ? ' · '+new Date(current.sent).toLocaleString('fr-FR') : ''}</Text>
        <Text style={{color:t.textSecondary}}>En attente de confirmation par la succursale {current.branch}.</Text>
      </View>
    </View>;
  }
  return <Action label={report.isPending?'Envoi en cours…':'Signaler '+current.label} disabled={report.isPending}
    onPress={()=>Alert.alert('Signaler '+current.label+' ?',trip.AdresseDepart+' → '+trip.AdresseArrive+
      '\nL’heure sera enregistrée automatiquement.',[
      {text:'Annuler',style:'cancel'},{text:'Signaler',onPress:()=>report.mutate(current.step)},
    ])}/>;
}
