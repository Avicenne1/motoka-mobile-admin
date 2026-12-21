import { activeTrip, nativeTracking, startBackground, stopBackground } from '../../api/background';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Platform, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { apiClient } from '../../api/client';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import type { CourseDetail } from '../../types/models';
import { Action } from '../users/shared';
type Point = { latitude: number; longitude: number; created_at: string; precision_m: number | null };

const maps = Platform.OS === 'web' ? null : require('react-native-maps') as typeof import('react-native-maps');
const time = (value: number | string) => new Date(value).toLocaleTimeString('fr-FR');

export default function Tracking({ trip, driver }: { trip: CourseDetail; driver: boolean }) {
  const theme = useThemeColors();
  const focused = useIsFocused();
  const userId = useAuthStore(s => s.user?.id);
  const [background, setBackground] = useState(0);
  const [pending, setPending] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(0);
  const url = '/courses/' + trip.Idcource + '/positions';
  const live = trip.statut_enum === 'en_cours' && !trip.arrivee_signale_le;
  const query = useQuery({
    queryKey: ['positions', userId, trip.Idcource], enabled: focused, gcTime: 0,
    queryFn: async ({ signal }) => (await apiClient.get<{ data: Point[]; actif: boolean }>(url, { signal })).data,
    refetchInterval: focused && live ? 15000 : false, retry: false,
  });
  useEffect(() => {
    if (!driver || !nativeTracking || !focused) return;
    let disposed = false;
    activeTrip().then(async id => {
      if (disposed) return;
      if (id === trip.Idcource && (!live || query.data?.actif === false)) {
        await stopBackground();
        id = 0;
      }
      if (!disposed) setBackground(id);
    }).catch(() => setNotice('État du partage indisponible.'));
    return () => { disposed = true; };
  }, [driver, focused, trip.Idcource, live, query.dataUpdatedAt, pending]);
  async function toggleBackground() {
    setPending(true);
    setNotice('');
    try {
      if (background) await stopBackground();
      else await startBackground(trip.Idcource);
      setBackground(await activeTrip());
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Suivi indisponible.');
    } finally { setPending(false); }
  }
  const allowed = driver && focused && live && !!query.data?.actif && !query.error;
  useEffect(() => {
    if (!allowed) setSharing(false);
    if (!allowed || !sharing) return;
    const ctrl = new AbortController();
    let subscription: Location.LocationSubscription | undefined;
    let busy = false, lastSent = 0;
    function stop(message: string) {
      if (ctrl.signal.aborted) return;
      ctrl.abort();
      subscription?.remove();
      setSharing(false);
      setNotice(message);
    }
    let listener: ReturnType<typeof AppState.addEventListener> | undefined;
    async function start() {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (ctrl.signal.aborted) return;
      if (!permission.granted) return stop('Autorisez la localisation pour partager votre position.');
      if (AppState.currentState !== 'active') return stop('Revenez sur la fiche pour partager.');
      listener = AppState.addEventListener('change', state => {
        if (state !== 'active') stop('Partage arrêté en quittant Motoka.');
      });
      subscription = await Location.watchPositionAsync({
        accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 0,
      }, async ({ coords, timestamp }) => {
        if (ctrl.signal.aborted || busy || Date.now() - lastSent < 12000 || Date.now() - timestamp > 30000) return;
        busy = true;
        try {
          await apiClient.post(url, { latitude: coords.latitude, longitude: coords.longitude,
            precision_m: coords.accuracy }, { signal: ctrl.signal });
          lastSent = Date.now();
        } catch {
          stop('Envoi interrompu. Vérifiez la connexion et le statut de la course.');
        } finally {
          busy = false;
        }
      }, () => stop('Signal GPS indisponible.'));
      if (ctrl.signal.aborted) subscription.remove();
    }
    start().catch(() => stop('Localisation indisponible. Vérifiez vos réglages.'));
    return () => { ctrl.abort(); subscription?.remove(); listener?.remove(); };
  }, [allowed, sharing, url, userId]);

  const points = query.error ? [] : query.data?.data ?? [];
  const last = points[points.length - 1];
  const active = live && query.data?.actif;
  const now = Date.now();
  const label = { color: theme.textSecondary };
  return <View style={{ gap: 10, marginVertical: 12 }}>
    <Text style={{ color: theme.text, fontWeight: '700' }}>Suivi GPS · 24 dernières heures</Text>
    {query.error ? <Action label="Suivi indisponible · Réessayer" onPress={() => query.refetch()} /> :
      !last && <Text style={label}>{query.isLoading ? 'Chargement…' : 'Aucune position reçue'}</Text>}
    {last && <>
      <Text style={label}>Dernier relevé · {new Date(last.created_at).toLocaleString('fr-FR')}
        {active && now - Date.parse(last.created_at) > 60000 ? ' · Position ancienne' : ''}</Text>
      {maps && <maps.default style={{ height: 235, borderRadius: 12 }}
        region={{ latitude: last.latitude, longitude: last.longitude, latitudeDelta: 0.04, longitudeDelta: 0.04 }}>
        <maps.Marker coordinate={last} title="Dernière position" />
        {points.length > 1 && <maps.Polyline coordinates={points} strokeWidth={4} strokeColor={theme.primary} />}
      </maps.default>}
      <Action label={history ? 'Masquer les relevés' : 'Historique · ' + points.length} onPress={() => { setPage(0); setHistory(!history); }} />
      {history && points.slice(Math.max(0, points.length - 20 * (page + 1)), Math.max(0, points.length - page * 20)).reverse().map(p => <Text key={p.created_at} style={label}>
        {time(p.created_at)} · {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
        {p.precision_m != null ? ' ± ' + Math.round(p.precision_m) + ' m' : ''}
      </Text>)}
      {history && points.length > (page + 1) * 20 && <Action label="Plus anciens" onPress={() => setPage(page + 1)} />}
      {history && page > 0 && <Action label="Plus récents" onPress={() => setPage(page - 1)} />}
    </>}
    {nativeTracking && driver && (!!background || (allowed && !sharing)) && <Action disabled={pending}
      danger={!!background} label={background ? 'Arrêter le GPS · course #' + background : 'Partager aussi en arrière-plan'}
      onPress={() => background ? void toggleBackground() : Alert.alert('Suivi en arrière-plan',
        'Votre position reste transmise aux administrateurs pendant le guidage et hors de cette fiche. Historique de 24 h. Arrêt ici ou à la fin du trajet.',
        [{text: 'Annuler'}, {text: 'Activer', onPress: () => void toggleBackground()}])} />}
    {allowed && !background && !pending && <Action danger={sharing} label={sharing ? 'Arrêter le partage GPS' : 'Partager ma position'}
      onPress={() => sharing ? setSharing(false) : Alert.alert('Partager votre position ?',
        'Les administrateurs autorisés pourront consulter vos positions pendant 24 h. Le partage s’arrête en quittant cette fiche ou à l’arrivée.',
        [{ text: 'Annuler' }, { text: 'Partager', onPress: () => { setNotice(''); setSharing(true); } }])} />}
    {!!notice && <Text style={label}>{notice}</Text>}
  </View>;
}
