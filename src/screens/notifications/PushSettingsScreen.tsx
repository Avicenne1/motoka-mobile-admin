import React from 'react';
import { Alert, ActivityIndicator, Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, type Category } from '../../api/notifications';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { Action, styles } from '../users/shared';
import { enableDevice, unavailable } from './push';

const names: Record<Category,string> = {
  controle: 'Contrôle financier', echeance: 'Échéances en retard', budget: 'Budgets mensuels', transfert: 'Transferts de caisse', course: 'Courses et affectations', colis: 'Colis reçus', retrait: 'Retraits de colis',
  vehicule: 'Documents et entretien', salaire: 'Salaires', support: 'Support et réclamations', abonnement: 'Échéance d’abonnement',
};

export default function PushSettingsScreen() {
  const t = useThemeColors();
  const id = useAuthStore(s => s.user?.id);
  const client = useQueryClient();
  const key = ['notifications','push',id];
  const query = useQuery({ queryKey: key, queryFn: notificationsApi.settings, staleTime: 0 });
  const settings = query.data;
  const change = useMutation({
    mutationFn: (value: boolean | Category[]) => Array.isArray(value) ? notificationsApi.preferences(value)
      : value ? enableDevice(true) : notificationsApi.unregister(),
    onSuccess: result => { client.setQueryData(key, result); },
    onError: e => Alert.alert('Réglage non enregistré', e.message),
  });
  const card = [styles.card, { backgroundColor: t.surface, gap: 12 }];
  const title = [styles.heading, { color: t.text }];
  return <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.page}>
    <View style={card}>
      <Text style={title}>Sur ce téléphone</Text>
      <Text style={{ color: t.textSecondary }}>{unavailable || 'Recevez les alertes même lorsque Motoka est fermé. Le contenu détaillé reste dans l’application.'}</Text>
      {query.isLoading && <ActivityIndicator color={t.primary}/>}
      {query.error && <Action label="Réessayer" onPress={() => query.refetch()}/>}
      {settings && <>
        <Text style={{ color: t.text }}>Appareils associés · {settings.devices}</Text>
        {!unavailable && <>
          <Action disabled={change.isPending} label={settings.registered ? 'Désactiver sur cet appareil' : 'Activer sur cet appareil'}
            onPress={() => change.mutate(!settings.registered)}/>
          <Pressable style={{ paddingVertical: 8 }} onPress={() => Linking.openSettings()}>
            <Text style={{ color: t.primary }}>Réglages du téléphone</Text>
          </Pressable>
        </>}
      </>}
    </View>
    {settings && <View style={card}>
      <Text style={title}>Sur tous mes appareils</Text>
      <Text style={{ color: t.textSecondary }}>Ces choix concernent les notifications push autorisées par votre rôle. Toutes les alertes restent dans Motoka.</Text>
      {(Object.keys(names) as Category[]).map(type => <View key={type} style={{ flexDirection:'row', alignItems:'center', gap:10 }}>
        <Text style={{ color:t.text, flex:1 }}>{names[type]}</Text>
        <Switch accessibilityLabel={names[type]} disabled={change.isPending || query.isFetching}
          value={!settings.disabled.includes(type)} trackColor={{ true:t.primary, false:t.border }}
          onValueChange={on => change.mutate(on ? settings.disabled.filter(c => c !== type) : [...settings.disabled,type])}/>
      </View>)}
    </View>}
  </ScrollView>;
}
