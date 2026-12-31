import { coursesApi } from '../../api/courses';
import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { agencesApi } from '../../api/agences';
import { succursalesApi } from '../../api/succursales';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import SelectField from '../../components/forms/SelectField';

export function refreshAccounts(client: QueryClient) {
  for (const key of ['finance', 'users', 'agences', 'agence', 'succursales', 'succursale', 'responsables', 'chauffeurs', 'chauffeur', 'abonnements']) {
    void client.invalidateQueries({ queryKey: [key] });
  }
}

export function ScopeFields({ agency, branch, onAgency, onBranch, filter = false, hideBranch = false, lockAgency = false, branchLabel = 'Succursale', arrival = false, requiredBranch = false }: {
  agency: string; branch: string; onAgency: (value: string) => void; onBranch: (value: string) => void;
  branchLabel?: string; arrival?: boolean; filter?: boolean; lockAgency?: boolean; hideBranch?: boolean; requiredBranch?: boolean;
}) {
  const role = useAuthStore(s => s.role);
  const local = role === 'adminSuccursale' && !arrival;
  const root = useAuthStore(s => s.role === 'superAdmin');
  const agencies = useQuery({ queryKey: ['agences', 'all'], queryFn: agencesApi.getAllAgences, enabled: root });
  const branches = useQuery({
    queryKey: ['succursales', 'options', agency, arrival], enabled: !!agency && !hideBranch && !local && role !== 'chauffeur',
    queryFn: async () => {
      if (arrival) return coursesApi.branches(Number(agency));
      const first = await succursalesApi.getAll(1, Number(agency));
      const items = [...first.data];
      for (let page = 2; page <= first.last_page; page++) {
        items.push(...(await succursalesApi.getAll(page, Number(agency))).data);
      }
      return items;
    },
  });
  if (local || role === 'chauffeur') return null;
  return <>
    {root && !lockAgency && <SelectField label="Agence" value={agency} required={!filter} error={agencies.error?.message}
      onSelect={onAgency} options={[
        ...(filter ? [{ value: '', label: 'Toutes les agences' }] : []),
        ...(agencies.data ?? []).map(a => ({ value: String(a.Idagence), label: a.nom })),
      ]} />}
    {!!agency && !hideBranch && <SelectField label={branchLabel} value={branch} onSelect={onBranch}
      required={requiredBranch} error={branches.error?.message || (requiredBranch && branches.data?.length === 0 ? 'Créez d’abord une succursale dans cette agence.' : undefined)}
      options={[
        ...(requiredBranch ? [] : [{ value: '', label: filter ? 'Toutes les succursales' : 'Sans succursale' }]),
        ...(branches.data ?? []).map(b => ({ value: String(b.Idsuccursale), label: b.nom + ' · ' + b.ville })),
      ]} />}
  </>;
}

export function Action({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const theme = useThemeColors();
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled:!!disabled}} disabled={disabled} onPress={onPress}
    style={[styles.button, { backgroundColor: disabled ? theme.surfaceVariant : danger ? '#B91C1C' : theme.primaryDark }]}>
    <Text style={{ color: disabled ? theme.textSecondary : '#fff', fontWeight: '700', textAlign:'center' }}>{label}</Text>
  </TouchableOpacity>;
}

export const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, paddingBottom: 48 },
  card: { padding: 16, borderRadius: 14, gap: 6 },
  heading: { fontSize: 18, fontWeight: '700' },
  button: { minHeight: 48, justifyContent: 'center', padding: 14, alignItems: 'center', borderRadius: 14 },
});
