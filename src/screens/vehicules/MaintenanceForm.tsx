import DateField from '../../components/forms/DateField';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { useThemeColors } from '../../stores/themeStore';
import { vehiculesApi, type MaintenanceInput } from '../../api/vehicules';
import type { Vehicule } from '../../types/models';
import { Action } from '../users/shared';

const types = [
  { value: 'vidange', label: 'Vidange' }, { value: 'pneus', label: 'Pneus' },
  { value: 'freins', label: 'Freins' }, { value: 'moteur', label: 'Moteur' },
  { value: 'electrique', label: 'Électricité' }, { value: 'autres', label: 'Autres' },
];

function today() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export default function MaintenanceForm({ vehicle }: { vehicle: Vehicule }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Action label="Ajouter un entretien" onPress={() => setOpen(true)} />;
  return <Entry vehicle={vehicle} close={() => setOpen(false)} />;
}

function Entry({ vehicle, close }: { vehicle: Vehicule; close: () => void }) {
  const client = useQueryClient();
  const theme = useThemeColors();
  const [reference] = useState(() => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const [type, setType] = useState('');
  const [date, setDate] = useState(today);
  const [km, setKm] = useState(vehicle.km_estimes ? '' : String(vehicle.kilometrage ?? 0));
  const [next, setNext] = useState('');
  const [cost, setCost] = useState('');
  const [description, setDescription] = useState('');
  const save = useMutation({
    mutationFn: (data: MaintenanceInput) => vehiculesApi.recordMaintenance(vehicle.id, data),
    onError: e => Alert.alert('Enregistrement impossible', e.message),
    onSuccess: async () => {
      await Promise.all(['vehicule', 'vehicules', 'vehicule-alertes', 'vehicule-maintenances', 'depenses', 'finance', 'dashboard']
        .map(key => client.invalidateQueries({ queryKey: [key] })));
      close();
    },
  });
  const validKm = /^\d+$/.test(km) && Number(km) >= (vehicle.kilometrage ?? 0);
  const validNext = !next || (/^\d+$/.test(next) && Number(next) > Number(km));
  const validCost = /^\d+(\.\d{1,2})?$/.test(cost);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today();
  function submit() {
    if (save.isPending) return;
    save.mutate({
      reference, Date_maintenance: date, Type_Enum: type as MaintenanceInput['Type_Enum'],
      Kilometrage: Number(km), prochain_km: next ? Number(next) : undefined,
      CoutMaintenance: cost, Description: description.trim() || undefined,
    });
  }
  return <View style={{ gap: 10, marginBottom: 20 }}>
    <SelectField label="Type d’entretien" required options={types} value={type} onSelect={setType} />
    <DateField label="Date de l’entretien" required max={today()} value={date} onSelect={setDate}
      error={!validDate ? 'Indiquez une date passée ou celle du jour.' : undefined} />
    <FormField label="Compteur (km)" required keyboardType="number-pad" value={km} onChangeText={setKm}
      error={!km ? 'Indiquez le relevé réel pour remplacer l’estimation.' : !validKm ? 'Le compteur ne peut pas diminuer.' : undefined} />
    <FormField label="Coût (FC)" required keyboardType="decimal-pad" value={cost} onChangeText={v => setCost(v.replace(',', '.'))}
      error={cost && !validCost ? 'Montant positif ou nul, deux décimales maximum.' : undefined} />
    <Text style={{ color: theme.textSecondary }}>Un coût supérieur à zéro crée une dépense pour cette agence.</Text>
    <FormField label="Prochain entretien au compteur (km)" keyboardType="number-pad" value={next} onChangeText={setNext}
      error={!validNext ? 'Indiquez un kilométrage supérieur au compteur.' : undefined} />
    <Text style={{ color: theme.textSecondary }}>Le rappel apparaît dans Alertes à 500 km de l’échéance. Laissez vide pour désactiver le rappel de ce type.</Text>
    <FormField label="Description" maxLength={50} value={description} onChangeText={setDescription} />
    <Action label={save.isPending ? 'Enregistrement…' : 'Enregistrer l’entretien'} onPress={submit}
      disabled={save.isPending || !type || !validDate || !validKm || !validCost || !validNext} />
    <Action label="Annuler" onPress={close} disabled={save.isPending} />
  </View>;
}
