import React from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { coursesApi } from '../../api/courses';
import type { CourseDetail, Itineraire } from '../../types/models';
import { useThemeColors } from '../../stores/themeStore';
import { Action } from '../users/shared';
import { directions } from './directions';

export function MapButton({ line, trip, guide = false }: {
  line?: Itineraire | null; trip?: CourseDetail; guide?: boolean;
}) {
  return <Action label={guide ? 'Démarrer le guidage' : 'Voir dans Google Maps'} onPress={() =>
    Linking.openURL(directions(line, trip, guide)).catch(() => Alert.alert('Impossible d’ouvrir la carte.'))} />;
}

export function RouteGuide({ trip, driver }: { trip: CourseDetail; driver: boolean }) {
  const theme = useThemeColors();
  const client = useQueryClient();
  const stops = trip.itinerary?.etapes ?? [];
  const history = trip.passages ?? [];
  const next = stops[history.length];
  const active = driver && trip.statut_enum === 'en_cours' && !trip.arrivee_signale_le;
  const report = useMutation({
    mutationFn: (id: number) => coursesApi.passage(trip.Idcource, id),
    onError: e => Alert.alert('Passage non enregistré', e.message),
    onSettled: () => client.invalidateQueries({ queryKey: ['course', trip.Idcource] }),
  });
  return <View style={{ gap: 10 }}>
    {!!stops.length && <Text style={{ color: theme.text, fontWeight: '700' }}>Passages signalés · {history.length}/{stops.length}</Text>}
    {stops.map((s, i) => <Text key={s.Idsuccursale} style={{ color: theme.textSecondary }}>
      {i+1} · {s.nom}, {s.ville} · {history[i] ? new Date(history[i].le).toLocaleString('fr-FR') : 'Non signalé'}
    </Text>)}
    <MapButton line={trip.itinerary} trip={trip} />
    {active && <MapButton line={trip.itinerary} trip={trip} guide />}
    {active && next && <Action disabled={report.isPending} label={'Signaler le passage à ' + next.nom}
      onPress={() => Alert.alert('Confirmer le passage ?', next.nom + ' · ' + next.ville, [
        { text: 'Annuler' }, { text: 'Confirmer', onPress: () => report.mutate(next.Idsuccursale) },
      ])} />}
  </View>;
}
